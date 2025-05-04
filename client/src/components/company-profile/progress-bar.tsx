import { Company } from "@shared/schema";
import { cn } from "@/lib/utils";
import {
  hasBasicInfo,
  hasLeadership,
  hasSocialMedia,
  hasESG,
  hasSICCodes,
  calculatePercentage,
  TOTAL_SECTIONS
} from "./profile-helpers";

// Interface for progress bar props
interface ProfileProgressBarProps {
  company: Company;
  imageCount: number;
}

// Segmented progress bar component
export function ProfileProgressBar({ company, imageCount }: ProfileProgressBarProps) {
  // Calculate percentage and check if complete
  const percentage = calculatePercentage(company, imageCount);
  
  // If profile is complete, don't show the progress bar
  if (percentage === 100) {
    return null;
  }
  
  // Define the sections for the progress bar
  const sections = [
    { 
      name: "Organisation Information", 
      complete: hasBasicInfo(company)
    },
    { 
      name: "Leadership Team", 
      complete: hasLeadership(company)
    },
    { 
      name: "Digital Presence", 
      complete: hasSocialMedia(company)
    },
    { 
      name: "Sustainability & Diversity", 
      complete: hasESG(company)
    },
    { 
      name: "Visual Portfolio", 
      complete: imageCount > 0
    },
    { 
      name: "Industry Classification", 
      complete: hasSICCodes(company)
    }
  ];
  
  return (
    <div className="w-full space-y-3 mb-6 p-4 border rounded-md bg-gray-50">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Profile Completion: {percentage}%</h3>
        <span className="text-sm text-muted-foreground">{percentage}% Complete</span>
      </div>
      
      {/* Segmented progress bar */}
      <div className="flex w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
        {sections.map((section, index) => (
          <div 
            key={index}
            className={cn(
              "h-full w-1/6",
              section.complete ? "bg-green-500" : "bg-gray-300"
            )}
          />
        ))}
      </div>
      
      {/* Legend for the segments */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs mt-2">
        {sections.map((section, index) => (
          <div key={index} className="flex items-center gap-1.5">
            <span className={cn(
              "h-2 w-2 rounded-full flex-shrink-0",
              section.complete ? "bg-green-500" : "bg-gray-300"
            )} />
            <span className={section.complete ? "text-green-700" : "text-gray-600"}>
              {section.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}