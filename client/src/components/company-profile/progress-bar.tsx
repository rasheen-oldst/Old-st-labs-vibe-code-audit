import { Company } from "@shared/schema";
import { Progress } from "@/components/ui/progress";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
  showTooltip?: boolean;
}

// Simple progress bar component
export function ProfileProgressBar({ 
  company, 
  imageCount, 
  showTooltip = true 
}: ProfileProgressBarProps) {
  // Calculate percentage
  const percentage = calculatePercentage(company, imageCount);
  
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
                      <li className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${hasBasicInfo(company) ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span>Add your Organisation Information</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${hasLeadership(company) ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span>Add your Leadership Team</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${hasSocialMedia(company) ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span>Enhance your Digital Presence</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${hasESG(company) ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span>Add your Sustainability & Diversity Credentials</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${imageCount > 0 ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span>Add your Visual Portfolio</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${hasSICCodes(company) ? 'bg-green-500' : 'bg-gray-300'}`} />
                        <span>Industry Classification</span>
                      </li>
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