import { Company } from "@shared/schema";
import { Progress } from "@/components/ui/progress";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const profileSections = {
  basicInfo: {
    name: "Add your Organisation Information",
    fields: ["name", "organizationType", "description", "industry", "phone", "website"],
    minRequired: 3,
    checkFunction: (company: Company) => {
      const requiredFields = ["name", "organizationType", "description", "industry", "phone", "website"];
      const filledFields = requiredFields.filter(field => company[field as keyof Company]);
      return filledFields.length >= 3;
    }
  },
  leadership: {
    name: "Add your Leadership Team",
    fields: ["directors"],
    minRequired: 1,
    checkFunction: (company: Company) => (company.directors && company.directors.length > 0)
  },
  socialMedia: {
    name: "Enhance your Digital Presence",
    fields: ["linkedin", "facebook", "instagram", "twitter", "tiktok", "youtube"],
    minRequired: 1,
    checkFunction: (company: Company) => {
      return !!(company.linkedin || company.facebook || company.instagram || 
             (company as any).twitter || company.tiktok || company.youtube);
    }
  },
  esg: {
    name: "Add your Sustainability & Diversity Credentials",
    fields: ["isCarbonNeutral", "isFemaleOwned", "isLGBTOwned", "isVeteranBusiness", "isSmallBusiness", 
             "isMinorityOwned", "isDbsChecked", "isIso14001", "isSocialValueBusiness", 
             "isDisabilityOwned", "isBCorpCertified", "isLivingWageEmployer"],
    minRequired: 1,
    checkFunction: (company: Company) => {
      return !!((company as any).isCarbonNeutral || (company as any).isFemaleOwned || 
              (company as any).isLGBTOwned || (company as any).isVeteranBusiness || 
              (company as any).isSmallBusiness || (company as any).isMinorityOwned || 
              (company as any).isDbsChecked || (company as any).isIso14001 || 
              (company as any).isSocialValueBusiness || (company as any).isDisabilityOwned || 
              (company as any).isBCorpCertified || (company as any).isLivingWageEmployer);
    }
  },
  images: {
    name: "Add your Visual Portfolio",
    fields: ["images"],
    minRequired: 1,
    checkFunction: (_company: Company, imageCount?: number) => (imageCount && imageCount > 0) || false
  },
  sicCodes: {
    name: "Industry Classification",
    fields: ["sicCodes"],
    minRequired: 1,
    checkFunction: (company: Company) => (company.sicCodes && company.sicCodes.length > 0)
  }
};

export type SectionCompletionStatus = {
  [key: string]: boolean;
};

interface ProfileProgressBarProps {
  company: Company;
  imageCount?: number;
  showTooltip?: boolean;
  sectionCompletionStatus?: SectionCompletionStatus;
}

export const calculateCompletionPercentage = (
  company: Company, 
  imageCount = 0,
  sectionCompletionStatus?: SectionCompletionStatus
): { percentage: number; completionStatus: SectionCompletionStatus } => {
  // Define total sections
  const totalSections = Object.keys(profileSections).length;
  
  // Initialize completion status
  const completionStatus: SectionCompletionStatus = sectionCompletionStatus || {};
  
  // Check each section
  for (const [key, section] of Object.entries(profileSections)) {
    completionStatus[key] = section.checkFunction(company, imageCount);
  }
  
  // Count complete sections
  const completedSections = Object.values(completionStatus).filter(Boolean).length;
  
  // Calculate percentage (rounded to nearest whole number)
  const percentage = Math.round((completedSections / totalSections) * 100);
  
  return { percentage, completionStatus };
};

export function ProfileProgressBar({ company, imageCount = 0, showTooltip = true, sectionCompletionStatus }: ProfileProgressBarProps) {
  const { percentage, completionStatus } = calculateCompletionPercentage(company, imageCount, sectionCompletionStatus);
  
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
                          <span className={`h-2 w-2 rounded-full ${completionStatus[key] ? 'bg-green-500' : 'bg-gray-300'}`} />
                          <span className={completionStatus[key] ? 'text-green-700' : 'text-gray-600'}>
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
      
      <Progress value={percentage} className="h-2" 
        // Apply gradient color based on percentage
        style={{
          background: 'linear-gradient(to right, #eaeaea, #eaeaea)',
          backgroundSize: '100%',
          backgroundPosition: 'left',
          backgroundRepeat: 'no-repeat',
          '--tw-gradient-stops': 'var(--tw-gradient-from), var(--tw-gradient-to)'
        }}
      />
    </div>
  );
}