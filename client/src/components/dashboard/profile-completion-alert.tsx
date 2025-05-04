import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Company } from "@shared/schema";
import { Link } from "wouter";
import { 
  profileSections, 
  calculateCompletionPercentage,
  type SectionCompletionStatus 
} from "@/components/company-profile/progress-bar";

interface ProfileCompletionAlertProps {
  company: Company;
  imageCount: number;
  sectionCompletionStatus?: SectionCompletionStatus;
}

export function ProfileCompletionAlert({ 
  company, 
  imageCount, 
  sectionCompletionStatus 
}: ProfileCompletionAlertProps) {
  const { percentage, completionStatus } = calculateCompletionPercentage(
    company, 
    imageCount, 
    sectionCompletionStatus
  );
  
  // Don't show the alert if profile is 100% complete
  if (percentage === 100) return null;
  
  // Find incomplete sections (maximum 2 to avoid overwhelming the user)
  const incompleteSections = Object.entries(completionStatus)
    .filter(([_, isComplete]) => !isComplete)
    .map(([key]) => profileSections[key as keyof typeof profileSections])
    .slice(0, 2);
  
  return (
    <Alert className="mb-6">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Complete your organization profile</AlertTitle>
      <AlertDescription className="mt-2">
        <p className="mb-2">
          Your profile is {percentage}% complete. Complete your profile to better present your organization to potential partners:
        </p>
        
        <ul className="list-disc pl-5 mb-3 space-y-1">
          {incompleteSections.map((section, index) => (
            <li key={index} className="text-sm">{section.name}</li>
          ))}
          {incompleteSections.length < Object.entries(completionStatus).filter(([_, isComplete]) => !isComplete).length && (
            <li className="text-sm">...and other sections</li>
          )}
        </ul>
        
        <Link href="/company-profile">
          <Button size="sm" variant="outline">
            Complete Profile
          </Button>
        </Link>
      </AlertDescription>
    </Alert>
  );
}