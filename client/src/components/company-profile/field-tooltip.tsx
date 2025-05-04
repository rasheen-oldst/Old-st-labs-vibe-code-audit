import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Field tooltip content repository
export const fieldTooltips: Record<string, string> = {
  // Organization Information
  name: "The official name of your organization as registered with authorities.",
  organizationType: "Your organization's legal structure affects tax, liability, and operational considerations.",
  industry: "Select the industry that best describes your main business activities.",
  description: "A concise overview of your organization. Focus on core services, uniqueness, and value proposition.",
  website: "Your official website URL. Organizations with websites receive 60% more connection requests.",
  phone: "A direct contact number for business inquiries.",
  address: "Your organization's primary business address.",
  city: "The city where your organization is primarily based.",
  postcode: "Your organization's postal code. Helps partners locate you and verify your address.",
  country: "The country where your organization is registered.",
  companyNumber: "Your official registration number. Adding this enables automatic verification and SIC code population.",
  
  // Leadership Team
  directors: "Add key leadership personnel. Organizations with complete leadership info receive more partnership opportunities.",
  
  // Social Media
  linkedin: "Professional network presence improves credibility and helps potential partners research your organization.",
  twitter: "Share news, updates and engage with your industry community.",
  facebook: "Connect with customers and showcase your organization's culture.",
  instagram: "Visual platform ideal for showing your products, services and team culture.",
  tiktok: "Short-form video platform that can showcase your organization's personality and services.",
  youtube: "Share detailed product demos, tutorials, and organization videos.",
  
  // ESG Credentials
  isCarbonNeutral: "Organization has achieved net-zero carbon emissions through reduction strategies and offsets.",
  isFemaleOwned: "51% or more owned by woman/women. Helps partners meet supplier diversity requirements.",
  isLGBTOwned: "51% or more owned by LGBT person(s). Important for diversity procurement programs.",
  isVeteranBusiness: "51% or more owned by veteran(s). Many organizations have veteran-owned business initiatives.",
  isSmallBusiness: "Meets small business criteria (varies by country). Many large organizations have small business quotas.",
  isMinorityOwned: "51% or more owned by ethnic minority person(s). Critical for diversity procurement targets.",
  isDbsChecked: "Staff have completed Disclosure and Barring Service checks. Essential for work with vulnerable populations.",
  isIso14001: "Certified Environmental Management System. Demonstrates environmental responsibility commitment.",
  isSocialValueBusiness: "Business focused on delivering social impact alongside financial returns.",
  isLivingWageEmployer: "Organization committed to paying all staff and contractors a wage that meets the actual cost of living.",
  
  // SIC Codes
  sicCodes: "Standard Industrial Classification codes categorize your business activities. Helps partners find you based on capabilities.",
};

interface FieldTooltipProps {
  fieldName: string;
  className?: string;
}

export function FieldTooltip({ fieldName, className = "" }: FieldTooltipProps) {
  // Return nothing if no tooltip content exists for this field
  if (!fieldTooltips[fieldName]) return null;
  
  return (
    <TooltipProvider>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          <HelpCircle className={`h-4 w-4 text-muted-foreground cursor-help inline-flex ${className}`} />
        </TooltipTrigger>
        <TooltipContent className="max-w-sm p-3">
          <p>{fieldTooltips[fieldName]}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}