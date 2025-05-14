import { AlertCircle, ArrowRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Company } from "@shared/schema";
import { calculatePercentage, hasBasicInfo, hasLeadership, hasSocialMedia, hasESG, hasSICCodes } from "@/components/company-profile/profile-helpers";

interface ProfileCompletionAlertProps {
  company: Company;
  imageCount: number;
}

export function ProfileCompletionAlert({ company, imageCount }: ProfileCompletionAlertProps) {
  // Calculate completion percentage
  const percentage = calculatePercentage(company, imageCount);
  
  // If profile is complete, don't show the alert
  if (percentage === 100) {
    return null;
  }
  
  // Determine which sections need completion
  const incompleteSection = getFirstIncompleteSection(company, imageCount);
  
  return (
    <Alert className="mb-6 border-amber-300 bg-amber-50">
      <AlertCircle className="h-5 w-5 text-amber-600" />
      <AlertTitle className="text-amber-800 font-medium ml-2">Complete your organisation profile</AlertTitle>
      <AlertDescription className="ml-7">
        <p className="text-amber-700 mb-2">
          Your profile is {percentage}% complete. 
          {incompleteSection && (
            <>
              {" "}Next step: <span className="font-medium">{incompleteSection}</span>
            </>
          )}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link to="/company" className="flex items-center gap-1 border-amber-400 text-amber-700 hover:text-amber-800 hover:bg-amber-100">
            <span>Complete your profile</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
}

// We now use the calculatePercentage function imported from profile-helpers

// Helper to get the first incomplete section for guidance
function getFirstIncompleteSection(company: Company, imageCount: number): string | null {
  if (!hasBasicInfo(company)) {
    return "Add your Organisation Information";
  }
  
  if (!hasLeadership(company)) {
    return "Add your Leadership Team";
  }
  
  if (!hasSocialMedia(company)) {
    return "Enhance your Digital Presence";
  }
  
  if (!hasESG(company)) {
    return "Add your Sustainability & Diversity Credentials";
  }
  
  if (imageCount === 0) {
    return "Add your Image Gallery";
  }
  
  if (!hasSICCodes(company)) {
    return "Industry Classification";
  }
  
  return null;
}

// We now use all helper functions from profile-helpers