import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser, InsertSession } from "@shared/schema";
import { z } from "zod";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

// Security constants
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 30 * 60 * 1000; // 30 minutes
const SESSION_INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 30 minutes
const PASSWORD_RESET_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours

// Helper functions
function generateToken() {
  return randomBytes(32).toString("hex");
}

function getIpAddress(req: Request): string {
  return req.ip || 
         (typeof req.headers["x-forwarded-for"] === "string" 
          ? req.headers["x-forwarded-for"].split(',')[0] 
          : "unknown");
}

function getUserAgent(req: Request): string {
  return req.headers["user-agent"] || "unknown";
}

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  try {
    const [hashed, salt] = stored.split(".");
    
    if (!hashed || !salt) {
      console.error("Invalid stored password format", { stored });
      return false;
    }
    
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    
    // Ensure both buffers have the same length
    if (hashedBuf.length !== suppliedBuf.length) {
      console.error("Buffer length mismatch", { 
        hashedLength: hashedBuf.length, 
        suppliedLength: suppliedBuf.length 
      });
      return false;
    }
    
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    console.error("Password comparison error:", error);
    return false;
  }
}

export function setupAuth(app: Express) {
  if (!process.env.SESSION_SECRET) {
    process.env.SESSION_SECRET = randomBytes(32).toString("hex");
    console.warn("WARNING: SESSION_SECRET not set, using a random value");
  }

  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    }
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user || !(await comparePasswords(password, user.password))) {
          return done(null, false, { message: "Invalid username or password" });
        } else {
          return done(null, user);
        }
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Registration schema with validation
  const registerSchema = z.object({
    username: z.string().min(3).max(50),
    password: z.string().min(6).max(100),
    firstName: z.string().min(1).max(50),
    lastName: z.string().min(1).max(50),
    email: z.string().email(),
    role: z.enum(["administrator", "user", "viewer"]).default("administrator"),
    companyId: z.number().int().positive().optional(),
    token: z.string().optional() // Optional invitation token
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const validatedData = registerSchema.parse(req.body);
      
      // Check if username already exists
      const existingUser = await storage.getUserByUsername(validatedData.username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }

      // Check if email is already in use
      const existingEmails = await storage.getUsersByEmail(validatedData.email);
      if (existingEmails.length > 0) {
        return res.status(400).json({ message: "Email address is already in use" });
      }

      let user;
      let companyId = validatedData.companyId;

      // If there's an invitation token, validate it
      if (validatedData.token) {
        // Find user with this reset token
        const invitedUsers = await storage.getUsersByResetToken(validatedData.token);
        if (invitedUsers.length === 0) {
          return res.status(400).json({ message: "Invalid invitation token" });
        }

        const invitedUser = invitedUsers[0];
        if (!invitedUser.companyId) {
          return res.status(400).json({ message: "Invited user has no company ID" });
        }

        // Use the company ID from the invited user
        companyId = invitedUser.companyId;
      } else if (!companyId) {
        // If no token and no company ID, create a new organization
        const companyName = `${validatedData.firstName}'s Organization`;
        
        // Generate a unique ID in the format A0000030
        // This would typically be done in the storage layer, but we need to have it here
        // Get the last ID from companies to generate the next ID
        const companies = await storage.getCompanies();
        let lastId = 0;
        
        // Extract numeric part from existing IDs and find the max
        if (companies && companies.length > 0) {
          const numericIds = companies
            .map(c => parseInt(c.uniqueId.substring(1), 10))
            .filter(id => !isNaN(id));
          
          if (numericIds.length > 0) {
            lastId = Math.max(...numericIds);
          }
        }
        
        // Generate the next ID
        const nextId = lastId + 1;
        const paddedId = nextId.toString().padStart(7, '0');
        const uniqueId = `A${paddedId}`;
        
        // Create a new company with minimal required fields
        const newCompany = await storage.createCompany({
          name: companyName,
          uniqueId,
          organizationType: "Limited Company", // Default type, can be changed later
          sicCodes: [],             // Empty array required by the schema
          directors: []             // Empty array required by the schema
        });

        companyId = newCompany.id;

        // Create activity for company creation
        await storage.createActivity({
          userId: 0, // Temporary user ID until we create the user
          action: "created",
          details: `New organization created: ${companyName}`,
          entityType: "company",
          entityId: newCompany.id
        });
      }

      // Create the user with the determined company ID
      user = await storage.createUser({
        ...validatedData,
        companyId,
        password: await hashPassword(validatedData.password),
        role: validatedData.token ? validatedData.role : "administrator" // New organization creators are always admins
      });

      // Update activity record's user ID if we created a company
      if (!validatedData.companyId && !validatedData.token) {
        // Update the previous activity with the correct user ID
        // This is a simplification - in a real system we might have a more robust way to handle this
        // But for this example, we'll just create a new activity
        await storage.createActivity({
          userId: user.id,
          action: "created",
          details: "New organization created",
          entityType: "company",
          entityId: companyId
        });
      }

      // Create activity record for user registration
      await storage.createActivity({
        userId: user.id,
        action: "registered",
        details: "User account created",
        entityType: "user",
        entityId: user.id
      });

      req.login(user, (err) => {
        if (err) return next(err);
        
        // Don't return password in response
        const { password, ...userWithoutPassword } = user;
        res.status(201).json(userWithoutPassword);
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      console.error("Registration error:", error);
      next(error);
    }
  });

  // Session activity middleware to track & update last activity time
  const sessionActivityMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    if (req.isAuthenticated() && req.user) {
      try {
        // Update user's last active time
        await storage.updateUser(req.user.id, { 
          lastActive: new Date() 
        });
      } catch (error) {
        console.error("Error updating user activity:", error);
      }
    }
    next();
  };

  // Apply session activity tracking to all requests
  app.use(sessionActivityMiddleware);

  // Check for account lockout
  const checkAccountLockout = async (username: string) => {
    const user = await storage.getUserByUsername(username);
    
    if (!user) return false;
    
    // Check if account is locked
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      return true;
    }
    
    return false;
  };

  // Increment failed login attempts
  const incrementFailedLoginAttempts = async (username: string) => {
    const user = await storage.getUserByUsername(username);
    
    if (!user) return;
    
    const failedAttempts = (user.failedLoginAttempts || 0) + 1;
    
    // Lock account if max attempts reached
    if (failedAttempts >= MAX_LOGIN_ATTEMPTS) {
      const lockedUntil = new Date(Date.now() + LOCKOUT_DURATION);
      
      await storage.updateUser(user.id, {
        failedLoginAttempts: failedAttempts,
        lockedUntil
      });
      
      // Log account lockout
      await storage.createActivity({
        userId: user.id,
        action: "account locked",
        details: `Account locked due to ${MAX_LOGIN_ATTEMPTS} failed login attempts`,
        entityType: "user",
        entityId: user.id
      });
    } else {
      await storage.updateUser(user.id, {
        failedLoginAttempts: failedAttempts
      });
    }
  };

  // Reset failed login attempts on successful login
  const resetFailedLoginAttempts = async (userId: number) => {
    await storage.updateUser(userId, {
      failedLoginAttempts: 0,
      lockedUntil: null
    });
  };

  // Create a session record in database
  const createSessionRecord = async (userId: number, req: Request) => {
    const expiresAt = new Date(Date.now() + SESSION_INACTIVITY_TIMEOUT);
    const sessionToken = generateToken();
    
    return await storage.createSession({
      userId,
      sessionToken,
      ipAddress: getIpAddress(req),
      userAgent: getUserAgent(req),
      expiresAt,
    });
  };

  app.post("/api/login", async (req, res, next) => {
    try {
      const { username } = req.body;
      
      // Check if account is locked
      if (username && await checkAccountLockout(username)) {
        return res.status(401).json({ 
          message: "Account is temporarily locked due to too many failed login attempts. Please try again later."
        });
      }
      
      passport.authenticate("local", async (err: any, user: Express.User | false, info: { message?: string }) => {
        if (err) return next(err);
        
        if (!user) {
          // Increment failed login attempts if username exists
          if (username) {
            await incrementFailedLoginAttempts(username);
          }
          
          return res.status(401).json({ message: info?.message || "Invalid credentials" });
        }
        
        req.login(user, async (loginErr) => {
          if (loginErr) return next(loginErr);
          
          // Reset failed login attempts
          await resetFailedLoginAttempts(user.id);
          
          // Record session
          const session = await createSessionRecord(user.id, req);
          
          // Update last login timestamp
          await storage.updateUser(user.id, {
            lastLogin: new Date(),
            lastActive: new Date()
          });
          
          // Create activity record for login
          await storage.createActivity({
            userId: user.id,
            action: "logged in",
            details: "User logged in",
            entityType: "user",
            entityId: user.id,
            ipAddress: getIpAddress(req),
            userAgent: getUserAgent(req),
            sessionId: session.id
          });
          
          // Don't return password in response
          const { password, ...userWithoutPassword } = user;
          res.status(200).json(userWithoutPassword);
        });
      })(req, res, next);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/logout", async (req, res, next) => {
    if (req.user) {
      const userId = req.user.id;
      
      // Find active session for this user
      try {
        const sessions = await storage.getActiveSessionsByUserId(userId);
        
        // End all active sessions for this user
        for (const session of sessions) {
          await storage.updateSession(session.id, { 
            isActive: false 
          });
        }
        
        // Create activity record for logout with session info
        await storage.createActivity({
          userId,
          action: "logged out",
          details: "User logged out",
          entityType: "user",
          entityId: userId,
          ipAddress: getIpAddress(req),
          userAgent: getUserAgent(req),
          sessionId: sessions.length > 0 ? sessions[0].id : null
        });
        
        req.logout((err) => {
          if (err) return next(err);
          res.sendStatus(200);
        });
      } catch (error) {
        console.error("Error during logout:", error);
        
        // Still try to logout even if session tracking fails
        req.logout((err) => {
          if (err) return next(err);
          res.sendStatus(200);
        });
      }
    } else {
      res.sendStatus(200);
    }
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    // Don't return password in response
    const { password, ...userWithoutPassword } = req.user;
    res.json(userWithoutPassword);
  });
  
  // Change password endpoint
  app.post("/api/change-password", async (req, res, next) => {
    try {
      // User must be authenticated to change password
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: "You must be logged in to change your password" });
      }
      
      const { currentPassword, newPassword } = req.body;
      
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Current password and new password are required" });
      }
      
      // Get the current user
      const user = await storage.getUser(req.user.id);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Verify current password
      const isPasswordValid = await comparePasswords(currentPassword, user.password);
      
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Current password is incorrect" });
      }
      
      // Validate new password
      if (newPassword.length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters long" });
      }
      
      // Hash new password
      const hashedPassword = await hashPassword(newPassword);
      
      // Update user with new password
      await storage.updateUser(user.id, {
        password: hashedPassword
      });
      
      // Log activity
      await storage.createActivity({
        userId: user.id,
        action: "password changed",
        details: "User changed their password",
        entityType: "user",
        entityId: user.id,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req)
      });
      
      res.status(200).json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      next(error);
    }
  });
  
  // Password reset request
  app.post("/api/reset-password-request", async (req, res, next) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      // Find user by email
      const users = await storage.getUsersByEmail(email);
      
      if (users.length === 0) {
        // Don't reveal that the email doesn't exist (security best practice)
        return res.status(200).json({ 
          message: "If the email exists in our system, a password reset link has been sent." 
        });
      }
      
      // Generate reset token
      const token = generateToken();
      const expiry = new Date(Date.now() + PASSWORD_RESET_EXPIRY);
      
      // Update the user with the reset token
      await storage.updateUser(users[0].id, {
        resetToken: token,
        resetTokenExpiry: expiry
      });
      
      // In a real application, send an email with the reset link
      // For demo purposes, just log the token
      console.log(`Password reset token for ${email}: ${token}`);
      
      // Create activity record for password reset request
      await storage.createActivity({
        userId: users[0].id,
        action: "password reset requested",
        details: "Password reset requested",
        entityType: "user",
        entityId: users[0].id,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req)
      });
      
      res.status(200).json({ 
        message: "If the email exists in our system, a password reset link has been sent." 
      });
    } catch (error) {
      next(error);
    }
  });
  
  // Verify token and reset password
  app.post("/api/reset-password", async (req, res, next) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({ message: "Token and new password are required" });
      }
      
      // Validate password
      if (newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters long" });
      }
      
      // Find user by token
      const users = await storage.getUsersByResetToken(token);
      
      if (users.length === 0) {
        return res.status(400).json({ message: "Invalid or expired token" });
      }
      
      const user = users[0];
      
      // Check if token is expired
      if (user.resetTokenExpiry && new Date(user.resetTokenExpiry) < new Date()) {
        return res.status(400).json({ message: "Token has expired" });
      }
      
      // Hash new password
      const hashedPassword = await hashPassword(newPassword);
      
      // Update user with new password and clear token
      await storage.updateUser(user.id, {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null
      });
      
      // Create activity record for password reset
      await storage.createActivity({
        userId: user.id,
        action: "password reset",
        details: "Password was reset",
        entityType: "user",
        entityId: user.id,
        ipAddress: getIpAddress(req),
        userAgent: getUserAgent(req)
      });
      
      res.status(200).json({ message: "Password has been reset successfully" });
    } catch (error) {
      next(error);
    }
  });
}
