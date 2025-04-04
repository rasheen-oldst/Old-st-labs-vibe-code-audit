import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { z } from "zod";
import { 
  insertCompanySchema, 
  insertDocumentSchema, 
  insertVendorSchema, 
  insertActivitySchema 
} from "@shared/schema";

// Middleware to check user authentication
function isAuthenticated(req: Request, res: Response, next: Function) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
}

// Middleware to check user is an administrator
function isAdmin(req: Request, res: Response, next: Function) {
  if (req.isAuthenticated() && req.user.role === "administrator") {
    return next();
  }
  res.status(403).json({ message: "Forbidden: Administrator access required" });
}

// Middleware to check if user has at least user privileges (admin or user)
function isUser(req: Request, res: Response, next: Function) {
  if (req.isAuthenticated() && (req.user.role === "administrator" || req.user.role === "user")) {
    return next();
  }
  res.status(403).json({ message: "Forbidden: User access required" });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Set up authentication routes
  setupAuth(app);
  
  // Company Routes
  app.get("/api/companies", isAuthenticated, async (req, res) => {
    try {
      const companies = await storage.getCompanies();
      res.json(companies);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch companies" });
    }
  });
  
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
      const companyData = insertCompanySchema.parse(req.body);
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
  
  app.put("/api/companies/:id", isUser, async (req, res) => {
    try {
      const companyId = parseInt(req.params.id);
      
      // Check if this is the user's company
      if (companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You can only update your own company" });
      }
      
      // Parse request body but exclude uniqueId to prevent it from being overwritten
      const requestData = insertCompanySchema.partial().parse(req.body);
      
      // Remove uniqueId from the data to be updated
      const { uniqueId, ...companyData } = requestData;
      
      const updatedCompany = await storage.updateCompany(companyId, companyData);
      
      if (!updatedCompany) {
        return res.status(404).json({ message: "Company not found" });
      }
      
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
  
  // Document Routes
  app.get("/api/documents", isAuthenticated, async (req, res) => {
    try {
      // Users can only see documents for their company
      const documents = await storage.getDocumentsByCompany(req.user.companyId);
      res.json(documents);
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
      
      // Users can only view documents from their company
      if (document.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this document" });
      }
      
      res.json(document);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });
  
  app.post("/api/documents", isUser, async (req, res) => {
    try {
      const documentData = insertDocumentSchema.parse({
        ...req.body,
        uploadedBy: req.user.id,
        companyId: req.user.companyId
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
      
      const documentData = insertDocumentSchema.partial().parse(req.body);
      const updatedDocument = await storage.updateDocument(documentId, documentData);
      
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
  app.get("/api/vendors", isAuthenticated, async (req, res) => {
    try {
      // Users can only see vendors for their company
      const vendors = await storage.getVendorsByCompany(req.user.companyId);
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
      
      // Users can only view vendors from their company
      if (vendor.companyId !== req.user.companyId) {
        return res.status(403).json({ message: "Forbidden: You don't have access to this vendor" });
      }
      
      res.json(vendor);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch vendor" });
    }
  });
  
  app.post("/api/vendors", isUser, async (req, res) => {
    try {
      const vendorData = insertVendorSchema.parse({
        ...req.body,
        invitedBy: req.user.id,
        companyId: req.user.companyId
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
  
  // User routes
  app.get("/api/users", isAdmin, async (req, res) => {
    try {
      const users = await storage.getUsersByCompany(req.user.companyId);
      // Don't return passwords
      const sanitizedUsers = users.map(user => {
        const { password, ...userWithoutPassword } = user;
        return userWithoutPassword;
      });
      res.json(sanitizedUsers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
