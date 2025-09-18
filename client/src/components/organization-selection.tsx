import { useState } from "react";
import { Building2, Users, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useOrganizations, type Organization } from "@/hooks/use-organizations";
import { useToast } from "@/hooks/use-toast";
import buybillLogo from "@assets/BUYBILL_Logo-01.png";

interface OrganizationSelectionProps {
  onOrganizationSelected: () => void;
}

export default function OrganizationSelection({ onOrganizationSelected }: OrganizationSelectionProps) {
  const { userOrganizations, isLoading, switchOrganization, isSwitching } = useOrganizations();
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);
  const { toast } = useToast();

  const handleSelectOrganization = async (orgId: number) => {
    setSelectedOrgId(orgId);
    
    try {
      switchOrganization(orgId);
      // The switchOrganization function handles the success flow and page reload
      onOrganizationSelected();
    } catch (error) {
      console.error("Failed to switch organization:", error);
      setSelectedOrgId(null);
      toast({
        title: "Failed to switch organization",
        description: "Please try again or refresh the page.",
        variant: "destructive",
      });
    }
  };

  // Show loading state while fetching organizations
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#00BA5A]" />
            </div>
            <p className="text-center text-gray-600 mt-4">Loading your organizations...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const organizations = userOrganizations || [];

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <img src={buybillLogo} alt="Buybill Logo" className="h-12 mx-auto mb-4" />
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">
            Choose Your Organization
          </h1>
          <p className="text-gray-600">
            You have access to multiple organizations. Select the one you'd like to work with.
          </p>
        </div>

        {/* Organization Cards */}
        <div className="space-y-3">
          {organizations.map((org: Organization) => (
            <Card 
              key={org.id}
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:border-[#00BA5A]/30 border-gray-200"
              onClick={() => handleSelectOrganization(org.id)}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0">
                      <div className="w-12 h-12 bg-[#00BA5A]/10 rounded-lg flex items-center justify-center">
                        <Building2 className="w-6 h-6 text-[#00BA5A]" />
                      </div>
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="text-lg font-medium text-gray-900">
                          {org.name}
                        </h3>
                        <Badge variant="secondary" className="text-xs">
                          {org.role.charAt(0).toUpperCase() + org.role.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        {org.role === 'administrator' 
                          ? 'Full access to all features and settings'
                          : org.role === 'user'
                          ? 'Access to most features and data'
                          : 'View-only access to information'
                        }
                      </p>
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    {selectedOrgId === org.id && isSwitching ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#00BA5A]" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Help Text */}
        <div className="mt-8 text-center">
          <p className="text-sm text-gray-500">
            You can switch between organizations anytime using the switcher in the header.
          </p>
        </div>
      </div>
    </div>
  );
}