import { Progress } from "@/components/ui/progress";
import { Company } from "@shared/schema";
import { HelpCircle } from "lucide-react";
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip";

// Define section names and their corresponding fields for validation
export const profileSections = {
  basicInfo: {
    name: "Organization Information",
    fields: ["name", "organizationType", "industry", "description", "website", "phone", "address", "city", "postcode", "country"],
    minRequired: 6
  },
  leadership: {
    name: "Leadership Team",
    fields: ["directors"],
    minRequired: 1, // At least one director
    checkFunction: (company: Company) => (company.directors && company.directors.length > 0)
  },
  socialMedia: {
    name: "Digital Presence",
    fields: ["linkedin", "twitter", "facebook", "instagram", "tiktok", "youtube"],
    minRequired: 1
  },
  credentials: {
    name: "Sustainability & Diversity",
    fields: [
      "isCarbonNeutral", "isFemaleOwned", "isLGBTOwned", "isVeteranBusiness",
      "isSmallBusiness", "isMinorityOwned", "isDbsChecked", "isIso14001",
      "isSocialValueBusiness", "isLivingWageEmployer"
    ],
    minRequired: 1,
    checkFunction: (company: Company) => {
      // Check if at least one of the boolean flags is true
      return Object.entries(company).some(([key, value]) => 
        profileSections.credentials.fields.includes(key) && 
        value === true
      );
    }
  },
  visualPortfolio: {
    name: "Visual Portfolio",
    // This will be checked separately - should have at least one image
    fields: [], 
    externalCheck: true
  },
  sicCodes: {
    name: "Industry Classification",
    fields: ["sicCodes"],
    minRequired: 1,
    checkFunction: (company: Company) => (company.sicCodes && company.sicCodes.length > 0)
  }
};

// This will be used to calculate completeness without needing company images data
export type SectionCompletionStatus = {
  [key: string]: boolean;
};

interface ProfileProgressBarProps {
  company: Company;
  imageCount?: number;
  showTooltip?: boolean;
  sectionCompletionStatus?: SectionCompletionStatus;
}

// Calculate the profile completion percentage
export const calculateCompletionPercentage = (
  company: Company, 
  imageCount: number = 0,
  sectionCompletionStatus?: SectionCompletionStatus
): { percentage: number; completionStatus: SectionCompletionStatus } => {
  if (!company) return { percentage: 0, completionStatus: {} };
  
  const completionStatus: SectionCompletionStatus = sectionCompletionStatus || {};
  let completedSections = 0;
  const totalSections = Object.keys(profileSections).length;
  
  // Check each section
  for (const [sectionKey, sectionConfig] of Object.entries(profileSections)) {
    if (completionStatus[sectionKey] !== undefined) {
      // Use pre-calculated status if available
      if (completionStatus[sectionKey]) {
        completedSections++;
      }
      continue;
    }

    // For the visual portfolio section
    if (sectionKey === 'visualPortfolio') {
      const isComplete = imageCount > 0;
      completionStatus[sectionKey] = isComplete;
      if (isComplete) completedSections++;
      continue;
    }

    // For sections with custom check functions
    if (sectionConfig.checkFunction) {
      const isComplete = sectionConfig.checkFunction(company);
      completionStatus[sectionKey] = isComplete;
      if (isComplete) completedSections++;
      continue;
    }

    // For standard field-based checks
    let fieldsCompleted = 0;
    for (const field of sectionConfig.fields) {
      if (company[field] !== null && company[field] !== undefined && company[field] !== '') {
        fieldsCompleted++;
      }
    }

    // Section is complete if minimum number of fields are filled
    const isComplete = fieldsCompleted >= sectionConfig.minRequired;
    completionStatus[sectionKey] = isComplete;
    if (isComplete) completedSections++;
  }

  const percentage = Math.round((completedSections / totalSections) * 100);
  
  return { percentage, completionStatus };
};

// The progress bar component
export function ProfileProgressBar({ company, imageCount = 0, showTooltip = true, sectionCompletionStatus }: ProfileProgressBarProps) {
  if (!company) return null;
  
  const { percentage, completionStatus } = calculateCompletionPercentage(company, imageCount, sectionCompletionStatus);
  
  // Determine color class based on percentage
  const getColorClass = (percentage: number) => {
    if (percentage < 30) return "bg-destructive";
    if (percentage < 70) return "bg-warning";
    return "bg-success";
  };

  // Count incomplete sections
  const incompleteSections = Object.entries(completionStatus)
    .filter(([_, isComplete]) => !isComplete)
    .map(([key, _]) => profileSections[key].name);

  return (
    <div className="w-full mb-6 space-y-2">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium">Profile Completion: {percentage}%</h3>
          {showTooltip && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                </TooltipTrigger>
                <TooltipContent className="w-80 p-3">
                  <p className="mb-2">A complete profile increases your visibility to potential partners and customers.</p>
                  {incompleteSections.length > 0 ? (
                    <>
                      <p className="font-semibold mb-1">Sections to complete:</p>
                      <ul className="list-disc ml-4">
                        {incompleteSections.map((section) => (
                          <li key={section}>{section}</li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="font-semibold text-success">All sections complete!</p>
                  )}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <span className="text-sm text-muted-foreground">
          {incompleteSections.length > 0 
            ? `${incompleteSections.length} ${incompleteSections.length === 1 ? 'section' : 'sections'} remaining`
            : 'All sections complete!'}
        </span>
      </div>
      <Progress 
        value={percentage} 
        className={getColorClass(percentage)}
      />
    </div>
  );
}