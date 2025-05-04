import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { 
  profileSections, 
  calculateCompletionPercentage, 
  SectionCompletionStatus 
} from "@/components/company-profile/progress-bar";
import { Company } from "@shared/schema";

interface ProfileCompletionAlertProps {
  company: Company;
  imageCount: number;
  sectionCompletionStatus?: SectionCompletionStatus;
}

export function ProfileCompletionAlert({ 
  company, 
  imageCount = 0, 
  sectionCompletionStatus 
}: ProfileCompletionAlertProps) {
  if (!company) return null;

  // Get completion status
  const { percentage, completionStatus } = calculateCompletionPercentage(
    company, 
    imageCount, 
    sectionCompletionStatus
  );
  
  // If profile is complete, don't show the alert
  if (percentage === 100) return null;
  
  // Get incomplete sections
  const incompleteSections = Object.entries(completionStatus)
    .filter(([_, isComplete]) => !isComplete)
    .map(([key, _]) => ({ 
      key, 
      name: profileSections[key].name 
    }));
  
  // Limit to 3 sections to show
  const sectionsToShow = incompleteSections.slice(0, 3);
  const hasMore = incompleteSections.length > 3;
  
  return (
    <Alert className="mb-6 bg-muted/50 border-primary/20">
      <AlertCircle className="h-5 w-5 text-primary" />
      <AlertTitle className="text-primary">Complete your organization profile</AlertTitle>
      <AlertDescription className="mt-2">
        <p className="mb-2 text-sm text-muted-foreground">
          Your profile is {percentage}% complete. Complete these sections to increase your visibility to potential partners:
        </p>
        <ul className="list-disc ml-6 mb-3 text-sm text-muted-foreground">
          {sectionsToShow.map((section) => (
            <li key={section.key}>{section.name}</li>
          ))}
          {hasMore && <li>And {incompleteSections.length - 3} more...</li>}
        </ul>
        <Button asChild variant="outline" size="sm" className="mt-1">
          <Link href="/company-profile">Complete Profile</Link>
        </Button>
      </AlertDescription>
    </Alert>
  );
}