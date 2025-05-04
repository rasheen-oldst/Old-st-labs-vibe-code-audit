import { AlertCircle, ArrowRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Company } from "@shared/schema";

interface ProfileCompletionAlertProps {
  company: Company;
  imageCount: number;
}

export function ProfileCompletionAlert({ company, imageCount }: ProfileCompletionAlertProps) {
  // Calculate completion percentage
  const percentage = calculatePercentage(company, imageCount);
  
  // If profile is complete, don't show the alert
  if (percentage === 100) {
    return null;
  }
  
  // Determine which sections need completion
  const incompleteSection = getFirstIncompleteSection(company, imageCount);
  
  return (
    <Alert className="mb-6 border-amber-300 bg-amber-50">
      <AlertCircle className="h-5 w-5 text-amber-600" />
      <AlertTitle className="text-amber-800 font-medium ml-2">Complete your organisation profile</AlertTitle>
      <AlertDescription className="ml-7">
        <p className="text-amber-700 mb-2">
          Your profile is {percentage}% complete. 
          {incompleteSection && (
            <>
              {" "}Next step: <span className="font-medium">{incompleteSection}</span>
            </>
          )}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link to="/company-profile" className="flex items-center gap-1 border-amber-400 text-amber-700 hover:text-amber-800 hover:bg-amber-100">
            <span>Complete your profile</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
}

// Calculate profile completion percentage
function calculatePercentage(company: Company, imageCount: number): number {
  let completedSections = 0;
  const totalSections = 6; // Total number of profile sections
  
  // Check each section
  if (hasBasicInfo(company)) completedSections++;
  if (hasLeadership(company)) completedSections++;
  if (hasSocialMedia(company)) completedSections++;
  if (hasESG(company)) completedSections++;
  if (imageCount > 0) completedSections++;
  if (hasSICCodes(company)) completedSections++;
  
  return Math.round((completedSections / totalSections) * 100);
}

// Helper to get the first incomplete section for guidance
function getFirstIncompleteSection(company: Company, imageCount: number): string | null {
  if (!hasBasicInfo(company)) {
    return "Add your Organisation Information";
  }
  
  if (!hasLeadership(company)) {
    return "Add your Leadership Team";
  }
  
  if (!hasSocialMedia(company)) {
    return "Enhance your Digital Presence";
  }
  
  if (!hasESG(company)) {
    return "Add your Sustainability & Diversity Credentials";
  }
  
  if (imageCount === 0) {
    return "Add your Visual Portfolio";
  }
  
  if (!hasSICCodes(company)) {
    return "Industry Classification";
  }
  
  return null;
}

// Check if basic info is complete
function hasBasicInfo(company: Company): boolean {
  const requiredFields = ["name", "organizationType", "description", "industry", "phone", "website"];
  let count = 0;
  
  for (const field of requiredFields) {
    if (company[field as keyof Company]) {
      count++;
    }
  }
  
  return count >= 3; // Consider complete if at least 3 fields are filled
}

// Check if leadership section is complete
function hasLeadership(company: Company): boolean {
  return Boolean(company.directors && Array.isArray(company.directors) && company.directors.length > 0);
}

// Check if social media section is complete
function hasSocialMedia(company: Company): boolean {
  return Boolean(
    company.linkedin || 
    company.facebook || 
    company.instagram || 
    (company as any).twitter || 
    company.tiktok || 
    company.youtube
  );
}

// Check if ESG section is complete
function hasESG(company: Company): boolean {
  const esgFields = [
    "isCarbonNeutral", 
    "isFemaleOwned", 
    "isLGBTOwned", 
    "isVeteranBusiness",
    "isSmallBusiness", 
    "isMinorityOwned", 
    "isDbsChecked", 
    "isIso14001",
    "isSocialValueBusiness", 
    "isDisabilityOwned", 
    "isBCorpCertified",
    "isLivingWageEmployer"
  ];
  
  for (const field of esgFields) {
    if ((company as any)[field] === true) {
      return true;
    }
  }
  
  return false;
}

// Check if SIC codes section is complete
function hasSICCodes(company: Company): boolean {
  return Boolean(company.sicCodes && Array.isArray(company.sicCodes) && company.sicCodes.length > 0);
}