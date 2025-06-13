# Buybill - Business Management Platform

## Overview

Buybill is a comprehensive business management platform built with React/TypeScript frontend and Express.js backend. The application helps businesses manage their operations including company profiles, contracts, insurance, certifications, vendor relationships, risk management, and includes AI-powered features through integration with xAI's Grok API.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Bundler**: Vite for development and production builds
- **UI Library**: shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom theme configuration
- **State Management**: TanStack Query (React Query) for server state
- **Routing**: Wouter for client-side routing
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Passport.js with local strategy and sessions
- **File Uploads**: Multer for handling multipart form data
- **Email**: SendGrid for transactional emails

### Database Architecture
- **ORM**: Drizzle ORM with PostgreSQL adapter
- **Connection**: Neon serverless PostgreSQL
- **Schema**: Centralized schema definitions in `/shared/schema.ts`
- **Migrations**: Drizzle Kit for database migrations

## Key Components

### Core Entities
1. **Users & Companies**: Multi-tenant architecture with role-based access control
2. **Documents**: File management with PDF generation capabilities
3. **Contracts**: Contract lifecycle management with AI analysis
4. **Insurance & Certifications**: Compliance tracking with expiry alerts
5. **Vendors & Customers**: Supply chain relationship management
6. **Risk Register**: Business risk assessment and tracking
7. **Carbon Emissions**: Environmental impact tracking

### AI Integration
- **Chat System**: AI assistant "Susan" powered by xAI's Grok API
- **Contract Analysis**: Automated contract review and risk assessment
- **Usage Tracking**: Monthly limits with upgrade paths

### File Management
- **Upload System**: Local file storage in `/uploads` directory
- **PDF Generation**: Server-side PDF creation for documents
- **Image Gallery**: Company profile image management

### External Integrations
- **Companies House API**: UK company data lookup and SIC code mapping
- **SendGrid**: Email delivery service
- **Stripe**: Payment processing (integrated but not fully implemented)

## Data Flow

### Authentication Flow
1. User registration/login through Passport.js local strategy
2. Session-based authentication with security controls (rate limiting, account lockout)
3. Role-based access control (administrator, user, viewer)

### API Architecture
- RESTful API endpoints under `/api/*`
- Consistent error handling and validation
- File upload endpoints with size and type restrictions
- Public endpoints for company profile sharing

### Database Operations
- Drizzle ORM with type-safe queries
- Relational data modeling with foreign key constraints
- Soft deletion patterns for data retention
- Audit trails with created/updated timestamps

## External Dependencies

### Core Dependencies
- **Database**: `@neondatabase/serverless`, `drizzle-orm`, `postgres`
- **Authentication**: `passport`, `passport-local`, `express-session`
- **Validation**: `zod`, `@hookform/resolvers`
- **File Handling**: `multer`, `html-pdf`
- **AI Services**: `openai` (configured for xAI endpoint)

### Development Dependencies
- **Build Tools**: `vite`, `esbuild`, `tsx`
- **TypeScript**: `typescript`, `@types/*` packages
- **Testing**: Basic setup (no comprehensive test suite)

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `XAI_API_KEY`: xAI API key for AI features
- `OPENAI_API_KEY`: OpenAI API key (alternative AI provider)
- `SENDGRID_API_KEY`: Email service API key
- `COMPANIES_HOUSE_API_KEY`: UK company data API key

## Deployment Strategy

### Development Environment
- **Runtime**: Node.js 20
- **Database**: PostgreSQL 16
- **Development Server**: `npm run dev` starts both frontend and backend
- **Port Configuration**: Application runs on port 5000

### Production Deployment
- **Platform**: Replit with autoscale deployment target
- **Build Process**: `npm run build` creates production bundle
- **Static Assets**: Frontend built to `/dist/public`
- **Server Bundle**: Backend bundled with esbuild to `/dist/index.js`

### Database Management
- **Schema Sync**: `npm run db:push` applies schema changes
- **Migration System**: Drizzle Kit manages database migrations
- **Seed Data**: Manual seeding script in `/scripts/seed.ts`

## Changelog

```
Changelog:
- June 13, 2025. Initial setup
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```