# Buybill - Business Operations Management Platform

## Overview

Buybill is a comprehensive business operations management platform built with a full-stack TypeScript architecture. The application helps organizations manage their business relationships, compliance documents, contracts, risk registers, and sustainability tracking. It features AI-powered assistance through "Susan" (an AI operations director) and provides tools for supplier/customer relationship management.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite with custom configuration
- **UI Components**: Radix UI primitives with shadcn/ui design system
- **Styling**: Tailwind CSS with professional grayscale theme
- **State Management**: TanStack Query (React Query) for server state
- **Routing**: Wouter for client-side routing
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **API Design**: RESTful APIs with structured route handlers
- **File Uploads**: Multer middleware for document handling
- **Session Management**: Express-session with PostgreSQL store
- **Authentication**: Passport.js with local strategy and role-based access control

### Data Storage Solutions
- **Primary Database**: PostgreSQL 16
- **ORM**: Drizzle ORM with TypeScript-first schema definitions
- **Connection**: Neon Database serverless PostgreSQL
- **Migrations**: Drizzle Kit for schema management
- **File Storage**: Replit App Storage (Google Cloud Storage-backed) with SOC 2 Type 2 and ISO 27001 compliance
  - Persistent cloud storage for production deployments
  - ACL-based access control with owner, companyId, and visibility metadata
  - Company-specific file organization: `/companies/{companyId}/{category}/{docId}/{filename}`
  - Lazy migration strategy for existing local files
  - Presigned URL uploads for stateless backend architecture
  - **Dev Mode Fallback**: Replit sidecar authentication only works in published environments, not dev preview. When sidecar returns 401, system automatically falls back to local file upload at `/api/storage/dev-upload/:token` while maintaining same `/objects/...` path format. Files uploaded in dev mode auto-migrate to App Storage when accessed in production.

## Key Components

### Authentication & Authorization
- **Strategy**: Passport.js local authentication with session-based security
- **Roles**: Administrator, User, and Viewer roles with granular permissions
- **Security Features**: 
  - Account lockout after failed attempts
  - Password reset tokens with expiry
  - Session timeout and activity tracking
  - IP address and user agent logging

### AI Integration
- **Primary Provider**: xAI's Grok API for chat interactions
- **Secondary Provider**: OpenAI GPT-4 for contract analysis
- **Features**:
  - Conversational AI assistant ("Susan")
  - Document analysis and contract review
  - Usage tracking and limits for free tier
  - Monthly usage quotas with premium upgrade paths

### Document Management
- **File Types**: PDF, images (JPEG, PNG, WebP)
- **Categories**: Insurance certificates, certifications, contracts, business documents
- **Features**: PDF generation, document archiving, file upload validation
- **Storage**: Organized directory structure with company-specific folders

### Business Relationship Management
- **Suppliers**: Invitation system, approval workflows, connection tracking
- **Customers**: Bidirectional relationship management
- **Public Profiles**: Shareable company pages with compliance information
- **Integration**: Companies House API for UK business data enrichment

### Compliance & Risk Management
- **Insurance Tracking**: Policy management with expiry alerts
- **Certifications**: Standards compliance with renewal tracking  
- **Contracts**: Lifecycle management with milestone tracking
- **Risk Register**: Categorized risk assessment with scoring

### Sustainability Features
- **Carbon Emissions**: Scope 1, 2, and 3 tracking with emission factor calculations
- **Environmental Impact**: AI usage carbon footprint estimation
- **Reporting**: Monthly tracking and trend analysis

## Data Flow

### Authentication Flow
1. User login via Passport.js local strategy
2. Session creation with PostgreSQL storage
3. Role-based route protection
4. Activity tracking and security monitoring

### AI Interaction Flow
1. User submits query through chat interface
2. Usage limit validation against monthly quotas
3. Request routing to xAI or OpenAI APIs based on function
4. Response formatting and storage in chat history
5. Usage counter increment for billing tracking

### Document Processing Flow
1. Client requests presigned upload URL from backend with file metadata
2. Backend generates presigned URL and returns App Storage path
3. Client uploads file directly to App Storage using presigned URL
4. Backend creates database record with App Storage path and ACL metadata
5. Optional AI analysis for contracts/documents
6. PDF generation for formatted business documents
7. Legacy files automatically migrate to App Storage on first access

### Business Relationship Flow
1. Supplier invitation via email with unique tokens
2. Registration process with company association
3. Approval workflow for relationship establishment
4. Public profile sharing for compliance verification

## External Dependencies

### APIs & Services
- **xAI Grok API**: Primary AI conversation partner
- **OpenAI API**: Contract analysis and document processing
- **SendGrid**: Email delivery for invitations and notifications
- **Companies House API**: UK business data enrichment
- **Stripe**: Payment processing (configured but not active)

### Development & Deployment
- **Replit**: Development environment with PostgreSQL module
- **Neon Database**: Serverless PostgreSQL hosting
- **Drizzle Kit**: Database migration management
- **ESBuild**: Production bundling for server code

## Deployment Strategy

### Development Environment
- **Platform**: Replit with Node.js 20 and PostgreSQL 16 modules
- **Port Configuration**: Application runs on port 5000 with external port 80
- **Hot Reload**: Vite dev server with HMR for frontend development
- **Database**: Replit-managed PostgreSQL instance

### Production Build
- **Frontend**: Vite production build with asset optimization
- **Backend**: ESBuild bundling for Node.js deployment
- **Target**: Autoscale deployment on Replit infrastructure
- **Environment**: Production mode with optimized configurations

### Database Management
- **Schema**: Version-controlled with Drizzle migrations
- **Seeding**: Initial data setup with demo company and admin user
- **Backup**: Managed through hosting provider
- **Scaling**: Serverless PostgreSQL with automatic scaling

## Changelog

- November 14, 2025. Implemented development mode fallback for App Storage uploads - added SidecarAuthError handling and local file upload endpoint (/api/storage/dev-upload/:token) that maintains same API contract as production since Replit sidecar authentication only works in published environments
- November 14, 2025. Enhanced contract review to accept PDF, DOC, and DOCX files with drag-and-drop support and specific error messages
- November 14, 2025. Migrated file storage to Replit App Storage with SOC 2 Type 2 and ISO 27001 compliance - implemented presigned URL upload flow for stateless backend, ACL-based access control with owner/companyId/visibility metadata, lazy migration strategy for legacy local files, and security-hardened path traversal protection
- November 13, 2025. Implemented friendly URL redirect system for public documents - documents can now be shared via clean URLs like /companies/A0000030/documents/policy-document instead of token-based URLs, with server-side 302 redirect to maintain security
- November 11, 2025. Added organization-scoped user management to Central Plexus - when editing an organization, admins can now view and manage users within that specific organization, including role changes, job titles, and account unlocking
- November 11, 2025. Added organization editor to Central Plexus - admins can now view and edit any organization's details including contact info, directors, and social media from Business Contacts section
- October 31, 2025. Fixed director permissions check - /api/company-directors now returns directors for current organization, not user's home company (publish button now correctly disabled for non-directors)
- October 31, 2025. Fixed Documents page refresh - newly created drafts now appear immediately in document list
- October 31, 2025. Fixed document title generation to use currently selected organization name instead of hardcoded "Buybill" 
- October 31, 2025. Fixed critical multi-organization bug - AI document generation and usage tracking now correctly use currently selected organization instead of user's home company
- July 7, 2025. Fixed contract analysis formatting reliability - resolved inconsistent AI prompt instructions and duplicate table headers for consistently formatted reports
- June 25, 2025. Added Business Contacts section to Central Plexus admin area with company info, Buybill IDs, and key contact details
- June 25, 2025. Fixed Stripe checkout configuration - resolved email validation errors and price ID mismatches
- June 25, 2025. Updated Stripe integration to use actual user email addresses instead of constructed ones
- June 25, 2025. Restored professional Stripe pricing table with monthly/annual subscription options
- June 24, 2025. Implemented Stripe monetization with "Boost" subscription tier for unlimited AI usage
- June 24, 2025. Changed AI usage from monthly to lifetime (10 free interactions total)
- June 24, 2025. Added upgrade page with Stripe pricing table and billing management in Settings
- June 24, 2025. Fixed Susan AI assistant functionality - resolved usage limit blocking queries
- June 24, 2025. Enhanced contract analysis with proper table formatting and clause number references
- June 13, 2025. Initial setup

## User Preferences

Preferred communication style: Simple, everyday language.