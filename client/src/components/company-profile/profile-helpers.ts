import { Company } from "@shared/schema";

// Profile sections to check
export const TOTAL_SECTIONS = 6;

// Helper functions to check if sections are complete
export function hasBasicInfo(company: Company): boolean {
  const requiredFields = ["name", "organizationType", "description", "industry", "phone", "website"];
  let count = 0;
  
  for (const field of requiredFields) {
    if (company[field as keyof Company]) {
      count++;
    }
  }
  
  return count >= 3;
}

export function hasLeadership(company: Company): boolean {
  return Boolean(company.directors && company.directors.length > 0);
}

export function hasSocialMedia(company: Company): boolean {
  return Boolean(
    company.linkedin || 
    company.facebook || 
    company.instagram || 
    (company as any).twitter || 
    company.tiktok || 
    company.youtube
  );
}

export function hasESG(company: Company): boolean {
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

export function hasSICCodes(company: Company): boolean {
  return Boolean(company.sicCodes && company.sicCodes.length > 0);
}

// Calculate overall percentage
export function calculatePercentage(company: Company, imageCount: number): number {
  let completedSections = 0;
  
  if (hasBasicInfo(company)) completedSections++;
  if (hasLeadership(company)) completedSections++;
  if (hasSocialMedia(company)) completedSections++;
  if (hasESG(company)) completedSections++;
  if (imageCount > 0) completedSections++;
  if (hasSICCodes(company)) completedSections++;
  
  return Math.round((completedSections / TOTAL_SECTIONS) * 100);
}