import { Company } from "@shared/schema";

// Total number of sections in the profile
export const TOTAL_SECTIONS = 6;

/**
 * Check if company has basic information
 */
export function hasBasicInfo(company: Company): boolean {
  // Count how many basic info fields are filled
  const requiredFields = ["name", "organizationType", "description", "industry", "phone", "website", "address", "city"];
  let count = 0;
  
  for (const field of requiredFields) {
    if (company[field as keyof Company]) {
      count++;
    }
  }
  
  return count >= 3; // Consider complete if at least 3 fields are filled
}

/**
 * Check if company has leadership information
 */
export function hasLeadership(company: Company): boolean {
  return Array.isArray(company.directors) && company.directors.length > 0;
}

/**
 * Check if company has social media information
 */
export function hasSocialMedia(company: Company): boolean {
  return !!(
    company.linkedin ||
    company.facebook ||
    company.instagram ||
    company.tiktok ||
    (company as any).twitter ||
    company.youtube
  );
}

/**
 * Check if company has ESG credentials
 */
export function hasESG(company: Company): boolean {
  return !!(
    (company as any).isCarbonNeutral ||
    (company as any).isFemaleOwned ||
    (company as any).isLGBTOwned ||
    (company as any).isVeteranBusiness ||
    (company as any).isSmallBusiness ||
    (company as any).isMinorityOwned ||
    (company as any).isDbsChecked ||
    (company as any).isIso14001 ||
    (company as any).isSocialValueBusiness
  );
}

/**
 * Check if company has SIC codes
 */
export function hasSICCodes(company: Company): boolean {
  return Array.isArray(company.sicCodes) && company.sicCodes.length > 0;
}

/**
 * Check if company has images
 */
export function hasImages(imageCount: number): boolean {
  return imageCount > 0;
}

/**
 * Calculate what percentage of the profile is complete
 */
export function calculatePercentage(company: Company, imageCount: number): number {
  let completedSections = 0;
  
  if (hasBasicInfo(company)) completedSections++;
  if (hasLeadership(company)) completedSections++;
  if (hasSocialMedia(company)) completedSections++;
  if (hasESG(company)) completedSections++;
  if (hasSICCodes(company)) completedSections++;
  if (hasImages(imageCount)) completedSections++;
  
  return Math.round((completedSections / TOTAL_SECTIONS) * 100);
}

/**
 * Get tooltip text for each section
 */
export function getTooltipText(section: string): string {
  switch (section) {
    case "organizationInfo":
      return "Add basic information about your organization, including name, type, description, contact information, and address.";
    case "leadership":
      return "Add information about your company directors or leadership team. Listing key team members builds credibility with partners.";
    case "socialMedia":
      return "Connect your digital presence by adding social media profiles to enhance your organization's visibility and networking capabilities.";
    case "esg":
      return "Highlight your sustainability, diversity, and compliance credentials, which can be important differentiators for potential partners.";
    case "sicCodes":
      return "Standard Industrial Classification (SIC) codes help categorize your business activities and make your organization more discoverable.";
    case "images":
      return "Upload images to your Image Gallery that showcase your products, services, projects, or team to create a visual representation of your organization.";
    default:
      return "";
  }
}