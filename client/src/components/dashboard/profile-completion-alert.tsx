import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Company } from "@shared/schema";
import { ProfileProgressBar } from "@/components/company-profile/progress-bar";

interface ProfileCompletionAlertProps {
  company: Company;
  imageCount: number;
}

export function ProfileCompletionAlert({ company, imageCount }: ProfileCompletionAlertProps) {
  return (
    <Alert className="mb-8 border-blue-100 bg-blue-50">
      <div className="flex gap-4">
        <AlertCircle className="h-5 w-5 text-blue-500" />
        <div className="w-full space-y-2">
          <AlertTitle className="text-blue-700">Complete your organization profile</AlertTitle>
          <AlertDescription className="text-neutral-700">
            A complete profile helps establish trust with your suppliers and customers.
          </AlertDescription>
            
          <div className="mt-3">
            <ProfileProgressBar company={company} imageCount={imageCount} showTooltip={false} />
          </div>
            
          <div className="flex justify-end mt-3">
            <Button variant="outline" asChild>
              <Link href="/company-profile">Complete Profile</Link>
            </Button>
          </div>
        </div>
      </div>
    </Alert>
  );
}