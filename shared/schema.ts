import { pgTable, text, serial, integer, boolean, timestamp, unique, jsonb, numeric, date, uuid, smallint, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User model with role-based access control
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  jobTitle: text("job_title"),
  role: text("role", { enum: ["administrator", "user", "viewer"] }).notNull().default("viewer"),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }),
  // Password reset fields
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  // Account security
  lastLogin: timestamp("last_login"),
  failedLoginAttempts: integer("failed_login_attempts").default(0),
  lockedUntil: timestamp("locked_until"),
  isLocked: boolean("is_locked").default(false),
  // Session tracking
  lastActive: timestamp("last_active"),
  createdAt: timestamp("created_at").defaultNow(),
  // Multi-organization support
  lastOrgId: integer("last_org_id").references(() => companies.id, { onDelete: "set null" }),
  // Notification preferences
  emailNotificationFrequency: text("email_notification_frequency", { 
    enum: ["daily", "weekly", "monthly"] 
  }).default("monthly").notNull(),
  systemNotificationsEnabled: boolean("system_notifications_enabled").default(true).notNull(),
  educationalEmailsEnabled: boolean("educational_emails_enabled").default(true).notNull(),
  marketingEmailsEnabled: boolean("marketing_emails_enabled").default(false).notNull(),
  lastNotificationSent: timestamp("last_notification_sent")
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  firstName: true,
  lastName: true,
  email: true,
  jobTitle: true,
  role: true,
  companyId: true,
  lastOrgId: true,
  resetToken: true,
  resetTokenExpiry: true,
  lastLogin: true,
  failedLoginAttempts: true,
  lockedUntil: true,
  isLocked: true,
  lastActive: true,
  createdAt: true,
  emailNotificationFrequency: true,
  systemNotificationsEnabled: true,
  educationalEmailsEnabled: true,
  marketingEmailsEnabled: true,
  lastNotificationSent: true,
});

// Company model
export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  uniqueId: text("unique_id").notNull().unique(), // 8-digit alphanumeric identifier
  name: text("name").notNull(),
  organizationType: text("organization_type", { 
    enum: ["Sole trader", "Limited Company", "Charity", "Community Interest Company", 
           "Housing Association", "NHS Trust", "Local Authority", "School", "Academy", "University",
           "Partnership", "LLP", "Public Limited Company", "Government", "Educational", "Other"] 
  }),
  companyNumber: text("company_number"), // Company registration number
  description: text("description"),
  industry: text("industry"),
  website: text("website"),
  phone: text("phone"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  country: text("country"),
  // Social media handles
  linkedin: text("linkedin"),
  facebook: text("facebook"),
  instagram: text("instagram"),
  twitter: text("twitter"),
  tiktok: text("tiktok"),
  youtube: text("youtube"),
  // SIC codes (for Limited Companies)
  sicCodes: text("sic_codes").array(),
  // Directors information (array of objects with name and email)
  directors: jsonb("directors").default([]).notNull(),
  // Logo and images
  logo: text("logo"),
  
  // Environmental, Social and Governance criteria
  isCarbonNeutral: boolean("is_carbon_neutral").default(false),
  isFemaleOwned: boolean("is_female_owned").default(false),
  isLGBTOwned: boolean("is_lgbt_owned").default(false),
  isVeteranBusiness: boolean("is_veteran_business").default(false),
  isVeteranOwned: boolean("is_veteran_owned").default(false),
  isSmallBusiness: boolean("is_small_business").default(false),
  isMinorityOwned: boolean("is_minority_owned").default(false),
  isDbsChecked: boolean("is_dbs_checked").default(false),
  isIso14001: boolean("is_iso_14001").default(false),
  isDisabilityOwned: boolean("is_disability_owned").default(false),
  isSocialValueBusiness: boolean("is_social_value_business").default(false),
  isBCorpCertified: boolean("is_b_corp_certified").default(false),
  isLivingWageEmployer: boolean("is_living_wage_employer").default(false),
  // ISO 14001 organizational context
  organizationalContext: text("organizational_context"),
  // Stripe subscription fields
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id")
});

export const insertCompanySchema = createInsertSchema(companies).pick({
  uniqueId: true,
  name: true,
  organizationType: true,
  companyNumber: true,
  description: true,
  industry: true,
  website: true,
  phone: true,
  address: true,
  city: true,
  state: true,
  zipCode: true,
  country: true,
  // Social media handles
  linkedin: true,
  facebook: true,
  instagram: true,
  twitter: true,
  tiktok: true,
  youtube: true,
  // SIC codes
  sicCodes: true,
  // Directors
  directors: true,
  // Logo
  logo: true,
  // ESG criteria
  isCarbonNeutral: true,
  isFemaleOwned: true,
  isLGBTOwned: true,
  isVeteranBusiness: true,
  isVeteranOwned: true,
  isSmallBusiness: true,
  isMinorityOwned: true,
  isDbsChecked: true,
  isIso14001: true,
  isDisabilityOwned: true,
  isSocialValueBusiness: true,
  isBCorpCertified: true,
  isLivingWageEmployer: true,
  organizationalContext: true,
});

// Document model
export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type", { enum: ["insurance", "certification", "contract", "license", "other"] }).notNull(),
  status: text("status", { enum: ["active", "expired", "expiring_soon", "for_review"] }).notNull().default("active"),
  expirationDate: timestamp("expiration_date", { mode: "date" }),
  filePath: text("file_path").notNull(),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  vendorId: integer("vendor_id").references(() => vendors.id, { onDelete: "cascade" }),
  isPublic: boolean("is_public").notNull().default(false),
  publicAccessToken: text("public_access_token"),
  publicSlug: text("public_slug"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow()
}, (table) => ({
  companySlugIdx: uniqueIndex("documents_company_slug_idx").on(table.companyId, table.publicSlug)
}));

export const insertDocumentSchema = createInsertSchema(documents).pick({
  name: true,
  type: true,
  status: true,
  expirationDate: true,
  filePath: true,
  uploadedBy: true,
  companyId: true,
  vendorId: true,
  isPublic: true,
  publicAccessToken: true,
  publicSlug: true,
});

// Vendor model
export const vendors = pgTable("vendors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  contactName: text("contact_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  contactPhone: text("contact_phone"),
  type: text("type", { enum: ["supplier", "contractor", "service", "distributor", "other"] }).notNull(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  invitedBy: integer("invited_by").references(() => users.id),
  invitedAt: timestamp("invited_at", { mode: "date" }).defaultNow()
});

export const insertVendorSchema = createInsertSchema(vendors).pick({
  name: true,
  description: true,
  status: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  type: true,
  companyId: true,
  invitedBy: true,
});

// Session model to track user sessions
export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  sessionToken: text("session_token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  lastActive: timestamp("last_active").defaultNow(),
  isActive: boolean("is_active").default(true)
});

export const insertSessionSchema = createInsertSchema(sessions).pick({
  userId: true,
  sessionToken: true,
  ipAddress: true,
  userAgent: true,
  expiresAt: true,
});

// Activity model to track user actions
export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  action: text("action").notNull(),
  details: text("details"),
  entityType: text("entity_type", { enum: ["document", "vendor", "company", "user", "insurance", "certification", "contract", "risk"] }).notNull(),
  entityId: integer("entity_id"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  sessionId: integer("session_id").references(() => sessions.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow()
});

export const insertActivitySchema = createInsertSchema(activities).pick({
  userId: true,
  action: true,
  details: true,
  entityType: true,
  entityId: true,
  ipAddress: true,
  userAgent: true,
  sessionId: true,
});

// Insurance model
export const insurances = pgTable("insurances", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // e.g. "Public Liability", "Professional Indemnity", "Employer's Liability", etc.
  issuer: text("issuer").notNull(), // Insurance company name
  policyNumber: text("policy_number"),
  value: numeric("value"), // Insurance coverage amount
  expiryDate: timestamp("expiry_date", { mode: "date" }).notNull(),
  certificateFile: text("certificate_file"), // Path or data URL to the uploaded certificate
  status: text("status", { 
    enum: ["current", "renewal_due", "expired", "archived"] 
  }).notNull().default("current"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: integer("created_by").references(() => users.id),
  updatedBy: integer("updated_by").references(() => users.id)
});

export const insertInsuranceSchema = createInsertSchema(insurances).pick({
  companyId: true,
  type: true,
  issuer: true,
  policyNumber: true,
  value: true,
  expiryDate: true,
  certificateFile: true,
  status: true,
  createdBy: true,
  updatedBy: true
});

// Define Director schema
export const directorSchema = z.object({
  name: z.string().optional(),
  email: z.string().optional(),
  position: z.string().optional()
});

// Risk register model
export const risks = pgTable("risks", {
  riskId: uuid("risk_id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  category: text("category", { enum: ["quality", "environmental"] }).notNull(),
  description: text("description").notNull(),
  
  likelihood: smallint("likelihood").notNull(),
  impact: smallint("impact").notNull(),
  
  currentControls: text("current_controls"),
  actionPlan: text("action_plan"),
  
  owner: text("owner").notNull(),
  status: text("status", { enum: ["open", "mitigating", "closed", "accepted"] }).default("open").notNull(),
  
  reviewDate: date("review_date"),
  
  // Human-readable formatted risk ID (e.g. R-Q-001 for Quality risk)
  formattedId: text("formatted_id"),
  
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  createdBy: integer("created_by").references(() => users.id),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const insertRiskSchema = createInsertSchema(risks)
  .omit({ riskId: true, formattedId: true }) // Omit both riskId and formattedId as they're generated server-side
  .extend({
    // Add calculated risk score as a virtual field for frontend use
    riskScore: z.number().optional(),
  });

// Carbon emissions tracking model
export const carbonEmissions = pgTable("carbon_emissions", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  // Record keeping
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  // Scope 1 - Direct emissions
  // Vehicle fleet
  vehicleFuelDiesel: numeric("vehicle_fuel_diesel"), // liters
  vehicleFuelPetrol: numeric("vehicle_fuel_petrol"), // liters
  // Natural gas consumption
  naturalGas: numeric("natural_gas"), // kWh
  // Other fuels
  lpgConsumption: numeric("lpg_consumption"), // kg
  refrigerantLeakage: numeric("refrigerant_leakage"), // kg
  
  // Additional fields for scope 2 (for future expansion)
  electricityConsumption: numeric("electricity_consumption"), // kWh
  
  // Calculated total emissions
  scope1Emissions: numeric("scope1_emissions"), // tCO2e
  scope2Emissions: numeric("scope2_emissions"), // tCO2e
  scope3Emissions: numeric("scope3_emissions"), // tCO2e
  totalEmissions: numeric("total_emissions"), // tCO2e
  
  // Metadata
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: integer("created_by").references(() => users.id),
  updatedBy: integer("updated_by").references(() => users.id)
});

// Define a form schema for carbon emissions (without companyId)
export const carbonEmissionsFormSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2030),
  month: z.coerce.number().int().min(1).max(12),
  vehicleFuelDiesel: z.coerce.number().min(0).optional(),
  vehicleFuelPetrol: z.coerce.number().min(0).optional(),
  naturalGas: z.coerce.number().min(0).optional(),
  lpgConsumption: z.coerce.number().min(0).optional(),
  refrigerantLeakage: z.coerce.number().min(0).optional(),
  electricityConsumption: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
});

// Database schema for carbon emissions (includes companyId as required)
export const insertCarbonEmissionsSchema = createInsertSchema(carbonEmissions)
  .omit({ 
    id: true, 
    scope1Emissions: true, 
    scope2Emissions: true, 
    scope3Emissions: true, 
    totalEmissions: true 
  }) // Omit calculated fields and id as they're generated server-side
  .extend({
    // Override the schema to accept numbers rather than strings for numeric fields
    vehicleFuelDiesel: z.coerce.number().min(0).optional(),
    vehicleFuelPetrol: z.coerce.number().min(0).optional(),
    naturalGas: z.coerce.number().min(0).optional(),
    lpgConsumption: z.coerce.number().min(0).optional(),
    refrigerantLeakage: z.coerce.number().min(0).optional(),
    electricityConsumption: z.coerce.number().min(0).optional()
  });

// Type definitions
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Vendor = typeof vendors.$inferSelect;
export type InsertVendor = z.infer<typeof insertVendorSchema>;
export type Activity = typeof activities.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type Session = typeof sessions.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Insurance = typeof insurances.$inferSelect;
export type InsertInsurance = z.infer<typeof insertInsuranceSchema>;
export type Risk = typeof risks.$inferSelect & { riskScore?: number };
export type InsertRisk = z.infer<typeof insertRiskSchema>;
export type CarbonEmissions = typeof carbonEmissions.$inferSelect;
export type InsertCarbonEmissions = z.infer<typeof insertCarbonEmissionsSchema>;
// Certification model
export const certifications = pgTable("certifications", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // e.g. "ISO 9001:2015", "ISO 14001:2015", etc.
  issuer: text("issuer").notNull(), // Certification body name
  certificationNumber: text("certification_number"),
  expiryDate: timestamp("expiry_date", { mode: "date" }).notNull(),
  certificateFile: text("certificate_file"), // Path or data URL to the uploaded certificate
  status: text("status", { 
    enum: ["current", "renewal_due", "expired", "archived"] 
  }).notNull().default("current"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: integer("created_by").references(() => users.id),
  updatedBy: integer("updated_by").references(() => users.id)
});

export const insertCertificationSchema = createInsertSchema(certifications).pick({
  companyId: true,
  type: true,
  issuer: true,
  certificationNumber: true,
  expiryDate: true,
  certificateFile: true,
  status: true,
  createdBy: true,
  updatedBy: true,
});

// Contract model for managing business contracts
export const contracts = pgTable("contracts", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(), // Contract name/title
  type: text("type", { 
    enum: [
      "Lease/Rental", 
      "Marketing/Agency", 
      "Accounting/Financial", 
      "Consulting", 
      "Customer Agreement", 
      "Supply Chain", 
      "SaaS/Software", 
      "Employment", 
      "Maintenance", 
      "Insurance", 
      "Legal Services", 
      "Other"
    ] 
  }).notNull(),
  counterpartyName: text("counterparty_name").notNull(), // Name of the other party in the contract
  counterpartyContact: text("counterparty_contact"), // Contact person at counterparty
  counterpartyEmail: text("counterparty_email"), // Email of contact person
  counterpartyPhone: text("counterparty_phone"), // Phone of contact person
  startDate: timestamp("start_date", { mode: "date" }).notNull(),
  expiryDate: timestamp("expiry_date", { mode: "date" }).notNull(),
  value: numeric("value"), // Contract value (if applicable)
  currency: text("currency").default("USD"),
  autoRenew: boolean("auto_renew").default(false), // Whether contract auto-renews
  renewalPeriod: integer("renewal_period"), // Renewal period in months (if auto-renew)
  noticePeriod: integer("notice_period"), // Notice period for cancellation in days
  contractFile: text("contract_file"), // Path to the uploaded contract file
  notes: text("notes"), // Additional notes about the contract
  paymentTerms: text("payment_terms"), // Payment terms (Net 30, etc.)
  // Payment milestones - array of objects with date and amount
  paymentMilestones: jsonb("payment_milestones").default([]),
  status: text("status", { 
    enum: ["current", "renewal_due", "expired", "archived"] 
  }).notNull().default("current"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: integer("created_by").references(() => users.id),
  updatedBy: integer("updated_by").references(() => users.id)
});

export const insertContractSchema = createInsertSchema(contracts).pick({
  companyId: true,
  name: true,
  type: true,
  counterpartyName: true,
  counterpartyContact: true,
  counterpartyEmail: true,
  counterpartyPhone: true,
  startDate: true,
  expiryDate: true,
  value: true,
  currency: true,
  autoRenew: true,
  renewalPeriod: true,
  noticePeriod: true,
  contractFile: true,
  notes: true,
  paymentTerms: true,
  paymentMilestones: true,
  status: true,
  createdBy: true,
  updatedBy: true,
});

// Define Payment Milestone schema
export const paymentMilestoneSchema = z.object({
  date: z.date().optional(),
  amount: z.number().optional(),
  description: z.string().optional(),
  isPaid: z.boolean().default(false),
  paidDate: z.date().optional().nullable(),
});

export type Director = z.infer<typeof directorSchema>;
export type Certification = typeof certifications.$inferSelect;
export type InsertCertification = z.infer<typeof insertCertificationSchema>;
export type Contract = typeof contracts.$inferSelect;
export type InsertContract = z.infer<typeof insertContractSchema>;
export type PaymentMilestone = z.infer<typeof paymentMilestoneSchema>;

// Contract Analysis model to store AI-generated contract reviews
export const contractAnalyses = pgTable("contract_analyses", {
  id: serial("id").primaryKey(),
  contractId: integer("contract_id").references(() => contracts.id, { onDelete: "cascade" }).notNull(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  analysis: text("analysis").notNull(), // The full analysis text
  originalContent: text("original_content"), // The original extracted contract content
  riskScore: integer("risk_score"), // Optional risk score from 1-10
  keyIssues: jsonb("key_issues").default([]), // Array of key issues identified
  recommendations: jsonb("recommendations").default([]), // Array of recommendations
  jurisdiction: text("jurisdiction"), // Identified jurisdiction of the contract
  provider: text("provider").default("xai"), // AI provider used for analysis (xai or openai)
  createdAt: timestamp("created_at").defaultNow(),
  createdBy: integer("created_by").references(() => users.id),
});

export const insertContractAnalysisSchema = createInsertSchema(contractAnalyses).pick({
  contractId: true,
  companyId: true,
  analysis: true,
  originalContent: true,
  riskScore: true,
  keyIssues: true,
  recommendations: true,
  jurisdiction: true,
  provider: true,
  createdBy: true,
});

export type ContractAnalysis = typeof contractAnalyses.$inferSelect;
export type InsertContractAnalysis = z.infer<typeof insertContractAnalysisSchema>;

// Business Documents model for document management system
export const businessDocuments = pgTable("business_documents", {
  id: serial("id").primaryKey(),
  documentId: text("document_id").notNull().unique(), // Unique document ID (e.g., POL-001)
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  type: text("type", { 
    enum: ["Strategy", "Policy", "Procedure", "Checklist", "Form", "Manual", "Plan", "Report", "Template", "Other"] 
  }).notNull(),
  description: text("description"),
  version: text("version").notNull().default("1.0"),
  status: text("status", { 
    enum: ["Draft", "Published", "Archived"] 
  }).notNull().default("Draft"),
  isoStandard: text("iso_standard", {
    enum: ["ISO 9001", "ISO 14001", "ISO 27001", "ISO 45001", "ISO 22301", "ISO 50001", "None"]
  }).default("None"),
  publiclyAvailable: boolean("publicly_available").default(false),
  filePath: text("file_path"), // Path to the document file
  content: text("content"), // Document content (stored as HTML or markdown)
  createdAt: timestamp("created_at").defaultNow(),
  publishedAt: timestamp("published_at"),
  reviewDate: timestamp("review_date"),
  archivedAt: timestamp("archived_at"),
  createdBy: integer("created_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by").references(() => users.id),
  keywords: text("keywords").array().default([]),
  category: text("category"),
  department: text("department"),
  relatedDocuments: jsonb("related_documents").default([]),
  approvalWorkflow: jsonb("approval_workflow").default([]),
  approvalStatus: jsonb("approval_status").default([]),
  revisionHistory: jsonb("revision_history").default([])
});

export const insertBusinessDocumentSchema = createInsertSchema(businessDocuments).pick({
  documentId: true,
  companyId: true,
  title: true,
  type: true,
  description: true,
  version: true,
  status: true,
  isoStandard: true,
  publiclyAvailable: true,
  filePath: true,
  content: true,
  publishedAt: true,
  reviewDate: true,
  archivedAt: true,
  createdBy: true,
  updatedBy: true,
  keywords: true,
  category: true,
  department: true,
  relatedDocuments: true,
  approvalWorkflow: true,
  approvalStatus: true,
  revisionHistory: true
});

// Define related document schema
export const relatedDocumentSchema = z.object({
  documentId: z.string(),
  title: z.string(),
  relationship: z.string()
});

// Define approval step schema
export const approvalStepSchema = z.object({
  stepNumber: z.number(),
  approverRole: z.string(),
  approverId: z.number().optional(),
  approverName: z.string().optional(),
  required: z.boolean().default(true)
});

// Define approval status schema
export const approvalStatusSchema = z.object({
  stepNumber: z.number(),
  status: z.enum(["pending", "approved", "rejected"]),
  approverId: z.number().optional(),
  approverName: z.string().optional(),
  date: z.date().optional(),
  comments: z.string().optional()
});

// Define revision history schema
export const revisionHistorySchema = z.object({
  version: z.string(),
  date: z.date(),
  author: z.number(), // userId
  authorName: z.string(),
  description: z.string(),
  changes: z.array(z.string())
});

export type BusinessDocument = typeof businessDocuments.$inferSelect;
export type InsertBusinessDocument = z.infer<typeof insertBusinessDocumentSchema>;
export type RelatedDocument = z.infer<typeof relatedDocumentSchema>;
export type ApprovalStep = z.infer<typeof approvalStepSchema>;
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;
export type RevisionHistory = z.infer<typeof revisionHistorySchema>;

// Supplier request model
export const supplierRequests = pgTable("supplier_requests", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  company: text("company").notNull(),
  message: text("message"),
  targetCompanyId: integer("target_company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }),
  processedBy: integer("processed_by").references(() => users.id),
  processedAt: timestamp("processed_at", { mode: "date" })
});

export type InsertSupplierRequest = typeof supplierRequests.$inferInsert;
export type SupplierRequest = typeof supplierRequests.$inferSelect;

export const insertSupplierRequestSchema = createInsertSchema(supplierRequests);

// Customer connection model
export const customerConnections = pgTable("customer_connections", {
  id: serial("id").primaryKey(),
  supplierCompanyId: integer("supplier_company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  customerCompanyId: integer("customer_company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  requestMessage: text("request_message"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }),
  requestedBy: integer("requested_by").references(() => users.id),
  processedBy: integer("processed_by").references(() => users.id),
  processedAt: timestamp("processed_at", { mode: "date" }),
}, (table) => {
  return {
    // Ensure we don't have duplicate connections between the same companies
    uniqueConnection: unique().on(table.supplierCompanyId, table.customerCompanyId)
  };
});

export type CustomerConnection = typeof customerConnections.$inferSelect;
export type InsertCustomerConnection = typeof customerConnections.$inferInsert;

export const insertCustomerConnectionSchema = createInsertSchema(customerConnections);

// Company Images model for organization gallery
export const companyImages = pgTable("company_images", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  imagePath: text("image_path").notNull(),
  caption: text("caption"),
  displayOrder: integer("display_order").default(0), // For controlling image order in the carousel
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  uploadedBy: integer("uploaded_by").references(() => users.id),
});

export const insertCompanyImageSchema = createInsertSchema(companyImages).pick({
  companyId: true,
  imagePath: true,
  caption: true, 
  displayOrder: true,
  uploadedBy: true,
});

export type CompanyImage = typeof companyImages.$inferSelect;
export type InsertCompanyImage = z.infer<typeof insertCompanyImageSchema>;

// AI Chat messages model
export const aiChatMessages = pgTable("ai_chat_messages", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  query: text("query").notNull(), // User's question
  response: text("response").notNull(), // AI response
  createdAt: timestamp("created_at").defaultNow(),
  isDeleted: boolean("is_deleted").default(false),
  contextInfo: jsonb("context_info").default({}), // Store context used for generating response
});

export const insertAiChatMessageSchema = createInsertSchema(aiChatMessages).pick({
  userId: true,
  companyId: true,
  query: true,
  response: true,
  contextInfo: true,
  isDeleted: true,
});

export type AiChatMessage = typeof aiChatMessages.$inferSelect;
export type InsertAiChatMessage = z.infer<typeof insertAiChatMessageSchema>;

// AI Chat usage counter for billing purposes
export const aiChatUsage = pgTable("ai_chat_usage", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  year: integer("year").notNull(), // e.g. 2025
  month: integer("month").notNull(), // 1-12
  requestCount: integer("request_count").default(0).notNull(),
  lastUpdated: timestamp("last_updated").defaultNow()
}, (table) => {
  return {
    // Create a unique constraint on companyId, year, and month to ensure one record per month per company
    unq: unique().on(table.companyId, table.year, table.month)
  };
});

export const insertAiChatUsageSchema = createInsertSchema(aiChatUsage).pick({
  companyId: true,
  year: true,
  month: true,
  requestCount: true,
  lastUpdated: true,
});

export type AiChatUsage = typeof aiChatUsage.$inferSelect;
export type InsertAiChatUsage = z.infer<typeof insertAiChatUsageSchema>;

// User Organizations join table for multi-organization support
export const userOrganizations = pgTable("user_organizations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  companyId: integer("company_id").references(() => companies.id, { onDelete: "cascade" }).notNull(),
  role: text("role", { enum: ["administrator", "user", "viewer"] }).notNull().default("viewer"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => {
  return {
    // Ensure a user can only have one role per organization
    uniqueUserOrg: unique().on(table.userId, table.companyId)
  };
});

export const insertUserOrganizationSchema = createInsertSchema(userOrganizations).pick({
  userId: true,
  companyId: true,
  role: true,
});

export type UserOrganization = typeof userOrganizations.$inferSelect;
export type InsertUserOrganization = z.infer<typeof insertUserOrganizationSchema>;
