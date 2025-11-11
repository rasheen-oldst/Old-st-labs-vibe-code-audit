import { 
  users, type User, type InsertUser, 
  companies, type Company, type InsertCompany, 
  documents, type Document, type InsertDocument, 
  vendors, type Vendor, type InsertVendor, 
  activities, type Activity, type InsertActivity, 
  sessions, type Session, type InsertSession,
  insurances, type Insurance, type InsertInsurance,
  certifications, type Certification, type InsertCertification,
  contracts, type Contract, type InsertContract,
  contractAnalyses, type ContractAnalysis, type InsertContractAnalysis,
  businessDocuments, type BusinessDocument, type InsertBusinessDocument,
  companyImages, type CompanyImage, type InsertCompanyImage,
  customerConnections, type CustomerConnection, type InsertCustomerConnection,
  aiChatUsage, type AiChatUsage, type InsertAiChatUsage,
  risks, type Risk, type InsertRisk,
  userOrganizations, type UserOrganization, type InsertUserOrganization
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, isNull, is, not, lt, gt, like, lte } from "drizzle-orm";
import session from "express-session";
import createMemoryStore from "memorystore";
import connectPg from "connect-pg-simple";
import pg from "pg";
import crypto from "crypto";
const { Pool } = pg;

const MemoryStore = createMemoryStore(session);
const PostgresSessionStore = connectPg(session);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Counters for risk IDs
let qualityRiskCounter = 1;
let environmentalRiskCounter = 1;

// Utility function to generate unique company ID in format A0000030, A0000031, etc.
export async function generateUniqueId(): Promise<string> {
  // Query database to find the highest existing unique_id
  const result = await db
    .select({ uniqueId: companies.uniqueId })
    .from(companies)
    .where(like(companies.uniqueId, 'A%'))
    .orderBy(desc(companies.uniqueId))
    .limit(1);
  
  let nextNumber = 30; // Default starting number
  
  if (result.length > 0 && result[0].uniqueId) {
    // Extract the numeric part from the existing ID (e.g., "A0000031" -> 31)
    const currentNumber = parseInt(result[0].uniqueId.substring(1));
    if (!isNaN(currentNumber)) {
      nextNumber = currentNumber + 1;
    }
  }
  
  // Format as A followed by 7 digits with leading zeros
  return `A${String(nextNumber).padStart(7, '0')}`;
}

// Utility function to generate formatted risk ID in format R-Q-001 or R-E-001
export async function generateRiskId(category: string): Promise<string> {
  // Get the correct counter based on risk category
  const categoryPrefix = category === "quality" ? "Q" : "E";
  const counter = category === "quality" ? qualityRiskCounter++ : environmentalRiskCounter++;
  
  // Format as R-Q-001 or R-E-001
  return `R-${categoryPrefix}-${String(counter).padStart(3, '0')}`;
}

// Storage interface with all required CRUD methods
export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsersByCompany(companyId: number): Promise<User[]>;
  getUsersByOrganization(orgId: number): Promise<any[]>;
  getUsersByEmail(email: string): Promise<User[]>;
  getUsersByResetToken(token: string): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  
  // Company methods
  getCompany(id: number): Promise<Company | undefined>;
  getCompanyByUniqueId(uniqueId: string): Promise<Company | undefined>;
  getCompanies(): Promise<Company[]>;
  searchCompanies(query: string): Promise<Company[]>;
  createCompany(company: InsertCompany): Promise<Company>;
  updateCompany(id: number, company: Partial<InsertCompany>): Promise<Company | undefined>;
  deleteCompany(id: number): Promise<boolean>;
  
  // AI usage methods
  getCurrentMonthAiUsage(companyId: number): Promise<AiChatUsage | undefined>;
  getAllAiUsageByCompany(companyId: number): Promise<AiChatUsage[]>;
  
  // Document methods
  getDocument(id: number): Promise<Document | undefined>;
  getDocumentsByCompany(companyId: number): Promise<Document[]>;
  getDocumentsByVendor(vendorId: number): Promise<Document[]>;
  createDocument(document: InsertDocument): Promise<Document>;
  updateDocument(id: number, document: Partial<InsertDocument>): Promise<Document | undefined>;
  deleteDocument(id: number): Promise<boolean>;
  
  // Vendor methods
  getVendor(id: number): Promise<Vendor | undefined>;
  getVendorsByCompany(companyId: number): Promise<Vendor[]>;
  createVendor(vendor: InsertVendor): Promise<Vendor>;
  updateVendor(id: number, vendor: Partial<InsertVendor>): Promise<Vendor | undefined>;
  deleteVendor(id: number): Promise<boolean>;
  
  // Insurance methods
  getInsurance(id: number): Promise<Insurance | undefined>;
  getInsurancesByCompany(companyId: number): Promise<Insurance[]>;
  createInsurance(insurance: InsertInsurance): Promise<Insurance>;
  updateInsurance(id: number, insurance: Partial<InsertInsurance>): Promise<Insurance | undefined>;
  deleteInsurance(id: number): Promise<boolean>;
  
  // Certification methods
  getCertification(id: number): Promise<Certification | undefined>;
  getCertificationsByCompany(companyId: number): Promise<Certification[]>;
  createCertification(certification: InsertCertification): Promise<Certification>;
  updateCertification(id: number, certification: Partial<InsertCertification>): Promise<Certification | undefined>;
  deleteCertification(id: number): Promise<boolean>;
  
  // Session methods
  createSession(session: InsertSession): Promise<Session>;
  getSession(id: number): Promise<Session | undefined>;
  getSessionByToken(token: string): Promise<Session | undefined>;
  getActiveSessionsByUserId(userId: number): Promise<Session[]>;
  updateSession(id: number, session: Partial<Session>): Promise<Session | undefined>;
  deleteSession(id: number): Promise<boolean>;
  
  // Activity methods
  getActivitiesByCompany(companyId: number): Promise<Activity[]>;
  getActivitiesByUser(userId: number): Promise<Activity[]>;
  createActivity(activity: InsertActivity): Promise<Activity>;
  
  // Admin analytics methods
  getAllUsers(): Promise<User[]>;
  getUserCountByMonth(): Promise<{month: string, count: number}[]>;
  getCompanyCountByMonth(): Promise<{month: string, count: number}[]>;
  getLoginCountByMonth(): Promise<{month: string, count: number}[]>;
  
  // Contract methods
  getContract(id: number): Promise<Contract | undefined>;
  getContractsByCompany(companyId: number): Promise<Contract[]>;
  createContract(contract: InsertContract): Promise<Contract>;
  updateContract(id: number, contract: Partial<InsertContract>): Promise<Contract | undefined>;
  deleteContract(id: number): Promise<boolean>;
  
  // Contract Analysis methods
  getContractAnalysis(id: number): Promise<ContractAnalysis | undefined>;
  getContractAnalysisByContractId(contractId: number): Promise<ContractAnalysis | undefined>;
  getContractAnalysesByCompany(companyId: number): Promise<ContractAnalysis[]>;
  createContractAnalysis(analysis: InsertContractAnalysis): Promise<ContractAnalysis>;
  updateContractAnalysis(id: number, analysis: Partial<InsertContractAnalysis>): Promise<ContractAnalysis | undefined>;
  deleteContractAnalysis(id: number): Promise<boolean>;
  
  // Company Image methods
  getCompanyImage(id: number): Promise<CompanyImage | undefined>;
  getCompanyImagesByCompany(companyId: number): Promise<CompanyImage[]>;
  createCompanyImage(image: InsertCompanyImage): Promise<CompanyImage>;
  updateCompanyImage(id: number, image: Partial<InsertCompanyImage>): Promise<CompanyImage | undefined>;
  deleteCompanyImage(id: number): Promise<boolean>;
  
  // Business Document methods
  getBusinessDocument(id: number): Promise<BusinessDocument | undefined>;
  getBusinessDocumentByDocId(documentId: string): Promise<BusinessDocument | undefined>;
  getBusinessDocumentsByCompany(companyId: number): Promise<BusinessDocument[]>;
  getBusinessDocumentsByStatus(companyId: number, status: string): Promise<BusinessDocument[]>;
  getBusinessDocumentsByType(companyId: number, type: string): Promise<BusinessDocument[]>;
  getBusinessDocumentsDueForReview(companyId: number): Promise<BusinessDocument[]>;
  createBusinessDocument(document: InsertBusinessDocument): Promise<BusinessDocument>;
  updateBusinessDocument(id: number, document: Partial<InsertBusinessDocument>): Promise<BusinessDocument | undefined>;
  publishBusinessDocument(id: number, userId: number): Promise<BusinessDocument | undefined>;
  archiveBusinessDocument(id: number, userId: number): Promise<BusinessDocument | undefined>;
  revertToDraft(id: number, userId: number): Promise<BusinessDocument | undefined>;
  createNewVersion(id: number, userId: number): Promise<BusinessDocument | undefined>;
  deleteBusinessDocument(id: number): Promise<boolean>;
  generateUniqueDocumentId(type: string, companyId: number): Promise<string>;
  
  // Customer Connection methods
  getCustomerConnection(id: number): Promise<CustomerConnection | undefined>;
  getCustomerConnectionsBySupplier(supplierCompanyId: number): Promise<CustomerConnection[]>;
  getCustomerConnectionsByCustomer(customerCompanyId: number): Promise<CustomerConnection[]>;
  getCustomerConnectionByCompanies(supplierCompanyId: number, customerCompanyId: number): Promise<CustomerConnection | undefined>;
  createCustomerConnection(connection: InsertCustomerConnection): Promise<CustomerConnection>;
  updateCustomerConnection(id: number, connection: Partial<InsertCustomerConnection>): Promise<CustomerConnection | undefined>;
  deleteCustomerConnection(id: number): Promise<boolean>;
  
  // Risk Register methods
  getRisk(riskId: string): Promise<Risk | undefined>;
  getRisksByCompany(companyId: number): Promise<Risk[]>;
  getRisksByCategory(companyId: number, category: string): Promise<Risk[]>;
  createRisk(risk: InsertRisk): Promise<Risk>;
  updateRisk(riskId: string, risk: Partial<InsertRisk>): Promise<Risk | undefined>;
  deleteRisk(riskId: string): Promise<boolean>;
  
  // Subscription methods
  updateStripeCustomerId(companyId: number, customerId: string): Promise<Company | undefined>;
  updateUserStripeInfo(companyId: number, data: { customerId: string; subscriptionId: string }): Promise<Company | undefined>;
  updateCompanyStripeSubscription(customerId: string, subscriptionId: string | null): Promise<Company | undefined>;
  
  // AI Usage tracking methods
  getAiUsage(companyId: number, year: number, month: number): Promise<AiChatUsage | undefined>;
  createOrUpdateAiUsage(usage: InsertAiChatUsage): Promise<AiChatUsage>;
  
  // User-Organization relationship methods
  getUserOrganizations(userId: number): Promise<UserOrganization[]>;
  createUserOrganization(userOrg: InsertUserOrganization): Promise<UserOrganization>;
  deleteUserOrganization(userId: number, companyId: number): Promise<boolean>;
  updateUserOrganizationRole(companyId: number, userId: number, newRole: string): Promise<UserOrganization | undefined>;
  
  // Session store
  sessionStore: any; // Using any for session store type
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private companies: Map<number, Company>;
  private documents: Map<number, Document>;
  private vendors: Map<number, Vendor>;
  private activities: Map<number, Activity>;
  private sessions: Map<number, Session>;
  private insurances: Map<number, Insurance>;
  private certifications: Map<number, Certification>;
  private contracts: Map<number, Contract>;
  private contractAnalyses: Map<number, ContractAnalysis>;
  private businessDocuments: Map<number, BusinessDocument>;
  private companyImages: Map<number, CompanyImage>;
  private customerConnections: Map<number, CustomerConnection>;
  private userOrganizations: Map<number, UserOrganization>;
  
  sessionStore: any; // Using any for session store type
  
  userCurrentId: number;
  companyCurrentId: number;
  documentCurrentId: number;
  vendorCurrentId: number;
  activityCurrentId: number;
  sessionCurrentId: number;
  insuranceCurrentId: number;
  certificationCurrentId: number;
  contractCurrentId: number;
  contractAnalysisCurrentId: number;
  businessDocumentCurrentId: number;
  companyImageCurrentId: number;
  customerConnectionCurrentId: number;
  userOrganizationCurrentId: number;
  businessDocTypeCounts: Map<string, number>; // For generating doc IDs like POL-001
  
  constructor() {
    this.users = new Map();
    this.companies = new Map();
    this.documents = new Map();
    this.vendors = new Map();
    this.activities = new Map();
    this.sessions = new Map();
    this.insurances = new Map();
    this.certifications = new Map();
    this.contracts = new Map();
    this.contractAnalyses = new Map();
    this.businessDocuments = new Map();
    this.companyImages = new Map();
    this.customerConnections = new Map();
    this.userOrganizations = new Map();
    this.businessDocTypeCounts = new Map();
    
    this.userCurrentId = 1;
    this.companyCurrentId = 1;
    this.documentCurrentId = 1;
    this.vendorCurrentId = 1;
    this.activityCurrentId = 1;
    this.sessionCurrentId = 1;
    this.insuranceCurrentId = 1;
    this.certificationCurrentId = 1;
    this.contractCurrentId = 1;
    this.contractAnalysisCurrentId = 1;
    this.businessDocumentCurrentId = 1;
    this.companyImageCurrentId = 1;
    this.customerConnectionCurrentId = 1;
    this.userOrganizationCurrentId = 1;
    
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // Clear expired sessions every 24h
    });
    
    // Initialize with a default company (we'll set uniqueId in the constructor after making it async)
    const defaultCompany: Company = {
      id: this.companyCurrentId++,
      uniqueId: 'A0000030', // Default for demo company
      name: "Demo Company",
      description: "A demo company for Buybill",
      industry: "Technology",
      website: "https://demo-company.com",
      phone: "555-123-4567",
      address: "123 Main St",
      city: "San Francisco",
      state: "CA",
      zipCode: "94105",
      country: "USA",
      organizationType: "Limited Company",
      linkedin: null,
      facebook: null,
      instagram: null,
      tiktok: null,
      // SIC codes for demo company
      sicCodes: ["62020", "62012"],
      // Directors information
      directors: [
        { name: "John Smith", email: "john.smith@demo-company.com" },
        { name: "Sarah Johnson", email: "sarah.johnson@demo-company.com" }
      ],
      logo: null
    };
    this.companies.set(defaultCompany.id, defaultCompany);
    
    // Initialize with a default admin user
    const adminUser: User = {
      id: this.userCurrentId++,
      username: "admin",
      password: "5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8.7a0a2153ad184ae4877cd72adc8e85d7", // adminpass
      firstName: "John",
      lastName: "Doe",
      email: "admin@demo-company.com",
      jobTitle: "System Administrator",
      role: "administrator",
      companyId: defaultCompany.id,
      resetToken: null,
      resetTokenExpiry: null,
      lastLogin: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      isLocked: false,
      lastActive: null,
      createdAt: new Date()
    };
    this.users.set(adminUser.id, adminUser);
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }
  
  async getUsersByCompany(companyId: number): Promise<User[]> {
    // Return only users with matching companyId that exist in the map
    // This ensures deleted users (those removed from the map) are not returned
    return Array.from(this.users.values()).filter(
      (user) => user.companyId === companyId
    );
  }

  async getUsersByOrganization(orgId: number): Promise<any[]> {
    // Get users through userOrganizations associations
    const orgUsers = Array.from(this.userOrganizations.values())
      .filter(userOrg => userOrg.companyId === orgId);
    
    return orgUsers.map(userOrg => {
      const user = this.users.get(userOrg.userId);
      if (!user) return null;
      
      const company = user.companyId ? this.companies.get(user.companyId) : null;
      const membershipCount = Array.from(this.userOrganizations.values())
        .filter(uo => uo.userId === user.id).length;
      
      return {
        id: user.id,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        jobTitle: user.jobTitle,
        role: userOrg.role, // Organization-specific role
        companyId: user.companyId,
        companyName: company?.name || "Unassigned",
        membershipCount: membershipCount,
        lastActive: user.lastActive,
        isLocked: user.isLocked || (user.lockedUntil ? new Date(user.lockedUntil) > new Date() : false),
        failedLoginAttempts: user.failedLoginAttempts || 0,
        lockedUntil: user.lockedUntil,
        createdAt: user.createdAt,
      };
    }).filter(Boolean);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userCurrentId++;
    const user: User = { 
      ...insertUser, 
      id,
      role: insertUser.role || "user", // Ensure role is set
      companyId: insertUser.companyId || null, // Ensure companyId is set
      jobTitle: insertUser.jobTitle || null, // Ensure jobTitle is set
      resetToken: null,
      resetTokenExpiry: null,
      lastLogin: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      isLocked: false, // Add isLocked field
      lastActive: null,
      createdAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: number, userData: Partial<InsertUser>): Promise<User | undefined> {
    const existingUser = this.users.get(id);
    if (!existingUser) return undefined;
    
    const updatedUser = { ...existingUser, ...userData };
    this.users.set(id, updatedUser);
    return updatedUser;
  }
  
  async deleteUser(id: number): Promise<boolean> {
    return this.users.delete(id);
  }
  
  // Company methods
  async getCompany(id: number): Promise<Company | undefined> {
    return this.companies.get(id);
  }
  
  async getCompanyByUniqueId(uniqueId: string): Promise<Company | undefined> {
    return Array.from(this.companies.values()).find(
      (company) => company.uniqueId === uniqueId
    );
  }
  
  async getCompanies(): Promise<Company[]> {
    return Array.from(this.companies.values());
  }
  
  async searchCompanies(query: string): Promise<Company[]> {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.companies.values()).filter(company => {
      // Search by name
      if (company.name.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      
      // Search by unique ID
      if (company.uniqueId.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      
      // Search by organization type
      if (company.organizationType && company.organizationType.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      
      // Search by city
      if (company.city && company.city.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      
      // Search by country
      if (company.country && company.country.toLowerCase().includes(lowerQuery)) {
        return true;
      }
      
      return false;
    });
  }
  
  async createCompany(insertCompany: InsertCompany): Promise<Company> {
    const id = this.companyCurrentId++;
    
    // Ensure uniqueId if not provided
    if (!insertCompany.uniqueId) {
      insertCompany = {
        ...insertCompany,
        uniqueId: await generateUniqueId()
      };
    }
    
    // Fill in all required fields
    const company: Company = { 
      ...insertCompany, 
      id,
      // Set all nullable fields to null if they are undefined
      organizationType: insertCompany.organizationType || null,
      description: insertCompany.description || null,
      industry: insertCompany.industry || null,
      website: insertCompany.website || null,
      phone: insertCompany.phone || null,
      address: insertCompany.address || null,
      city: insertCompany.city || null,
      state: insertCompany.state || null,
      zipCode: insertCompany.zipCode || null,
      country: insertCompany.country || null,
      linkedin: insertCompany.linkedin || null,
      facebook: insertCompany.facebook || null,
      instagram: insertCompany.instagram || null,
      tiktok: insertCompany.tiktok || null,
      // New fields
      sicCodes: insertCompany.sicCodes || [],
      directors: insertCompany.directors || [],
      logo: insertCompany.logo || null
    };
    
    this.companies.set(id, company);
    return company;
  }
  
  async updateCompany(id: number, companyData: Partial<InsertCompany>): Promise<Company | undefined> {
    const existingCompany = this.companies.get(id);
    if (!existingCompany) return undefined;
    
    const updatedCompany = { ...existingCompany, ...companyData };
    this.companies.set(id, updatedCompany);
    return updatedCompany;
  }
  
  async deleteCompany(id: number): Promise<boolean> {
    return this.companies.delete(id);
  }
  
  // Document methods
  async getDocument(id: number): Promise<Document | undefined> {
    return this.documents.get(id);
  }
  
  async getDocumentsByCompany(companyId: number): Promise<Document[]> {
    return Array.from(this.documents.values()).filter(
      (doc) => doc.companyId === companyId
    );
  }
  
  async getDocumentsByVendor(vendorId: number): Promise<Document[]> {
    return Array.from(this.documents.values()).filter(
      (doc) => doc.vendorId === vendorId
    );
  }
  
  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const id = this.documentCurrentId++;
    const document: Document = { 
      ...insertDocument, 
      id,
      createdAt: new Date(),
      // Ensure required fields are set
      status: insertDocument.status || "active",
      expirationDate: insertDocument.expirationDate || null,
      uploadedBy: insertDocument.uploadedBy || null,
      vendorId: insertDocument.vendorId || null
    };
    this.documents.set(id, document);
    return document;
  }
  
  async updateDocument(id: number, documentData: Partial<InsertDocument>): Promise<Document | undefined> {
    const existingDocument = this.documents.get(id);
    if (!existingDocument) return undefined;
    
    const updatedDocument = { ...existingDocument, ...documentData };
    this.documents.set(id, updatedDocument);
    return updatedDocument;
  }
  
  async deleteDocument(id: number): Promise<boolean> {
    return this.documents.delete(id);
  }
  
  // Vendor methods
  async getVendor(id: number): Promise<Vendor | undefined> {
    return this.vendors.get(id);
  }
  
  async getVendorsByCompany(companyId: number): Promise<Vendor[]> {
    return Array.from(this.vendors.values()).filter(
      (vendor) => vendor.companyId === companyId
    );
  }
  
  async createVendor(insertVendor: InsertVendor): Promise<Vendor> {
    const id = this.vendorCurrentId++;
    const vendor: Vendor = { 
      ...insertVendor, 
      id,
      invitedAt: new Date(),
      // Ensure required fields are set
      description: insertVendor.description || null,
      status: insertVendor.status || "pending",
      contactPhone: insertVendor.contactPhone || null,
      invitedBy: insertVendor.invitedBy || null
    };
    this.vendors.set(id, vendor);
    return vendor;
  }
  
  async updateVendor(id: number, vendorData: Partial<InsertVendor>): Promise<Vendor | undefined> {
    const existingVendor = this.vendors.get(id);
    if (!existingVendor) return undefined;
    
    const updatedVendor = { ...existingVendor, ...vendorData };
    this.vendors.set(id, updatedVendor);
    return updatedVendor;
  }
  
  async deleteVendor(id: number): Promise<boolean> {
    return this.vendors.delete(id);
  }
  
  // Activity methods
  async getActivitiesByCompany(companyId: number): Promise<Activity[]> {
    const companyUsers = await this.getUsersByCompany(companyId);
    const userIds = companyUsers.map(user => user.id);
    
    return Array.from(this.activities.values())
      .filter(activity => userIds.includes(activity.userId))
      .sort((a, b) => b.createdAt!.getTime() - a.createdAt!.getTime());
  }
  
  async getActivitiesByUser(userId: number): Promise<Activity[]> {
    return Array.from(this.activities.values())
      .filter(activity => activity.userId === userId)
      .sort((a, b) => b.createdAt!.getTime() - a.createdAt!.getTime());
  }
  
  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const id = this.activityCurrentId++;
    const activity: Activity = { 
      ...insertActivity, 
      id,
      createdAt: new Date(),
      // Ensure all required fields are set
      ipAddress: insertActivity.ipAddress || null,
      userAgent: insertActivity.userAgent || null,
      details: insertActivity.details || null,
      entityId: insertActivity.entityId || null,
      sessionId: insertActivity.sessionId || null
    };
    this.activities.set(id, activity);
    return activity;
  }
  
  // Additional user methods for security features
  async getUsersByEmail(email: string): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.email === email
    );
  }
  
  async getUsersByResetToken(token: string): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.resetToken === token && 
                user.resetTokenExpiry && 
                user.resetTokenExpiry > new Date()
    );
  }
  
  // Session methods
  async createSession(sessionData: InsertSession): Promise<Session> {
    const id = this.sessionCurrentId++;
    const session: Session = {
      ...sessionData,
      id,
      createdAt: new Date(),
      lastActive: new Date(),
      ipAddress: sessionData.ipAddress || null,
      userAgent: sessionData.userAgent || null,
      isActive: true
    };
    this.sessions.set(id, session);
    return session;
  }
  
  async getSession(id: number): Promise<Session | undefined> {
    return this.sessions.get(id);
  }
  
  async getSessionByToken(token: string): Promise<Session | undefined> {
    return Array.from(this.sessions.values()).find(
      (session) => session.sessionToken === token
    );
  }
  
  async getActiveSessionsByUserId(userId: number): Promise<Session[]> {
    const now = new Date();
    return Array.from(this.sessions.values()).filter(
      (session) => 
        session.userId === userId && 
        session.isActive === true && 
        session.expiresAt > now
    );
  }
  
  async updateSession(id: number, sessionData: Partial<Session>): Promise<Session | undefined> {
    const existingSession = this.sessions.get(id);
    if (!existingSession) return undefined;
    
    const updatedSession = { ...existingSession, ...sessionData };
    this.sessions.set(id, updatedSession);
    return updatedSession;
  }
  
  async deleteSession(id: number): Promise<boolean> {
    return this.sessions.delete(id);
  }
  
  // Insurance methods
  async getInsurance(id: number): Promise<Insurance | undefined> {
    return this.insurances.get(id);
  }
  
  async getInsurancesByCompany(companyId: number): Promise<Insurance[]> {
    return Array.from(this.insurances.values()).filter(
      (insurance) => insurance.companyId === companyId
    );
  }
  
  async createInsurance(insertInsurance: InsertInsurance): Promise<Insurance> {
    const id = this.insuranceCurrentId++;
    const now = new Date();
    
    // Calculate insurance status based on expiry date
    let status: "current" | "renewal_due" | "expired" | "archived" = insertInsurance.status || "current";
    
    if (!insertInsurance.status && insertInsurance.expiryDate) {
      const today = new Date();
      const expiryDate = new Date(insertInsurance.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        status = "renewal_due";
      } else {
        status = "current";
      }
    }
    
    const insurance: Insurance = {
      ...insertInsurance,
      id,
      status,
      createdAt: now,
      updatedAt: now,
      // Ensure optional fields are set to null if not provided
      policyNumber: insertInsurance.policyNumber || null,
      value: insertInsurance.value || null,
      certificateFile: insertInsurance.certificateFile || null,
      createdBy: insertInsurance.createdBy || null,
      updatedBy: insertInsurance.updatedBy || null
    };
    
    this.insurances.set(id, insurance);
    return insurance;
  }
  
  async updateInsurance(id: number, insuranceData: Partial<InsertInsurance>): Promise<Insurance | undefined> {
    const existingInsurance = this.insurances.get(id);
    if (!existingInsurance) return undefined;
    
    // If expiry date is changing, recalculate status if not manually set
    if (insuranceData.expiryDate && !insuranceData.status) {
      const today = new Date();
      const expiryDate = new Date(insuranceData.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        insuranceData.status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        insuranceData.status = "renewal_due";
      } else {
        insuranceData.status = "current";
      }
    }
    
    const updatedInsurance = { 
      ...existingInsurance, 
      ...insuranceData,
      updatedAt: new Date()
    };
    
    this.insurances.set(id, updatedInsurance);
    return updatedInsurance;
  }
  
  async deleteInsurance(id: number): Promise<boolean> {
    return this.insurances.delete(id);
  }
  
  // Certification methods
  async getCertification(id: number): Promise<Certification | undefined> {
    return this.certifications.get(id);
  }
  
  async getCertificationsByCompany(companyId: number): Promise<Certification[]> {
    return Array.from(this.certifications.values()).filter(
      (certification) => certification.companyId === companyId
    );
  }
  
  async createCertification(insertCertification: InsertCertification): Promise<Certification> {
    const id = this.certificationCurrentId++;
    const now = new Date();
    
    // Calculate certification status based on expiry date
    let status: "current" | "renewal_due" | "expired" | "archived" = insertCertification.status || "current";
    
    if (!insertCertification.status && insertCertification.expiryDate) {
      const today = new Date();
      const expiryDate = new Date(insertCertification.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        status = "renewal_due";
      } else {
        status = "current";
      }
    }
    
    const certification: Certification = {
      ...insertCertification,
      id,
      status,
      createdAt: now,
      updatedAt: now,
      // Ensure optional fields are set to null if not provided
      certificationNumber: insertCertification.certificationNumber || null,
      certificateFile: insertCertification.certificateFile || null,
      createdBy: insertCertification.createdBy || null,
      updatedBy: insertCertification.updatedBy || null
    };
    
    this.certifications.set(id, certification);
    return certification;
  }
  
  async updateCertification(id: number, certificationData: Partial<InsertCertification>): Promise<Certification | undefined> {
    const existingCertification = this.certifications.get(id);
    if (!existingCertification) return undefined;
    
    // If expiry date is changing, recalculate status if not manually set
    if (certificationData.expiryDate && !certificationData.status) {
      const today = new Date();
      const expiryDate = new Date(certificationData.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        certificationData.status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        certificationData.status = "renewal_due";
      } else {
        certificationData.status = "current";
      }
    }
    
    const updatedCertification = { 
      ...existingCertification, 
      ...certificationData,
      updatedAt: new Date()
    };
    
    this.certifications.set(id, updatedCertification);
    return updatedCertification;
  }
  
  async deleteCertification(id: number): Promise<boolean> {
    return this.certifications.delete(id);
  }
  
  // Contract methods
  async getContract(id: number): Promise<Contract | undefined> {
    return this.contracts.get(id);
  }
  
  async getContractsByCompany(companyId: number): Promise<Contract[]> {
    return Array.from(this.contracts.values()).filter(
      (contract) => contract.companyId === companyId
    );
  }
  
  async createContract(insertContract: InsertContract): Promise<Contract> {
    const id = this.contractCurrentId++;
    const now = new Date();
    
    // Calculate contract status based on expiry date
    let status: "current" | "renewal_due" | "expired" | "archived" = insertContract.status || "current";
    
    if (!insertContract.status && insertContract.expiryDate) {
      const today = new Date();
      const expiryDate = new Date(insertContract.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        status = "renewal_due";
      } else {
        status = "current";
      }
    }
    
    const contract: Contract = {
      ...insertContract,
      id,
      status,
      createdAt: now,
      updatedAt: now,
      // Ensure optional fields are set to null if not provided
      counterpartyContact: insertContract.counterpartyContact || null,
      counterpartyEmail: insertContract.counterpartyEmail || null,
      counterpartyPhone: insertContract.counterpartyPhone || null,
      value: insertContract.value || null,
      currency: insertContract.currency || "USD",
      autoRenew: insertContract.autoRenew || false,
      renewalPeriod: insertContract.renewalPeriod || null,
      noticePeriod: insertContract.noticePeriod || null,
      contractFile: insertContract.contractFile || null,
      notes: insertContract.notes || null,
      paymentTerms: insertContract.paymentTerms || null,
      paymentMilestones: insertContract.paymentMilestones || [],
      createdBy: insertContract.createdBy || null,
      updatedBy: insertContract.updatedBy || null
    };
    
    this.contracts.set(id, contract);
    return contract;
  }
  
  async updateContract(id: number, contractData: Partial<InsertContract>): Promise<Contract | undefined> {
    const existingContract = this.contracts.get(id);
    if (!existingContract) return undefined;
    
    // If expiry date is changing, recalculate status if not manually set
    if (contractData.expiryDate && !contractData.status) {
      const today = new Date();
      const expiryDate = new Date(contractData.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        contractData.status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        contractData.status = "renewal_due";
      } else {
        contractData.status = "current";
      }
    }
    
    const updatedContract = { 
      ...existingContract, 
      ...contractData,
      updatedAt: new Date()
    };
    
    this.contracts.set(id, updatedContract);
    return updatedContract;
  }
  
  async deleteContract(id: number): Promise<boolean> {
    return this.contracts.delete(id);
  }
  
  // Contract Analysis methods
  async getContractAnalysis(id: number): Promise<ContractAnalysis | undefined> {
    return this.contractAnalyses.get(id);
  }
  
  async getContractAnalysisByContractId(contractId: number): Promise<ContractAnalysis | undefined> {
    return Array.from(this.contractAnalyses.values()).find(
      (analysis) => analysis.contractId === contractId
    );
  }
  
  async getContractAnalysesByCompany(companyId: number): Promise<ContractAnalysis[]> {
    return Array.from(this.contractAnalyses.values()).filter(
      (analysis) => analysis.companyId === companyId
    );
  }
  
  async createContractAnalysis(insertAnalysis: InsertContractAnalysis): Promise<ContractAnalysis> {
    const id = this.contractAnalysisCurrentId++;
    const now = new Date();
    
    const analysis: ContractAnalysis = {
      ...insertAnalysis,
      id,
      createdAt: now,
      updatedAt: now,
      // Ensure optional fields are set to null if not provided
      createdBy: insertAnalysis.createdBy || null
    };
    
    this.contractAnalyses.set(id, analysis);
    return analysis;
  }
  
  async updateContractAnalysis(id: number, analysisData: Partial<InsertContractAnalysis>): Promise<ContractAnalysis | undefined> {
    const existingAnalysis = this.contractAnalyses.get(id);
    if (!existingAnalysis) return undefined;
    
    const updatedAnalysis = { 
      ...existingAnalysis, 
      ...analysisData,
      updatedAt: new Date()
    };
    
    this.contractAnalyses.set(id, updatedAnalysis);
    return updatedAnalysis;
  }
  
  async deleteContractAnalysis(id: number): Promise<boolean> {
    return this.contractAnalyses.delete(id);
  }
  
  // Company Images methods
  async getCompanyImage(id: number): Promise<CompanyImage | undefined> {
    return this.companyImages.get(id);
  }
  
  async getCompanyImagesByCompany(companyId: number): Promise<CompanyImage[]> {
    return Array.from(this.companyImages.values())
      .filter(image => image.companyId === companyId)
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }
  
  async createCompanyImage(insertImage: InsertCompanyImage): Promise<CompanyImage> {
    const id = this.companyImageCurrentId++;
    
    const companyImage: CompanyImage = {
      ...insertImage,
      id,
      uploadedAt: new Date(),
      // Set default values for optional fields
      caption: insertImage.caption || null,
      displayOrder: insertImage.displayOrder || 0,
      uploadedBy: insertImage.uploadedBy || null
    };
    
    this.companyImages.set(id, companyImage);
    return companyImage;
  }
  
  async updateCompanyImage(id: number, imageData: Partial<InsertCompanyImage>): Promise<CompanyImage | undefined> {
    const existingImage = this.companyImages.get(id);
    if (!existingImage) return undefined;
    
    const updatedImage = { ...existingImage, ...imageData };
    this.companyImages.set(id, updatedImage);
    return updatedImage;
  }
  
  async deleteCompanyImage(id: number): Promise<boolean> {
    return this.companyImages.delete(id);
  }
  
  // Business Document methods
  async getBusinessDocument(id: number): Promise<BusinessDocument | undefined> {
    return this.businessDocuments.get(id);
  }
  
  async getBusinessDocumentByDocId(documentId: string): Promise<BusinessDocument | undefined> {
    return Array.from(this.businessDocuments.values()).find(
      (doc) => doc.documentId === documentId
    );
  }
  
  async getBusinessDocumentsByCompany(companyId: number): Promise<BusinessDocument[]> {
    return Array.from(this.businessDocuments.values()).filter(
      (doc) => doc.companyId === companyId
    );
  }
  
  async getBusinessDocumentsByStatus(companyId: number, status: "Draft" | "Published" | "Archived"): Promise<BusinessDocument[]> {
    return Array.from(this.businessDocuments.values()).filter(
      (doc) => doc.companyId === companyId && doc.status === status
    );
  }
  
  async getBusinessDocumentsByType(companyId: number, type: "Strategy" | "Policy" | "Procedure" | "Checklist" | "Form" | "Manual" | "Plan" | "Report" | "Template" | "Other"): Promise<BusinessDocument[]> {
    return Array.from(this.businessDocuments.values()).filter(
      (doc) => doc.companyId === companyId && doc.type === type
    );
  }
  
  async getBusinessDocumentsDueForReview(companyId: number): Promise<BusinessDocument[]> {
    const today = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    
    return Array.from(this.businessDocuments.values()).filter(
      (doc) => 
        doc.companyId === companyId && 
        doc.status === "Published" && 
        doc.reviewDate && 
        doc.reviewDate <= thirtyDaysFromNow
    );
  }
  
  // Generate a document ID based on type (e.g., POL-001, PROC-001)
  async generateDocumentId(type: "Strategy" | "Policy" | "Procedure" | "Checklist" | "Form" | "Manual" | "Plan" | "Report" | "Template" | "Other"): Promise<string> {
    const typePrefix = type === "Strategy" ? "STR" : 
                       type === "Policy" ? "POL" :
                       type === "Procedure" ? "PROC" :
                       type === "Checklist" ? "CHK" :
                       type === "Form" ? "FRM" :
                       type === "Manual" ? "MAN" :
                       type === "Plan" ? "PLN" :
                       type === "Report" ? "RPT" :
                       type === "Template" ? "TPL" :
                       "OTH";
                       
    // Get the current count for this type or initialize to 0
    const currentCount = this.businessDocTypeCounts.get(typePrefix) || 0;
    
    // Increment the count and update the map
    const newCount = currentCount + 1;
    this.businessDocTypeCounts.set(typePrefix, newCount);
    
    // Format the ID with leading zeros (e.g., POL-001)
    const formattedCount = newCount.toString().padStart(3, '0');
    return `${typePrefix}-${formattedCount}`;
  }
  
  // For interface compatibility
  async generateUniqueDocumentId(type: "Strategy" | "Policy" | "Procedure" | "Checklist" | "Form" | "Manual" | "Plan" | "Report" | "Template" | "Other", companyId: number): Promise<string> {
    // MemStorage doesn't need company-specific IDs since it's for testing
    return this.generateDocumentId(type);
  }
  
  // Customer Connection methods
  async getCustomerConnection(id: number): Promise<CustomerConnection | undefined> {
    return this.customerConnections.get(id);
  }
  
  async getCustomerConnectionsBySupplier(supplierCompanyId: number): Promise<CustomerConnection[]> {
    return Array.from(this.customerConnections.values()).filter(
      (connection) => connection.supplierCompanyId === supplierCompanyId
    );
  }
  
  async getCustomerConnectionsByCustomer(customerCompanyId: number): Promise<CustomerConnection[]> {
    return Array.from(this.customerConnections.values()).filter(
      (connection) => connection.customerCompanyId === customerCompanyId
    );
  }
  
  async getCustomerConnectionByCompanies(supplierCompanyId: number, customerCompanyId: number): Promise<CustomerConnection | undefined> {
    return Array.from(this.customerConnections.values()).find(
      (connection) => 
        connection.supplierCompanyId === supplierCompanyId && 
        connection.customerCompanyId === customerCompanyId
    );
  }
  
  async createCustomerConnection(insertConnection: InsertCustomerConnection): Promise<CustomerConnection> {
    const id = this.customerConnectionCurrentId++;
    const now = new Date();
    
    const connection: CustomerConnection = {
      ...insertConnection,
      id,
      createdAt: now,
      updatedAt: now,
      // Set default values for optional fields
      status: insertConnection.status || "pending",
      notes: insertConnection.notes || null
    };
    
    this.customerConnections.set(id, connection);
    return connection;
  }
  
  async updateCustomerConnection(id: number, connectionData: Partial<InsertCustomerConnection>): Promise<CustomerConnection | undefined> {
    const existingConnection = this.customerConnections.get(id);
    if (!existingConnection) return undefined;
    
    const updatedConnection = {
      ...existingConnection,
      ...connectionData,
      updatedAt: new Date()
    };
    
    this.customerConnections.set(id, updatedConnection);
    return updatedConnection;
  }
  
  async deleteCustomerConnection(id: number): Promise<boolean> {
    return this.customerConnections.delete(id);
  }
  
  async createBusinessDocument(insertDoc: InsertBusinessDocument): Promise<BusinessDocument> {
    const id = this.businessDocumentCurrentId++;
    const now = new Date();
    
    // Generate document ID if not provided
    let documentId = insertDoc.documentId;
    if (!documentId) {
      documentId = await this.generateDocumentId(insertDoc.type);
    }
    
    // Calculate review date if not provided
    let reviewDate = insertDoc.reviewDate || null;
    // Use proper enum values for status
    const status = insertDoc.status as "Draft" | "Published" | "Archived";
    if (!reviewDate && status === "Published") {
      // Default: review date is 364 days after publish date
      const reviewDateObj = new Date(now);
      reviewDateObj.setDate(reviewDateObj.getDate() + 364);
      reviewDate = reviewDateObj;
    }
    
    // Handle properties that might not be in the schema
    const publiclyAvailable = 'publiclyAvailable' in insertDoc ? insertDoc.publiclyAvailable : false;
    const relatedDocs = 'relatedDocuments' in insertDoc ? insertDoc.relatedDocuments : [];
    const approvalSteps = 'approvalWorkflow' in insertDoc ? insertDoc.approvalWorkflow : [];
    const approvalStatus = 'approvalStatus' in insertDoc ? insertDoc.approvalStatus : null;
    const revisionHistory = 'revisionHistory' in insertDoc ? insertDoc.revisionHistory : [];
    
    const businessDocument: BusinessDocument = {
      ...insertDoc,
      id,
      documentId,
      createdAt: now,
      updatedAt: now,
      reviewDate,
      // Set defaults for optional fields
      publiclyAvailable: publiclyAvailable,
      relatedDocuments: relatedDocs,
      approvalWorkflow: approvalSteps,
      approvalStatus: approvalStatus,
      revisionHistory: revisionHistory
    };
    
    this.businessDocuments.set(id, businessDocument);
    return businessDocument;
  }
  
  async updateBusinessDocument(id: number, docData: Partial<InsertBusinessDocument>): Promise<BusinessDocument | undefined> {
    const existingDoc = this.businessDocuments.get(id);
    if (!existingDoc) return undefined;
    
    // If status is changing to Published and no review date is set, add a default one
    if (docData.status === "Published" && !docData.reviewDate && existingDoc.status !== "Published") {
      const reviewDateObj = new Date();
      reviewDateObj.setDate(reviewDateObj.getDate() + 364);
      docData.reviewDate = reviewDateObj;
    }
    
    const updatedDoc = {
      ...existingDoc,
      ...docData,
      updatedAt: new Date()
    };
    
    this.businessDocuments.set(id, updatedDoc);
    return updatedDoc;
  }
  
  async deleteBusinessDocument(id: number): Promise<boolean> {
    return this.businessDocuments.delete(id);
  }
  
  async publishBusinessDocument(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const existingDoc = this.businessDocuments.get(id);
    if (!existingDoc) return undefined;
    
    // Set review date to 364 days from now
    const reviewDate = new Date();
    reviewDate.setDate(reviewDate.getDate() + 364);
    
    // Add entry to revision history
    const now = new Date();
    const revisionEntry = {
      date: now,
      action: "published",
      userId,
      version: Array.isArray(existingDoc.revisionHistory) ? existingDoc.revisionHistory.length + 1 : 1
    };
    
    const publishedDoc = {
      ...existingDoc,
      status: "Published" as "Draft" | "Published" | "Archived",
      reviewDate,
      updatedAt: now,
      revisionHistory: Array.isArray(existingDoc.revisionHistory) ? 
        [...existingDoc.revisionHistory, revisionEntry] : [revisionEntry]
    };
    
    this.businessDocuments.set(id, publishedDoc);
    return publishedDoc;
  }
  
  async archiveBusinessDocument(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const existingDoc = this.businessDocuments.get(id);
    if (!existingDoc) return undefined;
    
    // Add entry to revision history
    const now = new Date();
    const revisionEntry = {
      date: now,
      action: "archived",
      userId,
      version: Array.isArray(existingDoc.revisionHistory) ? existingDoc.revisionHistory.length + 1 : 1
    };
    
    const archivedDoc = {
      ...existingDoc,
      status: "Archived" as "Draft" | "Published" | "Archived",
      updatedAt: now,
      revisionHistory: Array.isArray(existingDoc.revisionHistory) ? 
        [...existingDoc.revisionHistory, revisionEntry] : [revisionEntry]
    };
    
    this.businessDocuments.set(id, archivedDoc);
    return archivedDoc;
  }
  
  async revertToDraft(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const existingDoc = this.businessDocuments.get(id);
    if (!existingDoc) return undefined;
    
    // Add entry to revision history
    const now = new Date();
    const revisionEntry = {
      date: now,
      action: "reverted to draft",
      userId,
      version: Array.isArray(existingDoc.revisionHistory) ? existingDoc.revisionHistory.length + 1 : 1
    };
    
    const draftDoc = {
      ...existingDoc,
      status: "Draft" as "Draft" | "Published" | "Archived",
      updatedAt: now,
      revisionHistory: Array.isArray(existingDoc.revisionHistory) ? 
        [...existingDoc.revisionHistory, revisionEntry] : [revisionEntry]
    };
    
    this.businessDocuments.set(id, draftDoc);
    return draftDoc;
  }
  
  async createNewVersion(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const existingDoc = this.businessDocuments.get(id);
    if (!existingDoc) return undefined;
    
    // Create a new document based on the existing one
    const newId = this.businessDocumentCurrentId++;
    const now = new Date();
    
    // Generate a version number for the documentId
    const baseDocId = existingDoc.documentId.split('-v')[0];
    const newVersionNum = Array.isArray(existingDoc.revisionHistory) ? existingDoc.revisionHistory.length + 1 : 1;
    const newDocId = `${baseDocId}-v${newVersionNum}`;
    
    // Create revision entry
    const revisionEntry = {
      date: now,
      action: "new version created",
      userId,
      version: newVersionNum
    };
    
    const newDoc: BusinessDocument = {
      ...existingDoc,
      id: newId,
      documentId: newDocId,
      status: "Draft" as "Draft" | "Published" | "Archived",
      createdAt: now,
      updatedAt: now,
      revisionHistory: Array.isArray(existingDoc.revisionHistory) ? 
        [...existingDoc.revisionHistory, revisionEntry] : [revisionEntry]
    };
    
    this.businessDocuments.set(newId, newDoc);
    return newDoc;
  }
  
  // Admin analytics methods
  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }
  
  // AI usage methods
  async getCurrentMonthAiUsage(companyId: number): Promise<AiChatUsage | undefined> {
    // For memory implementation, return a demo record
    const now = new Date();
    return {
      id: 1,
      companyId,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      requestCount: 5, // Demo count
      lastUpdated: now
    };
  }
  
  async getAllAiUsageByCompany(companyId: number): Promise<AiChatUsage[]> {
    // For memory implementation, return demo records
    const now = new Date();
    return [
      {
        id: 1,
        companyId,
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        requestCount: 5,
        lastUpdated: now
      },
      {
        id: 2,
        companyId,
        year: now.getFullYear(),
        month: now.getMonth(),
        requestCount: 8,
        lastUpdated: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      }
    ];
  }
  
  async getUserCountByMonth(): Promise<{month: string, count: number}[]> {
    const usersByMonth = new Map<string, number>();
    
    Array.from(this.users.values()).forEach(user => {
      if (user.createdAt) {
        const monthYear = `${user.createdAt.getFullYear()}-${String(user.createdAt.getMonth() + 1).padStart(2, '0')}`;
        usersByMonth.set(monthYear, (usersByMonth.get(monthYear) || 0) + 1);
      }
    });
    
    return Array.from(usersByMonth.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
  
  async getCompanyCountByMonth(): Promise<{month: string, count: number}[]> {
    const companiesByMonth = new Map<string, number>();
    
    // For memory storage, we don't have company creation dates, so we'll simulate it
    Array.from(this.companies.values()).forEach((company, index) => {
      // Simulate creation dates - distribute companies over the last 6 months
      const date = new Date();
      date.setMonth(date.getMonth() - (index % 6));
      
      const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      companiesByMonth.set(monthYear, (companiesByMonth.get(monthYear) || 0) + 1);
    });
    
    return Array.from(companiesByMonth.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
  
  async getLoginCountByMonth(): Promise<{month: string, count: number}[]> {
    const loginsByMonth = new Map<string, number>();
    
    // For login data, we'll use session creation dates
    Array.from(this.sessions.values()).forEach(session => {
      if (session.createdAt) {
        const monthYear = `${session.createdAt.getFullYear()}-${String(session.createdAt.getMonth() + 1).padStart(2, '0')}`;
        loginsByMonth.set(monthYear, (loginsByMonth.get(monthYear) || 0) + 1);
      }
    });
    
    return Array.from(loginsByMonth.entries())
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }

  // User-Organization relationship methods
  async getUserOrganizations(userId: number): Promise<UserOrganization[]> {
    return Array.from(this.userOrganizations.values())
      .filter(userOrg => userOrg.userId === userId);
  }

  async createUserOrganization(userOrg: InsertUserOrganization): Promise<UserOrganization> {
    const id = this.userOrganizationCurrentId++;
    const newUserOrg: UserOrganization = {
      id,
      userId: userOrg.userId,
      companyId: userOrg.companyId,
      role: userOrg.role,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    this.userOrganizations.set(id, newUserOrg);
    return newUserOrg;
  }

  async deleteUserOrganization(userId: number, companyId: number): Promise<boolean> {
    const userOrgToDelete = Array.from(this.userOrganizations.entries())
      .find(([_, userOrg]) => userOrg.userId === userId && userOrg.companyId === companyId);
    
    if (userOrgToDelete) {
      return this.userOrganizations.delete(userOrgToDelete[0]);
    }
    
    return false;
  }

  async updateUserOrganizationRole(companyId: number, userId: number, newRole: string): Promise<UserOrganization | undefined> {
    // 1. Find the target membership
    const membershipEntry = Array.from(this.userOrganizations.entries())
      .find(([_, userOrg]) => userOrg.userId === userId && userOrg.companyId === companyId);
    
    if (!membershipEntry) {
      return undefined;
    }
    
    const [id, currentMembership] = membershipEntry;
    
    // 2. When demoting from administrator, ensure at least one admin remains
    if (currentMembership.role === 'administrator' && newRole !== 'administrator') {
      const adminCount = Array.from(this.userOrganizations.values())
        .filter(userOrg => userOrg.companyId === companyId && userOrg.role === 'administrator')
        .length;
      
      if (adminCount <= 1) {
        throw new Error('Cannot demote the last administrator in this organization');
      }
    }
    
    // 3. Update the role
    const updated = {
      ...currentMembership,
      role: newRole as any,
      updatedAt: new Date()
    };
    
    this.userOrganizations.set(id, updated);
    return updated;
  }
}

// Database implementation
export class DatabaseStorage implements IStorage {
  sessionStore: any;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }
  
  async getUsersByCompany(companyId: number): Promise<User[]> {
    // This ensures we only return users that haven't been deleted from the database
    // Since we're using SQL DELETE to remove users, they won't appear in the results
    return await db.select().from(users).where(eq(users.companyId, companyId));
  }

  async getUsersByOrganization(orgId: number): Promise<any[]> {
    // Query users through the userOrganizations join table
    const result = await db
      .select({
        id: users.id,
        username: users.username,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        jobTitle: users.jobTitle,
        role: userOrganizations.role, // Organization-specific role
        companyId: users.companyId,
        companyName: companies.name,
        lastActive: users.lastActive,
        isLocked: users.isLocked,
        failedLoginAttempts: users.failedLoginAttempts,
        lockedUntil: users.lockedUntil,
        createdAt: users.createdAt,
      })
      .from(userOrganizations)
      .innerJoin(users, eq(userOrganizations.userId, users.id))
      .leftJoin(companies, eq(users.companyId, companies.id))
      .where(eq(userOrganizations.companyId, orgId))
      .orderBy(users.lastName, users.firstName);

    // Enrich with membership count
    const enrichedUsers = await Promise.all(result.map(async (user) => {
      const memberships = await this.getUserOrganizations(user.id);
      return {
        ...user,
        companyName: user.companyName || "Unassigned",
        membershipCount: memberships.length,
        isLocked: user.isLocked || (user.lockedUntil ? new Date(user.lockedUntil) > new Date() : false),
        failedLoginAttempts: user.failedLoginAttempts || 0,
      };
    }));

    return enrichedUsers;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Ensure required fields have defaults
    const userData = {
      ...insertUser,
      role: insertUser.role || "user", // Default role
      companyId: insertUser.companyId || null,
      jobTitle: insertUser.jobTitle || null, // Ensure jobTitle is set
      isLocked: insertUser.isLocked || false, // Default to unlocked
      // Let database handle other defaults through schema
    };
    
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set(userData)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }
  
  // Find users by email (for password reset)
  async getUsersByEmail(email: string): Promise<User[]> {
    return await db.select()
      .from(users)
      .where(eq(users.email, email));
  }
  
  // Find users by reset token (for password reset verification)
  async getUsersByResetToken(token: string): Promise<User[]> {
    return await db.select()
      .from(users)
      .where(
        and(
          eq(users.resetToken, token),
          gt(users.resetTokenExpiry!, new Date())
        )
      );
  }
  
  async deleteUser(id: number): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return !!result;
  }
  
  // Company methods
  async getCompany(id: number): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.id, id));
    return company || undefined;
  }
  
  async getCompanyByUniqueId(uniqueId: string): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.uniqueId, uniqueId));
    return company || undefined;
  }
  
  async getCompanies(): Promise<Company[]> {
    return await db.select().from(companies);
  }
  
  async searchCompanies(query: string): Promise<Company[]> {
    const searchTerm = `%${query}%`;
    
    console.log('Searching companies with term:', searchTerm);
    
    try {
      // Search by name or unique_id (simplified to fix SQL error)
      const results = await db
        .select()
        .from(companies)
        .where(
          sql`name ILIKE ${searchTerm}`
        )
        .limit(10); // Limit to 10 results for performance
        
      console.log('Found companies:', results.length);
      return results;
    } catch (error) {
      console.error('Error searching companies:', error);
      // Return an empty array rather than throwing an error
      return [];
    }
  }
  
  async createCompany(insertCompany: InsertCompany): Promise<Company> {
    // Add uniqueId if not provided
    if (!insertCompany.uniqueId) {
      insertCompany = {
        ...insertCompany,
        uniqueId: await generateUniqueId()
      };
    }
    
    const [company] = await db.insert(companies).values(insertCompany).returning();
    return company;
  }
  
  async updateCompany(id: number, companyData: Partial<InsertCompany>): Promise<Company | undefined> {
    const [company] = await db.update(companies)
      .set(companyData)
      .where(eq(companies.id, id))
      .returning();
    return company || undefined;
  }
  
  async deleteCompany(id: number): Promise<boolean> {
    const result = await db.delete(companies).where(eq(companies.id, id));
    return !!result;
  }
  
  // Document methods
  async getDocument(id: number): Promise<Document | undefined> {
    const [document] = await db.select().from(documents).where(eq(documents.id, id));
    return document || undefined;
  }
  
  async getDocumentsByCompany(companyId: number): Promise<Document[]> {
    return await db.select().from(documents).where(eq(documents.companyId, companyId));
  }
  
  async getDocumentsByVendor(vendorId: number): Promise<Document[]> {
    return await db.select().from(documents).where(eq(documents.vendorId, vendorId));
  }
  
  async createDocument(insertDocument: InsertDocument): Promise<Document> {
    const [document] = await db.insert(documents)
      .values({
        ...insertDocument,
        createdAt: new Date()
      })
      .returning();
    return document;
  }
  
  async updateDocument(id: number, documentData: Partial<InsertDocument>): Promise<Document | undefined> {
    const [document] = await db.update(documents)
      .set(documentData)
      .where(eq(documents.id, id))
      .returning();
    return document || undefined;
  }
  
  async deleteDocument(id: number): Promise<boolean> {
    const result = await db.delete(documents).where(eq(documents.id, id));
    return !!result;
  }
  
  // Business Document methods
  async getBusinessDocument(id: number): Promise<BusinessDocument | undefined> {
    const [document] = await db.select().from(businessDocuments).where(eq(businessDocuments.id, id));
    return document || undefined;
  }

  async getBusinessDocumentByDocId(documentId: string): Promise<BusinessDocument | undefined> {
    const [document] = await db.select().from(businessDocuments).where(eq(businessDocuments.documentId, documentId));
    return document || undefined;
  }

  async getBusinessDocumentsByCompany(companyId: number): Promise<BusinessDocument[]> {
    // Join with users table to get creator names
    const results = await db.select({
      ...businessDocuments,
      creatorName: sql<string>`${users.firstName} || ' ' || ${users.lastName}`.as('creatorName')
    })
    .from(businessDocuments)
    .leftJoin(users, eq(businessDocuments.createdBy, users.id))
    .where(eq(businessDocuments.companyId, companyId))
    .orderBy(desc(businessDocuments.createdAt));
    
    // Transform the results to include creatorName as a top-level property
    return results.map(result => ({
      ...result,
      creatorName: result.creatorName || `User ${result.createdBy}`
    }));
  }

  async getBusinessDocumentsByStatus(companyId: number, status: "Draft" | "Published" | "Archived"): Promise<BusinessDocument[]> {
    return await db.select().from(businessDocuments)
      .where(and(
        eq(businessDocuments.companyId, companyId),
        eq(businessDocuments.status, status)
      ));
  }

  async getBusinessDocumentsByType(companyId: number, type: "Strategy" | "Policy" | "Procedure" | "Checklist" | "Form" | "Manual" | "Plan" | "Report" | "Template" | "Other"): Promise<BusinessDocument[]> {
    return await db.select().from(businessDocuments)
      .where(and(
        eq(businessDocuments.companyId, companyId),
        eq(businessDocuments.type, type)
      ));
  }

  async getBusinessDocumentsDueForReview(companyId: number): Promise<BusinessDocument[]> {
    const today = new Date();
    return await db.select().from(businessDocuments)
      .where(and(
        eq(businessDocuments.companyId, companyId),
        eq(businessDocuments.status, "Published"),
        lte(businessDocuments.reviewDate, today)
      ));
  }

  async generateUniqueDocumentId(documentType: string, companyId: number): Promise<string> {
    // Create a prefix based on document type
    let prefix = "DOC";
    
    switch (documentType) {
      case "Strategy":
        prefix = "STR";
        break;
      case "Policy":
        prefix = "POL";
        break;
      case "Procedure":
        prefix = "PROC";
        break;
      case "Checklist":
        prefix = "CHK";
        break;
      case "Form":
        prefix = "FRM";
        break;
      case "Manual":
        prefix = "MAN";
        break;
      case "Plan":
        prefix = "PLN";
        break;
      case "Report":
        prefix = "RPT";
        break;
      case "Template":
        prefix = "TMPL";
        break;
      default:
        prefix = "DOC";
    }
    
    // Find the highest current number for this prefix AND this company
    const existingDocs = await db.select()
      .from(businessDocuments)
      .where(and(
        eq(businessDocuments.companyId, companyId),
        like(businessDocuments.documentId, `${prefix}-%`)
      ));
    
    let maxNumber = 0;
    
    for (const doc of existingDocs) {
      const match = doc.documentId.match(/^.*-(\d+)$/);
      if (match && match[1]) {
        const number = parseInt(match[1], 10);
        if (number > maxNumber) {
          maxNumber = number;
        }
      }
    }
    
    // Generate new ID with incremented number (starts at 001 for each company)
    return `${prefix}-${String(maxNumber + 1).padStart(3, '0')}`;
  }
  
  // Customer Connection methods
  async getCustomerConnection(id: number): Promise<CustomerConnection | undefined> {
    // First retrieve the connection
    const [conn] = await db.select().from(customerConnections).where(eq(customerConnections.id, id));
    if (!conn) return undefined;
    
    // Then get the supplier company
    const [supplierCompany] = await db.select({
      id: companies.id,
      name: companies.name,
      uniqueId: companies.uniqueId
    })
    .from(companies)
    .where(eq(companies.id, conn.supplierCompanyId));
    
    // Then get the customer company
    const [customerCompany] = await db.select({
      id: companies.id,
      name: companies.name,
      uniqueId: companies.uniqueId
    })
    .from(companies)
    .where(eq(companies.id, conn.customerCompanyId));
    
    // Combine the results
    const connection = {
      ...conn,
      supplierCompany,
      customerCompany
    };
    
    return connection;
  }
  
  async getCustomerConnectionsBySupplier(supplierCompanyId: number): Promise<CustomerConnection[]> {
    // First get all connections
    const connections = await db.select().from(customerConnections)
      .where(eq(customerConnections.supplierCompanyId, supplierCompanyId));
    
    // For each connection, get the company information
    const result = await Promise.all(connections.map(async (conn) => {
      // Get supplier company
      const [supplierCompany] = await db.select({
        id: companies.id,
        name: companies.name,
        uniqueId: companies.uniqueId
      })
      .from(companies)
      .where(eq(companies.id, conn.supplierCompanyId));
      
      // Get customer company
      const [customerCompany] = await db.select({
        id: companies.id,
        name: companies.name,
        uniqueId: companies.uniqueId
      })
      .from(companies)
      .where(eq(companies.id, conn.customerCompanyId));
      
      return {
        ...conn,
        supplierCompany,
        customerCompany
      };
    }));
    
    return result;
  }
  
  async getCustomerConnectionsByCustomer(customerCompanyId: number): Promise<CustomerConnection[]> {
    // First get all connections
    const connections = await db.select().from(customerConnections)
      .where(eq(customerConnections.customerCompanyId, customerCompanyId));
    
    // For each connection, get the company information
    const result = await Promise.all(connections.map(async (conn) => {
      // Get supplier company
      const [supplierCompany] = await db.select({
        id: companies.id,
        name: companies.name,
        uniqueId: companies.uniqueId
      })
      .from(companies)
      .where(eq(companies.id, conn.supplierCompanyId));
      
      // Get customer company
      const [customerCompany] = await db.select({
        id: companies.id,
        name: companies.name,
        uniqueId: companies.uniqueId
      })
      .from(companies)
      .where(eq(companies.id, conn.customerCompanyId));
      
      return {
        ...conn,
        supplierCompany,
        customerCompany
      };
    }));
    
    return result;
  }
  
  async getCustomerConnectionByCompanies(supplierCompanyId: number, customerCompanyId: number): Promise<CustomerConnection | undefined> {
    const [connection] = await db.select()
      .from(customerConnections)
      .where(
        and(
          eq(customerConnections.supplierCompanyId, supplierCompanyId),
          eq(customerConnections.customerCompanyId, customerCompanyId)
        )
      );
    return connection || undefined;
  }
  
  async createCustomerConnection(insertConnection: InsertCustomerConnection): Promise<CustomerConnection> {
    const now = new Date();
    const [connection] = await db.insert(customerConnections)
      .values({
        ...insertConnection,
        updatedAt: now,
        status: insertConnection.status || "pending",
      })
      .returning();
    return connection;
  }
  
  async updateCustomerConnection(id: number, connectionData: Partial<InsertCustomerConnection>): Promise<CustomerConnection | undefined> {
    const [connection] = await db.update(customerConnections)
      .set({
        ...connectionData,
        updatedAt: new Date()
      })
      .where(eq(customerConnections.id, id))
      .returning();
    return connection || undefined;
  }
  
  async deleteCustomerConnection(id: number): Promise<boolean> {
    const result = await db.delete(customerConnections)
      .where(eq(customerConnections.id, id));
    return !!result;
  }

  async createBusinessDocument(insertDoc: InsertBusinessDocument): Promise<BusinessDocument> {
    if (!insertDoc.documentId && insertDoc.companyId) {
      // Generate a company-specific document ID if one isn't provided
      insertDoc.documentId = await this.generateUniqueDocumentId(insertDoc.type, insertDoc.companyId);
    }
    
    const now = new Date();
    let reviewDate = new Date(now);
    reviewDate.setDate(reviewDate.getDate() + 364); // Set review date to one year minus one day
    
    const [document] = await db.insert(businessDocuments)
      .values({
        ...insertDoc,
        version: "1.0",
        status: "Draft",
        createdAt: now,
        updatedAt: now,
        reviewDate: reviewDate
      })
      .returning();
    
    return document;
  }

  async updateBusinessDocument(id: number, docData: Partial<InsertBusinessDocument>): Promise<BusinessDocument | undefined> {
    // Get the existing document
    const existingDoc = await this.getBusinessDocument(id);
    if (!existingDoc) return undefined;
    
    // For draft documents: increment version by 0.1 (minor version)
    // For published documents: keep current logic (major version increment)
    let currentVersion = existingDoc.version || "1.0";
    let versionParts = currentVersion.split(".");
    let majorVersion = parseInt(versionParts[0]);
    let minorVersion = parseFloat(versionParts[1] || "0");
    
    let newVersion: string;
    
    if (existingDoc.status === "Draft") {
      // Draft amendment: increment by 0.1 (minor version)
      minorVersion += 0.1;
      newVersion = `${majorVersion}.${minorVersion.toFixed(1)}`;
    } else {
      // Published document edit: increment major version
      majorVersion += 1;
      minorVersion = 0;
      newVersion = `${majorVersion}.${minorVersion}`;
    }
    
    // Set a default review date for the published document if not provided
    if (!docData.reviewDate) {
      const reviewDateObj = new Date();
      reviewDateObj.setDate(reviewDateObj.getDate() + 364); // Set to one year minus one day
      docData.reviewDate = reviewDateObj;
    }
    
    // Update the document with new version
    const now = new Date();
    
    // Only archive if it's a published document being updated
    if (existingDoc.status === "Published") {
      await this.archiveBusinessDocument(id, docData.updatedBy || 0);
    }
    
    const [document] = await db.update(businessDocuments)
      .set({
        ...docData,
        version: newVersion,
        // Keep the same status unless explicitly changing it
        status: docData.status || existingDoc.status,
        updatedAt: now
      })
      .where(eq(businessDocuments.id, id))
      .returning();
    
    // Create a PDF of the updated document for record-keeping
    try {
      const { generateDocumentPdf } = require('./pdf-generator');
      if (document) {
        await generateDocumentPdf(document);
      }
    } catch (error) {
      console.error("Error generating PDF for updated document:", error);
      // Continue even if PDF generation fails
    }
    
    return document || undefined;
  }

  async deleteBusinessDocument(id: number): Promise<boolean> {
    const result = await db.delete(businessDocuments).where(eq(businessDocuments.id, id));
    return !!result;
  }

  async publishBusinessDocument(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const doc = await this.getBusinessDocument(id);
    if (!doc) return undefined;
    
    // Get user and company information for approval section
    const user = await this.getUser(userId);
    const company = await this.getCompany(doc.companyId);
    
    const now = new Date();
    let reviewDate = new Date(now);
    reviewDate.setDate(reviewDate.getDate() + 364); // Set review date to one year minus one day
    
    // Increment version number based on current status
    let currentVersion = doc.version || "1.0";
    let versionParts = currentVersion.split(".");
    let majorVersion = parseInt(versionParts[0]);
    let minorVersion = parseFloat(versionParts[1] || "0");
    
    let newVersion: string;
    
    if (doc.status === "Published") {
      // Republishing: increment to next major version (e.g., 3.3 → 4.0)
      majorVersion += 1;
      minorVersion = 0;
      newVersion = `${majorVersion}.${minorVersion}`;
    } else {
      // First publish of draft: keep current version or set to 1.0
      newVersion = currentVersion;
    }
    
    // Add approval section to content if it doesn't already exist
    let updatedContent = doc.content;
    if (updatedContent && !updatedContent.includes("Document Approval")) {
      const approverName = user ? `${user.firstName} ${user.lastName}` : 'Authorized User';
      
      // Find the director's position based on the current user's email
      let directorPosition = 'Director';
      if (company?.directors && Array.isArray(company.directors) && user?.email) {
        const directorMatch = company.directors.find((director: any) => 
          director.email && director.email.toLowerCase() === user.email.toLowerCase()
        );
        if (directorMatch && (directorMatch as any).position) {
          directorPosition = (directorMatch as any).position;
        }
      }
      
      const todayFormatted = now.toISOString().split('T')[0];
      
      const approvalSection = `<div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #ccc;">
        <h3 style="font-size: 16px; margin-bottom: 10px;">Document Approval</h3>
        <p><strong>Approved by:</strong> <strong>${approverName}</strong></p>
        <p><strong>Position:</strong> ${directorPosition}</p>
        <p><strong>Date:</strong> ${todayFormatted}</p>
      </div>`;
      
      updatedContent = updatedContent + approvalSection;
    }
    
    const [updatedDoc] = await db.update(businessDocuments)
      .set({
        status: "Published",
        version: newVersion,
        content: updatedContent,
        publishedAt: now,
        reviewDate: reviewDate,
        updatedAt: now,
        updatedBy: userId
      })
      .where(eq(businessDocuments.id, id))
      .returning();
    
    return updatedDoc || undefined;
  }

  async archiveBusinessDocument(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const doc = await this.getBusinessDocument(id);
    if (!doc) return undefined;
    
    const [updatedDoc] = await db.update(businessDocuments)
      .set({
        status: "Archived",
        updatedAt: new Date(),
        updatedBy: userId
      })
      .where(eq(businessDocuments.id, id))
      .returning();
    
    return updatedDoc || undefined;
  }

  async revertToDraft(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const doc = await this.getBusinessDocument(id);
    if (!doc) return undefined;
    
    const [updatedDoc] = await db.update(businessDocuments)
      .set({
        status: "Draft",
        updatedAt: new Date(),
        updatedBy: userId
      })
      .where(eq(businessDocuments.id, id))
      .returning();
    
    return updatedDoc || undefined;
  }

  async createNewVersion(id: number, userId: number): Promise<BusinessDocument | undefined> {
    const doc = await this.getBusinessDocument(id);
    if (!doc) return undefined;
    
    // Create a new version by incrementing the version number
    const currentVersion = parseFloat(doc.version) || 1.0;
    const newVersion = (Math.floor(currentVersion) + 1).toString() + ".0";
    
    const [updatedDoc] = await db.update(businessDocuments)
      .set({
        version: newVersion,
        status: "Draft",
        updatedAt: new Date(),
        updatedBy: userId
      })
      .where(eq(businessDocuments.id, id))
      .returning();
    
    return updatedDoc || undefined;
  }

  // Vendor methods
  async getVendor(id: number): Promise<Vendor | undefined> {
    const [vendor] = await db.select().from(vendors).where(eq(vendors.id, id));
    return vendor || undefined;
  }
  
  async getVendorsByCompany(companyId: number): Promise<Vendor[]> {
    return await db.select().from(vendors).where(eq(vendors.companyId, companyId));
  }
  
  async createVendor(insertVendor: InsertVendor): Promise<Vendor> {
    const [vendor] = await db.insert(vendors)
      .values({
        ...insertVendor,
        invitedAt: new Date()
      })
      .returning();
    return vendor;
  }
  
  async updateVendor(id: number, vendorData: Partial<InsertVendor>): Promise<Vendor | undefined> {
    const [vendor] = await db.update(vendors)
      .set(vendorData)
      .where(eq(vendors.id, id))
      .returning();
    return vendor || undefined;
  }
  
  async deleteVendor(id: number): Promise<boolean> {
    const result = await db.delete(vendors).where(eq(vendors.id, id));
    return !!result;
  }
  
  // Activity methods
  async getActivitiesByCompany(companyId: number): Promise<Activity[]> {
    const companyUsers = await this.getUsersByCompany(companyId);
    const userIds = companyUsers.map(user => user.id);
    
    if (userIds.length === 0) return [];
    
    return await db.select()
      .from(activities)
      .where(sql`${activities.userId} IN (${userIds.join(',')})`)
      .orderBy(desc(activities.createdAt));
  }
  
  async getActivitiesByUser(userId: number): Promise<Activity[]> {
    return await db.select()
      .from(activities)
      .where(eq(activities.userId, userId))
      .orderBy(desc(activities.createdAt));
  }
  
  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const [activity] = await db.insert(activities)
      .values({
        ...insertActivity,
        createdAt: new Date()
      })
      .returning();
    return activity;
  }
  
  // Session methods
  async createSession(sessionData: InsertSession): Promise<Session> {
    const [session] = await db.insert(sessions)
      .values({
        ...sessionData,
        createdAt: new Date(),
        lastActive: new Date(),
        ipAddress: sessionData.ipAddress || null,
        userAgent: sessionData.userAgent || null,
        isActive: true
      })
      .returning();
    return session;
  }
  
  async getSession(id: number): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
    return session || undefined;
  }
  
  async getSessionByToken(token: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.sessionToken, token));
    return session || undefined;
  }
  
  async getActiveSessionsByUserId(userId: number): Promise<Session[]> {
    return await db.select()
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          eq(sessions.isActive, true),
          gt(sessions.expiresAt, new Date())
        )
      );
  }
  
  async updateSession(id: number, sessionData: Partial<Session>): Promise<Session | undefined> {
    const [session] = await db.update(sessions)
      .set(sessionData)
      .where(eq(sessions.id, id))
      .returning();
    return session || undefined;
  }
  
  async deleteSession(id: number): Promise<boolean> {
    const result = await db.delete(sessions).where(eq(sessions.id, id));
    return !!result;
  }
  
  // Insurance methods
  async getInsurance(id: number): Promise<Insurance | undefined> {
    const [insurance] = await db.select().from(insurances).where(eq(insurances.id, id));
    
    if (insurance && insurance.expiryDate && insurance.status !== "archived") {
      // Only update status if not archived - preserve archived status
      const today = new Date();
      const expiryDate = new Date(insurance.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      let newStatus = insurance.status;
      
      // Recalculate status based on current date
      if (expiryDate < today) {
        newStatus = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        newStatus = "renewal_due";
      } else {
        newStatus = "current";
      }
      
      // If status changed, update in the database
      if (newStatus !== insurance.status) {
        console.log(`Updating insurance ${insurance.id} (${insurance.type}) status from ${insurance.status} to ${newStatus}`);
        
        // Update the record in the database
        await db.update(insurances)
          .set({
            status: newStatus,
            updatedAt: new Date()
          })
          .where(eq(insurances.id, id));
        
        // Update the in-memory object to be returned
        insurance.status = newStatus;
      }
    }
    
    return insurance || undefined;
  }
  
  async getInsurancesByCompany(companyId: number): Promise<Insurance[]> {
    const results = await db.select().from(insurances).where(eq(insurances.companyId, companyId));
    
    // Update status for each insurance based on current date
    const today = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    
    // Process each insurance record to ensure status reflects current date
    for (const insurance of results) {
      if (insurance.expiryDate && insurance.status !== "archived") {
        // Only update status if not archived - preserve archived status
        const expiryDate = new Date(insurance.expiryDate);
        let newStatus = insurance.status;
        
        // Recalculate status based on current date
        if (expiryDate < today) {
          newStatus = "expired";
        } else if (expiryDate <= thirtyDaysFromNow) {
          newStatus = "renewal_due";
        } else {
          newStatus = "current";
        }
        
        // If status changed, update in the database
        if (newStatus !== insurance.status) {
          console.log(`Updating insurance ${insurance.id} (${insurance.type}) status from ${insurance.status} to ${newStatus}`);
          
          // Update the record in the database
          await db.update(insurances)
            .set({
              status: newStatus,
              updatedAt: new Date()
            })
            .where(eq(insurances.id, insurance.id));
          
          // Update the in-memory object to be returned
          insurance.status = newStatus;
        }
      }
    }
    
    return results;
  }
  
  async createInsurance(insertInsurance: InsertInsurance): Promise<Insurance> {
    const now = new Date();
    
    // Calculate insurance status based on expiry date
    let status: "current" | "renewal_due" | "expired" | "archived" = insertInsurance.status || "current";
    
    if (!insertInsurance.status && insertInsurance.expiryDate) {
      const today = new Date();
      const expiryDate = new Date(insertInsurance.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        status = "renewal_due";
      } else {
        status = "current";
      }
    }
    
    const [insurance] = await db.insert(insurances)
      .values({
        ...insertInsurance,
        status,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    
    return insurance;
  }
  
  async updateInsurance(id: number, insuranceData: Partial<InsertInsurance>): Promise<Insurance | undefined> {
    // If expiry date is changing, recalculate status if not manually set
    if (insuranceData.expiryDate && !insuranceData.status) {
      const today = new Date();
      const expiryDate = new Date(insuranceData.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        insuranceData.status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        insuranceData.status = "renewal_due";
      } else {
        insuranceData.status = "current";
      }
    }
    
    const [insurance] = await db.update(insurances)
      .set({
        ...insuranceData,
        updatedAt: new Date()
      })
      .where(eq(insurances.id, id))
      .returning();
    
    return insurance || undefined;
  }
  
  async deleteInsurance(id: number): Promise<boolean> {
    const result = await db.delete(insurances).where(eq(insurances.id, id));
    return !!result;
  }
  
  // Certification methods
  async getCertification(id: number): Promise<Certification | undefined> {
    const [certification] = await db.select().from(certifications).where(eq(certifications.id, id));
    
    if (certification && certification.expiryDate && certification.status !== "archived") {
      // Ensure status is up-to-date with current date, but skip archived certifications
      const today = new Date();
      const expiryDate = new Date(certification.expiryDate);
      const threeMonthsFromNow = new Date();
      threeMonthsFromNow.setMonth(today.getMonth() + 3);
      
      let newStatus = certification.status;
      
      // Recalculate status based on current date
      if (expiryDate < today) {
        newStatus = "expired";
      } else if (expiryDate <= threeMonthsFromNow) {
        newStatus = "renewal_due";
      } else {
        newStatus = "current";
      }
      
      // If status changed, update in the database
      if (newStatus !== certification.status) {
        console.log(`Updating certification ${certification.id} (${certification.type}) status from ${certification.status} to ${newStatus}`);
        
        // Update the record in the database
        await db.update(certifications)
          .set({
            status: newStatus,
            updatedAt: new Date()
          })
          .where(eq(certifications.id, id));
        
        // Update the in-memory object to be returned
        certification.status = newStatus;
      }
    }
    
    return certification || undefined;
  }
  
  async getCertificationsByCompany(companyId: number): Promise<Certification[]> {
    const result = await db.select().from(certifications).where(eq(certifications.companyId, companyId));
    
    // Update status for each certification based on current date
    const today = new Date();
    const threeMonthsFromNow = new Date();
    threeMonthsFromNow.setMonth(today.getMonth() + 3);
    
    // Process each certification record to ensure status reflects current date
    for (const certification of result) {
      // Skip status recalculation for archived certifications
      if (certification.status === "archived") {
        continue;
      }
      
      if (certification.expiryDate) {
        const expiryDate = new Date(certification.expiryDate);
        let newStatus = certification.status;
        
        // Recalculate status based on current date
        if (expiryDate < today) {
          newStatus = "expired";
        } else if (expiryDate <= threeMonthsFromNow) {
          newStatus = "renewal_due";
        } else {
          newStatus = "current";
        }
        
        // If status changed, update in the database
        if (newStatus !== certification.status) {
          console.log(`Updating certification ${certification.id} (${certification.type}) status from ${certification.status} to ${newStatus}`);
          
          // Update the record in the database
          await db.update(certifications)
            .set({
              status: newStatus,
              updatedAt: new Date()
            })
            .where(eq(certifications.id, certification.id));
          
          // Update the in-memory object to be returned
          certification.status = newStatus;
        }
      }
    }
    
    // Log the processed results
    console.log("Raw certifications from database:", JSON.stringify(result, null, 2));
    
    return result;
  }
  
  async createCertification(insertCertification: InsertCertification): Promise<Certification> {
    const now = new Date();
    
    // Calculate certification status based on expiry date
    let status: "current" | "renewal_due" | "expired" | "archived" = insertCertification.status || "current";
    
    if (!insertCertification.status && insertCertification.expiryDate) {
      const today = new Date();
      const expiryDate = new Date(insertCertification.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        status = "renewal_due";
      } else {
        status = "current";
      }
    }
    
    const [certification] = await db.insert(certifications)
      .values({
        ...insertCertification,
        status,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    
    return certification;
  }
  
  async updateCertification(id: number, certificationData: Partial<InsertCertification>): Promise<Certification | undefined> {
    // If expiry date is changing, recalculate status if not manually set
    if (certificationData.expiryDate && !certificationData.status) {
      const today = new Date();
      const expiryDate = new Date(certificationData.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        certificationData.status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        certificationData.status = "renewal_due";
      } else {
        certificationData.status = "current";
      }
    }
    
    const [certification] = await db.update(certifications)
      .set({
        ...certificationData,
        updatedAt: new Date()
      })
      .where(eq(certifications.id, id))
      .returning();
    
    return certification || undefined;
  }
  
  async deleteCertification(id: number): Promise<boolean> {
    const result = await db.delete(certifications).where(eq(certifications.id, id));
    return !!result;
  }
  
  // Contract methods
  async getContract(id: number): Promise<Contract | undefined> {
    const [contract] = await db.select().from(contracts).where(eq(contracts.id, id));
    
    if (contract && contract.expiryDate) {
      // Ensure status is up-to-date with current date
      const today = new Date();
      const expiryDate = new Date(contract.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      let newStatus = contract.status;
      
      // Recalculate status based on current date
      if (expiryDate < today) {
        newStatus = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        newStatus = "renewal_due";
      } else {
        newStatus = "current";
      }
      
      // If status changed, update in the database
      if (newStatus !== contract.status) {
        console.log(`Updating contract ${contract.id} (${contract.name}) status from ${contract.status} to ${newStatus}`);
        
        // Update the record in the database
        await db.update(contracts)
          .set({
            status: newStatus,
            updatedAt: new Date()
          })
          .where(eq(contracts.id, id));
        
        // Update the in-memory object to be returned
        contract.status = newStatus;
      }
    }
    
    return contract || undefined;
  }
  
  async getContractsByCompany(companyId: number): Promise<Contract[]> {
    const results = await db.select().from(contracts).where(eq(contracts.companyId, companyId));
    
    // Update status for each contract based on current date
    const today = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    
    // Process each contract record to ensure status reflects current date
    for (const contract of results) {
      if (contract.expiryDate) {
        const expiryDate = new Date(contract.expiryDate);
        let newStatus = contract.status;
        
        // Recalculate status based on current date
        if (expiryDate < today) {
          newStatus = "expired";
        } else if (expiryDate <= thirtyDaysFromNow) {
          newStatus = "renewal_due";
        } else {
          newStatus = "current";
        }
        
        // If status changed, update in the database
        if (newStatus !== contract.status) {
          console.log(`Updating contract ${contract.id} (${contract.name}) status from ${contract.status} to ${newStatus}`);
          
          // Update the record in the database
          await db.update(contracts)
            .set({
              status: newStatus,
              updatedAt: new Date()
            })
            .where(eq(contracts.id, contract.id));
          
          // Update the in-memory object to be returned
          contract.status = newStatus;
        }
      }
    }
    
    return results;
  }
  
  async createContract(insertContract: InsertContract): Promise<Contract> {
    const now = new Date();
    
    // Calculate contract status based on expiry date
    let status: "current" | "renewal_due" | "expired" | "archived" = insertContract.status || "current";
    
    if (!insertContract.status && insertContract.expiryDate) {
      const today = new Date();
      const expiryDate = new Date(insertContract.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        status = "renewal_due";
      } else {
        status = "current";
      }
    }
    
    const [contract] = await db.insert(contracts)
      .values({
        ...insertContract,
        status,
        createdAt: now,
        updatedAt: now
      })
      .returning();
    
    return contract;
  }
  
  async updateContract(id: number, contractData: Partial<InsertContract>): Promise<Contract | undefined> {
    // If expiry date is changing, recalculate status if not manually set
    if (contractData.expiryDate && !contractData.status) {
      const today = new Date();
      const expiryDate = new Date(contractData.expiryDate);
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(today.getDate() + 30);
      
      if (expiryDate < today) {
        contractData.status = "expired";
      } else if (expiryDate <= thirtyDaysFromNow) {
        contractData.status = "renewal_due";
      } else {
        contractData.status = "current";
      }
    }
    
    const [contract] = await db.update(contracts)
      .set({
        ...contractData,
        updatedAt: new Date()
      })
      .where(eq(contracts.id, id))
      .returning();
    
    return contract || undefined;
  }
  
  async deleteContract(id: number): Promise<boolean> {
    const result = await db.delete(contracts).where(eq(contracts.id, id));
    return !!result;
  }
  
  // Contract Analysis methods
  async getContractAnalysis(id: number): Promise<ContractAnalysis | undefined> {
    try {
      const [analysis] = await db.select().from(contractAnalyses).where(eq(contractAnalyses.id, id));
      return analysis || undefined;
    } catch (error) {
      console.error("Error getting contract analysis:", error);
      return undefined;
    }
  }
  
  async getContractAnalysisByContractId(contractId: number): Promise<ContractAnalysis | undefined> {
    try {
      const [analysis] = await db.select().from(contractAnalyses).where(eq(contractAnalyses.contractId, contractId));
      return analysis || undefined;
    } catch (error) {
      console.error("Error getting contract analysis by contract ID:", error);
      return undefined;
    }
  }
  
  async getContractAnalysesByCompany(companyId: number): Promise<ContractAnalysis[]> {
    try {
      return await db.select().from(contractAnalyses).where(eq(contractAnalyses.companyId, companyId));
    } catch (error) {
      console.error("Error getting contract analyses by company:", error);
      return [];
    }
  }
  
  async createContractAnalysis(insertAnalysis: InsertContractAnalysis): Promise<ContractAnalysis> {
    try {
      const now = new Date();
      const analysisToInsert = {
        ...insertAnalysis,
        createdAt: now,
        createdBy: insertAnalysis.createdBy || null
      };
      
      const [analysis] = await db.insert(contractAnalyses).values(analysisToInsert).returning();
      return analysis;
    } catch (error) {
      console.error("Error creating contract analysis:", error);
      throw error;
    }
  }
  
  async updateContractAnalysis(id: number, analysisData: Partial<InsertContractAnalysis>): Promise<ContractAnalysis | undefined> {
    try {
      const dataToUpdate = {
        ...analysisData
      };
      
      const [updatedAnalysis] = await db
        .update(contractAnalyses)
        .set(dataToUpdate)
        .where(eq(contractAnalyses.id, id))
        .returning();
        
      return updatedAnalysis || undefined;
    } catch (error) {
      console.error("Error updating contract analysis:", error);
      return undefined;
    }
  }
  
  async deleteContractAnalysis(id: number): Promise<boolean> {
    try {
      const result = await db.delete(contractAnalyses).where(eq(contractAnalyses.id, id));
      return !!result;
    } catch (error) {
      console.error("Error deleting contract analysis:", error);
      return false;
    }
  }
  
  // Company Image methods
  async getCompanyImage(id: number): Promise<CompanyImage | undefined> {
    const [image] = await db.select().from(companyImages).where(eq(companyImages.id, id));
    return image || undefined;
  }
  
  async getCompanyImagesByCompany(companyId: number): Promise<CompanyImage[]> {
    return await db.select()
      .from(companyImages)
      .where(eq(companyImages.companyId, companyId))
      .orderBy(companyImages.displayOrder);
  }
  
  async createCompanyImage(insertImage: InsertCompanyImage): Promise<CompanyImage> {
    const imageData = {
      ...insertImage,
      uploadedAt: new Date(),
      // Set default values for optional fields
      caption: insertImage.caption || null,
      displayOrder: insertImage.displayOrder || 0
    };
    
    const [image] = await db.insert(companyImages).values(imageData).returning();
    return image;
  }
  
  async updateCompanyImage(id: number, imageData: Partial<InsertCompanyImage>): Promise<CompanyImage | undefined> {
    const [image] = await db.update(companyImages)
      .set(imageData)
      .where(eq(companyImages.id, id))
      .returning();
    return image || undefined;
  }
  
  async deleteCompanyImage(id: number): Promise<boolean> {
    const result = await db.delete(companyImages).where(eq(companyImages.id, id));
    return !!result;
  }
  
  // Admin analytics methods
  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }
  
  async getUserCountByMonth(): Promise<{month: string, count: number}[]> {
    // SQL query to get user count by month
    const result = await db.execute<{ month: string, count: string }>(sql`
      SELECT TO_CHAR(created_at, 'YYYY-MM') as month,
             COUNT(*) as count
      FROM users
      GROUP BY TO_CHAR(created_at, 'YYYY-MM')
      ORDER BY month ASC
    `);
    
    // Convert the result to the expected format
    return result.map(row => ({
      month: row.month,
      count: parseInt(row.count, 10)
    }));
  }
  
  async getCompanyCountByMonth(): Promise<{month: string, count: number}[]> {
    // Use user_organizations table to track when organizations are created (first user association)
    const result = await db.execute<{ month: string, count: string }>(sql`
      WITH company_creation AS (
        SELECT company_id, MIN(created_at) as creation_date
        FROM user_organizations
        GROUP BY company_id
      )
      SELECT TO_CHAR(creation_date, 'YYYY-MM') as month,
             COUNT(*) as count
      FROM company_creation
      GROUP BY TO_CHAR(creation_date, 'YYYY-MM')
      ORDER BY month ASC
    `);
    
    // Convert the result to the expected format
    return result.map(row => ({
      month: row.month,
      count: parseInt(row.count, 10)
    }));
  }
  
  async getLoginCountByMonth(): Promise<{month: string, count: number}[]> {
    // Use sessions table to track logins
    const result = await db.execute<{ month: string, count: string }>(sql`
      SELECT TO_CHAR(created_at, 'YYYY-MM') as month,
             COUNT(*) as count
      FROM sessions
      GROUP BY TO_CHAR(created_at, 'YYYY-MM')
      ORDER BY month ASC
    `);
    
    // Convert the result to the expected format
    return result.map(row => ({
      month: row.month,
      count: parseInt(row.count, 10)
    }));
  }
  
  // AI usage methods
  async getCurrentMonthAiUsage(companyId: number): Promise<AiChatUsage | undefined> {
    // Get the current date
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // JavaScript months are 0-indexed
    
    // Find the AI usage record for this company and month
    const [usage] = await db
      .select()
      .from(aiChatUsage)
      .where(
        and(
          eq(aiChatUsage.companyId, companyId),
          eq(aiChatUsage.year, currentYear),
          eq(aiChatUsage.month, currentMonth)
        )
      );
    
    return usage;
  }
  
  async getAllAiUsageByCompany(companyId: number): Promise<AiChatUsage[]> {
    // Get all AI usage records for this company
    return await db
      .select()
      .from(aiChatUsage)
      .where(eq(aiChatUsage.companyId, companyId))
      .orderBy(aiChatUsage.year, aiChatUsage.month);
  }
  
  // Risk Register methods
  async getRisk(riskId: string): Promise<Risk | undefined> {
    const [risk] = await db.select().from(risks).where(eq(risks.riskId, riskId));
    
    if (risk) {
      // Calculate risk score based on likelihood and impact
      const riskScore = risk.likelihood * risk.impact;
      return { ...risk, riskScore };
    }
    
    return undefined;
  }
  
  async getRisksByCompany(companyId: number): Promise<Risk[]> {
    const companyRisks = await db.select().from(risks).where(eq(risks.companyId, companyId));
    
    // Add calculated risk score to each risk
    return companyRisks.map(risk => ({
      ...risk,
      riskScore: risk.likelihood * risk.impact
    }));
  }
  
  async getRisksByCategory(companyId: number, category: string): Promise<Risk[]> {
    const categoryRisks = await db
      .select()
      .from(risks)
      .where(and(
        eq(risks.companyId, companyId),
        eq(risks.category, category)
      ));
    
    // Add calculated risk score to each risk
    return categoryRisks.map(risk => ({
      ...risk,
      riskScore: risk.likelihood * risk.impact
    }));
  }
  
  async createRisk(insertRisk: InsertRisk): Promise<Risk> {
    // Add calculated risk score
    const riskScore = insertRisk.likelihood * insertRisk.impact;
    
    // Generate a formatted risk ID (e.g., R-Q-001 for Quality risks)
    const formattedId = await generateRiskId(insertRisk.category);
    
    // Insert the risk with the formatted ID and return the created record
    const [risk] = await db
      .insert(risks)
      .values({
        ...insertRisk,
        formattedId
      })
      .returning();
    
    return { ...risk, riskScore };
  }
  
  async updateRisk(riskId: string, riskData: Partial<InsertRisk>): Promise<Risk | undefined> {
    const [updatedRisk] = await db
      .update(risks)
      .set(riskData)
      .where(eq(risks.riskId, riskId))
      .returning();
    
    if (updatedRisk) {
      // Calculate the updated risk score
      const riskScore = updatedRisk.likelihood * updatedRisk.impact;
      return { ...updatedRisk, riskScore };
    }
    
    return undefined;
  }
  
  async deleteRisk(riskId: string): Promise<boolean> {
    const result = await db
      .delete(risks)
      .where(eq(risks.riskId, riskId))
      .returning({ deletedId: risks.riskId });
    
    return result.length > 0;
  }

  // Subscription methods
  async updateStripeCustomerId(companyId: number, customerId: string): Promise<Company | undefined> {
    const [company] = await db
      .update(companies)
      .set({ stripeCustomerId: customerId })
      .where(eq(companies.id, companyId))
      .returning();
    return company || undefined;
  }

  async updateUserStripeInfo(companyId: number, data: { customerId: string; subscriptionId: string }): Promise<Company | undefined> {
    const [company] = await db
      .update(companies)
      .set({ 
        stripeCustomerId: data.customerId,
        stripeSubscriptionId: data.subscriptionId 
      })
      .where(eq(companies.id, companyId))
      .returning();
    return company || undefined;
  }

  async updateCompanyStripeSubscription(customerId: string, subscriptionId: string | null): Promise<Company | undefined> {
    const [company] = await db
      .update(companies)
      .set({ stripeSubscriptionId: subscriptionId })
      .where(eq(companies.stripeCustomerId, customerId))
      .returning();
    return company || undefined;
  }

  // AI Usage tracking methods
  async getAiUsage(companyId: number, year: number, month: number): Promise<AiChatUsage | undefined> {
    const [usage] = await db
      .select()
      .from(aiChatUsage)
      .where(
        and(
          eq(aiChatUsage.companyId, companyId),
          eq(aiChatUsage.year, year),
          eq(aiChatUsage.month, month)
        )
      );
    return usage || undefined;
  }

  async createOrUpdateAiUsage(usage: InsertAiChatUsage): Promise<AiChatUsage> {
    // Try to find existing record
    const existing = await this.getAiUsage(usage.companyId, usage.year, usage.month);
    
    if (existing) {
      // Update existing record
      const [updated] = await db
        .update(aiChatUsage)
        .set({ 
          requestCount: existing.requestCount + 1,
          lastUpdated: new Date()
        })
        .where(eq(aiChatUsage.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new record
      const [created] = await db
        .insert(aiChatUsage)
        .values({
          ...usage,
          requestCount: 1,
          lastUpdated: new Date()
        })
        .returning();
      return created;
    }
  }

  // User-Organization relationship methods
  async getUserOrganizations(userId: number): Promise<UserOrganization[]> {
    const result = await db
      .select()
      .from(userOrganizations)
      .where(eq(userOrganizations.userId, userId));
    return result;
  }

  async createUserOrganization(userOrg: InsertUserOrganization): Promise<UserOrganization> {
    const [created] = await db
      .insert(userOrganizations)
      .values(userOrg)
      .returning();
    return created;
  }

  async deleteUserOrganization(userId: number, companyId: number): Promise<boolean> {
    const result = await db
      .delete(userOrganizations)
      .where(and(
        eq(userOrganizations.userId, userId),
        eq(userOrganizations.companyId, companyId)
      ))
      .returning({ deletedId: userOrganizations.id });
    
    return result.length > 0;
  }

  async updateUserOrganizationRole(companyId: number, userId: number, newRole: string): Promise<UserOrganization | undefined> {
    // 1. Fetch the target membership
    const [currentMembership] = await db
      .select()
      .from(userOrganizations)
      .where(and(
        eq(userOrganizations.companyId, companyId),
        eq(userOrganizations.userId, userId)
      ))
      .limit(1);
    
    if (!currentMembership) {
      return undefined;
    }
    
    // 2. When demoting from administrator, ensure at least one admin remains
    if (currentMembership.role === 'administrator' && newRole !== 'administrator') {
      const adminCount = await db
        .select({ count: sql<number>`count(*)` })
        .from(userOrganizations)
        .where(and(
          eq(userOrganizations.companyId, companyId),
          eq(userOrganizations.role, 'administrator')
        ));
      
      if (adminCount[0].count <= 1) {
        throw new Error('Cannot demote the last administrator in this organization');
      }
    }
    
    // 3. Update the role
    const [updated] = await db
      .update(userOrganizations)
      .set({ 
        role: newRole as any,
        updatedAt: new Date()
      })
      .where(and(
        eq(userOrganizations.companyId, companyId),
        eq(userOrganizations.userId, userId)
      ))
      .returning();
    
    return updated;
  }
}

// Initialize storage with database implementation
export const storage = new DatabaseStorage();
