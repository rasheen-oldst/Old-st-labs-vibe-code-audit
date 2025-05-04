import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Define tooltips for all form fields
export const fieldTooltips: Record<string, string> = {
  // Organisation Information
  name: "Your legal company/organization name as registered with authorities.",
  organizationType: "The legal structure of your organisation (e.g., Limited Company, Charity, etc.).",
  companyNumber: "Your official company registration number with Companies House or equivalent registry.",
  description: "A concise overview of your organization, what you do, and your unique value proposition.",
  industry: "The primary sector or industry your organization operates in.",
  website: "Your organization's official website URL. Include 'https://' for a valid link.",
  phone: "Your primary business contact number. Include country code for international business.",
  address: "Your organization's primary business address.",
  city: "The city where your organization is headquartered or registered.",
  state: "State, county, or region of your organization's location.",
  zipCode: "Postal or ZIP code of your organization's address.",
  country: "Country where your organization is registered or primarily operates.",

  // Leadership Team
  "directors[].name": "Full name of the director, board member, or key leader in your organization.",
  "directors[].position": "Official title or role of this person in your organization.",
  "directors[].bio": "Brief professional biography highlighting experience, expertise, and achievements.",

  // Social Media
  linkedin: "URL to your organization's LinkedIn profile. Include the full https:// address.",
  facebook: "URL to your organization's Facebook page. Include the full https:// address.",
  instagram: "URL to your organization's Instagram profile. Include the full https:// address.",
  twitter: "URL to your organization's Twitter/X profile. Include the full https:// address.",
  tiktok: "URL to your organization's TikTok profile. Include the full https:// address.",
  youtube: "URL to your organization's YouTube channel. Include the full https:// address.",

  // ESG Credentials
  isCarbonNeutral: "Select if your organization has achieved carbon neutrality or has a carbon offset program.",
  isFemaleOwned: "Select if 51% or more of your organization is owned by women.",
  isLGBTOwned: "Select if 51% or more of your organization is owned by LGBTQ+ individuals.",
  isVeteranBusiness: "Select if your organization is owned by veterans of the armed forces.",
  isSmallBusiness: "Select if your organization meets the official criteria for small business in your region.",
  isMinorityOwned: "Select if 51% or more of your organization is owned by individuals from underrepresented minorities.",
  isDbsChecked: "Select if your organization has completed Disclosure and Barring Service (DBS) checks.",
  isIso14001: "Select if your organization is certified to ISO 14001 environmental management standard.",
  isSocialValueBusiness: "Select if your organization has a defined social value mission and metrics.",
  isDisabilityOwned: "Select if 51% or more of your organization is owned by individuals with disabilities.",
  isBCorpCertified: "Select if your organization has obtained B Corporation certification.",
  isLivingWageEmployer: "Select if your organization is accredited as a Living Wage Employer.",

  // Logo and Images
  logo: "Your organization's logo, ideally with a transparent background. Max size: 5MB.",
  image: "Photos showcasing your company facilities, team, products, or services. Max size: 1MB per image.",
  "images[].caption": "A brief description of what this image shows. Will be visible in your public profile."
};

interface FieldTooltipProps {
  fieldName: string;
  className?: string;
}

export function FieldTooltip({ fieldName, className = "" }: FieldTooltipProps) {
  const tooltipText = fieldTooltips[fieldName];
  
  if (!tooltipText) return null;
  
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger className={className}>
          <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[300px] p-3">
          <p className="text-sm">{tooltipText}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}