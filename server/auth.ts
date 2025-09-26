import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser, InsertSession } from "@shared/schema";
import { z } from "zod";
import { sendEmail } from './email.js';
import { db } from './db';
import { userOrganizations, companies } from '@shared/schema';
import { eq } from 'drizzle-orm';

declare global {
  namespace Express {
    interface User extends SelectUser {}
    interface Session {
      currentOrgId?: number;
      userOrgs?: Array<{ id: number; name: string; role: string }>;
    }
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

function generateSecurePassword(length: number = 12): string {
  // Generate a secure password with uppercase, lowercase, numbers, and symbols
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*';
  const allChars = uppercase + lowercase + numbers + symbols;
  
  let password = '';
  
  // Ensure at least one character from each category
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];
  
  // Fill remaining length with random characters
  for (let i = 4; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  // Shuffle the password to randomize character positions
  return password.split('').sort(() => Math.random() - 0.5).join('');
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

// Helper functions for multi-organization support
async function getUserOrganizations(userId: number) {
  try {
    const result = await db
      .select({
        id: companies.id,
        name: companies.name,
        role: userOrganizations.role,
        uniqueId: companies.uniqueId
      })
      .from(userOrganizations)
      .innerJoin(companies, eq(userOrganizations.companyId, companies.id))
      .where(eq(userOrganizations.userId, userId));
    
    return result;
  } catch (error) {
    console.error("Error fetching user organizations:", error);
    return [];
  }
}

async function setUserCurrentOrganization(req: Request, orgId: number, userId: number): Promise<boolean> {
  try {
    // Verify user has access to this organization
    const userOrgs = await getUserOrganizations(userId);
    const hasAccess = userOrgs.some(org => org.id === orgId);
    
    if (!hasAccess) {
      return false;
    }
    
    // Update session with current org
    req.session.currentOrgId = orgId;
    req.session.userOrgs = userOrgs;
    
    // Update user's last org in database
    await storage.updateUser(userId, { lastOrgId: orgId });
    
    return true;
  } catch (error) {
    console.error("Error setting current organization:", error);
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
        // Support both username and email authentication
        let user;
        
        // Check if the identifier is an email address
        const isEmail = username.includes('@');
        
        if (isEmail) {
          // Look up by email
          const usersByEmail = await storage.getUsersByEmail(username);
          user = usersByEmail.length > 0 ? usersByEmail[0] : null;
        } else {
          // Look up by username
          user = await storage.getUserByUsername(username);
        }
        
        if (!user || !(await comparePasswords(password, user.password))) {
          return done(null, false, { message: "Invalid credentials" });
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

  // Organization-aware session middleware
  const orgSessionMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    if (req.isAuthenticated() && req.user) {
      try {
        // Load user's organizations if not already in session
        if (!req.session.userOrgs) {
          const userOrgs = await getUserOrganizations(req.user.id);
          req.session.userOrgs = userOrgs;
          
          // Set initial current org if not set
          if (!req.session.currentOrgId && userOrgs.length > 0) {
            // Use lastOrgId if available, otherwise first org
            const targetOrgId = req.user.lastOrgId && userOrgs.some(org => org.id === req.user.lastOrgId)
              ? req.user.lastOrgId
              : userOrgs[0].id;
            
            req.session.currentOrgId = targetOrgId;
            
            // Update user's lastOrgId if changed
            if (req.user.lastOrgId !== targetOrgId) {
              await storage.updateUser(req.user.id, { lastOrgId: targetOrgId });
            }
          }
        }
      } catch (error) {
        console.error("Error loading organization context:", error);
      }
    }
    next();
  };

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
          directors: [{             // Add the registering user as the first director/contact
            name: `${validatedData.firstName} ${validatedData.lastName}`,
            email: validatedData.email,
            position: "Administrator"
          }]
        });

        companyId = newCompany.id;
        
        // We'll create the activity record AFTER creating the user
      }

      // Create the user with the determined company ID
      user = await storage.createUser({
        ...validatedData,
        companyId,
        password: await hashPassword(validatedData.password),
        role: validatedData.token ? validatedData.role : "administrator" // New organization creators are always admins
      });

      // Create user-organization association
      if (companyId) {
        await db.insert(userOrganizations).values({
          userId: user.id,
          companyId: companyId,
          role: validatedData.token ? validatedData.role : "administrator"
        });
      }

      // Create activity record for the company creation if we created a new company
      if (!validatedData.companyId && !validatedData.token && companyId) {
        await storage.createActivity({
          userId: user.id,
          action: "created",
          details: `New organization created: ${validatedData.firstName}'s Organization`,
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
  
  // Apply organization-aware session middleware
  app.use(orgSessionMiddleware);

  // Organization management endpoints
  app.get("/api/me/orgs", async (req, res, next) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const userOrgs = await getUserOrganizations(req.user.id);
      res.json(userOrgs);
    } catch (error) {
      console.error("Error fetching user organizations:", error);
      next(error);
    }
  });

  app.get("/api/session/org", async (req, res, next) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const currentOrgId = req.session.currentOrgId;
      const userOrgs = req.session.userOrgs || [];
      
      // Find current org details
      const currentOrg = userOrgs.find(org => org.id === currentOrgId);
      
      res.json({
        currentOrgId,
        currentOrg: currentOrg || null,
        availableOrgs: userOrgs
      });
    } catch (error) {
      console.error("Error fetching current organization:", error);
      next(error);
    }
  });

  app.post("/api/session/org", async (req, res, next) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { orgId } = req.body;
      if (!orgId || typeof orgId !== "number") {
        return res.status(400).json({ message: "Invalid organization ID" });
      }

      const success = await setUserCurrentOrganization(req, orgId, req.user.id);
      if (!success) {
        return res.status(403).json({ message: "Access denied to this organization" });
      }

      // Return updated session info
      const currentOrg = req.session.userOrgs?.find(org => org.id === orgId);
      res.json({
        currentOrgId: orgId,
        currentOrg: currentOrg || null,
        message: "Organization switched successfully"
      });
    } catch (error) {
      console.error("Error switching organization:", error);
      next(error);
    }
  });

  // Helper function to get user by username or email
  const getUserByUsernameOrEmail = async (identifier: string) => {
    const isEmail = identifier.includes('@');
    
    if (isEmail) {
      const usersByEmail = await storage.getUsersByEmail(identifier);
      return usersByEmail.length > 0 ? usersByEmail[0] : null;
    } else {
      return await storage.getUserByUsername(identifier);
    }
  };

  // Check for account lockout
  const checkAccountLockout = async (identifier: string) => {
    const user = await getUserByUsernameOrEmail(identifier);
    
    if (!user) return false;
    
    // Check if account is locked
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      return true;
    }
    
    return false;
  };

  // Increment failed login attempts
  const incrementFailedLoginAttempts = async (identifier: string) => {
    const user = await getUserByUsernameOrEmail(identifier);
    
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
      const { username } = req.body; // Can be username or email
      
      // Check if account is locked
      if (username && await checkAccountLockout(username)) {
        return res.status(401).json({ 
          message: "Account is temporarily locked due to too many failed login attempts. Please try again later."
        });
      }
      
      passport.authenticate("local", async (err: any, user: Express.User | false, info: { message?: string }) => {
        if (err) return next(err);
        
        if (!user) {
          // Increment failed login attempts if identifier exists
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
      if (newPassword.length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters long" });
      }
      
      // Check for special character requirement
      const specialCharRegex = /[!@#$%^&*(),.?":{}|<>]/;
      if (!specialCharRegex.test(newPassword)) {
        return res.status(400).json({ message: "New password must contain at least one special character" });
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
      
      // Send email with reset link via SendGrid
      // Determine the correct base URL based on environment
      let baseUrl: string;
      
      // Check if we're in production (deployed) vs development
      if (process.env.NODE_ENV === 'production' || process.env.REPLIT_ENVIRONMENT === 'production') {
        // Production: use the custom domain
        baseUrl = 'https://app.buybill.co';
      } else if (process.env.APP_URL) {
        // Development with custom APP_URL
        baseUrl = process.env.APP_URL;
      } else if (process.env.REPLIT_DOMAINS) {
        // Development on Replit
        baseUrl = `https://${process.env.REPLIT_DOMAINS}`;
      } else {
        // Local development fallback
        baseUrl = 'http://localhost:3000';
      }
      
      const resetLink = `${baseUrl}/reset-password?token=${token}`;
      
      // Debug logging to help identify environment issues
      console.log('Password reset URL generation:');
      console.log('NODE_ENV:', process.env.NODE_ENV);
      console.log('REPLIT_ENVIRONMENT:', process.env.REPLIT_ENVIRONMENT);
      console.log('Generated baseUrl:', baseUrl);
      console.log('Generated resetLink:', resetLink);
      
      try {
        
        await sendEmail({
          to: email,
          subject: "Reset Your Buybill Password",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background-color: #F6F9FC; padding: 20px; border-bottom: 3px solid #5469D4;">
                <h1 style="color: #2E3748; margin: 0;">Buybill</h1>
              </div>
              <div style="padding: 20px; background-color: #ffffff;">
                <h2 style="color: #2E3748;">Password Reset Request</h2>
                <p>Hello,</p>
                <p>We received a request to reset your password for your Buybill account. If you didn't make this request, you can safely ignore this email.</p>
                
                <div style="margin: 30px 0; text-align: center;">
                  <a href="${resetLink}" style="background-color: #5469D4; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block; font-weight: bold;">Reset Password</a>
                </div>
                
                <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
                <p style="word-break: break-all; color: #5469D4;">${resetLink}</p>
                
                <p>This link will expire in 24 hours.</p>
              </div>
              <div style="padding: 20px; background-color: #F6F9FC; color: #6B7280; font-size: 12px; text-align: center;">
                <p>This is an automated message from Buybill. Please do not reply to this email.</p>
              </div>
            </div>
          `,
          text: `
            Hello,
            
            We received a request to reset your password for your Buybill account. If you didn't make this request, you can safely ignore this email.
            
            To reset your password, please visit this link:
            ${resetLink}
            
            This link will expire in 24 hours.
            
            This is an automated message from Buybill. Please do not reply to this email.
          `
        });
        
        console.log(`Password reset email sent to ${email}`);
      } catch (error) {
        console.error(`Failed to send password reset email to ${email}:`, error);
        // Continue execution even if email fails - don't expose to user that the account exists
      }
      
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

// Export helper functions
export { hashPassword, comparePasswords, generateToken, generateSecurePassword };
