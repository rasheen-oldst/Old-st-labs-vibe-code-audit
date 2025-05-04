import { Company } from "@shared/schema";
import { Progress } from "@/components/ui/progress";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Simple progress bar component for organization profile completion
export function ProfileProgressBar({ 
  company, 
  imageCount 
}: { 
  company: Company; 
  imageCount: number 
}) {
  // Calculate percentage based on completed sections
  const percentage = calculateCompletionPercentage(company, imageCount);
  
  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium">Profile Completion: {percentage}%</h3>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent side="right" className="w-72">
                <div className="space-y-2">
                  <p className="text-sm">
                    Complete your organization profile to improve your visibility with partners and customers.
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        
        <span className="text-sm text-muted-foreground">{percentage}% Complete</span>
      </div>
      
      <Progress value={percentage} className="h-2" />
    </div>
  );
}

// Calculate profile completion percentage
function calculateCompletionPercentage(company: Company, imageCount: number): number {
  let completedSections = 0;
  const totalSections = 6; // Total number of profile sections
  
  // Check basic information
  if (company.name && company.description && company.industry) {
    completedSections++;
  }
  
  // Check contact information
  if (company.phone && company.website) {
    completedSections++;
  }
  
  // Check address information
  if (company.address && company.city) {
    completedSections++;
  }
  
  // Check leadership team
  if (company.directors && company.directors.length > 0) {
    completedSections++;
  }
  
  // Check social media
  if (company.linkedin || company.facebook || company.instagram || 
      (company as any).twitter || company.tiktok || company.youtube) {
    completedSections++;
  }
  
  // Check images
  if (imageCount > 0) {
    completedSections++;
  }
  
  // Calculate percentage
  return Math.round((completedSections / totalSections) * 100);
}