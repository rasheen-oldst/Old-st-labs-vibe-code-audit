import { Company } from "@shared/schema";
import { Progress } from "@/components/ui/progress";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Define profile sections and their completion criteria
const profileSections = {
  basicInfo: {
    name: "Add your Organisation Information",
    fields: ["name", "organizationType", "description", "industry", "phone", "website"],
    minRequired: 3,
  },
  leadership: {
    name: "Add your Leadership Team",
    fields: ["directors"],
    minRequired: 1,
  },
  socialMedia: {
    name: "Enhance your Digital Presence",
    fields: ["linkedin", "facebook", "instagram", "twitter", "tiktok", "youtube"],
    minRequired: 1,
  },
  esg: {
    name: "Add your Sustainability & Diversity Credentials",
    fields: ["isCarbonNeutral", "isFemaleOwned", "isLGBTOwned", "isVeteranBusiness", 
             "isSmallBusiness", "isMinorityOwned", "isDbsChecked", "isIso14001", 
             "isSocialValueBusiness", "isDisabilityOwned", "isBCorpCertified", 
             "isLivingWageEmployer"],
    minRequired: 1,
  },
  images: {
    name: "Add your Visual Portfolio",
    fields: ["images"],
    minRequired: 1,
  },
  sicCodes: {
    name: "Industry Classification",
    fields: ["sicCodes"],
    minRequired: 1,
  }
};

// Type for section completion status
export type SectionCompletionStatus = Record<string, boolean>;

interface ProfileProgressBarProps {
  company: Company;
  imageCount: number;
  showTooltip?: boolean;
}

// Calculate if a section is complete based on company data
function isSectionComplete(company: Company, imageCount: number, sectionKey: string): boolean {
  const section = profileSections[sectionKey as keyof typeof profileSections];
  
  if (sectionKey === "images") {
    return imageCount > 0;
  }
  
  if (sectionKey === "leadership") {
    return Boolean(company.directors && company.directors.length > 0);
  }
  
  if (sectionKey === "sicCodes") {
    return Boolean(company.sicCodes && company.sicCodes.length > 0);
  }
  
  // For basic info, social media, and ESG, count the filled fields
  let filledCount = 0;
  for (const field of section.fields) {
    // Social media fields
    if (sectionKey === "socialMedia") {
      if (company[field as keyof Company]) {
        filledCount++;
      }
    }
    // ESG fields (all booleans)
    else if (sectionKey === "esg") {
      if (company[field as keyof Company] === true) {
        filledCount++;
      }
    }
    // Basic info fields
    else if (sectionKey === "basicInfo") {
      if (company[field as keyof Company]) {
        filledCount++;
      }
    }
  }
  
  return filledCount >= section.minRequired;
}

// Calculate the profile completion percentage
function calculateCompletion(company: Company, imageCount: number): {
  percentage: number;
  statuses: SectionCompletionStatus;
} {
  const statuses: SectionCompletionStatus = {};
  let completedCount = 0;
  const totalSections = Object.keys(profileSections).length;
  
  // Check each section
  for (const sectionKey of Object.keys(profileSections)) {
    const isComplete = isSectionComplete(company, imageCount, sectionKey);
    statuses[sectionKey] = isComplete;
    if (isComplete) completedCount++;
  }
  
  const percentage = Math.round((completedCount / totalSections) * 100);
  
  return { percentage, statuses };
}

// Progress bar component
export function ProfileProgressBar({ 
  company, 
  imageCount, 
  showTooltip = true 
}: ProfileProgressBarProps) {
  const { percentage, statuses } = calculateCompletion(company, imageCount);
  
  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium">Profile Completion: {percentage}%</h3>
          
          {showTooltip && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="right" className="w-80">
                  <div className="space-y-2">
                    <p className="font-medium">Profile Sections:</p>
                    <ul className="space-y-1 text-sm">
                      {Object.entries(profileSections).map(([key, section]) => (
                        <li key={key} className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${statuses[key] ? 'bg-green-500' : 'bg-gray-300'}`} />
                          <span className={statuses[key] ? 'text-green-700' : 'text-gray-600'}>
                            {section.name}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground mt-2">
                      Complete all sections for a fully optimized profile.
                    </p>
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        
        <span className="text-sm text-muted-foreground">{percentage}% Complete</span>
      </div>
      
      <Progress value={percentage} className="h-2" />
    </div>
  );
}