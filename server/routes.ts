import type { Express, Request, Response } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage, generateUniqueId } from "./storage";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { setupAuth, hashPassword, generateSecurePassword } from "./auth";
import { z } from "zod";
import { randomBytes } from "crypto";
import { sendInvitationEmail, sendUserCredentialsEmail } from "./email";

// Generate secure public access token
function generatePublicAccessToken(): string {
  return randomBytes(32).toString('hex');
}

// Generate URL-friendly slug from document name
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')  // Replace non-alphanumeric with dashes
    .replace(/^-+|-+$/g, '')      // Remove leading/trailing dashes
    .substring(0, 100);            // Limit length
}

// Generate unique slug for a company's document
async function generateUniqueSlug(companyId: number, name: string): Promise<string> {
  const baseSlug = generateSlug(name);
  let slug = baseSlug;
  let counter = 1;
  
  // Check if slug exists and increment until we find a unique one
  while (true) {
    const [existing] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.companyId, companyId), eq(documents.publicSlug, slug)));
    
    if (!existing) {
      return slug;
    }
    
    // Add counter suffix
    slug = `${baseSlug}-${counter}`;
    counter++;
    
    // Safety limit
    if (counter > 100) {
      // Fallback to random suffix
      slug = `${baseSlug}-${randomBytes(4).toString('hex')}`;
      break;
    }
  }
  
  return slug;
}
import multer from "multer";
import path from "path";
import fs from "fs";
import { type Company } from "@shared/schema";

// Extend Express Request type to include company info
declare global {
  namespace Express {
    interface Request {
      companyInfo?: Company;
    }
  }
}
import { generateDocumentPdf, archiveDocument, generateContractPdf, generateContractDocx } from "./pdf-generator";
import { generateAIResponse, getChatHistory, deleteMessage } from './ai-service';
import { analyzeContract, analyzeContractFile, ContractAnalysisProvider } from './contract-analysis-service';
import { fetchCompanyDetails, getSicCodesWithDescriptions, updateCompanySicCodes } from './companies-house-service';
import { registerStripeRoutes } from './stripe-routes';
import { registerNotificationRoutes } from './notification-routes';
import { db } from "./db";
import { aiChatUsage } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";
import { 
  insertCompanySchema, 
  insertDocumentSchema, 
  insertVendorSchema,
  insertActivitySchema,
  insertUserSchema,
  insertInsuranceSchema,
  insertCertificationSchema,
  insertContractSchema,
  insertContractAnalysisSchema,
  insertBusinessDocumentSchema,
  insertCompanyImageSchema,
  insertCustomerConnectionSchema,
  insertRiskSchema,
  insertUserOrganizationSchema,
  User,
  BusinessDocument,
  CompanyImage,
  CustomerConnection,
  ContractAnalysis,
  Risk,
  UserOrganization,
  users,
  userOrganizations,
  companies,
  documents
} from "@shared/schema";

/**
 * Helper function to check if a user is a director of a company
 * Directors are identified by matching the user's email with the emails in the company's directors array
 */
async function isUserDirector(userId: number, companyId: number): Promise<boolean> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return false;
  
  const [company] = await db.select().from(companies).where(eq(companies.id, companyId));
  if (!company || !company.directors) return false;
  
  // Check if user's email matches any director's email in the company
  const directors = Array.isArray(company.directors) ? company.directors : [];
  const userEmail = user.email.toLowerCase();
  
  return directors.some((director: any) => 
    director.email && director.email.toLowerCase() === userEmail
  );
}

/**
 * Helper function to safely convert a string to a Date object
 * @param dateString The date string to convert
 * @param fieldName Name of the field for error reporting
 * @param res Express Response object for returning errors
 * @returns The Date object or null if conversion failed and response was sent
 */
function safelyConvertToDate(dateString: string, fieldName: string, res: Response): Date | null {
  try {
    if (!dateString) return null;
    
    const date = new Date(dateString);
    // Validate that it's a valid date
    if (isNaN(date.getTime())) {
      console.error(`Invalid ${fieldName} format:`, dateString);
      res.status(400).json({ message: `Invalid ${fieldName} format` });
      return null;
    }
    
    console.log(`Converted ${fieldName}:`, date);
    return date;
  } catch (error) {
    console.error(`Error parsing ${fieldName}:`, error);
    res.status(400).json({ message: `Error parsing ${fieldName}` });
    return null;
  }
}

// Configure multer storage for file uploads
const storage_config = multer.diskStorage({
  destination: function (req, file, cb) {
    // Determine the base destination folder based on the endpoint
    let baseDestination = 'uploads/';
    let subfolder = '';
    
    if (req.path.includes('certifications')) {
      baseDestination += 'certifications/';
    } else if (req.path.includes('insurances')) {
      baseDestination += 'insurances/';
    } else if (req.path.includes('contracts')) {
      baseDestination += 'contracts/';
    } else if (req.path.includes('documents')) {
      baseDestination += 'documents/';
    } else if (req.path.includes('company-images')) {
      baseDestination += 'company-images/';
      
      // For image uploads, create a company-specific subfolder if available
      if (req.companyInfo && req.companyInfo.uniqueId) {
        subfolder = req.companyInfo.uniqueId + '/';
        console.log(`Using company subfolder from pre-processed info: ${subfolder}`);
      } else {
        console.log('Company info not found in request, using default image storage path');
      }
    } else {
      baseDestination += 'general/';
    }
    
    // Combine base destination with company subfolder
    const destination = baseDestination + subfolder;
    
    // Create directory if it doesn't exist
    fs.mkdirSync(destination, { recursive: true });
    console.log(`Saving file to directory: ${destination}`);
    cb(null, destination);
  },
  filename: function (req, file, cb) {
    // Clean the original filename to remove spaces and special characters
    const originalName = path.parse(file.originalname).name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .substring(0, 40); // Limit length
    
    // Generate a unique filename with timestamp, cleaned original name and extension
    const timestamp = Date.now();
    const uniqueSuffix = timestamp + '-' + Math.round(Math.random() * 1E6);
    const ext = path.extname(file.originalname).toLowerCase();
    const fileName = `${originalName}-${uniqueSuffix}${ext}`;
    
    console.log(`Generated filename: ${fileName}`);
    cb(null, fileName);
  }
});

// Create multer middleware for handling multipart/form-data
const uploadMiddleware = multer({
  storage: storage_config,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limit file size to 10MB
  },
  fileFilter: function (req, file, cb) {
    // Accept PDF, DOC, and DOCX files for certifications, insurances, and contracts
    if (req.path.includes('certifications') || req.path.includes('insurances') || req.path.includes('contracts')) {
      const allowedMimeTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ];
      if (allowedMimeTypes.includes(file.mimetype)) {
        return cb(null, true);
      }
      return cb(new Error('Only PDF, DOC, and DOCX files are allowed for contracts, certifications, and insurances'));
    }
    // Accept only image files for company images
    if (req.path.includes('company-images')) {
      if (file.mimetype.startsWith('image/')) {
        return cb(null, true);
      }
      return cb(new Error('Only image files are allowed for company images'));
    }
    // Accept more file types for other uploads
    cb(null, true);
  }
});

// Middleware to check user authentication
function isAuthenticated(req: Request, res: Response, next: Function) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
}

// Middleware to check user is an administrator
function isAdmin(req: Request, res: Response, next: Function) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  
  // Check if user is the master admin (id 1) or has administrator role
  if (req.user && (req.user.id === 1 || req.user.role === 'administrator')) {
    return next();
  }
  
  return res.status(403).json({ message: "Forbidden: Admin access required" });
}

// Middleware to check if user has at least user privileges (admin or user)
function isUser(req: Request, res: Response, next: Function) {
  if (req.isAuthenticated() && (req.user.role === "administrator" || req.user.role === "user")) {
    return next();
  }
  res.status(403).json({ message: "Forbidden: User access required" });
}

// Organization-aware middleware to check if user has access to current organization
function hasOrgAccess(req: Request, res: Response, next: Function) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  
  if (!req.session.currentOrgId) {
    return res.status(400).json({ message: "No organization selected" });
  }
  
  const userOrgs = req.session.userOrgs || [];
  const hasAccess = userOrgs.some(org => org.id === req.session.currentOrgId);
  
  if (!hasAccess) {
    return res.status(403).json({ message: "Access denied to this organization" });
  }
  
  return next();
}

// Combined middleware for organization-aware authentication and user-level access
function isOrgUser(req: Request, res: Response, next: Function) {
  isAuthenticated(req, res, () => {
    hasOrgAccess(req, res, () => {
      // Check if user has user or administrator role in current organization
      const userOrgs = req.session.userOrgs || [];
      const currentOrgId = req.session.currentOrgId;
      const currentOrgRole = userOrgs.find(org => org.id === currentOrgId)?.role;
      
      if (currentOrgRole === 'administrator' || currentOrgRole === 'user') {
        return next();
      }
      
      return res.status(403).json({ message: "Forbidden: User access required for this organization" });
    });
  });
}

// Optional organization middleware: allows requests with no org selected, enforces access when org is present
function isOptionalOrgUser(req: Request, res: Response, next: Function) {
  isAuthenticated(req, res, () => {
    const currentOrgId = getCurrentOrgId(req);
    
    // If no org selected, allow the request to proceed
    if (!currentOrgId) {
      return next();
    }
    
    // If org is selected, enforce org access and role checks
    hasOrgAccess(req, res, () => {
      const userOrgs = req.session.userOrgs || [];
      const currentOrgRole = userOrgs.find(org => org.id === currentOrgId)?.role;
      
      if (currentOrgRole === 'administrator' || currentOrgRole === 'user') {
        return next();
      }
      
      return res.status(403).json({ message: "Forbidden: User access required for this organization" });
    });
  });
}

// Combined middleware for organization-aware authentication and admin-level access
function isOrgAdmin(req: Request, res: Response, next: Function) {
  isAuthenticated(req, res, () => {
    hasOrgAccess(req, res, () => {
      // Check if user is the master admin (id 1) or has administrator role in current org
      if (req.user && req.user.id === 1) {
        return next(); // Master admin has access to all orgs
      }
      
      const userOrgs = req.session.userOrgs || [];
      const currentOrgId = req.session.currentOrgId;
      const currentOrgRole = userOrgs.find(org => org.id === currentOrgId)?.role;
      
      if (currentOrgRole === 'administrator') {
        return next();
      }
      
      return res.status(403).json({ message: "Forbidden: Admin access required for this organization" });
    });
  });
}

// Helper function to get current organization ID from session
function getCurrentOrgId(req: Request): number | null {
  return req.session.currentOrgId || null;
}

/**
 * Increment the monthly AI usage counter for a company
 * This is used for billing purposes to track usage of document generation API
 */
async function incrementAiUsageCounter(companyId: number) {
  try {
    console.log("=== INCREMENTING AI USAGE COUNTER FOR DOCUMENT GENERATION ===");
    console.log("Company ID:", companyId);
    
    // Get the current date
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // JavaScript months are 0-indexed
    
    console.log(`Current period: ${currentYear}-${currentMonth}`);
    
    // Check if there's an existing record for this company/month/year
    const [existingRecord] = await db
      .select()
      .from(aiChatUsage)
      .where(
        and(
          eq(aiChatUsage.companyId, companyId),
          eq(aiChatUsage.year, currentYear),
          eq(aiChatUsage.month, currentMonth)
        )
      );
    
    if (existingRecord) {
      // Update the existing record
      console.log(`Found existing record with ID ${existingRecord.id}, count: ${existingRecord.requestCount}`);
      
      await db
        .update(aiChatUsage)
        .set({ 
          requestCount: existingRecord.requestCount + 1,
          lastUpdated: now
        })
        .where(eq(aiChatUsage.id, existingRecord.id));
      
      console.log(`Updated usage counter to ${existingRecord.requestCount + 1}`);
    } else {
      // Create a new record
      console.log("No existing record found, creating new one");
      
      await db
        .insert(aiChatUsage)
        .values({
          companyId,
          year: currentYear,
          month: currentMonth,
          requestCount: 1,
          lastUpdated: now
        });
      
      console.log("Created new usage record with count 1");
    }
  } catch (error) {
    console.error("Error incrementing AI usage counter:", error);
    // Don't throw the error - we don't want to fail the whole operation if tracking fails
  }
}

// Import carbon emissions routes
import { setupCarbonEmissionsRoutes } from './routes/carbon-emissions-routes';

export async function registerRoutes(app: Express): Promise<Server> {
  // Set up authentication routes
  setupAuth(app);
  
  // Set up Stripe routes
  registerStripeRoutes(app);
  
  // Set up Notification routes
  registerNotificationRoutes(app);
  
  // Dev mode upload endpoint (fallback for when sidecar isn't available)
  app.put("/api/storage/dev-upload/:token", async (req, res) => {
    try {
      const { token } = req.params;
      
      if (!global.devUploadTokens || !global.devUploadTokens.has(token)) {
        return res.status(400).json({ message: "Invalid upload token" });
      }
      
      const metadata = global.devUploadTokens.get(token);
      const fs = await import('fs');
      const path = await import('path');
      
      // Create upload directory structure
      const uploadDir = path.join(process.cwd(), 'uploads', metadata.category);
      fs.mkdirSync(uploadDir, { recursive: true });
      
      // Generate unique filename
      const timestamp = Date.now();
      const uniqueSuffix = timestamp + '-' + Math.round(Math.random() * 1E6);
      const finalFilename = `${metadata.filename.split('.').slice(0, -1).join('.')}-${uniqueSuffix}.${metadata.filename.split('.').pop()}`;
      const filePath = path.join(uploadDir, finalFilename);
      
      // Write the file
      const chunks: any[] = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const buffer = Buffer.concat(chunks);
        fs.writeFileSync(filePath, buffer);
        
        console.log(`✅ DEV MODE: Saved file to ${filePath}`);
        console.log(`   File will auto-migrate to App Storage when accessed in production`);
        
        // Clean up token
        global.devUploadTokens.delete(token);
        
        res.status(200).send('OK');
      });
    } catch (error) {
      console.error("Error in dev upload:", error);
      res.status(500).json({ message: "Upload failed" });
    }
  });
  
  // App Storage upload endpoints
  app.post("/api/storage/upload-url", isOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      const { filename, category, contentType } = req.body;
      
      if (!filename || !category) {
        return res.status(400).json({ message: "Filename and category are required" });
      }

      const objectStorageService = new ObjectStorageService();
      
      try {
        const { uploadURL, objectPath } = await objectStorageService.getCompanyFileUploadURL({
          companyId: currentOrgId,
          category,
          filename,
          contentType,
        });
        res.json({ uploadURL, objectPath });
      } catch (storageError: any) {
        // In development mode, fall back to local file upload
        if (storageError.name === 'SidecarAuthError' && process.env.NODE_ENV !== 'production') {
          const crypto = await import('crypto');
          const uploadToken = crypto.randomBytes(32).toString('hex');
          const cleanFilename = filename.replace(/[^a-z0-9._-]/gi, '-');
          const uuid = crypto.randomUUID();
          const objectPath = `/objects/companies/${currentOrgId}/${category}/${uuid}/${cleanFilename}`;
          
          // Store upload metadata temporarily (in memory is fine for dev)
          if (!global.devUploadTokens) {
            global.devUploadTokens = new Map();
          }
          global.devUploadTokens.set(uploadToken, {
            companyId: currentOrgId,
            category,
            filename: cleanFilename,
            uuid,
            objectPath,
            contentType: contentType || 'application/octet-stream',
            createdAt: Date.now(),
          });
          
          console.log(`⚠️  DEV MODE: Using local file upload fallback for ${filename}`);
          res.json({
            uploadURL: `/api/storage/dev-upload/${uploadToken}`,
            objectPath,
          });
        } else {
          console.error("App Storage error:", storageError.name, storageError.message);
          throw storageError;
        }
      }
    } catch (error: any) {
      console.error("Error generating upload URL:", error.name, error.message);
      res.status(500).json({ message: "Failed to generate upload URL" });
    }
  });
  
  // ISO 14001 Context generation routes
  app.post("/api/generate-iso-context", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { companyData, certifications, insurances, contracts } = req.body;

      if (!companyData) {
        return res.status(400).json({ message: "Company data is required" });
      }

      // Get current organization ID for usage tracking
      const companyId = getCurrentOrgId(req);
      if (!companyId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Check if organization has reached their AI usage limit (unless they have Boost subscription)
      const company = await storage.getCompany(companyId);
      if (company && !company.stripeSubscriptionId) {
        const totalUsageResult = await db
          .select({
            totalCount: sql<number>`COALESCE(SUM(${aiChatUsage.requestCount}), 0)`
          })
          .from(aiChatUsage)
          .where(eq(aiChatUsage.companyId, companyId));
        
        const totalUsage = totalUsageResult[0]?.totalCount || 0;
        const freeLimit = 10;
        
        if (totalUsage >= freeLimit) {
          return res.status(403).json({ 
            message: "You have used all 10 free AI interactions. Please upgrade to Boost for unlimited AI access.",
            limitReached: true,
            upgradeUrl: "/upgrade"
          });
        }
      }

      // Use xAI to generate ISO 14001 compliant organizational context
      const prompt = `You are an ISO 14001:2015 expert consultant. Generate a comprehensive organizational context section that fully complies with ISO 14001:2015 requirements for clause 4.1 (Understanding the organization and its context) and clause 4.2 (Understanding the needs and expectations of interested parties).

Company Information:
- Name: ${companyData.name}
- Type: ${companyData.organizationType}
- Industry: ${companyData.industry}
- Description: ${companyData.description}
- Location: ${companyData.address}, ${companyData.city}, ${companyData.country}
- Website: ${companyData.website}
- Phone: ${companyData.phone}
${companyData.companyNumber ? `- Company Number: ${companyData.companyNumber}` : ''}

Current Certifications: ${certifications?.map((cert: any) => `${cert.type} (${cert.status})`).join(', ') || 'None listed'}
Insurance Coverage: ${insurances?.map((ins: any) => `${ins.type}`).join(', ') || 'None listed'}
Active Contracts: ${contracts?.length || 0} contracts

Generate a professional organizational context that addresses:
1. External and internal issues relevant to the organization's purpose and strategic direction
2. Compliance obligations (legal and other requirements)
3. Interested parties and their relevant requirements
4. Scope of the environmental management system

Note: Do NOT include Environmental Aspects/Impacts or Risk/Opportunity sections as these are covered in dedicated sections elsewhere in the sustainability management system.

The output should be written in formal business language, be comprehensive yet concise, and directly applicable to an ISO 14001:2015 environmental management system. Structure it with clear sections and bullet points where appropriate.

IMPORTANT: Format the output as HTML with proper formatting:
- Use <h3> tags for main section headings
- Use <h4> tags for subsection headings  
- Use <ul> and <li> tags for bullet points
- Use <p> tags for paragraphs
- Use <strong> tags for emphasis where appropriate
- Ensure proper HTML structure for rich text display`;

      // Import the xAI OpenAI client
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({ 
        baseURL: "https://api.x.ai/v1", 
        apiKey: process.env.XAI_API_KEY 
      });

      const response = await openai.chat.completions.create({
        model: "grok-2-1212",
        messages: [
          {
            role: "system",
            content: "You are an expert ISO 14001:2015 consultant specializing in environmental management systems. Generate comprehensive, compliant organizational context content."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 2000,
        temperature: 0.7
      });

      const generatedContext = response.choices[0].message.content;

      // Increment AI usage counter for ISO context generation
      if (companyId) {
        await incrementAiUsageCounter(companyId);
      }

      res.json({ 
        context: generatedContext,
        generated_at: new Date().toISOString()
      });

    } catch (error) {
      console.error('Error generating ISO context:', error);
      res.status(500).json({ 
        message: "Failed to generate ISO 14001 context",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/save-iso-context", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { companyId, context } = req.body;

      if (!companyId || !context) {
        return res.status(400).json({ message: "Company ID and context are required" });
      }

      // Store the organizational context in the dedicated field
      const updatedCompany = await storage.updateCompany(companyId, {
        organizationalContext: context
      });

      res.json({ 
        success: true,
        message: "ISO 14001 context saved successfully"
      });

    } catch (error) {
      console.error('Error saving ISO context:', error);
      res.status(500).json({ 
        message: "Failed to save ISO 14001 context",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // AI Usage tracking endpoint
  app.get("/api/ai-usage", isOrgUser, async (req, res) => {
    try {
      const companyId = getCurrentOrgId(req);
      if (!companyId) {
        return res.status(400).json({ message: "Company not found" });
      }

      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;

      // Get current month usage
      const currentUsage = await storage.getAiUsage(companyId, currentYear, currentMonth);
      
      // Get total lifetime usage
      const totalUsageResult = await db
        .select({
          totalCount: sql<number>`COALESCE(SUM(${aiChatUsage.requestCount}), 0)`
        })
        .from(aiChatUsage)
        .where(eq(aiChatUsage.companyId, companyId));

      const totalUsage = totalUsageResult[0]?.totalCount || 0;
      
      // Get company info to check subscription status
      const company = await storage.getCompany(companyId);
      const hasSubscription = !!company?.stripeSubscriptionId;
      
      const freeLimit = 10;
      const usedCount = currentUsage?.requestCount || 0;
      const remainingCount = hasSubscription ? "unlimited" : Math.max(0, freeLimit - totalUsage);

      console.log(`AI Usage Debug - Company: ${companyId}, Subscription: ${company?.stripeSubscriptionId}, HasSubscription: ${hasSubscription}`);

      res.json({
        currentMonth: {
          count: usedCount,
          year: currentYear,
          month: currentMonth
        },
        totalUsage: totalUsage,
        freeLimit: freeLimit,
        hasSubscription: hasSubscription,
        remaining: remainingCount,
        isLimitReached: !hasSubscription && totalUsage >= freeLimit,
        isPremium: hasSubscription
      });

    } catch (error) {
      console.error('Error getting AI usage:', error);
      res.status(500).json({ 
        message: "Failed to get AI usage",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Setup carbon emissions routes
  setupCarbonEmissionsRoutes(app, db);
  
  // Secure file access endpoint - removed unsecured static file serving
  // Files are now served through /api/documents/view/:id with proper authentication
  
  // Public document view route - token-based access (no authentication required)
  app.get("/api/public-documents/:token", async (req, res) => {
    try {
      const token = req.params.token;
      
      // Find document by public access token - use database directly for better performance
      const [document] = await db.select().from(documents).where(eq(documents.publicAccessToken, token));
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Verify document is actually public
      if (!document.isPublic || !document.publicAccessToken) {
        return res.status(403).json({ message: "This document is not publicly accessible" });
      }
      
      // Use the file path from the database
      let filePath = document.filePath;
      
      if (!filePath) {
        return res.status(400).json({ message: "Document has no file path" });
      }

      const objectStorageService = new ObjectStorageService();

      // Check if this is an App Storage path
      if (filePath.startsWith('/objects/')) {
        // Serve from App Storage with public visibility
        const objectFile = await objectStorageService.getFileByPath(filePath);
        if (!objectFile) {
          return res.status(404).json({ message: "Document file not found in App Storage" });
        }
        
        console.log(`Public document accessed from App Storage: ${document.name} (ID: ${document.id})`);
        return objectStorageService.downloadObject(objectFile, res);
      }

      // Legacy local filesystem path - migrate to App Storage
      console.log(`Migrating public document to App Storage: ${filePath}`);
      
      try {
        const newObjectPath = await objectStorageService.migrateLocalFileToAppStorage({
          localPath: filePath,
          companyId: document.companyId,
          category: 'documents',
          filename: path.basename(filePath),
          owner: document.uploadedBy.toString(),
          visibility: 'public',
        });

        // Update database with new path
        await storage.updateDocument(document.id, { filePath: newObjectPath });
        console.log(`Updated public document ${document.id} path to: ${newObjectPath}`);

        // Serve the migrated file
        const objectFile = await objectStorageService.getFileByPath(newObjectPath);
        if (!objectFile) {
          return res.status(500).json({ message: "Migration succeeded but file not found" });
        }
        
        console.log(`Public document accessed: ${document.name} (ID: ${document.id}) via token`);
        return objectStorageService.downloadObject(objectFile, res);
      } catch (migrationError) {
        console.error("Migration failed, falling back to local filesystem:", migrationError);
        
        // Fallback to local filesystem if migration fails
        let localPath = filePath.startsWith('/') ? filePath.substring(1) : filePath;
        const normalizedPath = path.normalize(localPath);
        
        if (normalizedPath.includes('..')) {
          return res.status(403).json({ message: "Invalid file path" });
        }
        
        const fullPath = path.join(process.cwd(), normalizedPath);
        
        if (!fs.existsSync(fullPath)) {
          return res.status(404).json({ message: "Document file not found" });
        }
        
        const stats = fs.statSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        
        let contentType = 'application/octet-stream';
        if (ext === '.pdf') contentType = 'application/pdf';
        else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
        else if (ext === '.png') contentType = 'image/png';
        
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', stats.size);
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(fullPath)}"`);
        
        console.log(`Public document accessed: ${document.name} (ID: ${document.id}) via token (fallback)`);
        
        const fileStream = fs.createReadStream(fullPath);
        fileStream.pipe(res);
      }
    } catch (error) {
      console.error("Error viewing public document:", error);
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });
  
  // Friendly URL redirect endpoint for public documents
  // Maps /companies/:uniqueId/documents/:slug to secure token-based URL
  app.get("/companies/:uniqueId/documents/:slug", async (req, res) => {
    try {
      const { uniqueId, slug } = req.params;
      
      // Find company by unique ID
      const [company] = await db.select().from(companies).where(eq(companies.uniqueId, uniqueId));
      
      if (!company) {
        return res.status(404).json({ message: "Page not found" });
      }
      
      // Find public document by companyId + publicSlug
      const [document] = await db
        .select()
        .from(documents)
        .where(
          and(
            eq(documents.companyId, company.id),
            eq(documents.publicSlug, slug),
            eq(documents.isPublic, true)
          )
        );
      
      // Return 404 for any miss - don't distinguish between private and missing
      if (!document || !document.publicAccessToken) {
        return res.status(404).json({ message: "Page not found" });
      }
      
      // Redirect to secure token-based URL
      const tokenUrl = `/api/public-documents/${document.publicAccessToken}`;
      console.log(`Redirecting friendly URL to token URL: ${req.path} -> ${tokenUrl}`);
      
      return res.redirect(302, tokenUrl);
    } catch (error) {
      console.error("Error in friendly URL redirect:", error);
      return res.status(404).json({ message: "Page not found" });
    }
  });
  
  // Secure document view route - ID-based access with organization validation
  // Note: For public document sharing, use the token-based /api/public-documents/:token endpoint
  // to prevent enumeration attacks. This endpoint is strictly for authenticated organization members.
  app.get("/api/documents/:id/view", isOrgUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const currentOrgId = getCurrentOrgId(req);
      
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      // Load document from database and verify organization access
      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Verify document belongs to current organization
      if (document.companyId !== currentOrgId) {
        return res.status(403).json({ message: "Forbidden: Document access denied" });
      }
      
      // Use the file path from the database, not client input
      let filePath = document.filePath;
      
      if (!filePath) {
        return res.status(400).json({ message: "Document has no file path" });
      }

      const objectStorageService = new ObjectStorageService();

      // Check if this is an App Storage path
      if (filePath.startsWith('/objects/')) {
        // Serve from App Storage
        const objectFile = await objectStorageService.getFileByPath(filePath);
        if (!objectFile) {
          return res.status(404).json({ message: "Document file not found in App Storage" });
        }
        
        return objectStorageService.downloadObject(objectFile, res);
      }

      // Legacy local filesystem path - migrate to App Storage
      console.log(`Migrating legacy document to App Storage: ${filePath}`);
      
      try {
        const newObjectPath = await objectStorageService.migrateLocalFileToAppStorage({
          localPath: filePath,
          companyId: currentOrgId,
          category: 'documents',
          filename: path.basename(filePath),
          owner: document.uploadedBy.toString(),
          visibility: document.isPublic ? 'public' : 'private',
        });

        // Update database with new path
        await storage.updateDocument(documentId, { filePath: newObjectPath });
        console.log(`Updated document ${documentId} path to: ${newObjectPath}`);

        // Serve the migrated file
        const objectFile = await objectStorageService.getFileByPath(newObjectPath);
        if (!objectFile) {
          return res.status(500).json({ message: "Migration succeeded but file not found" });
        }
        
        return objectStorageService.downloadObject(objectFile, res);
      } catch (migrationError) {
        console.error("Migration failed, falling back to local filesystem:", migrationError);
        
        // Fallback to local filesystem if migration fails
        let localPath = filePath.startsWith('/') ? filePath.substring(1) : filePath;
        const normalizedPath = path.normalize(localPath);
        
        if (normalizedPath.includes('..')) {
          return res.status(403).json({ message: "Invalid file path" });
        }
        
        const fullPath = path.join(process.cwd(), normalizedPath);
        
        if (!fs.existsSync(fullPath)) {
          return res.status(404).json({ message: "Document file not found" });
        }
        
        const stats = fs.statSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        
        let contentType = 'application/octet-stream';
        if (ext === '.pdf') contentType = 'application/pdf';
        else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
        else if (ext === '.png') contentType = 'image/png';
        
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Length', stats.size);
        res.setHeader('Content-Disposition', `inline; filename="${path.basename(fullPath)}"`);
        
        const fileStream = fs.createReadStream(fullPath);
        fileStream.pipe(res);
      }
    } catch (error) {
      console.error("Error viewing document:", error);
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });
  
  // Document download route
  app.get("/api/documents/download", async (req, res) => {
    try {
      const filePath = req.query.path as string;
      
      if (!filePath) {
        return res.status(400).json({ message: "No file path provided" });
      }
      
      console.log("Requested document download path:", filePath);
      
      // Security check to prevent directory traversal
      const normalizedPath = path.normalize(filePath);
      console.log("Normalized download path:", normalizedPath);
      
      if (normalizedPath.includes('..')) {
        console.error("Security violation attempt - directory traversal detected");
        return res.status(403).json({ message: "Invalid file path - directory traversal attempt" });
      }
      
      // Try multiple paths to find the file
      // Starting with the path as provided
      const pathsToTry = [];
      
      // First path to try - use the normalized path as is
      pathsToTry.push(normalizedPath);
      
      // Second path - if it doesn't start with uploads/, add it
      if (!normalizedPath.startsWith('uploads/')) {
        pathsToTry.push(`uploads/${normalizedPath}`);
      }
      
      // Third path - check specific subdirectories for well-known document types
      const fileName = path.basename(normalizedPath);
      
      // If it might be a contract
      if (normalizedPath.includes('contract') || req.query.type === 'contract') {
        pathsToTry.push(`uploads/contracts/${fileName}`);
      }
      
      // If it might be a certification
      if (normalizedPath.includes('certification') || normalizedPath.includes('certificate') || req.query.type === 'certification') {
        pathsToTry.push(`uploads/certifications/${fileName}`);
      }
      
      // If it might be an insurance document
      if (normalizedPath.includes('insurance') || req.query.type === 'insurance') {
        pathsToTry.push(`uploads/insurances/${fileName}`);
      }
      
      // Log paths we're going to try
      console.log("Trying the following download paths to find the file:", pathsToTry);
      
      // Try each path in order
      let finalPath = null;
      for (const tryPath of pathsToTry) {
        if (fs.existsSync(tryPath)) {
          finalPath = tryPath;
          console.log("Found file for download at path:", finalPath);
          break;
        }
      }
      
      // If no valid path was found
      if (!finalPath) {
        console.error("Download file not found on disk. Tried paths:", pathsToTry);
        return res.status(404).json({ message: "File not found" });
      }
      
      // Get file stats to verify it's accessible
      const stats = fs.statSync(finalPath);
      console.log(`Download file exists: ${stats.isFile()}, size: ${stats.size} bytes`);
      
      if (!stats.isFile()) {
        console.error("Download path exists but is not a file:", finalPath);
        return res.status(400).json({ message: "Path is not a file" });
      }
      
      // Get filename from path (using different variable name to avoid conflict)
      const downloadFileName = path.basename(finalPath);
      
      // Set headers for download
      res.setHeader('Content-Disposition', `attachment; filename="${downloadFileName}"`);
      res.sendFile(path.resolve(finalPath));
    } catch (error) {
      console.error("Error downloading document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });
  
  // Search companies endpoint (accessible without authentication)
  app.get("/api/public/companies/search", async (req, res) => {
    try {
      const { query } = req.query;
      
      // Allow empty queries to return all companies (for carousel display)
      // But convert empty string to a very generic search like 'a' to return most companies
      const searchQuery = (!query || typeof query !== 'string') ? 'a' : query;
      
      // For now, let's fetch all companies and filter in memory to avoid SQL issues
      const allCompanies = await storage.getCompanies();
      
      // Simple filtering based on name containing the query (case insensitive)
      const filteredResults = allCompanies.filter(company => 
        company.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (company.uniqueId && company.uniqueId.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (company.city && company.city.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      
      // Map results to only include public information
      const publicResults = filteredResults.map(company => ({
        id: company.id,
        uniqueId: company.uniqueId,
        name: company.name,
        organizationType: company.organizationType,
        city: company.city,
        country: company.country,
        industry: company.industry,
        logo: company.logo
      }));
      
      console.log(`Found ${publicResults.length} companies matching query: ${searchQuery}`);
      res.json(publicResults);
    } catch (error) {
      console.error("Error searching companies:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Get compliance data for a specific company (public endpoint)
  app.get("/api/public/companies/:companyId/compliance", async (req, res) => {
    try {
      const companyUniqueId = req.params.companyId;
      console.log(`Fetching compliance data for company with uniqueId: ${companyUniqueId}`);
      
      // Get the company by unique ID
      const company = await storage.getCompanyByUniqueId(companyUniqueId);
      if (!company) {
        console.error(`Company not found with uniqueId: ${companyUniqueId}`);
        return res.status(404).json({ message: "Company not found" });
      }
      
      console.log(`Found company: ${company.name} (ID: ${company.id})`);
      
      // Get compliance data
      // 1. Certifications
      const certifications = await storage.getCertificationsByCompany(company.id);
      console.log(`Found ${certifications.length} certifications`);
      
      // 2. Insurances
      const insurances = await storage.getInsurancesByCompany(company.id);
      console.log(`Found ${insurances.length} insurances`);
      
      // 3. Company policies (business documents)
      const businessDocuments = await storage.getBusinessDocumentsByCompany(company.id);
      console.log(`Found ${businessDocuments.length} business documents`);
      
      // Prepare response
      const complianceData = {
        company: {
          id: company.id,
          name: company.name,
          uniqueId: company.uniqueId
        },
        certifications,
        insurances,
        businessDocuments,
        carbonNeutral: company.isCarbonNeutral || false
      };
      
      res.json(complianceData);
    } catch (error) {
      console.error("Error getting company compliance data:", error);
      res.status(500).json({ message: "Error getting company compliance data" });
    }
  });
  
  // Public company profile route (accessible without authentication)
  app.get("/api/public/companies/:uniqueId", async (req, res) => {
    try {
      const uniqueId = req.params.uniqueId;
      const company = await storage.getCompanyByUniqueId(uniqueId);
      
      if (!company) {
        return res.status(404).send("Company not found");
      }
      
      // Return only public information
      const publicInfo = {
        id: company.id,
        uniqueId: company.uniqueId,
        name: company.name,
        organizationType: company.organizationType,
        description: company.description,
        industry: company.industry,
        website: company.website,
        address: company.address,
        city: company.city,
        state: company.state,
        zipCode: company.zipCode,
        country: company.country,
        linkedin: company.linkedin,
        facebook: company.facebook,
        instagram: company.instagram,
        twitter: company.twitter,
        tiktok: company.tiktok,
        logo: company.logo,
        // Social value attributes
        isCarbonNeutral: company.isCarbonNeutral,
        isSmallBusiness: company.isSmallBusiness,
        isFemaleOwned: company.isFemaleOwned,
        isLGBTOwned: company.isLGBTOwned,
        isMinorityOwned: company.isMinorityOwned,
        isVeteranOwned: company.isVeteranOwned,
        isSocialValueBusiness: company.isSocialValueBusiness
      };
      
      res.json(publicInfo);
    } catch (error) {
      console.error("Error fetching public company profile:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Supplier request API endpoint
  app.post("/api/public/supplier-requests", async (req, res) => {
    try {
      const { supplierUniqueId, customerUniqueId, contactName, contactEmail } = req.body;
      
      if (!supplierUniqueId || !customerUniqueId || !contactName || !contactEmail) {
        return res.status(400).send("Missing required fields");
      }
      
      const supplier = await storage.getCompanyByUniqueId(supplierUniqueId);
      const customer = await storage.getCompanyByUniqueId(customerUniqueId);
      
      if (!supplier || !customer) {
        return res.status(404).send("One or both companies not found");
      }
      
      // Create a supplier connection request
      // This would be implemented in storage.ts
      // const request = await storage.createSupplierRequest({
      //   supplierCompanyId: supplier.id,
      //   customerCompanyId: customer.id,
      //   contactName,
      //   contactEmail,
      //   status: "pending",
      //   createdAt: new Date()
      // });
      
      res.status(200).json({ message: "Supplier connection request submitted" });
    } catch (error) {
      console.error("Error creating supplier request:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Company Routes
  app.get("/api/companies", isAuthenticated, async (req, res) => {
    try {
      const companies = await storage.getCompanies();
      res.json(companies);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch companies" });
    }
  });
  
  // Get the current user's company - this route must be before :id route to avoid path conflicts
  app.get("/api/companies/current", isAuthenticated, async (req, res) => {
    try {
      if (!req.user || !req.user.companyId) {
        return res.status(401).json({ message: "Unauthorized: User does not have a company" });
      }
      
      const company = await storage.getCompany(req.user.companyId);
      
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      res.json(company);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch company" });
    }
  });

  // Get user's organizations
  app.get("/api/me/orgs", isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
      }

      // Use optimized single-query join instead of N+1 queries
      const userOrgsWithCompanies = await db
        .select({
          id: companies.id,
          name: companies.name,
          uniqueId: companies.uniqueId,
          role: userOrganizations.role
        })
        .from(userOrganizations)
        .innerJoin(companies, eq(userOrganizations.companyId, companies.id))
        .where(eq(userOrganizations.userId, userId));

      res.json(userOrgsWithCompanies);
    } catch (error) {
      console.error("Error fetching user organizations:", error);
      res.status(500).json({ message: "Failed to fetch organizations" });
    }
  });

  // Create new organization
  app.post("/api/organizations", isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
      }

      // Validate organization data
      const organizationData = insertCompanySchema.pick({
        name: true,
        organizationType: true,
        description: true,
        industry: true,
        website: true
      }).parse(req.body);

      // Wrap in transaction for data consistency
      const result = await db.transaction(async (tx) => {
        // Create the organization
        const [organization] = await tx
          .insert(companies)
          .values({
            ...organizationData,
            uniqueId: await generateUniqueId() // Auto-generate unique ID
          })
          .returning();

        // Create user-organization relationship with admin role
        const [userOrg] = await tx
          .insert(userOrganizations)
          .values({
            userId: userId,
            companyId: organization.id,
            role: "administrator"
          })
          .returning();

        // Log activity
        await storage.createActivity({
          userId: userId,
          action: "created",
          entityType: "company",
          entityId: organization.id.toString(),
          details: `Created new organization: ${organization.name}`,
          companyId: organization.id
        });

        return { organization, userOrg };
      });

      // Update session for immediate org-scoped access
      if (!req.session.userOrgs) {
        req.session.userOrgs = [];
      }
      req.session.userOrgs.push({
        id: result.organization.id,
        name: result.organization.name,
        role: "administrator"
      });
      req.session.currentOrgId = result.organization.id;

      res.status(201).json({
        id: result.organization.id,
        name: result.organization.name,
        uniqueId: result.organization.uniqueId,
        role: "administrator"
      });
    } catch (error) {
      console.error("Error creating organization:", error);
      
      // Handle unique constraint violations
      if (error instanceof Error && error.message.includes('unique')) {
        return res.status(409).json({ message: "Organization with this name already exists" });
      }
      
      res.status(500).json({ message: "Failed to create organization" });
    }
  });

  // Get the current organization's company data (organization-aware)
  app.get("/api/companies/current-org", isOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      const company = await storage.getCompany(currentOrgId);
      
      if (!company) {
        return res.status(404).json({ message: "Organization company not found" });
      }
      
      res.json(company);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch organization company" });
    }
  });
  
  // Get company by ID
  app.get("/api/companies/:id", isAuthenticated, async (req, res) => {
    try {
      const companyId = parseInt(req.params.id);
      const company = await storage.getCompany(companyId);
      
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      res.json(company);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch company" });
    }
  });

  app.post("/api/companies", isAdmin, async (req, res) => {
    try {
      // Ensure company data has a uniqueId in A0000030 format
      const companyData = insertCompanySchema.parse({
        ...req.body,
        uniqueId: await generateUniqueId() // Always generate a new uniqueId in A0000030 format
      });
      
      const company = await storage.createCompany(companyData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "created",
        details: `Created company: ${company.name}`,
        entityType: "company",
        entityId: company.id
      });
      
      res.status(201).json(company);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create company" });
    }
  });
  
  app.put("/api/companies/:id", isOrgAdmin, async (req, res) => {
    try {
      const companyId = parseInt(req.params.id);
      
      // Parse request body but exclude uniqueId to prevent it from being overwritten
      const requestData = insertCompanySchema.partial().parse(req.body);
      
      // Remove uniqueId from the data to be updated
      const { uniqueId, ...companyData } = requestData;
      
      // Get the existing company to check if uniqueId is empty
      const existingCompany = await storage.getCompany(companyId);
      
      if (!existingCompany) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Check if we need to update the uniqueId format
      const isOldFormat = existingCompany.uniqueId && !existingCompany.uniqueId.startsWith('A');
      
      // If uniqueId is empty or using old format, generate a new one using A0000030 format
      if (!existingCompany.uniqueId || existingCompany.uniqueId.trim() === '' || isOldFormat) {
        companyData.uniqueId = await generateUniqueId();
      }
      
      const updatedCompany = await storage.updateCompany(companyId, companyData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        details: `Updated organization details: ${updatedCompany.name}`,
        entityType: "company",
        entityId: updatedCompany.id
      });
      
      res.json(updatedCompany);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update company" });
    }
  });

  // Delete organization (admin only)
  app.delete("/api/companies/:id", isAdmin, async (req, res) => {
    try {
      // CSRF Protection - validate Origin/Referer against host
      const origin = req.get('Origin');
      const referer = req.get('Referer');
      const host = req.get('Host');
      
      let isValidRequest = false;
      
      if (origin) {
        try {
          const originUrl = new URL(origin);
          isValidRequest = originUrl.host === host;
        } catch (e) {
          // Invalid origin URL
        }
      } else if (referer) {
        try {
          const refererUrl = new URL(referer);
          isValidRequest = refererUrl.host === host;
        } catch (e) {
          // Invalid referer URL
        }
      }
      
      if (!isValidRequest) {
        return res.status(403).json({ message: "CSRF protection: Invalid origin" });
      }
      
      const companyId = parseInt(req.params.id);
      
      if (isNaN(companyId)) {
        return res.status(400).json({ message: "Invalid company ID" });
      }
      
      // Get the existing company before deletion for logging
      const existingCompany = await storage.getCompany(companyId);
      
      if (!existingCompany) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Prevent deletion of the user's primary company
      if (companyId === req.user!.companyId) {
        return res.status(400).json({ message: "Cannot delete your own primary organization" });
      }
      
      // Prevent deletion of currently selected organization
      const currentOrgId = getCurrentOrgId(req);
      if (companyId === currentOrgId) {
        return res.status(400).json({ message: "Cannot delete the currently selected organization" });
      }
      
      // Delete the organization - database cascade deletes will handle related records
      const deleted = await storage.deleteCompany(companyId);
      
      if (!deleted) {
        return res.status(500).json({ message: "Failed to delete organization from database" });
      }
      
      // Log activity (non-fatal - don't fail the request if logging fails)
      try {
        await storage.createActivity({
          userId: req.user!.id,
          action: "deleted",
          details: `Deleted organization: ${existingCompany.name} (ID: ${existingCompany.uniqueId})`,
          entityType: "company",
          entityId: companyId
        });
      } catch (activityError) {
        console.error("Failed to log activity for organization deletion:", activityError);
        // Don't fail the request - deletion was successful
      }
      
      res.json({ 
        message: "Organization deleted successfully",
        deletedOrganization: {
          id: companyId,
          name: existingCompany.name,
          uniqueId: existingCompany.uniqueId
        }
      });
    } catch (error) {
      console.error("Error deleting organization:", error);
      res.status(500).json({ message: "Failed to delete organization" });
    }
  });
  
  // Document Routes
  app.get("/api/documents", isOptionalOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      
      // If no org is selected, return empty array (graceful handling)
      if (!currentOrgId) {
        return res.json([]);
      }
      
      // Get documents with company uniqueId via database join
      const documentsWithCompanyInfo = await db
        .select({
          id: documents.id,
          name: documents.name,
          type: documents.type,
          status: documents.status,
          expirationDate: documents.expirationDate,
          filePath: documents.filePath,
          uploadedBy: documents.uploadedBy,
          companyId: documents.companyId,
          vendorId: documents.vendorId,
          isPublic: documents.isPublic,
          publicAccessToken: documents.publicAccessToken,
          publicSlug: documents.publicSlug,
          createdAt: documents.createdAt,
          companyUniqueId: companies.uniqueId
        })
        .from(documents)
        .leftJoin(companies, eq(documents.companyId, companies.id))
        .where(eq(documents.companyId, currentOrgId));
      
      res.json(documentsWithCompanyInfo);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });
  
  app.get("/api/documents/:id", isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Users can only view documents from their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (document.companyId !== currentOrgId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this document" });
      }
      
      res.json(document);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });
  
  // File upload endpoint for documents
  app.post("/api/documents/upload", isOrgUser, uploadMiddleware.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      
      // Return the file path relative to the uploads directory
      const filePath = `/uploads/documents/${req.file.filename}`;
      res.json({ filePath });
    } catch (error) {
      console.error("Error uploading document file:", error);
      res.status(500).json({ message: "Failed to upload file" });
    }
  });
  
  app.post("/api/documents", isOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      // Convert expirationDate string to Date object if present
      let processedBody = { ...req.body };
      if (typeof req.body.expirationDate === 'string' && req.body.expirationDate) {
        processedBody.expirationDate = new Date(req.body.expirationDate);
      }
      
      // Generate public access token if document is public
      if (processedBody.isPublic) {
        processedBody.publicAccessToken = generatePublicAccessToken();
      }
      
      const documentData = insertDocumentSchema.parse({
        ...processedBody,
        uploadedBy: req.user.id,
        companyId: currentOrgId
      });
      
      const document = await storage.createDocument(documentData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "uploaded",
        details: `Uploaded document: ${document.name}`,
        entityType: "document",
        entityId: document.id
      });
      
      res.status(201).json(document);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create document" });
    }
  });
  
  // Toggle document public status
  app.patch("/api/documents/:id/toggle-public", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const currentOrgId = getCurrentOrgId(req);
      
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      const document = await storage.getDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Verify document belongs to current organization
      if (document.companyId !== currentOrgId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this document" });
      }
      
      // Toggle public status
      const newIsPublic = !document.isPublic;
      
      // Generate slug if making public
      let publicSlug = null;
      if (newIsPublic) {
        publicSlug = await generateUniqueSlug(currentOrgId, document.name);
      }
      
      const updates: Partial<typeof document> = {
        isPublic: newIsPublic,
        publicAccessToken: newIsPublic ? generatePublicAccessToken() : null,
        publicSlug: publicSlug
      };
      
      const updatedDocument = await storage.updateDocument(documentId, updates);
      
      if (!updatedDocument) {
        return res.status(500).json({ message: "Failed to update document" });
      }
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: newIsPublic ? "made_public" : "made_private",
        details: `${newIsPublic ? 'Made public' : 'Made private'}: ${document.name}`,
        entityType: "document",
        entityId: document.id
      });
      
      res.json(updatedDocument);
    } catch (error) {
      console.error("Error toggling document public status:", error);
      res.status(500).json({ message: "Failed to toggle public status" });
    }
  });
  
  app.put("/api/documents/:id", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Check if user has permission to update this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this document" });
      }
      
      // Handle isPublic changes - generate or revoke token
      let processedBody = { ...req.body };
      if ('isPublic' in processedBody) {
        if (processedBody.isPublic && !document.isPublic) {
          // Changing from private to public - generate new token
          processedBody.publicAccessToken = generatePublicAccessToken();
        } else if (!processedBody.isPublic && document.isPublic) {
          // Changing from public to private - revoke token
          processedBody.publicAccessToken = null;
        }
      }
      
      // Convert expirationDate string to Date object before parsing
      if (req.body.expirationDate) {
        const expirationDate = safelyConvertToDate(req.body.expirationDate, "expirationDate", res);
        if (expirationDate === null && req.body.expirationDate) {
          return; // Error response already sent by safelyConvertToDate
        }
        processedBody.expirationDate = expirationDate;
      }
      
      const documentData = insertDocumentSchema.partial().parse(processedBody);
      const updatedDocument = await storage.updateDocument(documentId, documentData);
      
      console.log('Updated document from database:', JSON.stringify(updatedDocument, null, 2));
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        details: `Updated document: ${updatedDocument!.name}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.json(updatedDocument);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update document" });
    }
  });
  
  app.delete("/api/documents/:id", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }
      
      // Check if user has permission to delete this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this document" });
      }
      
      await storage.deleteDocument(documentId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "deleted",
        details: `Deleted document: ${document.name}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.sendStatus(204);
    } catch (error) {
      res.status(500).json({ message: "Failed to delete document" });
    }
  });
  
  // Vendor Routes
  app.get("/api/vendors", isOrgUser, async (req, res) => {
    try {
      // Users can only see vendors for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const vendors = await storage.getVendorsByCompany(currentOrgId);
      res.json(vendors);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch vendors" });
    }
  });
  
  app.get("/api/vendors/:id", isAuthenticated, async (req, res) => {
    try {
      const vendorId = parseInt(req.params.id);
      const vendor = await storage.getVendor(vendorId);
      
      if (!vendor) {
        return res.status(404).json({ message: "Vendor not found" });
      }
      
      // Users can only view vendors from their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (vendor.companyId !== currentOrgId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this vendor" });
      }
      
      res.json(vendor);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch vendor" });
    }
  });
  
  app.post("/api/vendors", isOrgUser, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const vendorData = insertVendorSchema.parse({
        ...req.body,
        invitedBy: req.user.id,
        companyId: currentOrgId
      });
      
      const vendor = await storage.createVendor(vendorData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "invited",
        details: `Invited vendor: ${vendor.name}`,
        entityType: "vendor",
        entityId: vendor.id
      });
      
      res.status(201).json(vendor);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create vendor" });
    }
  });
  
  app.put("/api/vendors/:id", isUser, async (req, res) => {
    try {
      const vendorId = parseInt(req.params.id);
      const vendor = await storage.getVendor(vendorId);
      
      if (!vendor) {
        return res.status(404).json({ message: "Vendor not found" });
      }
      
      // Check if user has permission to update this vendor
      if (vendor.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this vendor" });
      }
      
      const vendorData = insertVendorSchema.partial().parse(req.body);
      const updatedVendor = await storage.updateVendor(vendorId, vendorData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        details: `Updated vendor: ${updatedVendor!.name}`,
        entityType: "vendor",
        entityId: vendorId
      });
      
      res.json(updatedVendor);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update vendor" });
    }
  });
  
  app.delete("/api/vendors/:id", isUser, async (req, res) => {
    try {
      const vendorId = parseInt(req.params.id);
      const vendor = await storage.getVendor(vendorId);
      
      if (!vendor) {
        return res.status(404).json({ message: "Vendor not found" });
      }
      
      // Check if user has permission to delete this vendor
      if (vendor.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this vendor" });
      }
      
      await storage.deleteVendor(vendorId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "deleted",
        details: `Deleted vendor: ${vendor.name}`,
        entityType: "vendor",
        entityId: vendorId
      });
      
      res.sendStatus(204);
    } catch (error) {
      res.status(500).json({ message: "Failed to delete vendor" });
    }
  });
  
  // Activity Routes
  app.get("/api/activities", isAuthenticated, async (req, res) => {
    try {
      if (req.user.role === "administrator") {
        // Admin can see all company activities
        const activities = await storage.getActivitiesByCompany(req.user.companyId);
        return res.json(activities);
      } else {
        // Regular users can see only their activities
        const activities = await storage.getActivitiesByUser(req.user.id);
        return res.json(activities);
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch activities" });
    }
  });
  
  // Insurance Routes
  app.get("/api/insurances", isOrgUser, async (req, res) => {
    try {
      // Users can only see insurances for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const insurances = await storage.getInsurancesByCompany(currentOrgId);
      res.json(insurances);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch insurances" });
    }
  });
  
  app.get("/api/insurances/:id", isAuthenticated, async (req, res) => {
    try {
      const insuranceId = parseInt(req.params.id);
      const insurance = await storage.getInsurance(insuranceId);
      
      if (!insurance) {
        return res.status(404).json({ message: "Insurance not found" });
      }
      
      // Users can only view insurances from their company
      if (insurance.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this insurance" });
      }
      
      res.json(insurance);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch insurance" });
    }
  });
  
  app.post("/api/insurances", isUser, async (req, res) => {
    try {
      // Manually convert date string to Date object if needed
      let parsedBody = { ...req.body };
      if (parsedBody.expiryDate && typeof parsedBody.expiryDate === 'string') {
        parsedBody.expiryDate = new Date(parsedBody.expiryDate);
      }
      
      // Convert currency value to proper numeric format if it exists
      if (parsedBody.value && typeof parsedBody.value === 'string') {
        // Clean and convert currency value to number
        const cleanValue = parsedBody.value.replace(/[£$€¥₹₽¢₦₨₩₪₫₡₲₴₵₸₼₾₿\s,]/g, '');
        const numericValue = parseFloat(cleanValue);
        if (!isNaN(numericValue)) {
          parsedBody.value = numericValue.toString();
        }
      }
      
      // Combine request body with user and company information
      const insuranceData = insertInsuranceSchema.parse({
        ...parsedBody,
        createdBy: req.user.id,
        updatedBy: req.user.id,
        companyId: req.user.companyId
      });
      
      const insurance = await storage.createInsurance(insuranceData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "created",
        details: `Added insurance: ${insurance.type} (${insurance.issuer})`,
        entityType: "insurance" as any, // Type cast to avoid type error
        entityId: insurance.id
      });
      
      res.status(201).json(insurance);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create insurance" });
    }
  });
  
  app.put("/api/insurances/:id", isUser, async (req, res) => {
    try {
      const insuranceId = parseInt(req.params.id);
      const insurance = await storage.getInsurance(insuranceId);
      
      if (!insurance) {
        return res.status(404).json({ message: "Insurance not found" });
      }
      
      // Check if user has permission to update this insurance
      if (insurance.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this insurance" });
      }
      
      // Manually convert date string to Date object if needed
      let parsedBody = { ...req.body };
      if (parsedBody.expiryDate && typeof parsedBody.expiryDate === 'string') {
        parsedBody.expiryDate = new Date(parsedBody.expiryDate);
      }
      
      // Convert currency value to proper numeric format if it exists
      if (parsedBody.value && typeof parsedBody.value === 'string') {
        // Clean and convert currency value to number
        const cleanValue = parsedBody.value.replace(/[£$€¥₹₽¢₦₨₩₪₫₡₲₴₵₸₼₾₿\s,]/g, '');
        const numericValue = parseFloat(cleanValue);
        if (!isNaN(numericValue)) {
          parsedBody.value = numericValue.toString();
        }
      }
      
      // Add updatedBy field
      // Create a partial schema that makes all fields optional
      const partialInsuranceSchema = z.object({
        companyId: z.number().optional(),
        type: z.string().optional(),
        issuer: z.string().optional(),
        policyNumber: z.string().optional().nullable(),
        value: z.string().optional(),
        expiryDate: z.date().optional(),
        certificateFile: z.string().optional(),
        status: z.string().optional(),
        createdBy: z.number().optional(),
        updatedBy: z.number().optional()
      });

      const insuranceData = partialInsuranceSchema.parse({
        ...parsedBody,
        updatedBy: req.user.id
      });
      
      const updatedInsurance = await storage.updateInsurance(insuranceId, insuranceData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        details: `Updated insurance: ${updatedInsurance!.type} (${updatedInsurance!.issuer})`,
        entityType: "insurance",
        entityId: insuranceId
      });
      
      res.json(updatedInsurance);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update insurance" });
    }
  });
  
  app.delete("/api/insurances/:id", isUser, async (req, res) => {
    try {
      const insuranceId = parseInt(req.params.id);
      const insurance = await storage.getInsurance(insuranceId);
      
      if (!insurance) {
        return res.status(404).json({ message: "Insurance not found" });
      }
      
      // Check if user has permission to delete this insurance
      if (insurance.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this insurance" });
      }
      
      await storage.deleteInsurance(insuranceId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "deleted",
        details: `Deleted insurance: ${insurance.type} (${insurance.issuer})`,
        entityType: "insurance",
        entityId: insuranceId
      });
      
      res.sendStatus(204);
    } catch (error) {
      res.status(500).json({ message: "Failed to delete insurance" });
    }
  });
  
  // Certification Routes
  app.get("/api/certifications", isOrgUser, async (req, res) => {
    try {
      // Users can only see certifications for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const certifications = await storage.getCertificationsByCompany(currentOrgId);
      res.json(certifications);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch certifications" });
    }
  });
  
  app.get("/api/certifications/:id", isAuthenticated, async (req, res) => {
    try {
      const certificationId = parseInt(req.params.id);
      const certification = await storage.getCertification(certificationId);
      
      if (!certification) {
        return res.status(404).json({ message: "Certification not found" });
      }
      
      // Check if user has permission to view this certification
      if (certification.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this certification" });
      }
      
      res.json(certification);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch certification" });
    }
  });
  
  app.post("/api/certifications", isUser, uploadMiddleware.single('certificateFile'), async (req, res) => {
    try {
      // Convert date string to Date object if needed
      let parsedBody = { ...req.body };
      if (parsedBody.expiryDate && typeof parsedBody.expiryDate === 'string') {
        parsedBody.expiryDate = new Date(parsedBody.expiryDate);
      }
      
      // Calculate status based on expiry date if status not explicitly set
      // or if not archived
      if (parsedBody.expiryDate && parsedBody.status !== 'archived') {
        const today = new Date();
        const expiryDate = new Date(parsedBody.expiryDate);
        const daysUntilExpiry = Math.floor((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysUntilExpiry < 0) {
          parsedBody.status = 'expired';
        } else if (daysUntilExpiry <= 30) {
          parsedBody.status = 'renewal_due';
        } else {
          parsedBody.status = 'current';
        }
      }
      
      // Get the uploaded file path if present
      let filePath = null;
      if (req.file) {
        filePath = req.file.path;
      }
      
      // Ensure status is a valid enum value
      let status: "current" | "renewal_due" | "expired" | "archived";
      if (parsedBody.status === "current" || parsedBody.status === "renewal_due" || 
          parsedBody.status === "expired" || parsedBody.status === "archived") {
        status = parsedBody.status;
      } else {
        // Default to current if invalid status
        status = "current";
      }
      
      // Create a certification record for the user's company
      const certificationData = {
        ...parsedBody,
        status, // Use the validated status
        certificateFile: filePath,
        companyId: req.user!.companyId,
        createdBy: req.user!.id,
        updatedBy: req.user!.id
      };
      
      const certification = await storage.createCertification(certificationData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "created",
        details: `Added certification: ${certification.type} (${certification.issuer})`,
        entityType: "certification",
        entityId: certification.id
      });
      
      res.status(201).json(certification);
    } catch (error) {
      console.error("Error creating certification:", error);
      res.status(500).json({ message: "Failed to create certification" });
    }
  });
  
  app.put("/api/certifications/:id", isUser, uploadMiddleware.single('certificateFile'), async (req, res) => {
    try {
      const certificationId = parseInt(req.params.id);
      const certification = await storage.getCertification(certificationId);
      
      if (!certification) {
        return res.status(404).json({ message: "Certification not found" });
      }
      
      // Check if user has permission to update this certification
      if (certification.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this certification" });
      }
      
      // Convert date string to Date object if needed
      let parsedBody = { ...req.body };
      if (parsedBody.expiryDate && typeof parsedBody.expiryDate === 'string') {
        parsedBody.expiryDate = new Date(parsedBody.expiryDate);
      }
      
      // Calculate status based on expiry date if not archived
      if (parsedBody.expiryDate && parsedBody.status !== 'archived') {
        const today = new Date();
        const expiryDate = new Date(parsedBody.expiryDate);
        const daysUntilExpiry = Math.floor((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysUntilExpiry < 0) {
          parsedBody.status = 'expired';
        } else if (daysUntilExpiry <= 30) {
          parsedBody.status = 'renewal_due';
        } else {
          parsedBody.status = 'current';
        }
      }
      
      // Handle the uploaded file if present
      // Ensure status is a valid enum value
      let status: "current" | "renewal_due" | "expired" | "archived";
      if (parsedBody.status === "current" || parsedBody.status === "renewal_due" || 
          parsedBody.status === "expired" || parsedBody.status === "archived") {
        status = parsedBody.status;
      } else {
        // Default to current if invalid status
        status = "current";
      }
      
      let updateData: any = {
        ...parsedBody,
        status, // Use the validated status
        updatedBy: req.user!.id
      };
      
      if (req.file) {
        // Add the new file path to the update data
        updateData.certificateFile = req.file.path;
        
        // Delete the old file if it exists
        if (certification.certificateFile) {
          try {
            fs.unlinkSync(certification.certificateFile);
          } catch (err) {
            console.warn(`Failed to delete old certification file: ${certification.certificateFile}`, err);
          }
        }
      }
      
      // Update the certification
      const updatedCertification = await storage.updateCertification(certificationId, updateData);
      
      if (updatedCertification) {
        // Log activity
        await storage.createActivity({
          userId: req.user!.id,
          action: "updated",
          details: `Updated certification: ${updatedCertification.type} (${updatedCertification.issuer})`,
          entityType: "certification",
          entityId: certificationId
        });
        
        return res.json(updatedCertification);
      }
      
      res.status(500).json({ message: "Failed to update certification" });
    } catch (error) {
      console.error("Error updating certification:", error);
      res.status(500).json({ message: "Failed to update certification" });
    }
  });
  
  app.delete("/api/certifications/:id", isUser, async (req, res) => {
    try {
      const certificationId = parseInt(req.params.id);
      const certification = await storage.getCertification(certificationId);
      
      if (!certification) {
        return res.status(404).json({ message: "Certification not found" });
      }
      
      // Check if user has permission to delete this certification
      if (certification.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this certification" });
      }
      
      // Delete the file if it exists
      if (certification.certificateFile) {
        try {
          fs.unlinkSync(certification.certificateFile);
        } catch (err) {
          console.warn(`Failed to delete certification file: ${certification.certificateFile}`, err);
        }
      }
      
      await storage.deleteCertification(certificationId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "deleted",
        details: `Deleted certification: ${certification.type} (${certification.issuer})`,
        entityType: "certification",
        entityId: certificationId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting certification:", error);
      res.status(500).json({ message: "Failed to delete certification" });
    }
  });
  
  // Contract Routes
  app.get("/api/contracts", isOrgUser, async (req, res) => {
    try {
      // Users can only see contracts for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const contracts = await storage.getContractsByCompany(currentOrgId);
      res.json(contracts);
    } catch (error) {
      console.error("Error fetching contracts:", error);
      res.status(500).json({ message: "Failed to fetch contracts" });
    }
  });
  
  app.get("/api/contracts/:id", isAuthenticated, async (req, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }
      
      // Users can only view contracts from their company
      if (contract.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this contract" });
      }
      
      res.json(contract);
    } catch (error) {
      console.error("Error fetching contract:", error);
      res.status(500).json({ message: "Failed to fetch contract" });
    }
  });
  
  app.post("/api/contracts", isUser, uploadMiddleware.single('contractFile'), async (req, res) => {
    try {
      console.log("Creating contract with body:", req.body);
      console.log("File:", req.file);
      
      // Parse the form data including any paymentMilestones JSON
      let parsedBody = { ...req.body };
      
      // Handle file upload - ensure proper path for contract files
      if (req.file) {
        console.log("File received:", req.file);
        
        // Create a standardized path for contract files
        const uploadsDir = 'uploads';
        const contractsDir = path.join(uploadsDir, 'contracts');
        
        // Create directories if they don't exist
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
          console.log(`Created directory: ${uploadsDir}`);
        }
        
        if (!fs.existsSync(contractsDir)) {
          fs.mkdirSync(contractsDir, { recursive: true });
          console.log(`Created directory: ${contractsDir}`);
        }
        
        // Generate consistent filename based on timestamp and keep original extension
        const originalExt = path.extname(req.file.originalname || '.pdf');
        const timestamp = Date.now();
        const randomId = Math.floor(Math.random() * 100000000);
        const filename = `${timestamp}-${randomId}${originalExt}`;
        const destPath = path.join(contractsDir, filename);
        
        try {
          // Read the uploaded file
          const fileData = fs.readFileSync(req.file.path);
          
          // Write to destination path
          fs.writeFileSync(destPath, fileData);
          console.log(`Contract file saved to: ${destPath}`);
          
          // Verify the file was written successfully
          if (fs.existsSync(destPath)) {
            const stats = fs.statSync(destPath);
            console.log(`Verified file written: ${destPath}, size: ${stats.size} bytes`);
          } else {
            console.error(`Failed to verify file at: ${destPath}`);
          }
          
          // Delete the original temporary file
          try {
            fs.unlinkSync(req.file.path);
            console.log(`Removed temporary file: ${req.file.path}`);
          } catch (e) {
            console.warn(`Could not remove original file: ${req.file.path}`, e);
          }
          
          // Use a path that will work consistently across the application
          parsedBody.contractFile = destPath;
          console.log("Contract file path set:", parsedBody.contractFile);
        } catch (e) {
          console.error("Error handling contract file:", e);
          
          // Fallback to the original path if there's an error
          parsedBody.contractFile = req.file.path;
          console.warn("Using original path as fallback:", parsedBody.contractFile);
        }
      } else {
        console.log("No file uploaded with contract");
      }
      
      // Convert date strings to Date objects
      if (parsedBody.expiryDate && typeof parsedBody.expiryDate === 'string') {
        parsedBody.expiryDate = new Date(parsedBody.expiryDate);
      }
      
      if (parsedBody.startDate && typeof parsedBody.startDate === 'string') {
        parsedBody.startDate = new Date(parsedBody.startDate);
      }
      
      // Parse payment milestones if provided as string
      if (parsedBody.paymentMilestones && typeof parsedBody.paymentMilestones === 'string') {
        try {
          parsedBody.paymentMilestones = JSON.parse(parsedBody.paymentMilestones);
        } catch (e) {
          console.warn("Failed to parse payment milestones:", e);
          parsedBody.paymentMilestones = [];
        }
      }
      
      // Handle boolean values
      if (parsedBody.autoRenew !== undefined && typeof parsedBody.autoRenew === 'string') {
        parsedBody.autoRenew = parsedBody.autoRenew.toLowerCase() === 'true';
      }
      
      // Handle value field - ensure it's a string for Zod validation
      if (parsedBody.value !== undefined && parsedBody.value !== '') {
        try {
          // Keep value as string for schema validation since that's what the schema expects
          parsedBody.value = parsedBody.value.toString();
          console.log("Contract value kept as string:", parsedBody.value);
        } catch (e) {
          console.warn("Failed to handle contract value:", e);
          parsedBody.value = null;
        }
      } else {
        // Set to null if not provided
        parsedBody.value = null;
      }
      
      if (parsedBody.renewalPeriod !== undefined && parsedBody.renewalPeriod !== '') {
        try {
          parsedBody.renewalPeriod = typeof parsedBody.renewalPeriod === 'string'
            ? parseInt(parsedBody.renewalPeriod)
            : Number(parsedBody.renewalPeriod);
        } catch (e) {
          console.warn("Failed to parse renewal period:", e);
          parsedBody.renewalPeriod = null;
        }
      }
      
      if (parsedBody.noticePeriod !== undefined && parsedBody.noticePeriod !== '') {
        try {
          parsedBody.noticePeriod = typeof parsedBody.noticePeriod === 'string'
            ? parseInt(parsedBody.noticePeriod)
            : Number(parsedBody.noticePeriod);
        } catch (e) {
          console.warn("Failed to parse notice period:", e);
          parsedBody.noticePeriod = null;
        }
      }
      
      // Handle ID fields - make sure they're converted to numbers
      if (parsedBody.companyId !== undefined && typeof parsedBody.companyId === 'string') {
        parsedBody.companyId = parseInt(parsedBody.companyId);
        console.log("companyId converted to number:", parsedBody.companyId);
      }
      
      if (parsedBody.createdBy !== undefined && typeof parsedBody.createdBy === 'string') {
        parsedBody.createdBy = parseInt(parsedBody.createdBy);
      }
      
      if (parsedBody.updatedBy !== undefined && typeof parsedBody.updatedBy === 'string') {
        parsedBody.updatedBy = parseInt(parsedBody.updatedBy);
      }
      
      // Ensure required fields are present with correct types
      const contractData = {
        ...parsedBody,
        createdBy: req.user!.id,
        updatedBy: req.user!.id,
        companyId: req.user!.companyId
      };
      
      console.log("Prepared contract data:", JSON.stringify(contractData, null, 2));
      
      // Validate with the schema
      const validatedData = insertContractSchema.parse(contractData);
      
      // Create the contract
      const contract = await storage.createContract(validatedData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "created",
        details: `Added contract: ${contract.name} (${contract.type})`,
        entityType: "contract",
        entityId: contract.id
      });
      
      res.status(201).json(contract);
    } catch (error) {
      console.error("Error creating contract:", error);
      if (error instanceof z.ZodError) {
        console.error("Validation errors:", JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      
      // More specific error handling
      if (error instanceof Error) {
        console.error("Error name:", error.name);
        console.error("Error message:", error.message);
        console.error("Error stack:", error.stack);
      }
      
      res.status(500).json({ message: "Failed to create contract", error: error.message });
    }
  });
  
  app.put("/api/contracts/:id", isUser, uploadMiddleware.single('contractFile'), async (req, res) => {
    try {
      console.log("Updating contract with body:", req.body);
      console.log("File:", req.file);

      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }
      
      // Check if user has permission to update this contract
      if (contract.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this contract" });
      }
      
      // Parse the form data
      let parsedBody = { ...req.body };
      
      // Handle file upload - ensure proper path for contract files
      if (req.file) {
        console.log("Update with file received:", req.file);
        
        // Create a standardized path for contract files
        const uploadsDir = 'uploads';
        const contractsDir = path.join(uploadsDir, 'contracts');
        
        // Create directories if they don't exist
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
          console.log(`Created directory: ${uploadsDir}`);
        }
        
        if (!fs.existsSync(contractsDir)) {
          fs.mkdirSync(contractsDir, { recursive: true });
          console.log(`Created directory: ${contractsDir}`);
        }
        
        // Generate consistent filename based on timestamp and keep original extension
        const originalExt = path.extname(req.file.originalname || '.pdf');
        const timestamp = Date.now();
        const randomId = Math.floor(Math.random() * 100000000);
        const filename = `${timestamp}-${randomId}${originalExt}`;
        const destPath = path.join(contractsDir, filename);
        
        try {
          // Read the uploaded file
          const fileData = fs.readFileSync(req.file.path);
          
          // Write to destination path
          fs.writeFileSync(destPath, fileData);
          console.log(`Contract file saved to: ${destPath}`);
          
          // Verify the file was written successfully
          if (fs.existsSync(destPath)) {
            const stats = fs.statSync(destPath);
            console.log(`Verified file written: ${destPath}, size: ${stats.size} bytes`);
          } else {
            console.error(`Failed to verify file at: ${destPath}`);
          }
          
          // Delete the original temporary file
          try {
            fs.unlinkSync(req.file.path);
            console.log(`Removed temporary file: ${req.file.path}`);
          } catch (e) {
            console.warn(`Could not remove original file: ${req.file.path}`, e);
          }
          
          // Delete the old contract file if it exists and is different
          if (contract.contractFile && contract.contractFile !== destPath) {
            try {
              // Check if file exists before trying to delete
              if (fs.existsSync(contract.contractFile)) {
                fs.unlinkSync(contract.contractFile);
                console.log(`Deleted old contract file: ${contract.contractFile}`);
              }
            } catch (err) {
              console.warn(`Failed to delete old contract file: ${contract.contractFile}`, err);
            }
          }
          
          // Use a path that will work consistently across the application
          parsedBody.contractFile = destPath;
          console.log("Contract file path set:", parsedBody.contractFile);
        } catch (e) {
          console.error("Error handling contract file:", e);
          
          // Fallback to the original path if there's an error
          parsedBody.contractFile = req.file.path;
          console.warn("Using original path as fallback:", parsedBody.contractFile);
        }
      } else {
        console.log("No new file uploaded with contract update");
      }
      
      // Convert date strings to Date objects
      if (parsedBody.expiryDate && typeof parsedBody.expiryDate === 'string') {
        parsedBody.expiryDate = new Date(parsedBody.expiryDate);
      }
      
      if (parsedBody.startDate && typeof parsedBody.startDate === 'string') {
        parsedBody.startDate = new Date(parsedBody.startDate);
      }
      
      // Parse payment milestones if provided as string
      if (parsedBody.paymentMilestones && typeof parsedBody.paymentMilestones === 'string') {
        try {
          parsedBody.paymentMilestones = JSON.parse(parsedBody.paymentMilestones);
        } catch (e) {
          // Keep the existing payment milestones if parsing fails
          parsedBody.paymentMilestones = contract.paymentMilestones;
        }
      }
      
      // Handle boolean values
      if (parsedBody.autoRenew && typeof parsedBody.autoRenew === 'string') {
        parsedBody.autoRenew = parsedBody.autoRenew.toLowerCase() === 'true';
      }
      
      // Handle value field - ensure it's a string for Zod validation
      if (parsedBody.value !== undefined && parsedBody.value !== '') {
        try {
          // Keep value as string for schema validation since that's what the schema expects
          parsedBody.value = parsedBody.value.toString();
          console.log("Contract value kept as string:", parsedBody.value);
        } catch (e) {
          console.warn("Failed to handle contract value:", e);
          parsedBody.value = null;
        }
      } else {
        // Set to null if not provided
        parsedBody.value = null;
      }
      
      // Handle ID fields - make sure they're converted to numbers
      if (parsedBody.companyId !== undefined && typeof parsedBody.companyId === 'string') {
        parsedBody.companyId = parseInt(parsedBody.companyId);
        console.log("companyId converted to number:", parsedBody.companyId);
      }
      
      if (parsedBody.createdBy !== undefined && typeof parsedBody.createdBy === 'string') {
        parsedBody.createdBy = parseInt(parsedBody.createdBy);
      }
      
      if (parsedBody.updatedBy !== undefined && typeof parsedBody.updatedBy === 'string') {
        parsedBody.updatedBy = parseInt(parsedBody.updatedBy);
      } else {
        // Update updatedBy field with current user's ID
        parsedBody.updatedBy = req.user!.id;
      }
      
      const contractData = insertContractSchema.partial().parse(parsedBody);
      const updatedContract = await storage.updateContract(contractId, contractData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "updated",
        details: `Updated contract: ${updatedContract!.name} (${updatedContract!.type})`,
        entityType: "contract",
        entityId: contractId
      });
      
      res.json(updatedContract);
    } catch (error) {
      console.error("Error updating contract:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update contract" });
    }
  });
  
  app.delete("/api/contracts/:id", isUser, async (req, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }
      
      // Check if user has permission to delete this contract
      if (contract.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this contract" });
      }
      
      // Delete the file if it exists
      if (contract.contractFile) {
        try {
          fs.unlinkSync(contract.contractFile);
        } catch (err) {
          console.warn(`Failed to delete contract file: ${contract.contractFile}`, err);
        }
      }
      
      await storage.deleteContract(contractId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "deleted",
        details: `Deleted contract: ${contract.name} (${contract.type})`,
        entityType: "contract",
        entityId: contractId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting contract:", error);
      res.status(500).json({ message: "Failed to delete contract" });
    }
  });
  
  // Contract Analysis routes
  
  // Get all contract analyses for the current company
  app.get("/api/contract-analyses", isUser, async (req, res) => {
    try {
      const companyId = req.user!.companyId;
      const analyses = await storage.getContractAnalysesByCompany(companyId);
      res.json(analyses);
    } catch (error) {
      console.error("Error fetching contract analyses:", error);
      res.status(500).json({ message: "Failed to fetch contract analyses" });
    }
  });
  
  // Get analysis for a specific contract
  app.get("/api/contracts/:id/analysis", isAuthenticated, async (req, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }
      
      // Users can only view analyses for contracts from their company
      if (contract.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this contract" });
      }
      
      // Get the analysis
      const analysis = await storage.getContractAnalysisByContractId(contractId);
      
      if (!analysis) {
        return res.status(404).json({ message: "No analysis found for this contract" });
      }
      
      res.json(analysis);
    } catch (error) {
      console.error("Error fetching contract analysis:", error);
      res.status(500).json({ message: "Failed to fetch contract analysis" });
    }
  });
  
  // Create a new analysis for a contract
  app.post("/api/contracts/:id/analyze", isUser, async (req, res) => {
    try {
      const contractId = parseInt(req.params.id);
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }
      
      // Check if user has permission to analyze this contract
      if (contract.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to analyze this contract" });
      }
      
      console.log(`Analyzing contract ID ${contractId}...`);
      
      // Check if file exists
      if (!contract.contractFile) {
        console.log(`Contract ID ${contractId} has no file, continuing with metadata-only analysis`);
      } else {
        // Check if file physically exists on disk with comprehensive path resolution
        console.log(`Checking if contract file exists at: ${contract.contractFile}`);
      
        // Get the non-null file path and try multiple path variations
        const contractFilePath: string = contract.contractFile;
        const possiblePaths = [
          contractFilePath,                                          // Original path as stored
          contractFilePath.startsWith('/') ? contractFilePath.substring(1) : contractFilePath, // Remove leading slash
          contractFilePath.startsWith('/') ? contractFilePath : `/${contractFilePath}`,        // Add leading slash if missing
          `uploads/contracts/${path.basename(contractFilePath)}`,    // Just filename in contracts folder
          path.join('uploads', 'contracts', path.basename(contractFilePath))  // Using path.join for better cross-platform
        ];
        
        let foundPath = null;
        
        for (const testPath of possiblePaths) {
          try {
            console.log(`Trying path: ${testPath}`);
            if (fs.existsSync(testPath)) {
              const stats = fs.statSync(testPath);
              console.log(`Found file at ${testPath}, size: ${stats.size} bytes`);
              foundPath = testPath;
              break;
            }
          } catch (e) {
            console.log(`Error checking path ${testPath}:`, e);
          }
        }
        
        if (foundPath) {
          // Update contract record if the path is different from the stored one
          if (foundPath !== contract.contractFile) {
            console.log(`Updating contract with correct file path: ${foundPath}`);
            await storage.updateContract(contractId, { contractFile: foundPath });
            contract.contractFile = foundPath;
          }
        } else {
          // No file found at any of the tried paths
          console.error("Contract file not found in any of the following locations:", possiblePaths);
          console.log("Updating contract record to remove broken file reference");
          await storage.updateContract(contractId, { contractFile: null });
        }
      }
      
      // Check if there's an existing analysis
      const existingAnalysis = await storage.getContractAnalysisByContractId(contractId);
      
      // If analysis exists, delete it to allow re-analysis
      if (existingAnalysis) {
        console.log(`Deleting existing analysis ID ${existingAnalysis.id} for contract ID ${contractId}`);
        await storage.deleteContractAnalysis(existingAnalysis.id);
      }
      
      // Perform AI analysis using analyzeContract service
      try {
        // Get the provider from the query params or default to xAI
        const provider = req.query.provider === 'openai' 
          ? ContractAnalysisProvider.OPENAI 
          : ContractAnalysisProvider.XAI;
        
        console.log(`Using provider: ${provider} for contract analysis`);
        
        const analysisData = await analyzeContract(contractId, req.user!.id, provider);
        
        if (!analysisData) {
          return res.status(500).json({ message: "Failed to analyze contract" });
        }
        
        // Store the analysis in the database
        const analysis = await storage.createContractAnalysis(analysisData);
        
        // Log activity
        await storage.createActivity({
          userId: req.user!.id,
          action: "analyzed",
          details: `Analyzed contract: ${contract.name}`,
          entityType: "contract",
          entityId: contractId
        });
        
        res.status(201).json(analysis);
      } catch (analysisError) {
        console.error("Error during contract analysis:", analysisError);
        res.status(500).json({ 
          message: "Failed to analyze contract", 
          error: analysisError instanceof Error ? analysisError.message : "Unknown error" 
        });
      }
    } catch (error) {
      console.error("Error processing contract analysis request:", error);
      res.status(500).json({ message: "Failed to process contract analysis request" });
    }
  });
  
  // Delete an analysis
  app.delete("/api/contracts/:contractId/analysis/:analysisId", isUser, async (req, res) => {
    try {
      const contractId = parseInt(req.params.contractId);
      const analysisId = parseInt(req.params.analysisId);
      
      const contract = await storage.getContract(contractId);
      
      if (!contract) {
        return res.status(404).json({ message: "Contract not found" });
      }
      
      // Check if user has permission to delete this analysis
      if (contract.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this analysis" });
      }
      
      const analysis = await storage.getContractAnalysis(analysisId);
      
      if (!analysis) {
        return res.status(404).json({ message: "Analysis not found" });
      }
      
      // Double check that the analysis belongs to the specified contract
      if (analysis.contractId !== contractId) {
        return res.status(400).json({ message: "Analysis does not belong to the specified contract" });
      }
      
      // Delete the analysis
      await storage.deleteContractAnalysis(analysisId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "deleted",
        details: `Deleted contract analysis for: ${contract.name}`,
        entityType: "contract",
        entityId: contractId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting contract analysis:", error);
      res.status(500).json({ message: "Failed to delete contract analysis" });
    }
  });

  // Contract review upload endpoint
  app.post("/api/contracts/review-upload", isUser, uploadMiddleware.single('contract'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No contract file uploaded" });
      }

      const instructions = req.body.instructions || "";
      const provider = req.body.provider === 'openai' 
        ? ContractAnalysisProvider.OPENAI 
        : ContractAnalysisProvider.XAI;

      console.log(`Analyzing uploaded contract with provider: ${provider}`);
      console.log(`Instructions: ${instructions}`);
      console.log(`File: ${req.file.originalname} (${req.file.size} bytes)`);

      // Get company information for context
      const company = await storage.getCompany(req.user!.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      // Get certifications, insurances, and other company data for context
      const [certifications, insurances, businessDocuments] = await Promise.all([
        storage.getCertificationsByCompany(req.user!.companyId),
        storage.getInsurancesByCompany(req.user!.companyId),
        storage.getBusinessDocumentsByCompany(req.user!.companyId)
      ]);

      // Create temporary contract entry for analysis
      const tempContract = {
        id: 0, // Temporary ID
        name: req.file.originalname.replace(/\.[^/.]+$/, ""), // Remove extension
        type: "Upload Review" as any,
        counterpartyName: "Unknown",
        startDate: new Date(),
        expiryDate: new Date(),
        value: null,
        currency: "GBP",
        contractFile: req.file.path,
        companyId: req.user!.companyId,
        createdBy: req.user!.id,
        updatedBy: req.user!.id,
        status: "current" as any,
        createdAt: new Date(),
        updatedAt: new Date(),
        notes: instructions || null,
        // Add other required fields with defaults
        counterpartyContact: null,
        counterpartyEmail: null,
        counterpartyPhone: null,
        paymentMilestones: null,
        autoRenew: false,
        renewalPeriod: null,
        renewalTerms: null,
        noticePeriod: null,
        keyTerms: null,
        riskAssessment: null,
        complianceNotes: null,
        categoryTags: null,
        documentVersion: null,
        approvalWorkflow: null,
        digitalSignature: null,
        reminderSettings: null
      };

      // Perform analysis using the contract analysis service
      const analysisResult = await analyzeContractFile(
        req.file.path,
        tempContract,
        company,
        certifications,
        insurances,
        businessDocuments,
        instructions,
        provider
      );

      if (!analysisResult) {
        return res.status(500).json({ message: "Failed to analyze contract" });
      }

      // Clean up temporary file
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
          console.log(`Cleaned up temporary file: ${req.file.path}`);
        }
      } catch (cleanupError) {
        console.warn(`Failed to clean up temporary file: ${req.file.path}`, cleanupError);
      }

      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "analyzed",
        details: `Analyzed uploaded contract: ${req.file.originalname}`,
        entityType: "contract",
        entityId: null
      });

      res.status(200).json(analysisResult);
    } catch (error) {
      console.error("Error processing contract review upload:", error);
      
      // Clean up file on error
      if (req.file && fs.existsSync(req.file.path)) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (cleanupError) {
          console.warn(`Failed to clean up file on error: ${req.file.path}`, cleanupError);
        }
      }
      
      res.status(500).json({ 
        message: "Failed to analyze uploaded contract", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Contract rewrite request schema
  const contractRewriteSchema = z.object({
    originalContractContent: z.string().min(1, "Original contract content is required"),
    selectedAmendments: z.array(z.object({
      clauseNumber: z.string().min(1, "Clause number is required"),
      proposedAmendment: z.string().min(1, "Proposed amendment is required")
    })).optional().default([]),
    selectedOmissions: z.array(z.object({
      missingElement: z.string().min(1, "Missing element is required"),
      proposedSolution: z.string().min(1, "Proposed solution is required")
    })).optional().default([]),
    provider: z.enum(['openai', 'xai']).optional().default('openai')
  }).refine(
    (data) => data.selectedAmendments.length > 0 || data.selectedOmissions.length > 0,
    {
      message: "At least one amendment or omission must be selected",
      path: ["selectedAmendments"]
    }
  );

  // Rewrite contract with selected amendments
  app.post("/api/contracts/rewrite", isUser, async (req, res) => {
    try {
      // Validate request body
      const validation = contractRewriteSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid request data", 
          errors: validation.error.errors 
        });
      }

      const {
        originalContractContent,
        selectedAmendments,
        selectedOmissions,
        provider
      } = validation.data;

      // Get current organization ID for usage tracking
      const companyId = getCurrentOrgId(req);
      if (!companyId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Check if organization has reached their AI usage limit (unless they have Boost subscription)
      const company = await storage.getCompany(companyId);
      if (company && !company.stripeSubscriptionId) {
        const totalUsageResult = await db
          .select({
            totalCount: sql<number>`COALESCE(SUM(${aiChatUsage.requestCount}), 0)`
          })
          .from(aiChatUsage)
          .where(eq(aiChatUsage.companyId, companyId));
        
        const totalUsage = totalUsageResult[0]?.totalCount || 0;
        const freeLimit = 10;
        
        if (totalUsage >= freeLimit) {
          return res.status(403).json({ 
            message: "You have used all 10 free AI interactions. Please upgrade to Boost for unlimited AI access.",
            limitReached: true,
            upgradeUrl: "/upgrade"
          });
        }
      }

      // Import the rewrite function and enum
      const { rewriteContract, ContractAnalysisProvider } = await import('./contract-analysis-service');

      // Convert provider string to enum
      const providerEnum = provider === 'xai' ? ContractAnalysisProvider.XAI : ContractAnalysisProvider.OPENAI;

      // Rewrite the contract
      const rewrittenContract = await rewriteContract(
        originalContractContent,
        selectedAmendments,
        selectedOmissions,
        providerEnum
      );

      // Increment AI usage counter
      if (companyId) {
        const { incrementRequestCounter } = await import('./contract-analysis-service');
        await incrementRequestCounter(companyId);
      }

      res.json({
        rewrittenContract,
        originalContent: originalContractContent,
        appliedAmendments: selectedAmendments,
        appliedOmissions: selectedOmissions
      });
    } catch (error) {
      console.error("Error rewriting contract:", error);
      res.status(500).json({ 
        message: "Failed to rewrite contract", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Analyze text content directly (for rewritten contracts)
  app.post("/api/contracts/analyze-text", isUser, async (req, res) => {
    try {
      const { contractContent, contractName = "Text Analysis", provider = "openai" } = req.body;
      
      if (!contractContent || contractContent.trim().length === 0) {
        return res.status(400).json({ 
          message: "Contract content is required" 
        });
      }

      // Get current organization ID for usage tracking
      const companyId = getCurrentOrgId(req);
      if (!companyId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Check if organization has reached their AI usage limit (unless they have Boost subscription)
      const company = await storage.getCompany(companyId);
      if (company && !company.stripeSubscriptionId) {
        const totalUsageResult = await db
          .select({
            totalCount: sql<number>`COALESCE(SUM(${aiChatUsage.requestCount}), 0)`
          })
          .from(aiChatUsage)
          .where(eq(aiChatUsage.companyId, companyId));
        
        const totalUsage = totalUsageResult[0]?.totalCount || 0;
        const freeLimit = 10;
        
        if (totalUsage >= freeLimit) {
          return res.status(403).json({ 
            message: "You have used all 10 free AI interactions. Please upgrade to Boost for unlimited AI access.",
            limitReached: true,
            upgradeUrl: "/upgrade"
          });
        }
      }

      // Import the analysis function and enum
      const { ContractAnalysisProvider } = await import('./contract-analysis-service');
      
      // Convert provider string to enum
      const providerEnum = provider === 'xai' ? ContractAnalysisProvider.XAI : ContractAnalysisProvider.OPENAI;
      
      // Create a temporary contract object for analysis
      const tempContract = {
        id: 0, // Temporary ID for text analysis
        name: contractName,
        type: "Text Analysis",
        counterpartyName: "N/A",
        startDate: null,
        expiryDate: null,
        value: null,
        currency: null,
        notes: "Direct text analysis",
        companyId: req.user!.companyId!
      };

      // Create contract content for analysis with the provided text
      const analysisContent = `CONTRACT REVIEW: ${contractName}
      
      CONTRACT METADATA:
      - Contract Name: ${contractName}
      - Contract Type: Text Analysis
      - Analysis Type: Rewritten Contract Review
      
      EXTRACTED CONTRACT CONTENT:
      ${contractContent}
      
      ANALYSIS REQUEST:
      Please analyze this contract text, focusing on:
      1. Legal clarity and completeness
      2. Risk factors and potential issues
      3. Missing clauses or provisions
      4. Recommendations for improvement
      `;

      // Import and use the core analysis function
      const { default: OpenAI } = await import('openai');
      
      // Validate API key availability
      if (providerEnum === ContractAnalysisProvider.XAI && !process.env.XAI_API_KEY) {
        throw new Error("XAI API key missing");
      } else if (providerEnum === ContractAnalysisProvider.OPENAI && !process.env.OPENAI_API_KEY) {
        throw new Error("OpenAI API key missing");
      }
      
      // Initialize the appropriate client
      const client = providerEnum === ContractAnalysisProvider.XAI 
        ? new OpenAI({ baseURL: "https://api.x.ai/v1", apiKey: process.env.XAI_API_KEY })
        : new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      
      const model = providerEnum === ContractAnalysisProvider.XAI ? "grok-2-1212" : "gpt-4o";
      
      // Perform the analysis
      const response = await client.chat.completions.create({
        model: model,
        messages: [
          { 
            role: "system", 
            content: `You are a legal expert analyzing contracts. Provide a comprehensive analysis focusing on risks, issues, and recommendations. Structure your response clearly with executive summary, key issues, and actionable recommendations.` 
          },
          { role: "user", content: analysisContent }
        ],
        max_tokens: 2048,
      });

      const analysisText = response.choices[0]?.message?.content || "";
      
      // Create analysis result in the expected format
      const analysisResult = {
        id: 0,
        contractId: 0,
        companyId: req.user!.companyId!,
        analysis: analysisText,
        originalContent: contractContent,
        keyIssues: [],
        recommendations: [],
        jurisdiction: null,
        provider: provider,
        createdAt: new Date(),
        createdBy: req.user!.id
      };

      if (!analysisResult) {
        return res.status(500).json({ message: "Failed to analyze contract" });
      }

      // Increment AI usage counter
      if (companyId) {
        const { incrementRequestCounter } = await import('./contract-analysis-service');
        await incrementRequestCounter(companyId);
      }

      res.json(analysisResult);
    } catch (error) {
      console.error("Error analyzing contract text:", error);
      res.status(500).json({ 
        message: "Failed to analyze contract text", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Generate PDF for rewritten contract
  app.post("/api/contracts/generate-pdf", isUser, async (req, res) => {
    try {
      const { contractContent, contractName } = req.body;
      
      if (!contractContent || !contractName) {
        return res.status(400).json({ 
          message: "Contract content and name are required" 
        });
      }

      // Generate PDF from contract content
      const pdfPath = await generateContractPdf(contractContent, contractName);
      
      // Get the filename from the path
      const filename = path.basename(pdfPath);
      
      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Send the file
      res.sendFile(pdfPath, (err) => {
        if (err) {
          console.error("Error sending PDF file:", err);
          if (!res.headersSent) {
            res.status(500).json({ message: "Failed to download PDF" });
          }
        } else {
          // Clean up the temporary file after sending
          setTimeout(() => {
            fs.unlink(pdfPath, (unlinkErr) => {
              if (unlinkErr) {
                console.error("Error deleting temporary PDF:", unlinkErr);
              }
            });
          }, 5000); // Delete after 5 seconds
        }
      });
      
    } catch (error) {
      console.error("Error generating contract PDF:", error);
      res.status(500).json({ 
        message: "Failed to generate PDF", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Generate Word document for rewritten contract
  app.post("/api/contracts/generate-docx", isUser, async (req, res) => {
    try {
      const { contractContent, contractName } = req.body;
      
      if (!contractContent || !contractName) {
        return res.status(400).json({ 
          message: "Contract content and name are required" 
        });
      }

      // Generate Word document from contract content
      const docxPath = await generateContractDocx(contractContent, contractName);
      
      // Get the filename from the path
      const filename = path.basename(docxPath);
      
      // Set headers for Word document download
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Send the file
      res.sendFile(docxPath, (err) => {
        if (err) {
          console.error("Error sending Word file:", err);
          if (!res.headersSent) {
            res.status(500).json({ message: "Failed to download Word document" });
          }
        } else {
          // Clean up the temporary file after sending
          setTimeout(() => {
            fs.unlink(docxPath, (unlinkErr) => {
              if (unlinkErr) {
                console.error("Error deleting temporary Word document:", unlinkErr);
              }
            });
          }, 5000); // Delete after 5 seconds
        }
      });
      
    } catch (error) {
      console.error("Error generating contract Word document:", error);
      res.status(500).json({ 
        message: "Failed to generate Word document", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Generate PDF report for contract analysis
  app.post("/api/contracts/generate-analysis-pdf", isUser, async (req, res) => {
    try {
      const {
        contractName,
        counterpartyName,
        analysisDate,
        reviewerAccount,
        aiProvider,
        reviewInstructions,
        riskScore,
        analysis,
        keyIssues,
        recommendations
      } = req.body;

      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();

      // Set up fonts and colors
      doc.setFont('helvetica');
      
      // Header
      doc.setFontSize(20);
      doc.setTextColor(37, 99, 235); // Blue color
      doc.text('CONTRACT ANALYSIS REPORT', 20, 25);
      
      // Header line
      doc.setDrawColor(221, 221, 221);
      doc.line(20, 30, 190, 30);
      
      let yPosition = 45;
      
      // Contract details
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(`Contract: ${contractName}`, 20, yPosition);
      yPosition += 6;
      doc.text(`Counterparty: ${counterpartyName}`, 20, yPosition);
      yPosition += 6;
      doc.text(`Analysis Date: ${analysisDate}`, 20, yPosition);
      yPosition += 6;
      doc.text(`Reviewed by: ${reviewerAccount}`, 20, yPosition);
      yPosition += 6;
      doc.text(`AI Provider: ${aiProvider}`, 20, yPosition);
      yPosition += 6;
      doc.text(`Review Instructions: ${reviewInstructions}`, 20, yPosition);
      yPosition += 15;

      // Risk Assessment (if available)
      if (riskScore !== null) {
        doc.setFontSize(14);
        doc.setTextColor(31, 41, 55);
        doc.text('RISK ASSESSMENT', 20, yPosition);
        yPosition += 10;
        
        // Risk score box
        const riskLevel = riskScore >= 7 ? 'High Risk' : riskScore >= 4 ? 'Medium Risk' : 'Low Risk';
        const riskColor = riskScore >= 7 ? [239, 68, 68] : riskScore >= 4 ? [245, 158, 11] : [16, 185, 129];
        
        doc.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
        doc.rect(20, yPosition - 5, 5, 8, 'F');
        
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text(`Risk Score: ${riskScore}/10 - ${riskLevel}`, 30, yPosition);
        yPosition += 15;
      }

      // Parse and render the structured analysis content
      const sections = parseStructuredAnalysis(analysis);
      
      // If no structured sections found, render the full analysis as fallback
      if (!sections.executiveSummary && !sections.disclaimer && !sections.riskAssessment && 
          !sections.clauseIssues && !sections.omissions && !sections.recommendations && !sections.keyTakeaways) {
        
        // Full Analysis Text
        doc.setFontSize(14);
        doc.setTextColor(31, 41, 55);
        doc.text('CONTRACT ANALYSIS', 20, yPosition);
        yPosition += 15;
        
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        const analysisLines = doc.splitTextToSize(analysis, 170);
        analysisLines.forEach((line: string) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          doc.text(line, 20, yPosition);
          yPosition += 5;
        });
        yPosition += 10;
        
      } else {
        // Executive Summary
        if (sections.executiveSummary) {
          if (yPosition > 250) {
            doc.addPage();
            yPosition = 20;
          }
          doc.setFontSize(14);
          doc.setTextColor(31, 41, 55);
          doc.text('EXECUTIVE SUMMARY', 20, yPosition);
          yPosition += 10;
          
          doc.setFontSize(10);
          doc.setTextColor(0, 0, 0);
          const summaryLines = doc.splitTextToSize(sections.executiveSummary, 170);
          summaryLines.forEach((line: string) => {
            if (yPosition > 270) {
              doc.addPage();
              yPosition = 20;
            }
            doc.text(line, 20, yPosition);
            yPosition += 5;
          });
          yPosition += 10;
        }
      }

      // Disclaimer
      if (sections.disclaimer) {
        if (yPosition > 250) {
          doc.addPage();
          yPosition = 20;
        }
        doc.setFontSize(12);
        doc.setTextColor(220, 38, 38); // Red color for disclaimer
        doc.text('IMPORTANT DISCLAIMER', 20, yPosition);
        yPosition += 8;
        
        doc.setFontSize(9);
        doc.setTextColor(0, 0, 0);
        const disclaimerLines = doc.splitTextToSize(sections.disclaimer, 170);
        disclaimerLines.forEach((line: string) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          doc.text(line, 20, yPosition);
          yPosition += 4;
        });
        yPosition += 12;
      }

      // Clause-Specific Issues Table
      if (sections.clauseIssues && sections.clauseIssues.length > 0) {
        yPosition = renderTable(doc, 'CLAUSE-SPECIFIC ISSUES', sections.clauseIssues, yPosition, [
          { header: 'Clause Number', width: 40 },
          { header: 'Issue Description', width: 70 },
          { header: 'Proposed Amendment', width: 60 }
        ]);
      }

      // Contract Omissions Table
      if (sections.omissions && sections.omissions.length > 0) {
        yPosition = renderTable(doc, 'CONTRACT OMISSIONS', sections.omissions, yPosition, [
          { header: 'Missing Element', width: 80 },
          { header: 'Proposed Solution', width: 90 }
        ]);
      }

      // General Recommendations
      if (sections.recommendations && sections.recommendations.length > 0) {
        if (yPosition > 240) {
          doc.addPage();
          yPosition = 20;
        }
        doc.setFontSize(14);
        doc.setTextColor(31, 41, 55);
        doc.text('GENERAL RECOMMENDATIONS', 20, yPosition);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        sections.recommendations.forEach((rec: string) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          const recLines = doc.splitTextToSize(`• ${rec}`, 165);
          recLines.forEach((line: string) => {
            doc.text(line, 25, yPosition);
            yPosition += 5;
          });
          yPosition += 2;
        });
        yPosition += 10;
      }

      // Key Takeaways
      if (sections.keyTakeaways && sections.keyTakeaways.length > 0) {
        if (yPosition > 240) {
          doc.addPage();
          yPosition = 20;
        }
        doc.setFontSize(14);
        doc.setTextColor(31, 41, 55);
        doc.text('KEY TAKEAWAYS', 20, yPosition);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        sections.keyTakeaways.forEach((takeaway: string) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          const takeawayLines = doc.splitTextToSize(`• ${takeaway}`, 165);
          takeawayLines.forEach((line: string) => {
            doc.text(line, 25, yPosition);
            yPosition += 5;
          });
          yPosition += 2;
        });
        yPosition += 10;
      }

      // Key Issues
      if (keyIssues && keyIssues.length > 0) {
        if (yPosition > 250) {
          doc.addPage();
          yPosition = 20;
        }
        
        doc.setFontSize(14);
        doc.setTextColor(31, 41, 55);
        doc.text('KEY ISSUES IDENTIFIED', 20, yPosition);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        
        keyIssues.forEach((issue: string, index: number) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          const issueLines = doc.splitTextToSize(`${index + 1}. ${issue}`, 165);
          issueLines.forEach((line: string) => {
            doc.text(line, 25, yPosition);
            yPosition += 5;
          });
          yPosition += 3;
        });
        
        yPosition += 10;
      }

      // Recommendations
      if (recommendations && recommendations.length > 0) {
        if (yPosition > 250) {
          doc.addPage();
          yPosition = 20;
        }
        
        doc.setFontSize(14);
        doc.setTextColor(31, 41, 55);
        doc.text('RECOMMENDATIONS', 20, yPosition);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        
        recommendations.forEach((rec: string, index: number) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          const recLines = doc.splitTextToSize(`${index + 1}. ${rec}`, 165);
          recLines.forEach((line: string) => {
            doc.text(line, 25, yPosition);
            yPosition += 5;
          });
          yPosition += 3;
        });
      }

      // Footer
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        doc.text(`Generated by Buybill Contract Analysis System on ${new Date().toLocaleString()}`, 20, 285);
        doc.text(`Page ${i} of ${pageCount}`, 170, 285);
      }

      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="contract-analysis-${contractName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf"`);
      res.send(pdfBuffer);

    } catch (error) {
      console.error("Error generating analysis PDF:", error);
      res.status(500).json({ message: "Failed to generate PDF report" });
    }
  });

  // Helper function to parse structured analysis content
  function parseStructuredAnalysis(analysis: string) {
    const sections: any = {};
    
    // Extract Executive Summary
    const summaryMatch = analysis.match(/\*\*EXECUTIVE SUMMARY\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (summaryMatch) {
      sections.executiveSummary = summaryMatch[1].trim();
    }
    
    // Extract Disclaimer
    const disclaimerMatch = analysis.match(/\*\*DISCLAIMER\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (disclaimerMatch) {
      sections.disclaimer = disclaimerMatch[1].trim();
    }
    
    // Extract Clause Issues Table
    const clauseTableMatch = analysis.match(/\*\*CLAUSE-SPECIFIC ISSUES\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (clauseTableMatch) {
      sections.clauseIssues = parseTableFromText(clauseTableMatch[1]);
    }
    
    // Extract Omissions Table
    const omissionsTableMatch = analysis.match(/\*\*CONTRACT OMISSIONS\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (omissionsTableMatch) {
      sections.omissions = parseTableFromText(omissionsTableMatch[1]);
    }
    
    // Extract Recommendations
    const recMatch = analysis.match(/\*\*GENERAL RECOMMENDATIONS\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (recMatch) {
      sections.recommendations = recMatch[1].split('•').map(item => item.trim()).filter(item => item.length > 0);
    }
    
    // Extract Key Takeaways
    const takeawaysMatch = analysis.match(/\*\*KEY TAKEAWAYS\*\*([\s\S]*?)(?=\*\*|$)/i);
    if (takeawaysMatch) {
      sections.keyTakeaways = takeawaysMatch[1].split('•').map(item => item.trim()).filter(item => item.length > 0);
    }
    
    return sections;
  }

  // Helper function to parse table data from text
  function parseTableFromText(tableText: string) {
    const lines = tableText.split('\n').filter(line => line.trim());
    const tableData = [];
    
    // Look for lines that contain pipe characters for table structure
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Skip header separators and empty lines
      if (line.includes('---') || line.includes('===') || !line.includes('|')) {
        continue;
      }
      
      // Parse table row
      const cells = line.split('|').map(cell => cell.trim()).filter(cell => cell.length > 0);
      
      // Only include rows with meaningful content (not just headers)
      if (cells.length >= 2 && !cells.every(cell => /^[A-Z\s]+$/.test(cell))) {
        tableData.push(cells);
      }
    }
    
    return tableData;
  }

  // Helper function to render a table in the PDF
  function renderTable(doc: any, title: string, tableData: any[], yPosition: number, columns: any[]) {
    if (yPosition > 220) {
      doc.addPage();
      yPosition = 20;
    }
    
    // Table title
    doc.setFontSize(14);
    doc.setTextColor(31, 41, 55);
    doc.text(title, 20, yPosition);
    yPosition += 15;
    
    // Table headers
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.setFillColor(75, 85, 99);
    
    let xPosition = 20;
    columns.forEach(col => {
      doc.rect(xPosition, yPosition - 5, col.width, 8, 'F');
      doc.text(col.header, xPosition + 2, yPosition);
      xPosition += col.width;
    });
    yPosition += 10;
    
    // Table rows
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(8);
    
    tableData.forEach((row, index) => {
      if (yPosition > 260) {
        doc.addPage();
        yPosition = 20;
        
        // Re-render headers on new page
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255);
        doc.setFillColor(75, 85, 99);
        xPosition = 20;
        columns.forEach(col => {
          doc.rect(xPosition, yPosition - 5, col.width, 8, 'F');
          doc.text(col.header, xPosition + 2, yPosition);
          xPosition += col.width;
        });
        yPosition += 10;
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(8);
      }
      
      // Calculate row height needed
      let rowHeight = 8;
      row.forEach((cell: string, cellIndex: number) => {
        if (cellIndex < columns.length && cell) {
          const cellLines = doc.splitTextToSize(cell.toString(), columns[cellIndex].width - 4);
          rowHeight = Math.max(rowHeight, cellLines.length * 4 + 2);
        }
      });
      
      // Alternate row colors
      if (index % 2 === 0) {
        doc.setFillColor(249, 250, 251);
        doc.rect(20, yPosition - 2, columns.reduce((sum, col) => sum + col.width, 0), rowHeight, 'F');
      }
      
      // Draw cell borders and content
      xPosition = 20;
      row.forEach((cell: string, cellIndex: number) => {
        if (cellIndex < columns.length) {
          // Cell border
          doc.setDrawColor(200, 200, 200);
          doc.rect(xPosition, yPosition - 2, columns[cellIndex].width, rowHeight);
          
          // Cell content
          if (cell) {
            const cellLines = doc.splitTextToSize(cell.toString(), columns[cellIndex].width - 4);
            cellLines.forEach((line: string, lineIndex: number) => {
              doc.text(line, xPosition + 2, yPosition + 2 + (lineIndex * 4));
            });
          }
          xPosition += columns[cellIndex].width;
        }
      });
      
      yPosition += rowHeight + 2;
    });
    
    return yPosition + 10;
  }
  
  // User routes - Organization-aware
  app.get("/api/users", isOrgAdmin, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Get all users associated with current organization
      const orgUsers = await db
        .select({
          id: users.id,
          username: users.username,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          jobTitle: users.jobTitle,
          lastLogin: users.lastLogin,
          lastActive: users.lastActive,
          createdAt: users.createdAt,
          role: userOrganizations.role
        })
        .from(userOrganizations)
        .innerJoin(users, eq(userOrganizations.userId, users.id))
        .where(eq(userOrganizations.companyId, currentOrgId));
      
      res.json(orgUsers);
    } catch (error) {
      console.error("Error fetching organization users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get a specific user (organization administrators only)
  app.get("/api/users/:id", isOrgAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Get user and their role in current organization
      const userInOrg = await db
        .select({
          id: users.id,
          username: users.username,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          jobTitle: users.jobTitle,
          lastLogin: users.lastLogin,
          lastActive: users.lastActive,
          createdAt: users.createdAt,
          role: userOrganizations.role
        })
        .from(userOrganizations)
        .innerJoin(users, eq(userOrganizations.userId, users.id))
        .where(
          and(
            eq(userOrganizations.userId, userId),
            eq(userOrganizations.companyId, currentOrgId)
          )
        )
        .limit(1);
      
      if (userInOrg.length === 0) {
        return res.status(404).json({ message: "User not found in current organization" });
      }
      
      res.json(userInOrg[0]);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Create a new user in current organization (organization administrators only)
  app.post("/api/users", isOrgAdmin, async (req, res) => {
    try {
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Validate request body
      const userData = z.object({
        email: z.string().email(),
        firstName: z.string().min(2),
        lastName: z.string().min(2),
        role: z.enum(["administrator", "user", "viewer"]),
        jobTitle: z.string().optional()
      }).parse(req.body);
      
      // Check if user already exists and handle multi-org scenario
      const existingUsers = await storage.getUsersByEmail(userData.email);
      let newUser;
      let username;
      let temporaryPassword = null;
      
      if (existingUsers.length > 0) {
        // User exists - check if already in current organization
        const existingUser = existingUsers[0];
        const existingAssociation = await db
          .select()
          .from(userOrganizations)
          .where(
            and(
              eq(userOrganizations.userId, existingUser.id),
              eq(userOrganizations.companyId, currentOrgId)
            )
          )
          .limit(1);
        
        if (existingAssociation.length > 0) {
          return res.status(409).json({ message: "User is already a member of this organization" });
        }
        
        // Add existing user to current organization
        await db.insert(userOrganizations).values({
          userId: existingUser.id,
          companyId: currentOrgId,
          role: userData.role
        });
        
        // Update lastOrgId to current organization
        await storage.updateUser(existingUser.id, { lastOrgId: currentOrgId });
        
        newUser = existingUser;
        username = existingUser.username;
        
      } else {
        // New user - generate username and password
        const baseUsername = `${userData.firstName.toLowerCase()}.${userData.lastName.toLowerCase()}`;
        username = `${baseUsername}1`;
        let counter = 1;
        
        // Check if username exists and increment until we find a unique one
        while (true) {
          const existingUser = await storage.getUserByUsername(username);
          if (!existingUser) {
            break;
          }
          counter++;
          username = `${baseUsername}${counter}`;
        }
        
        temporaryPassword = generateSecurePassword(12);
        const hashedPassword = await hashPassword(temporaryPassword);
        
        // Create new user and organization association in transaction
        newUser = await db.transaction(async (tx) => {
          // Create the user record
          const [createdUser] = await tx.insert(users).values({
            username,
            password: hashedPassword,
            firstName: userData.firstName,
            lastName: userData.lastName,
            email: userData.email,
            role: "user", // Default role, actual role is set in organization association
            companyId: null, // No longer using single company association
            jobTitle: userData.jobTitle || null,
            resetToken: null,
            resetTokenExpiry: null,
            failedLoginAttempts: 0,
            lastLogin: null,
            lastActive: null,
            isLocked: false,
            createdAt: new Date(),
            lastOrgId: currentOrgId
          }).returning();

          // Create user-organization association with specified role
          await tx.insert(userOrganizations).values({
            userId: createdUser.id,
            companyId: currentOrgId,
            role: userData.role
          });

          return createdUser;
        });
      }
      
      // Don't return the password in the response
      const { password, ...userWithoutPassword } = newUser;
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "created",
        details: `Created user: ${newUser.firstName} ${newUser.lastName} with role ${userData.role}`,
        entityType: "user",
        entityId: newUser.id
      });
      
      let emailSent = false;
      
      // Send invitation email
      if (process.env.SENDGRID_API_KEY) {
        // Get company info for the email using current organization
        const company = await storage.getCompany(currentOrgId);
        
        if (!company) {
          console.error("Failed to find organization for credentials email");
        } else {
          // Send credentials email via SendGrid
          emailSent = await sendUserCredentialsEmail(
            userData.email,
            userData.firstName,
            `${req.user!.firstName} ${req.user!.lastName}`,
            company.name || "your organization",
            userData.role,
            username,
            temporaryPassword
          );
          
          if (emailSent) {
            // Log email sent activity
            await storage.createActivity({
              userId: req.user!.id,
              action: "sent credentials",
              details: `Sent user credentials email to ${userData.email}`,
              entityType: "user",
              entityId: newUser.id
            });
            
            console.log(`User credentials email sent to ${userData.email}`);
          } else {
            console.error(`Failed to send credentials email to ${userData.email}`);
          }
        }
      } else {
        console.warn("SENDGRID_API_KEY not set, skipping credentials email");
      }
      
      // Use the production login link
      const loginLink = 'https://app.buybill.co/auth';
      
      res.status(201).json({
        ...userWithoutPassword,
        invitationSent: emailSent,
        loginLink: loginLink,
        username: username,
        temporaryPassword: emailSent ? null : temporaryPassword, // Only show password if email failed
        message: emailSent 
          ? "User created and credentials email sent successfully" 
          : "User created. Email failed - please share the login credentials manually"
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  // Update user in current organization (organization administrators only)
  app.patch("/api/users/:id", isOrgAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }

      // Check if user exists in current organization
      const userInOrg = await db
        .select({
          userId: users.id,
          role: userOrganizations.role
        })
        .from(userOrganizations)
        .innerJoin(users, eq(userOrganizations.userId, users.id))
        .where(
          and(
            eq(userOrganizations.userId, userId),
            eq(userOrganizations.companyId, currentOrgId)
          )
        )
        .limit(1);
      
      if (userInOrg.length === 0) {
        return res.status(404).json({ message: "User not found in current organization" });
      }
      
      // Parse and validate the update data
      const updateSchema = z.object({
        role: z.enum(["administrator", "user", "viewer"]).optional(),
        firstName: z.string().min(2).optional(),
        lastName: z.string().min(2).optional(),
        email: z.string().email().optional(),
        jobTitle: z.string().optional(),
      });
      
      const updateData = updateSchema.parse(req.body);
      
      // If changing role from admin to something else, ensure there's at least one admin left
      if (updateData.role && userInOrg[0].role === "administrator" && updateData.role !== "administrator") {
        const orgAdmins = await db
          .select({ count: sql<number>`count(*)` })
          .from(userOrganizations)
          .where(
            and(
              eq(userOrganizations.companyId, currentOrgId),
              eq(userOrganizations.role, "administrator")
            )
          );
        
        if (orgAdmins[0].count <= 1) {
          return res.status(400).json({ 
            message: "Cannot change role: There must be at least one administrator in the organization" 
          });
        }
      }
      
      // Update user organization role if provided
      if (updateData.role) {
        await db
          .update(userOrganizations)
          .set({ role: updateData.role })
          .where(
            and(
              eq(userOrganizations.userId, userId),
              eq(userOrganizations.companyId, currentOrgId)
            )
          );
      }

      // Update user profile data
      const userUpdateData: any = {};
      if (updateData.firstName) userUpdateData.firstName = updateData.firstName;
      if (updateData.lastName) userUpdateData.lastName = updateData.lastName;
      if (updateData.jobTitle) userUpdateData.jobTitle = updateData.jobTitle;
      
      // Check if we're updating to a new email that already exists
      if (updateData.email) {
        const user = await storage.getUser(userId);
        if (user && updateData.email !== user.email) {
          const existingUsers = await storage.getUsersByEmail(updateData.email);
          if (existingUsers.length > 0) {
            return res.status(400).json({ message: "Email address is already in use" });
          }
          userUpdateData.email = updateData.email;
        }
      }
      
      // Apply user profile updates if any
      if (Object.keys(userUpdateData).length > 0) {
        await storage.updateUser(userId, userUpdateData);
      }
      
      // Fetch updated user with role
      const updatedUserData = await db
        .select({
          id: users.id,
          username: users.username,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
          jobTitle: users.jobTitle,
          lastLogin: users.lastLogin,
          lastActive: users.lastActive,
          createdAt: users.createdAt,
          role: userOrganizations.role
        })
        .from(userOrganizations)
        .innerJoin(users, eq(userOrganizations.userId, users.id))
        .where(
          and(
            eq(userOrganizations.userId, userId),
            eq(userOrganizations.companyId, currentOrgId)
          )
        )
        .limit(1);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "updated",
        details: `Updated user: ${updatedUserData[0].firstName} ${updatedUserData[0].lastName} (role: ${updateData.role || 'unchanged'})`,
        entityType: "user",
        entityId: userId
      });
      
      res.json(updatedUserData[0]);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  // Remove user from current organization (organization administrators only)
  app.delete("/api/users/:id", isOrgAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      // Prevent self-removal
      if (userId === req.user!.id) {
        return res.status(400).json({ message: "You cannot remove yourself from the organization" });
      }
      
      // Check if user exists in current organization
      const userInOrg = await db
        .select({
          userId: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          role: userOrganizations.role
        })
        .from(userOrganizations)
        .innerJoin(users, eq(userOrganizations.userId, users.id))
        .where(
          and(
            eq(userOrganizations.userId, userId),
            eq(userOrganizations.companyId, currentOrgId)
          )
        )
        .limit(1);
      
      if (userInOrg.length === 0) {
        return res.status(404).json({ message: "User not found in current organization" });
      }
      
      // If removing an admin, ensure there's at least one admin left
      if (userInOrg[0].role === "administrator") {
        const orgAdmins = await db
          .select({ count: sql<number>`count(*)` })
          .from(userOrganizations)
          .where(
            and(
              eq(userOrganizations.companyId, currentOrgId),
              eq(userOrganizations.role, "administrator")
            )
          );
        
        if (orgAdmins[0].count <= 1) {
          return res.status(400).json({ 
            message: "Cannot remove user: There must be at least one administrator in the organization" 
          });
        }
      }
      
      // Remove user from organization (don't delete user entirely)
      await db
        .delete(userOrganizations)
        .where(
          and(
            eq(userOrganizations.userId, userId),
            eq(userOrganizations.companyId, currentOrgId)
          )
        );
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "removed",
        details: `Removed user from organization: ${userInOrg[0].firstName} ${userInOrg[0].lastName}`,
        entityType: "user",
        entityId: userId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  // Static file serving routes
  app.get("/api/files/:type/:filename", isAuthenticated, async (req, res) => {
    try {
      const { type, filename } = req.params;
      
      // Determine which folder to look in
      let folderPath = "uploads/";
      if (type === "certifications") {
        folderPath += "certifications/";
      } else if (type === "insurances") {
        folderPath += "insurances/";
      } else if (type === "contracts") {
        folderPath += "contracts/";
      } else {
        folderPath += "general/";
      }
      
      // Construct the full file path
      const filePath = path.join(folderPath, filename);
      
      // Check if the file exists
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "File not found" });
      }
      
      // If it's a certification, insurance, or contract file, we need to check if the user has access
      if (type === "certifications" || type === "insurances" || type === "contracts") {
        // For certifications, insurances, and contracts, we need to find the entity by file path
        let entityId: number | null = null;
        let entityCompanyId: number | null = null;
        
        if (type === "certifications") {
          // Get all certifications for the user's company
          const allCertifications = await storage.getCertificationsByCompany(req.user!.companyId!);
          
          // Find the certification with matching file path
          const certification = allCertifications.find(cert => cert.certificateFile && cert.certificateFile.includes(filename));
          
          if (certification) {
            entityId = certification.id;
            entityCompanyId = certification.companyId;
          }
        } else if (type === "insurances") {
          // For insurances, do the same check
          const allInsurances = await storage.getInsurancesByCompany(req.user!.companyId!);
          const insurance = allInsurances.find(ins => ins.certificateFile && ins.certificateFile.includes(filename));
          
          if (insurance) {
            entityId = insurance.id;
            entityCompanyId = insurance.companyId;
          }
        } else if (type === "contracts") {
          // For contracts, do the same check
          const allContracts = await storage.getContractsByCompany(req.user!.companyId!);
          const contract = allContracts.find(cont => cont.contractFile && cont.contractFile.includes(filename));
          
          if (contract) {
            entityId = contract.id;
            entityCompanyId = contract.companyId;
          }
        }
        
        // If the entity doesn't exist or doesn't belong to the user's company, deny access
        if (!entityId || entityCompanyId !== req.user!.companyId) {
          return res.status(403).json({ message: "Forbidden: You don't have access to this file" });
        }
      }
      
      // Set appropriate content type
      if (filename.endsWith('.pdf')) {
        res.setHeader('Content-Type', 'application/pdf');
      } else if (filename.endsWith('.jpg') || filename.endsWith('.jpeg')) {
        res.setHeader('Content-Type', 'image/jpeg');
      } else if (filename.endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
      }
      
      // Serve the file
      res.sendFile(path.resolve(filePath));
    } catch (error) {
      console.error("Error serving file:", error);
      res.status(500).json({ message: "Failed to serve file" });
    }
  });

  // Admin routes for analytics

  // Get all users with expanded details - admin only
  app.get("/api/admin/users", isAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      
      // Enrich user data with company info and membership count
      const enrichedUsers = await Promise.all(users.map(async (user) => {
        let companyName = "Unassigned";
        if (user.companyId) {
          const company = await storage.getCompany(user.companyId);
          companyName = company?.name || "Unknown";
        }
        
        // Get user's organization memberships
        const memberships = await storage.getUserOrganizations(user.id);
        
        // Determine lock status
        const isCurrentlyLocked = user.isLocked || (
          user.lockedUntil ? new Date(user.lockedUntil) > new Date() : false
        );
        
        return {
          id: user.id,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          jobTitle: user.jobTitle,
          role: user.role,
          companyId: user.companyId,
          companyName,
          membershipCount: memberships.length,
          lastActive: user.lastActive,
          isLocked: isCurrentlyLocked,
          failedLoginAttempts: user.failedLoginAttempts || 0,
          lockedUntil: user.lockedUntil,
          createdAt: user.createdAt,
        };
      }));
      
      res.json(enrichedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get user registration count by month - admin only
  app.get("/api/admin/users/monthly", isAdmin, async (req, res) => {
    try {
      const usersByMonth = await storage.getUserCountByMonth();
      res.json(usersByMonth);
    } catch (error) {
      console.error("Error fetching user statistics:", error);
      res.status(500).json({ message: "Failed to fetch user statistics" });
    }
  });

  // Get company registration count by month - admin only
  app.get("/api/admin/companies/monthly", isAdmin, async (req, res) => {
    try {
      const companiesByMonth = await storage.getCompanyCountByMonth();
      res.json(companiesByMonth);
    } catch (error) {
      console.error("Error fetching company statistics:", error);
      res.status(500).json({ message: "Failed to fetch company statistics" });
    }
  });

  // Get total organization count - admin only
  app.get("/api/admin/organizations/count", isAdmin, async (req, res) => {
    try {
      // Count unique organizations that have users associated with them
      const result = await db
        .select({ count: sql<number>`count(distinct ${userOrganizations.companyId})` })
        .from(userOrganizations);
      
      const totalOrganizations = result[0]?.count || 0;
      res.json({ totalOrganizations });
    } catch (error) {
      console.error("Error fetching organization count:", error);
      res.status(500).json({ message: "Failed to fetch organization count" });
    }
  });

  // Get login count by month - admin only
  app.get("/api/admin/logins/monthly", isAdmin, async (req, res) => {
    try {
      const loginsByMonth = await storage.getLoginCountByMonth();
      res.json(loginsByMonth);
    } catch (error) {
      console.error("Error fetching login statistics:", error);
      res.status(500).json({ message: "Failed to fetch login statistics" });
    }
  });

  // Update organization details - admin only
  app.patch("/api/admin/organizations/:id", isAdmin, async (req, res) => {
    try {
      const companyId = parseInt(req.params.id);
      
      // Parse request body but exclude uniqueId to prevent it from being overwritten
      const requestData = insertCompanySchema.partial().parse(req.body);
      
      // Remove uniqueId from the data to be updated (admins shouldn't change uniqueId)
      const { uniqueId, ...companyData } = requestData;
      
      // Get the existing company to verify it exists
      const existingCompany = await storage.getCompany(companyId);
      
      if (!existingCompany) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      const updatedCompany = await storage.updateCompany(companyId, companyData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        entityType: "company",
        entityId: companyId,
        details: `Admin updated organization: ${updatedCompany.name}`,
      });
      
      res.json(updatedCompany);
    } catch (error: any) {
      console.error("Error updating organization:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid data format", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update organization" });
    }
  });

  // Update user details - admin only
  app.patch("/api/admin/users/:id", isAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      // Get the existing user
      const existingUser = await storage.getUser(userId);
      if (!existingUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Parse allowed fields for admin updates
      const updateData: Partial<User> = {};
      
      if (req.body.role !== undefined) {
        // Security: Prevent demoting the last administrator
        if (existingUser.role === "administrator" && req.body.role !== "administrator") {
          // Count total administrators
          const allUsers = await storage.getAllUsers();
          const adminCount = allUsers.filter(u => u.role === "administrator").length;
          
          if (adminCount <= 1) {
            return res.status(400).json({ 
              message: "Cannot demote the last administrator. Please assign another administrator first." 
            });
          }
        }
        updateData.role = req.body.role;
      }
      
      if (req.body.companyId !== undefined) {
        // Verify company exists
        if (req.body.companyId !== null) {
          const company = await storage.getCompany(req.body.companyId);
          if (!company) {
            return res.status(400).json({ message: "Invalid company ID" });
          }
        }
        updateData.companyId = req.body.companyId;
      }
      
      if (req.body.jobTitle !== undefined) {
        updateData.jobTitle = req.body.jobTitle;
      }
      
      if (req.body.firstName !== undefined) {
        updateData.firstName = req.body.firstName;
      }
      
      if (req.body.lastName !== undefined) {
        updateData.lastName = req.body.lastName;
      }
      
      // Unlock account if requested
      if (req.body.unlock === true) {
        updateData.isLocked = false;
        updateData.failedLoginAttempts = 0;
        updateData.lockedUntil = null;
      }
      
      // Update notification preferences if provided
      if (req.body.emailNotificationFrequency !== undefined) {
        updateData.emailNotificationFrequency = req.body.emailNotificationFrequency;
      }
      if (req.body.systemNotificationsEnabled !== undefined) {
        updateData.systemNotificationsEnabled = req.body.systemNotificationsEnabled;
      }
      if (req.body.educationalEmailsEnabled !== undefined) {
        updateData.educationalEmailsEnabled = req.body.educationalEmailsEnabled;
      }
      if (req.body.marketingEmailsEnabled !== undefined) {
        updateData.marketingEmailsEnabled = req.body.marketingEmailsEnabled;
      }
      
      const updatedUser = await storage.updateUser(userId, updateData);
      
      // Log activity
      const changes = Object.keys(updateData).join(", ");
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        entityType: "user",
        entityId: userId,
        details: `Admin updated user ${existingUser.username}: ${changes}`,
      });
      
      res.json(updatedUser);
    } catch (error: any) {
      console.error("Error updating user:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ message: "Invalid data format", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  // Get users for a specific organization - admin only
  app.get("/api/admin/organizations/:id/users", isAdmin, async (req, res) => {
    try {
      const orgId = parseInt(req.params.id);
      
      if (isNaN(orgId)) {
        return res.status(400).json({ message: "Invalid organization ID" });
      }
      
      const users = await storage.getUsersByOrganization(orgId);
      res.json(users);
    } catch (error) {
      console.error("Error fetching organization users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Create new user in organization - admin only
  app.post("/api/admin/organizations/:id/users", isAdmin, async (req, res) => {
    try {
      const companyId = parseInt(req.params.id);
      
      // Verify company exists
      const company = await storage.getCompany(companyId);
      if (!company) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Validate request body (same as POST /api/users)
      const userData = z.object({
        email: z.string().email(),
        firstName: z.string().min(2),
        lastName: z.string().min(2),
        role: z.enum(["administrator", "user", "viewer"]),
        jobTitle: z.string().optional()
      }).parse(req.body);
      
      // Check if user already exists and handle multi-org scenario
      const existingUsers = await storage.getUsersByEmail(userData.email);
      let newUser;
      let username;
      let temporaryPassword = null;
      
      if (existingUsers.length > 0) {
        // User exists - check if already in target organization
        const existingUser = existingUsers[0];
        const existingAssociation = await db
          .select()
          .from(userOrganizations)
          .where(
            and(
              eq(userOrganizations.userId, existingUser.id),
              eq(userOrganizations.companyId, companyId)
            )
          )
          .limit(1);
        
        if (existingAssociation.length > 0) {
          return res.status(409).json({ message: "User is already a member of this organization" });
        }
        
        // Add existing user to target organization
        await db.insert(userOrganizations).values({
          userId: existingUser.id,
          companyId: companyId,
          role: userData.role
        });
        
        // Update lastOrgId to target organization
        await storage.updateUser(existingUser.id, { lastOrgId: companyId });
        
        newUser = existingUser;
        username = existingUser.username;
        
      } else {
        // New user - generate username and password
        const baseUsername = `${userData.firstName.toLowerCase()}.${userData.lastName.toLowerCase()}`;
        username = `${baseUsername}1`;
        let counter = 1;
        
        // Check if username exists and increment until we find a unique one
        while (true) {
          const existingUser = await storage.getUserByUsername(username);
          if (!existingUser) {
            break;
          }
          counter++;
          username = `${baseUsername}${counter}`;
        }
        
        temporaryPassword = generateSecurePassword(12);
        const hashedPassword = await hashPassword(temporaryPassword);
        
        // Create new user and organization association in transaction
        newUser = await db.transaction(async (tx) => {
          // Create the user record
          const [createdUser] = await tx.insert(users).values({
            username,
            password: hashedPassword,
            firstName: userData.firstName,
            lastName: userData.lastName,
            email: userData.email,
            role: "user", // Default role, actual role is set in organization association
            companyId: null, // No longer using single company association
            jobTitle: userData.jobTitle || null,
            resetToken: null,
            resetTokenExpiry: null,
            failedLoginAttempts: 0,
            lastLogin: null,
            lastActive: null,
            isLocked: false,
            createdAt: new Date(),
            lastOrgId: companyId
          }).returning();

          // Create user-organization association with specified role
          await tx.insert(userOrganizations).values({
            userId: createdUser.id,
            companyId: companyId,
            role: userData.role
          });

          return createdUser;
        });
      }
      
      // Don't return the password in the response
      const { password, ...userWithoutPassword } = newUser;
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "created",
        entityType: "user",
        entityId: newUser.id,
        details: `Admin created user ${newUser.firstName} ${newUser.lastName} with role ${userData.role} for organization ${company.name}`,
      });
      
      let emailSent = false;
      
      // Send invitation email
      if (process.env.SENDGRID_API_KEY) {
        // Send credentials email via SendGrid
        emailSent = await sendUserCredentialsEmail(
          userData.email,
          userData.firstName,
          `${req.user.firstName} ${req.user.lastName}`,
          company.name || "your organization",
          userData.role,
          username,
          temporaryPassword
        );
        
        if (emailSent) {
          // Log email sent activity
          await storage.createActivity({
            userId: req.user.id,
            action: "sent credentials",
            entityType: "user",
            entityId: newUser.id,
            details: `Sent user credentials email to ${userData.email}`,
          });
          
          console.log(`Admin sent credentials email to ${userData.email}`);
        } else {
          console.error(`Failed to send credentials email to ${userData.email}`);
        }
      } else {
        console.warn("SENDGRID_API_KEY not set, skipping credentials email");
      }
      
      // Use the production login link
      const loginLink = 'https://app.buybill.co/auth';
      
      res.status(201).json({
        ...userWithoutPassword,
        invitationSent: emailSent,
        loginLink: loginLink,
        username: username,
        temporaryPassword: emailSent ? null : temporaryPassword, // Only show password if email failed
        message: emailSent 
          ? "User created and credentials email sent successfully" 
          : "User created. Email failed - please share the login credentials manually"
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  // Update user role in organization - admin only
  app.patch("/api/admin/organizations/:orgId/users/:userId", isAdmin, async (req, res) => {
    try {
      const orgId = parseInt(req.params.orgId);
      const userId = parseInt(req.params.userId);
      
      if (isNaN(orgId) || isNaN(userId)) {
        return res.status(400).json({ message: "Invalid organization or user ID" });
      }
      
      // Verify organization exists
      const organization = await storage.getCompany(orgId);
      if (!organization) {
        return res.status(404).json({ message: "Organization not found" });
      }
      
      // Verify user exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Parse and validate update data
      const updateSchema = z.object({
        role: z.enum(["administrator", "user", "viewer"]).optional(),
        firstName: z.string().min(2).optional(),
        lastName: z.string().min(2).optional(),
        jobTitle: z.string().optional(),
      });
      
      const updateData = updateSchema.parse(req.body);
      
      // Update organization-specific role if provided
      if (updateData.role) {
        try {
          await storage.updateUserOrganizationRole(orgId, userId, updateData.role);
        } catch (error: any) {
          if (error.message.includes('last administrator')) {
            return res.status(400).json({ 
              message: "Cannot demote the last administrator in this organization" 
            });
          }
          throw error;
        }
      }
      
      // Update user fields (firstName, lastName, jobTitle) in users table
      const userUpdateData: Partial<User> = {};
      if (updateData.firstName) userUpdateData.firstName = updateData.firstName;
      if (updateData.lastName) userUpdateData.lastName = updateData.lastName;
      if (updateData.jobTitle !== undefined) userUpdateData.jobTitle = updateData.jobTitle;
      
      if (Object.keys(userUpdateData).length > 0) {
        await storage.updateUser(userId, userUpdateData);
      }
      
      // Log activity
      const changes = [];
      if (updateData.role) changes.push(`role to ${updateData.role}`);
      if (updateData.firstName) changes.push(`first name to ${updateData.firstName}`);
      if (updateData.lastName) changes.push(`last name to ${updateData.lastName}`);
      if (updateData.jobTitle !== undefined) changes.push(`job title to ${updateData.jobTitle || 'empty'}`);
      
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        entityType: "user",
        entityId: userId,
        details: `Admin updated ${user.firstName} ${user.lastName} in ${organization.name}: changed ${changes.join(', ')}`,
      });
      
      // Return updated user
      const updatedUser = await storage.getUser(userId);
      res.json(updatedUser);
    } catch (error: any) {
      console.error("Error updating user in organization:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  // Delete user - admin only
  app.delete("/api/admin/users/:id", isAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      // Get the user to be deleted
      const userToDelete = await storage.getUser(userId);
      if (!userToDelete) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Prevent deleting yourself
      if (userId === req.user.id) {
        return res.status(400).json({ message: "You cannot delete your own account" });
      }
      
      // Security: Prevent deleting the last administrator
      if (userToDelete.role === "administrator") {
        const allUsers = await storage.getAllUsers();
        const adminCount = allUsers.filter(u => u.role === "administrator").length;
        
        if (adminCount <= 1) {
          return res.status(400).json({ 
            message: "Cannot delete the last administrator. Please assign another administrator first." 
          });
        }
      }
      
      // Delete user from userOrganizations table
      await db.delete(userOrganizations).where(eq(userOrganizations.userId, userId));
      
      // Delete the user
      await storage.deleteUser(userId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "deleted",
        entityType: "user",
        entityId: userId,
        details: `Admin deleted user ${userToDelete.username}`,
      });
      
      res.json({ success: true, message: "User deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });
  
  // Get company directors for current user's company
  app.get("/api/company-directors", isAuthenticated, async (req, res) => {
    try {
      // Use current organization instead of user's home company
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      const company = await storage.getCompany(currentOrgId);
      
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Return the directors array from the company object
      const directors = company.directors || [];
      console.log(`Found ${directors.length} directors for company ${company.id}`);
      
      res.json(directors);
    } catch (error) {
      console.error("Error fetching company directors:", error);
      res.status(500).json({ message: "Failed to fetch company directors" });
    }
  });

  // Business Document Routes
  app.get("/api/business-documents", isOrgUser, async (req, res) => {
    try {
      // Users can only see business documents for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const documents = await storage.getBusinessDocumentsByCompany(currentOrgId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching business documents:", error);
      res.status(500).json({ message: "Failed to fetch business documents" });
    }
  });

  app.get("/api/business-documents/:id", isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Users can only view documents from their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (document.companyId !== currentOrgId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this document" });
      }
      
      res.json(document);
    } catch (error) {
      console.error("Error fetching business document:", error);
      res.status(500).json({ message: "Failed to fetch business document" });
    }
  });

  app.post("/api/business-documents", isUser, async (req, res) => {
    try {
      // Get current organization ID (not user's home company)
      const companyId = getCurrentOrgId(req);
      if (!companyId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      // Auto-generate document ID based on document type and company
      const documentType = req.body.type;
      const documentId = await storage.generateUniqueDocumentId(documentType, companyId);
      
      // Set isoStandard to "None" if it's empty
      const isoStandard = req.body.isoStandard === "" ? "None" : req.body.isoStandard;
      
      // Ensure dates are properly formatted as Date objects
      let processedData = {
        ...req.body,
        documentId,
        isoStandard,
        companyId: companyId,
        createdBy: req.user.id,
        updatedBy: req.user.id
      };
      
      // Convert string dates to Date objects
      if (typeof processedData.reviewDate === 'string') {
        processedData.reviewDate = new Date(processedData.reviewDate);
      }
      
      if (typeof processedData.createdAt === 'string') {
        processedData.createdAt = new Date(processedData.createdAt);
      }
      
      if (typeof processedData.publishedAt === 'string' && processedData.publishedAt) {
        processedData.publishedAt = new Date(processedData.publishedAt);
      }
      
      if (typeof processedData.archivedAt === 'string' && processedData.archivedAt) {
        processedData.archivedAt = new Date(processedData.archivedAt);
      }
      
      // Now parse with the schema
      const documentData = insertBusinessDocumentSchema.parse(processedData);
      
      // Log successful validation
      console.log("Document successfully validated, creating document in database");
      
      const document = await storage.createBusinessDocument(documentData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "created",
        details: `Created business document: ${document.title}`,
        entityType: "document",
        entityId: document.id
      });
      
      res.status(201).json(document);
    } catch (error) {
      console.error("Error creating business document:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create business document" });
    }
  });

  app.put("/api/business-documents/:id", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Check if user has permission to update this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this document" });
      }
      
      // Handle the review date if provided
      let reviewDate = req.body.reviewDate ? new Date(req.body.reviewDate) : undefined;
      
      const documentData = insertBusinessDocumentSchema.partial().parse({
        ...req.body,
        reviewDate,
        updatedBy: req.user.id
      });
      
      const updatedDocument = await storage.updateBusinessDocument(documentId, documentData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "updated",
        details: `Updated business document: ${updatedDocument!.title}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.json(updatedDocument);
    } catch (error) {
      console.error("Error updating business document:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update business document" });
    }
  });

  app.delete("/api/business-documents/:id", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Check if user has permission to delete this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this document" });
      }
      
      await storage.deleteBusinessDocument(documentId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "deleted",
        details: `Deleted business document: ${document.title}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting business document:", error);
      res.status(500).json({ message: "Failed to delete business document" });
    }
  });

  // Publish a business document
  app.post("/api/business-documents/:id/publish", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Check if user has permission to publish this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to publish this document" });
      }
      
      // Check if user is a director - only directors can publish documents
      const userIsDirector = await isUserDirector(req.user.id, document.companyId);
      if (!userIsDirector) {
        return res.status(403).json({ 
          message: "Only directors can publish documents. Please contact a director listed in the Organisation Profile to approve and publish this document.",
          requiresDirector: true
        });
      }
      
      // Allow publishing of draft documents and republishing of published documents
      if (document.status !== "Draft" && document.status !== "Published") {
        return res.status(400).json({ message: "Only draft and published documents can be published/republished" });
      }
      
      const publishedDocument = await storage.publishBusinessDocument(documentId, req.user.id);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "published",
        details: `Published business document: ${document.title}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.json(publishedDocument);
    } catch (error) {
      console.error("Error publishing business document:", error);
      res.status(500).json({ message: "Failed to publish business document" });
    }
  });

  // Archive a business document
  app.post("/api/business-documents/:id/archive", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Check if user has permission to archive this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to archive this document" });
      }
      
      // Can only archive published documents
      if (document.status !== "Published") {
        return res.status(400).json({ message: "Only published documents can be archived" });
      }
      
      const archivedDocument = await storage.archiveBusinessDocument(documentId, req.user.id);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "archived",
        details: `Archived business document: ${document.title}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.json(archivedDocument);
    } catch (error) {
      console.error("Error archiving business document:", error);
      res.status(500).json({ message: "Failed to archive business document" });
    }
  });

  // Revert a business document to draft
  app.post("/api/business-documents/:id/revert", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Check if user has permission to revert this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to revert this document" });
      }
      
      const revertedDocument = await storage.revertToDraft(documentId, req.user.id);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "reverted",
        details: `Reverted business document to draft: ${document.title}`,
        entityType: "document",
        entityId: documentId
      });
      
      res.json(revertedDocument);
    } catch (error) {
      console.error("Error reverting business document:", error);
      res.status(500).json({ message: "Failed to revert business document" });
    }
  });

  // Create a new version of a business document
  app.post("/api/business-documents/:id/new-version", isUser, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Check if user has permission to create a new version of this document
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this document" });
      }
      
      const newVersionDocument = await storage.createNewVersion(documentId, req.user.id);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "created_version",
        details: `Created new version of business document: ${document.title}`,
        entityType: "document",
        entityId: newVersionDocument!.id
      });
      
      res.json(newVersionDocument);
    } catch (error) {
      console.error("Error creating new version:", error);
      res.status(500).json({ message: "Failed to create new version of business document" });
    }
  });

  // AI Document Generation Route
  app.post("/api/ai/generate-document", isUser, async (req, res) => {
    try {
      const { 
        documentType, 
        topic, 
        standards, 
        title, 
        creatorName,
        companyName,
        currentDate,
        reviewDate
      } = req.body;
      
      if (!documentType || !topic || !title) {
        return res.status(400).json({ message: "Document type, topic, and title are required" });
      }
      
      // Check if xAI API key is configured
      if (!process.env.XAI_API_KEY) {
        return res.status(500).json({ 
          message: "XAI_API_KEY is not configured. Document generation is not available." 
        });
      }
      
      // Get current organization ID (not user's home company)
      const companyId = getCurrentOrgId(req);
      if (!companyId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      
      // Get company info for context
      const company = await storage.getCompany(companyId);
      
      if (!company) {
        return res.status(404).json({ message: "Company information not found" });
      }
      
      // Check if organization has reached their AI usage limit (unless they have Boost subscription)
      if (!company.stripeSubscriptionId) {
        const totalUsageResult = await db
          .select({
            totalCount: sql<number>`COALESCE(SUM(${aiChatUsage.requestCount}), 0)`
          })
          .from(aiChatUsage)
          .where(eq(aiChatUsage.companyId, companyId));
        
        const totalUsage = totalUsageResult[0]?.totalCount || 0;
        const freeLimit = 10;
        
        if (totalUsage >= freeLimit) {
          return res.status(403).json({ 
            message: "You have used all 10 free AI interactions. Please upgrade to Boost for unlimited AI access.",
            limitReached: true,
            upgradeUrl: "/upgrade"
          });
        }
      }
      
      // Import OpenAI dynamically
      const { default: OpenAI } = await import("openai");
      const openai = new OpenAI({ 
        baseURL: "https://api.x.ai/v1", 
        apiKey: process.env.XAI_API_KEY 
      });
      
      // Get country for legal context
      const country = company.country || "United Kingdom";
      
      // Get user and date information - use values from client if provided
      const creator = creatorName || `${req.user.firstName} ${req.user.lastName}`;
      const today = currentDate || new Date().toISOString().split('T')[0];
      const reviewDue = reviewDate || new Date(new Date().setDate(new Date().getDate() + 364)).toISOString().split('T')[0];
      
      // Build a prompt using the company profile as context
      const prompt = `
You are an expert at writing professional business documentation with expertise in compliance and standards.
Create a ${documentType.toLowerCase()} document on the topic of "${topic}" titled "${title}" for ${company.name}.

IMPORTANT: Do NOT include any document control information or headers with dates, approvals, etc. at the beginning. 
I will handle this information separately.

Use these relevant standards and guidance for reference:
${standards || "Follow general best practices for this type of document"}

Legal jurisdiction: ${country}

Organization information:
- Company name: ${company.name}
- Description: ${company.description || "Not provided"}
- Industry: ${company.industry || "Not provided"}
- Organization type: ${company.organizationType || "Not provided"}
- Website: ${company.website || "Not provided"}
- Location: ${company.city}, ${country}

For Quality Plans and procedures, follow the format in ISO 10005.

Please format the document in markdown with appropriate heading structure and sections, including:
1. Introduction - Purpose and context
2. Scope - Who/what this applies to
3. Definitions - Any key terms
4. Responsibilities - Who is responsible for implementing and following this document
5. Main content - The detailed ${documentType.toLowerCase()} content, structured appropriately for ${topic}
6. Compliance requirements - Legal and regulatory requirements specific to ${country}
7. References - Citations of standards and other resources

Never include names like "John Doe" or generic dates. Use proper company information from above.
Make the content specific to ${company.name} and their industry (${company.industry || "technology"}).
Keep the content professional, clear, and compliant with relevant standards.
Format the content to be visually appealing with appropriate headings, lists, and sections.
Do not include version numbers, dates, or author information as I will handle this separately.
`;

      // Call the xAI API with Grok
      const response = await openai.chat.completions.create({
        model: "grok-2-1212",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 2000,
      });
      
      const generatedContent = response.choices[0].message.content;
      
      // Increment the AI usage counter for the current organization
      await incrementAiUsageCounter(companyId);
      
      res.json({ content: generatedContent });
    } catch (error) {
      console.error("Error generating document content:", error);
      res.status(500).json({ 
        message: "Failed to generate document content", 
        error: error.message 
      });
    }
  });

  // Generate and download a PDF of a business document
  app.get("/api/business-documents/:id/pdf", isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getBusinessDocument(documentId);
      
      if (!document) {
        return res.status(404).json({ message: "Business document not found" });
      }
      
      // Users can only generate PDFs for documents from their company
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this document" });
      }
      
      // Generate PDF file
      const pdfPath = await generateDocumentPdf(document);
      
      // Set filename for download
      const filename = `${document.documentId}-v${document.version}.pdf`;
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "downloaded",
        details: `Downloaded PDF of document: ${document.title}`,
        entityType: "document",
        entityId: document.id
      });
      
      // Send the file
      res.download(pdfPath, filename);
    } catch (error) {
      console.error("Error generating PDF:", error);
      res.status(500).json({ message: "Failed to generate PDF" });
    }
  });
  
  // Public API endpoints (no authentication required)
  
  // Public company profile by uniqueId
  app.get("/api/public/companies/:uniqueId", async (req, res) => {
    try {
      const { uniqueId } = req.params;
      if (!uniqueId) {
        return res.status(400).json({ message: "Company ID is required" });
      }
      
      const company = await storage.getCompanyByUniqueId(uniqueId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Return only the public information
      const publicCompanyInfo = {
        id: company.id,
        uniqueId: company.uniqueId,
        name: company.name,
        description: company.description,
        industry: company.industry,
        website: company.website,
        address: company.address,
        city: company.city,
        state: company.state,
        zipCode: company.zipCode,
        country: company.country,
        linkedin: company.linkedin,
        facebook: company.facebook,
        instagram: company.instagram,
        twitter: company.twitter,
        tiktok: company.tiktok,
        logo: company.logo,
        isCarbonNeutral: company.isCarbonNeutral,
        isSmallBusiness: company.isSmallBusiness,
        isSocialValueBusiness: company.isSocialValueBusiness
      };
      
      res.json(publicCompanyInfo);
    } catch (error) {
      console.error("Error fetching public company profile:", error);
      res.status(500).json({ message: "Failed to fetch company profile" });
    }
  });
  
  // API endpoint to request to become a supplier
  app.post("/api/public/supplier-request", async (req, res) => {
    try {
      const { 
        name, 
        email, 
        phone, 
        company, 
        message, 
        targetCompanyId 
      } = req.body;
      
      if (!name || !email || !company || !targetCompanyId) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      
      // Store the supplier request
      await storage.createSupplierRequest({
        name,
        email,
        phone: phone || "",
        company,
        message: message || "",
        targetCompanyId,
        status: "pending",
        createdAt: new Date()
      });
      
      res.status(201).json({ message: "Supplier request submitted successfully" });
    } catch (error) {
      console.error("Error submitting supplier request:", error);
      res.status(500).json({ message: "Failed to submit supplier request" });
    }
  });
  
  // Company Images Routes
  app.get("/api/company-images", isOrgUser, async (req, res) => {
    try {
      // Users can only see images for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const images = await storage.getCompanyImagesByCompany(currentOrgId);
      res.json(images || []);
    } catch (error) {
      console.error("Error fetching company images:", error);
      // Return empty array instead of error for better user experience
      // when handling the case of no images or table not existing yet
      res.json([]);
    }
  });
  
  app.get("/api/company-images/:id", isAuthenticated, async (req, res) => {
    try {
      const imageId = parseInt(req.params.id);
      const image = await storage.getCompanyImage(imageId);
      
      if (!image) {
        return res.status(404).json({ message: "Image not found" });
      }
      
      // Users can only view images from their company
      if (image.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this image" });
      }
      
      res.json(image);
    } catch (error) {
      console.error("Error fetching company image:", error);
      res.status(500).json({ message: "Failed to fetch company image" });
    }
  });
  
  // Upload company image route - simplified version
  app.post("/api/company-images", isUser, uploadMiddleware.single('image'), async (req, res) => {
    try {
      console.log("Image upload request received with body:", req.body);
      
      if (!req.file) {
        console.error("No image file in request");
        return res.status(400).json({ message: "No image file provided" });
      }
      
      console.log("Image file received:", req.file.filename, "Size:", req.file.size);
      
      // Get the company ID from the request or user
      const companyId = req.body.companyId 
        ? parseInt(req.body.companyId) 
        : req.user!.companyId!;
      
      console.log("Using company ID:", companyId);
        
      if (!companyId) {
        console.error("No company ID provided");
        return res.status(400).json({ message: "Company ID is required" });
      }
      
      // Get company info for uniqueId
      const company = await storage.getCompany(companyId);
      if (!company) {
        console.error("Company not found for ID:", companyId);
        return res.status(404).json({ message: "Company not found" });
      }
      
      console.log("Found company:", company.name, "ID:", company.id, "UniqueId:", company.uniqueId);
      
      // Create the image record
      const imageData = {
        companyId: companyId,
        imagePath: req.file.path.startsWith('/') ? req.file.path : '/' + req.file.path,
        caption: req.body.caption || null,
        displayOrder: parseInt(req.body.displayOrder || '0'),
        uploadedAt: new Date(),
        uploadedBy: req.user!.id
      };
      
      console.log("Creating image record with data:", imageData);
      
      const image = await storage.createCompanyImage(imageData);
      console.log("Image record created successfully:", image);
      
      // Log activity  
      await storage.createActivity({
        userId: req.user!.id,
        action: "uploaded",
        details: `Uploaded company image: ${req.file.filename}`,
        entityType: "company",
        entityId: companyId
      });
      
      console.log("Upload completed successfully");
      res.status(201).json(image);
    } catch (error) {
      console.error("Error uploading company image:", error);
      // Send more detailed error message
      if (error instanceof Error) {
        res.status(500).json({ 
          message: "Failed to upload image", 
          error: error.message,
          stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
      } else {
        res.status(500).json({ message: "Failed to upload image: Unknown error" });
      }
    }
  });
  
  app.put("/api/company-images/:id", isUser, async (req, res) => {
    try {
      const imageId = parseInt(req.params.id);
      const image = await storage.getCompanyImage(imageId);
      
      if (!image) {
        return res.status(404).json({ message: "Image not found" });
      }
      
      // Check if user has permission to update this image
      if (image.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this image" });
      }
      
      // Only allow updating caption and displayOrder
      const imageData = insertCompanyImageSchema.partial().pick({
        caption: true,
        displayOrder: true
      }).parse(req.body);
      
      const updatedImage = await storage.updateCompanyImage(imageId, imageData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "updated",
        details: `Updated company image details: ${updatedImage!.caption || 'Untitled image'}`,
        entityType: "company_image",
        entityId: imageId
      });
      
      res.json(updatedImage);
    } catch (error) {
      console.error("Error updating company image:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update company image" });
    }
  });
  
  app.delete("/api/company-images/:id", isUser, async (req, res) => {
    try {
      const imageId = parseInt(req.params.id);
      const image = await storage.getCompanyImage(imageId);
      
      if (!image) {
        return res.status(404).json({ message: "Image not found" });
      }
      
      // Check if user has permission to delete this image
      if (image.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this image" });
      }
      
      // Delete the image file from the filesystem
      try {
        if (image.imagePath && fs.existsSync(image.imagePath)) {
          fs.unlinkSync(image.imagePath);
        }
      } catch (fsError) {
        console.error("Error deleting image file:", fsError);
        // Continue with deletion even if file removal fails
      }
      
      await storage.deleteCompanyImage(imageId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "deleted",
        details: `Deleted company image: ${image.caption || 'Untitled image'}`,
        entityType: "company_image",
        entityId: imageId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting company image:", error);
      res.status(500).json({ message: "Failed to delete company image" });
    }
  });

  // Add company images to public company profile endpoint
  app.get("/api/public/companies/:uniqueId/images", async (req, res) => {
    try {
      const uniqueId = req.params.uniqueId;
      console.log(`Fetching public images for company with uniqueId: ${uniqueId}`);
      
      const company = await storage.getCompanyByUniqueId(uniqueId);
      
      if (!company) {
        console.log(`Company not found with uniqueId: ${uniqueId}`);
        return res.status(404).send("Company not found");
      }
      
      console.log(`Found company with ID: ${company.id}, name: ${company.name}`);
      
      // Fetch company images
      const images = await storage.getCompanyImagesByCompany(company.id);
      console.log(`Retrieved ${images.length} images for company ID ${company.id}`);
      
      if (images.length > 0) {
        console.log(`Sample image path: ${images[0].imagePath}`);
      }
      
      // Return only necessary public information with normalized paths
      const publicImages = images.map(image => {
        // Ensure image paths are properly formatted for the client
        let imagePath = image.imagePath;
        
        // Remove leading slash if present to avoid double slash
        if (imagePath.startsWith('/')) {
          imagePath = imagePath.substring(1);
        }
        
        // Ensure it has the proper uploads path prefix
        if (!imagePath.startsWith('uploads/')) {
          imagePath = `uploads/${imagePath}`;
        }
        
        console.log(`Processing image path: ${image.imagePath} -> ${imagePath}`);
        
        return {
          id: image.id,
          imagePath: imagePath,
          caption: image.caption,
          displayOrder: image.displayOrder
        };
      });
      
      console.log(`Sending ${publicImages.length} images to client`);
      if (publicImages.length > 0) {
        console.log(`First image path: ${publicImages[0].imagePath}`);
      }
      
      res.json(publicImages);
    } catch (error) {
      console.error("Error fetching public company images:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Public company certifications endpoint
  app.get("/api/public/companies/:uniqueId/certifications", async (req, res) => {
    try {
      const uniqueId = req.params.uniqueId;
      
      const company = await storage.getCompanyByUniqueId(uniqueId);
      if (!company) {
        return res.status(404).send("Company not found");
      }
      
      const certifications = await storage.getCertificationsByCompany(company.id);
      
      res.json(certifications);
    } catch (error) {
      console.error("Error fetching public company certifications:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Public company insurances endpoint
  app.get("/api/public/companies/:uniqueId/insurances", async (req, res) => {
    try {
      const uniqueId = req.params.uniqueId;
      
      const company = await storage.getCompanyByUniqueId(uniqueId);
      if (!company) {
        return res.status(404).send("Company not found");
      }
      
      const insurances = await storage.getInsurancesByCompany(company.id);
      
      res.json(insurances);
    } catch (error) {
      console.error("Error fetching public company insurances:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Public company documents endpoint
  app.get("/api/public/companies/:uniqueId/documents", async (req, res) => {
    try {
      const uniqueId = req.params.uniqueId;
      
      const company = await storage.getCompanyByUniqueId(uniqueId);
      if (!company) {
        return res.status(404).send("Company not found");
      }
      
      const documents = await storage.getDocumentsByCompany(company.id);
      
      // Log documents for debugging
      console.log(`Found ${documents.length} documents for company ${company.name}:`, 
        documents.map(doc => `${doc.name} (status: ${doc.status})`));
      
      // Return only active documents for public view (using the correct status enum)
      const publishedDocuments = documents.filter(doc => doc.status === 'active');
      console.log(`Returning ${publishedDocuments.length} active documents`);
      
      res.json(publishedDocuments);
    } catch (error) {
      console.error("Error fetching public company documents:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Public company business documents endpoint (for policies, etc.)
  app.get("/api/public/companies/:uniqueId/business-documents", async (req, res) => {
    try {
      const uniqueId = req.params.uniqueId;
      
      const company = await storage.getCompanyByUniqueId(uniqueId);
      if (!company) {
        return res.status(404).send("Company not found");
      }
      
      // Get all business documents for this company
      const documents = await storage.getBusinessDocumentsByCompany(company.id);
      
      // Log business documents for debugging
      console.log(`Found ${documents.length} business documents for company ${company.name}:`, 
        documents.map(doc => `${doc.title} (status: ${doc.status})`));
      
      // For public API, only return published documents and specific fields
      // We're returning all documents here with their status, and the client will filter based on status
      res.json(documents);
    } catch (error) {
      console.error("Error fetching public company business documents:", error);
      res.status(500).send("Server error");
    }
  });
  
  // Risk Register Routes
  app.get("/api/risks", isOrgUser, async (req, res) => {
    try {
      // Users can only see risks for their current organization
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const risks = await storage.getRisksByCompany(currentOrgId);
      res.json(risks);
    } catch (error) {
      console.error("Error fetching risks:", error);
      res.status(500).json({ message: "Failed to fetch risks" });
    }
  });
  
  app.get("/api/risks/category/:category", isAuthenticated, async (req, res) => {
    try {
      const { category } = req.params;
      // Users can only see risks for their company, filtered by category
      const risks = await storage.getRisksByCategory(req.user!.companyId, category);
      res.json(risks);
    } catch (error) {
      console.error("Error fetching risks by category:", error);
      res.status(500).json({ message: "Failed to fetch risks by category" });
    }
  });
  
  app.get("/api/risks/:riskId", isAuthenticated, async (req, res) => {
    try {
      const { riskId } = req.params;
      const risk = await storage.getRisk(riskId);
      
      if (!risk) {
        return res.status(404).json({ message: "Risk not found" });
      }
      
      // Users can only view risks from their company
      if (risk.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this risk" });
      }
      
      res.json(risk);
    } catch (error) {
      console.error("Error fetching risk:", error);
      res.status(500).json({ message: "Failed to fetch risk" });
    }
  });
  
  app.post("/api/risks", isUser, async (req, res) => {
    try {
      const riskData = insertRiskSchema.parse({
        ...req.body,
        companyId: req.user!.companyId,
        createdBy: req.user!.id,
        updatedBy: req.user!.id
      });
      
      const risk = await storage.createRisk(riskData);
      
      // Log activity with a valid entityType instead of "risk"
      await storage.createActivity({
        userId: req.user!.id,
        action: "created",
        details: `Created risk: ${risk.title}`,
        entityType: "document", // Using "document" as a temporary workaround
        entityId: null // Set to null since it's not a real document ID
      });
      
      res.status(201).json(risk);
    } catch (error) {
      console.error("Error creating risk:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create risk" });
    }
  });
  
  app.put("/api/risks/:riskId", isUser, async (req, res) => {
    try {
      const { riskId } = req.params;
      const risk = await storage.getRisk(riskId);
      
      if (!risk) {
        return res.status(404).json({ message: "Risk not found" });
      }
      
      // Check if user has permission to update this risk
      if (risk.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this risk" });
      }
      
      const riskData = insertRiskSchema.partial().parse({
        ...req.body,
        updatedBy: req.user!.id,
        updatedAt: new Date()
      });
      
      const updatedRisk = await storage.updateRisk(riskId, riskData);
      
      // Log activity with a valid entityType instead of "risk"
      await storage.createActivity({
        userId: req.user!.id,
        action: "updated",
        details: `Updated risk: ${updatedRisk!.title}`,
        entityType: "document", // Using "document" as a temporary workaround
        entityId: null // Set to null since it's not a real document ID
      });
      
      res.json(updatedRisk);
    } catch (error) {
      console.error("Error updating risk:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update risk" });
    }
  });
  
  app.delete("/api/risks/:riskId", isAdmin, async (req, res) => {
    try {
      const { riskId } = req.params;
      const risk = await storage.getRisk(riskId);
      
      if (!risk) {
        return res.status(404).json({ message: "Risk not found" });
      }
      
      // Check if user has permission to delete this risk
      if (risk.companyId !== req.user!.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this risk" });
      }
      
      const deleted = await storage.deleteRisk(riskId);
      
      if (!deleted) {
        return res.status(500).json({ message: "Failed to delete risk" });
      }
      
      // Log activity with a valid entityType instead of "risk"
      await storage.createActivity({
        userId: req.user!.id,
        action: "deleted",
        details: `Deleted risk: ${risk.title}`,
        entityType: "document", // Using "document" as a temporary workaround
        entityId: null // Set to null since it's not a real document ID
      });
      
      res.status(200).json({ message: "Risk deleted successfully" });
    } catch (error) {
      console.error("Error deleting risk:", error);
      res.status(500).json({ message: "Failed to delete risk" });
    }
  });
  
  // Customer Connection Routes
  app.get("/api/customer-connections/as-supplier", isOrgUser, async (req, res) => {
    try {
      // Users can only see connections where their current organization is the supplier
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const connections = await storage.getCustomerConnectionsBySupplier(currentOrgId);
      res.json(connections);
    } catch (error) {
      console.error("Error fetching customer connections:", error);
      res.status(500).json({ message: "Failed to fetch customer connections" });
    }
  });

  app.get("/api/customer-connections/as-customer", isOrgUser, async (req, res) => {
    try {
      // Users can only see connections where their current organization is the customer
      const currentOrgId = getCurrentOrgId(req);
      if (!currentOrgId) {
        return res.status(400).json({ message: "No organization selected" });
      }
      const connections = await storage.getCustomerConnectionsByCustomer(currentOrgId);
      res.json(connections);
    } catch (error) {
      console.error("Error fetching customer connections:", error);
      res.status(500).json({ message: "Failed to fetch customer connections" });
    }
  });

  app.get("/api/customer-connections/:id", isAuthenticated, async (req, res) => {
    try {
      const connectionId = parseInt(req.params.id);
      const connection = await storage.getCustomerConnection(connectionId);
      
      if (!connection) {
        return res.status(404).json({ message: "Connection not found" });
      }
      
      // Users can only view connections related to their company
      if (connection.supplierCompanyId !== req.user.companyId && connection.customerCompanyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this connection" });
      }
      
      res.json(connection);
    } catch (error) {
      console.error("Error fetching customer connection:", error);
      res.status(500).json({ message: "Failed to fetch customer connection" });
    }
  });
  
  app.post("/api/customer-connections", isUser, async (req, res) => {
    try {
      const connectionData = insertCustomerConnectionSchema.parse({
        ...req.body,
        requestedBy: req.user.id
      });
      
      // Check if the user's company is either the supplier or the customer
      if (connectionData.supplierCompanyId !== req.user.companyId && connectionData.customerCompanyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You can only create connections involving your company" });
      }
      
      // Check if connection already exists
      const existingConnection = await storage.getCustomerConnectionByCompanies(
        connectionData.supplierCompanyId, 
        connectionData.customerCompanyId
      );
      
      if (existingConnection) {
        // If connection exists but was rejected, allow to reconnect
        if (existingConnection.status === "rejected") {
          // Update existing rejected connection to pending
          const updatedConnection = await storage.updateCustomerConnection(existingConnection.id, {
            status: "pending",
            requestMessage: connectionData.requestMessage,
            requestedBy: req.user.id,
            processedBy: null,
            processedAt: null,
            updatedAt: new Date()
          });
          
          await storage.createActivity({
            userId: req.user.id,
            action: "updated",
            details: "Re-requested customer connection",
            entityType: "customer_connection",
            entityId: updatedConnection.id
          });
          
          return res.status(200).json(updatedConnection);
        }
        
        // Return the existing connection with appropriate message
        return res.status(200).json({
          ...existingConnection,
          message: `Connection request already ${existingConnection.status}`
        });
      }
      
      // Create new connection
      const connection = await storage.createCustomerConnection(connectionData);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "created",
        details: "Created customer connection",
        entityType: "customer_connection",
        entityId: connection.id
      });
      
      res.status(201).json(connection);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      console.error("Error creating customer connection:", error);
      res.status(500).json({ message: "Failed to create customer connection" });
    }
  });
  
  app.put("/api/customer-connections/:id", isUser, async (req, res) => {
    try {
      const connectionId = parseInt(req.params.id);
      const connection = await storage.getCustomerConnection(connectionId);
      
      if (!connection) {
        return res.status(404).json({ message: "Connection not found" });
      }
      
      // Check if user has permission to update this connection
      if (connection.supplierCompanyId !== req.user.companyId && connection.customerCompanyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to update this connection" });
      }
      
      // When approving/rejecting a connection, also set the processor info
      const connectionData = insertCustomerConnectionSchema.partial().parse(req.body);
      if (connectionData.status === "approved" || connectionData.status === "rejected") {
        connectionData.processedBy = req.user.id;
        connectionData.processedAt = new Date();
      }
      
      const updatedConnection = await storage.updateCustomerConnection(connectionId, connectionData);
      
      // Log activity with appropriate action based on status
      let actionText = "updated";
      if (connectionData.status === "approved") {
        actionText = "approved";
      } else if (connectionData.status === "rejected") {
        actionText = "rejected";
      }
      
      await storage.createActivity({
        userId: req.user.id,
        action: actionText,
        details: `${actionText.charAt(0).toUpperCase() + actionText.slice(1)} customer connection`,
        entityType: "customer_connection",
        entityId: connectionId
      });
      
      res.json(updatedConnection);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation failed", errors: error.errors });
      }
      console.error("Error updating customer connection:", error);
      res.status(500).json({ message: "Failed to update customer connection" });
    }
  });
  
  app.delete("/api/customer-connections/:id", isUser, async (req, res) => {
    try {
      const connectionId = parseInt(req.params.id);
      const connection = await storage.getCustomerConnection(connectionId);
      
      if (!connection) {
        return res.status(404).json({ message: "Connection not found" });
      }
      
      // Check if user has permission to delete this connection
      if (connection.supplierCompanyId !== req.user.companyId && connection.customerCompanyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to delete this connection" });
      }
      
      await storage.deleteCustomerConnection(connectionId);
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "deleted",
        details: "Deleted customer connection",
        entityType: "customer_connection",
        entityId: connectionId
      });
      
      res.sendStatus(204);
    } catch (error) {
      console.error("Error deleting customer connection:", error);
      res.status(500).json({ message: "Failed to delete customer connection" });
    }
  });

  // Document generation endpoint for PDF/Word downloads
  app.post("/api/generate-document", isAuthenticated, async (req, res) => {
    try {
      const { content, format, filename } = req.body;
      
      if (!content || !format) {
        return res.status(400).json({ message: "Content and format are required" });
      }

      if (format === 'pdf') {
        // Import Puppeteer for proper PDF generation
        const puppeteer = await import('puppeteer');
        
        // Create HTML content for PDF generation
        const htmlContent = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <title>${filename || 'Contract'}</title>
            <style>
              body { 
                font-family: 'Times New Roman', Times, serif; 
                line-height: 1.5; 
                margin: 2cm; 
                font-size: 12pt; 
                color: #333;
              }
              .contract-title { 
                font-size: 16pt; 
                font-weight: bold; 
                text-align: center; 
                margin-bottom: 30px; 
                text-decoration: underline;
              }
              .section-heading { 
                font-weight: bold; 
                font-size: 14pt; 
                margin-top: 20px; 
                margin-bottom: 10px; 
              }
              .clause { 
                margin-bottom: 15px; 
                text-align: justify;
              }
              .numbered-clause {
                margin-left: 20px;
                margin-bottom: 10px;
              }
              pre {
                white-space: pre-wrap; 
                font-family: 'Times New Roman', Times, serif; 
                font-size: 12pt;
                margin: 0;
              }
            </style>
          </head>
          <body>
            <pre>${content}</pre>
          </body>
          </html>
        `;
        
        // Generate PDF using Puppeteer
        const browser = await puppeteer.default.launch({ 
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setContent(htmlContent);
        
        const pdfBuffer = await page.pdf({
          format: 'A4',
          margin: {
            top: '2cm',
            right: '2cm',
            bottom: '2cm',
            left: '2cm'
          }
        });
        
        await browser.close();
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(pdfBuffer);
        
      } else if (format === 'docx') {
        // Create RTF format that can be opened by Word
        const rtfHeader = '{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Times New Roman;}}';
        const rtfContent = content
          .replace(/\n/g, '\\par ')
          .replace(/\*\*(.*?)\*\*/g, '{\\b $1}'); // Convert **text** to bold
          
        const rtfDocument = `${rtfHeader}\\f0\\fs24 ${rtfContent}}`;
        
        res.setHeader('Content-Type', 'application/rtf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename.replace('.docx', '.rtf')}"`);
        res.send(rtfDocument);
      } else {
        return res.status(400).json({ message: "Unsupported format" });
      }
      
    } catch (error) {
      console.error("Document generation error:", error);
      res.status(500).json({ message: "Failed to generate document" });
    }
  });

  // Contract Generation endpoint
  app.post("/api/generate-contract", isUser, async (req, res) => {
    try {
      const { contractType, data, companyId } = req.body;
      
      if (!contractType || !data || !companyId) {
        return res.status(400).json({ message: "Contract type, data, and company ID are required" });
      }
      
      // Verify user has access to this company
      if (req.user.companyId !== companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this company" });
      }
      
      // Get company information for contract generation
      const company = await storage.getCompany(companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Check if OpenAI API key is available
      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          message: "Contract generation service is not configured. Please contact support to enable this feature.",
          error: "Missing API configuration" 
        });
      }
      
      // Import OpenAI
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      
      // Contract type mappings and legal considerations
      const contractTypeDetails = {
        "shareholders": {
          name: "Shareholders' Agreement",
          description: "Governs relations between shareholders; supplements the Articles",
          risks: "no exit route; minority oppression; value arguments at sale",
          mitigations: "time-bound drag/tag; compulsory buy-out on deadlock; predetermined valuation mechanics"
        },
        "employment": {
          name: "Employment Contract", 
          description: "Employee terms and conditions with full ERA 1996 particulars",
          risks: "missing statutory particulars; overly broad non-compete; unclear flexible-working",
          mitigations: "attach schedule of particulars; tailor non-compete ≤ 3 months; consultation-based flexibility clause"
        },
        "nda": {
          name: "Non-Disclosure Agreement",
          description: "Confidentiality protection with clear definitions",
          risks: "over-broad definition (unenforceable), no remedy",
          mitigations: "carve-outs (public domain, independently developed, court order)"
        },
        "consultancy": {
          name: "Consultancy Agreement",
          description: "Independent contractor services with IR35 considerations",
          risks: "status reclassification; IP stays with consultant",
          mitigations: "IR35 indemnity; present IP assignment"
        },
        "terms": {
          name: "Terms & Conditions",
          description: "Standard sale/purchase terms compliant with UK law",
          risks: "battle-of-forms, UCTA/CRA unfair terms, auto-renewal traps",
          mitigations: "click-wrap or last-shot signature; reasonableness wording; renewal notice"
        },
        "services": {
          name: "Master Services Agreement",
          description: "Framework for ongoing services with KPIs and SLAs",
          risks: "SoW overrides; undefined acceptance; unlimited delay liability",
          mitigations: "explicit hierarchy; milestone acceptance; caps"
        },
        "lease": {
          name: "Commercial Lease",
          description: "Property rental agreement with FRI obligations",
          risks: "break conditional on full compliance; unknown repair liability; unlimited guarantee",
          mitigations: "unconditional or limited break; schedule of condition; cap guarantee"
        }
      };
      
      const contractInfo = contractTypeDetails[contractType] || {
        name: "Contract",
        description: "Legal agreement between parties",
        risks: "unclear terms; enforcement issues",
        mitigations: "clear definitions; governing law; dispute resolution"
      };
      
      // Create comprehensive prompt for contract generation
      const prompt = `You are a UK commercial lawyer creating a professional ${contractInfo.name} for ${company.name}.

IMPORTANT LEGAL REQUIREMENTS:
- This contract must comply with UK law and regulations
- Include all necessary legal clauses and protections
- Address the key risks: ${contractInfo.risks}
- Implement these mitigations: ${contractInfo.mitigations}
- Use clear, legally sound language

CONTRACT DETAILS:
- Contract Type: ${contractInfo.name}
- Company: ${company.name} (${company.organizationType})
- Company Number: ${company.companyNumber || 'N/A'}
- Company Address: ${company.address}, ${company.city}, ${company.postcode}
- Counterparty: ${data.counterpartyName || '[OTHER PARTY NAME]'}
- Contract Name: ${data.contractName || contractInfo.name}
- Value: ${data.value ? `£${data.value}` : '[CONTRACT VALUE]'}
- Duration: ${data.duration || '[DURATION]'}
- Additional Requirements: ${data.requirements || 'Standard terms apply'}

STRUCTURE REQUIREMENTS:
1. Contract title and parties section
2. Definitions and interpretation
3. Core terms relevant to ${contractInfo.name}
4. Payment terms (if applicable)
5. Duration and termination
6. Obligations of each party
7. Liability and indemnity clauses
8. Dispute resolution
9. Governing law (England and Wales)
10. Signature blocks

Please generate a comprehensive, legally sound contract that addresses the specific requirements of a ${contractInfo.name}. Include placeholder text in [BRACKETS] for any details not provided. Make it professional and suitable for immediate legal review.

DISCLAIMER TO INCLUDE: This is a draft contract template. It must be reviewed by qualified legal counsel before use. No liability is accepted for its content or suitability.`;

      // Generate contract using OpenAI
      const completion = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are a UK commercial lawyer with expertise in drafting business contracts. Create comprehensive, legally sound contracts that comply with UK law."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.3, // Lower temperature for more consistent legal language
        max_tokens: 4000
      });
      
      const generatedContract = completion.choices[0].message.content;
      
      if (!generatedContract) {
        return res.status(500).json({ message: "Failed to generate contract content" });
      }
      
      // Log AI usage for tracking - temporarily disabled to fix constraint issues
      // TODO: Re-implement AI usage tracking with proper upsert logic
      console.log("Contract generated successfully - AI usage tracking temporarily disabled");
      
      // Log activity
      await storage.createActivity({
        userId: req.user.id,
        action: "generated",
        details: `Generated ${contractInfo.name} contract`,
        entityType: "contract",
        entityId: null
      });
      
      res.json({ 
        content: generatedContract,
        contractType: contractInfo.name,
        disclaimer: "This is a draft contract template. It must be reviewed by qualified legal counsel before use. No liability is accepted for its content or suitability."
      });
      
    } catch (error) {
      console.error("Error generating contract:", error);
      
      if (error instanceof Error && error.message.includes("API key")) {
        res.status(503).json({ 
          message: "Contract generation service authentication error", 
          error: "Please check API configuration" 
        });
      } else {
        res.status(500).json({ 
          message: "Failed to generate contract", 
          error: error instanceof Error ? error.message : "Unknown error" 
        });
      }
    }
  });

  // AI Chat endpoints
  
  // Get AI chat response
  app.post("/api/ai-chat", isOrgUser, async (req, res) => {
    console.log("=== AI CHAT REQUEST RECEIVED ===");
    try {
      const { query } = req.body;
      console.log("Query received:", query ? "yes" : "no", "Type:", typeof query);
      
      if (!query) {
        console.log("Invalid query format - query is empty or null");
        return res.status(400).json({ message: "Query is required" });
      }
      
      const userId = req.user?.id;
      const companyId = getCurrentOrgId(req);
      console.log("User ID:", userId, "Company ID:", companyId);
      
      if (!userId || !companyId) {
        console.log("Missing user or company ID");
        return res.status(400).json({ message: "User ID and Company ID are required" });
      }
      
      // Check if XAI_API_KEY is configured
      if (!process.env.XAI_API_KEY) {
        console.error("XAI_API_KEY environment variable is not set");
        return res.status(503).json({ 
          message: "AI service is not properly configured", 
          error: "Missing API configuration" 
        });
      }
      
      console.log("Calling AI service with query:", query.substring(0, 50) + (query.length > 50 ? "..." : ""));
      const response = await generateAIResponse(query, companyId, userId);
      console.log("AI response received, length:", response ? response.length : 0);
      
      // Ensure the response is a valid string
      if (typeof response !== 'string') {
        return res.status(500).json({ 
          message: "Invalid response format from AI service", 
          error: "Response formatting error" 
        });
      }
      
      // If the response contains an error message from the AI service
      if (response.includes("service is") && (
          response.includes("temporarily unavailable") || 
          response.includes("high demand") || 
          response.includes("error processing")
      )) {
        return res.status(503).json({ 
          message: "AI service error", 
          error: response 
        });
      }
      
      // Strip any HTML tags that might have been included in the response
      const sanitizedResponse = response.replace(/<[^>]*>?/gm, '');
      
      try {
        // Log the sanitized response for debugging
        console.log("AI Response (sanitized):", sanitizedResponse.substring(0, 100) + "...");
        
        // Ensure JSON.stringify works on the response to avoid JSON parsing issues
        const responseObj = { response: sanitizedResponse };
        const responseTester = JSON.stringify(responseObj);
        console.log("Response JSON test succeeded");
        
        // Double check the response for any potentially problematic characters
        let cleanedResponse = sanitizedResponse;
        if (sanitizedResponse.includes('\u0000') || sanitizedResponse.includes('\u0001')) {
          console.warn("Response contains control characters that may cause issues");
          // Remove control characters
          cleanedResponse = sanitizedResponse.replace(/[\u0000-\u001F]/g, ' ');
        }
        
        // Successfully return the AI response - use explicit content-type header
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache');
        
        // Use a fully validated approach
        const jsonResponse = JSON.stringify({ response: cleanedResponse });
        res.status(200).send(jsonResponse);
      } catch (jsonError) {
        console.error("JSON serialization error:", jsonError);
        return res.status(500).json({ 
          message: "Error formatting AI response", 
          error: "JSON serialization failed" 
        });
      }
    } catch (error) {
      console.error("Error generating AI response:", error);
      
      // Better error handling with appropriate status codes
      if (error instanceof Error && error.message.includes("API key")) {
        res.status(503).json({ 
          message: "AI service configuration error", 
          error: "Authentication error with AI service" 
        });
      } else {
        res.status(500).json({ 
          message: "Error generating AI response", 
          error: error instanceof Error ? error.message : "Unknown error" 
        });
      }
    }
  });
  
  // Get chat history for current user
  app.get("/api/ai-chat/history", isOrgUser, async (req, res) => {
    try {
      const userId = req.user?.id;
      const companyId = getCurrentOrgId(req);
      
      if (!userId || !companyId) {
        return res.status(400).json({ message: "User ID and Company ID are required" });
      }
      
      const history = await getChatHistory(userId, companyId);
      
      // Ensure history is an array, even if empty
      if (!Array.isArray(history)) {
        return res.json([]);
      }
      
      res.json(history);
    } catch (error) {
      console.error("Error fetching chat history:", error);
      // Return an empty array instead of an error, so client can still function
      res.json([]);
    }
  });
  

  
  // Delete a specific chat message
  app.delete("/api/ai-chat/:messageId", isOrgUser, async (req, res) => {
    try {
      const messageId = parseInt(req.params.messageId);
      const userId = req.user?.id;
      
      if (!messageId || !userId) {
        return res.status(400).json({ message: "Message ID and User ID are required" });
      }
      
      const success = await deleteMessage(messageId, userId);
      
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ message: "Message not found or could not be deleted" });
      }
    } catch (error) {
      console.error("Error deleting chat message:", error);
      res.status(500).json({ message: "Error deleting chat message" });
    }
  });

  // Companies House API integration endpoint
  app.get("/api/companies-house/:companyNumber", isAuthenticated, async (req, res) => {
    try {
      const { companyNumber } = req.params;
      
      if (!companyNumber) {
        return res.status(400).json({ message: 'Company number is required' });
      }
      
      console.log(`Fetching Companies House data for company number: ${companyNumber}`);
      
      const companyDetails = await fetchCompanyDetails(companyNumber);
      
      if (!companyDetails) {
        return res.status(404).json({ message: 'Company not found or API error occurred' });
      }
      
      // Convert SIC codes to include descriptions
      const sicCodesWithDescriptions = getSicCodesWithDescriptions(companyDetails.sic_codes);
      
      res.status(200).json({
        companyName: companyDetails.company_name,
        companyNumber: companyDetails.company_number,
        companyStatus: companyDetails.company_status,
        sicCodes: sicCodesWithDescriptions
      });
    } catch (error) {
      console.error('Error in Companies House API endpoint:', error);
      res.status(500).json({ message: 'Failed to fetch company details' });
    }
  });
  
  // AI-powered business suggestion endpoint
  app.post("/api/generate-business-suggestion", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const { companyData, insurances, certifications, contracts, businessDocuments } = req.body;

      if (!process.env.XAI_API_KEY) {
        return res.status(503).json({ 
          message: "AI suggestion service not configured", 
          error: "XAI API key required" 
        });
      }

      // Initialize xAI client
      const { default: OpenAI } = await import("openai");
      const xaiClient = new OpenAI({ 
        baseURL: "https://api.x.ai/v1", 
        apiKey: process.env.XAI_API_KEY 
      });

      // Build context about the organization
      const context = {
        company: companyData?.name || "Unknown Company",
        industry: companyData?.industry || "Unknown",
        organizationType: companyData?.organizationType || "Unknown",
        certifications: certifications?.map((cert) => ({
          type: cert.type,
          status: cert.status,
          expiryDate: cert.expiryDate
        })) || [],
        insurances: insurances?.map((ins) => ({
          type: ins.type,
          status: ins.status,
          expiryDate: ins.expiryDate
        })) || [],
        documentsCount: (businessDocuments?.length || 0) + (contracts?.length || 0),
        businessDocuments: businessDocuments?.length || 0,
        contracts: contracts?.length || 0
      };

      // Create comprehensive prompt for business improvement suggestions
      const prompt = `You are a business maturity consultant analyzing an organization's operational readiness and providing actionable improvement recommendations.

Organization Profile:
- Company: ${context.company}
- Industry: ${context.industry}
- Type: ${context.organizationType}
- Total Documents: ${context.documentsCount}
- Business Policies: ${context.businessDocuments}
- Contracts: ${context.contracts}

Current Certifications (${context.certifications.length}):
${context.certifications.map(cert => `- ${cert.type}: ${cert.status}`).join('\n')}

Current Insurance Policies (${context.insurances.length}):
${context.insurances.map(ins => `- ${ins.type}: ${ins.status}`).join('\n')}

Based on this organizational profile, provide ONE specific, actionable recommendation to improve business maturity, operational resilience, or competitive advantage. Focus on practical next steps that would move this organization forward.

Requirements:
- Maximum 15 words
- Be specific and actionable
- Consider industry best practices
- Focus on immediate next steps
- Avoid generic advice

Respond with only the recommendation, no explanation.`;

      const completion = await xaiClient.chat.completions.create({
        model: "grok-2-1212",
        messages: [
          {
            role: "system",
            content: "You are a business maturity consultant providing specific, actionable recommendations for organizational improvement. Keep suggestions concise and practical."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 50
      });

      const suggestion = completion.choices[0].message.content?.trim();

      if (!suggestion) {
        return res.status(500).json({ message: "Failed to generate business suggestion" });
      }

      // Note: AI usage tracking temporarily disabled to avoid constraint issues

      // Log activity
      await storage.createActivity({
        userId: req.user!.id,
        action: "generated",
        details: "Generated AI-powered business suggestion",
        entityType: "user",
        entityId: req.user!.id
      });

      res.json({ suggestion });

    } catch (error) {
      console.error("Error generating business suggestion:", error);
      
      if (error instanceof Error && error.message.includes("API key")) {
        res.status(503).json({ 
          message: "AI suggestion service authentication error", 
          error: "Please check XAI API configuration" 
        });
      } else {
        res.status(500).json({ 
          message: "Failed to generate business suggestion", 
          error: "Internal server error" 
        });
      }
    }
  });

  const httpServer = createServer(app);
  // Admin endpoint to populate missing director information for existing companies
  app.post("/api/admin/populate-missing-contacts", isAdmin, async (req, res) => {
    try {
      console.log("Starting to populate missing company contacts...");
      
      // Get all companies
      const companies = await storage.getCompanies();
      const updatedCompanies = [];
      
      for (const company of companies) {
        // Skip if company already has directors
        if (company.directors && Array.isArray(company.directors) && company.directors.length > 0) {
          continue;
        }
        
        // Get users associated with this company
        const companyUsers = await storage.getUsersByCompany(company.id);
        
        if (companyUsers.length > 0) {
          // Get the first user (likely the administrator/creator)
          const firstUser = companyUsers[0];
          
          // Update company with director information
          const updatedCompany = await storage.updateCompany(company.id, {
            directors: [{
              name: `${firstUser.firstName} ${firstUser.lastName}`,
              email: firstUser.email,
              position: firstUser.role === 'administrator' ? 'Administrator' : 'Contact'
            }]
          });
          
          if (updatedCompany) {
            updatedCompanies.push({
              companyId: company.id,
              companyName: company.name,
              contactName: `${firstUser.firstName} ${firstUser.lastName}`,
              contactEmail: firstUser.email
            });
            console.log(`Updated ${company.name} with contact: ${firstUser.email}`);
          }
        }
      }
      
      res.json({
        success: true,
        message: `Successfully populated contacts for ${updatedCompanies.length} companies`,
        updatedCompanies
      });
      
    } catch (error) {
      console.error('Error populating missing contacts:', error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to populate missing contacts" 
      });
    }
  });

  return httpServer;
}
