import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Facebook, FileCheck, Instagram, Linkedin, MessageSquare, Twitter } from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { useState } from "react";
import { ImageGallery } from "@/components/company-profile/image-gallery";
import { ComplianceStatus } from "@/components/company-profile/compliance-status";

// Form for supplier and customer connections
const ConnectionForm = ({ companyId }: { companyId: string }) => {
  const [isSubmittingSupplier, setIsSubmittingSupplier] = useState(false);
  const [isSubmittingCustomer, setIsSubmittingCustomer] = useState(false);
  const { toast } = useToast();
  
  // Get current user's company ID (if authenticated)
  const getCurrentUserCompany = async (): Promise<string> => {
    try {
      const userResponse = await apiRequest("GET", "/api/user");
      if (userResponse.ok) {
        const userData = await userResponse.json();
        if (userData.companyId) {
          const companyResponse = await apiRequest("GET", `/api/companies/${userData.companyId}`);
          if (companyResponse.ok) {
            const companyData = await companyResponse.json();
            return companyData.uniqueId;
          }
        }
      }
    } catch (error) {
      console.error("Error fetching user company:", error);
    }
    return "";
  };
  
  // Handler for supplier connection requests
  const handleSupplierSubmit = async (e: React.MouseEvent) => {
    e.preventDefault();
    
    try {
      setIsSubmittingSupplier(true);
      
      // Get current user's company ID
      const customerUniqueId = await getCurrentUserCompany();
      
      // Submit the supplier request
      const response = await apiRequest("POST", "/api/public/supplier-requests", {
        supplierUniqueId: companyId,
        customerUniqueId: customerUniqueId,
        contactName: "Auto Connection",
        contactEmail: "auto@connection.com"
      });
      
      if (response.ok) {
        toast({
          title: "Request submitted",
          description: "Your supplier connection request has been submitted successfully"
        });
      } else {
        const errorData = await response.json().catch(() => null);
        toast({
          title: "Error submitting request",
          description: errorData?.message || "An unexpected error occurred",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Error submitting supplier request:", error);
      toast({
        title: "Error submitting request",
        description: "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setIsSubmittingSupplier(false);
    }
  };
  
  // Handler for customer connection requests
  const handleCustomerSubmit = async (e: React.MouseEvent) => {
    e.preventDefault();
    
    try {
      setIsSubmittingCustomer(true);
      
      // Get current user's company ID
      const supplierUniqueId = await getCurrentUserCompany();
      
      // Submit the customer request
      const response = await apiRequest("POST", "/api/public/supplier-requests", {
        supplierUniqueId: supplierUniqueId,
        customerUniqueId: companyId,
        contactName: "Auto Connection",
        contactEmail: "auto@connection.com"
      });
      
      if (response.ok) {
        toast({
          title: "Request submitted",
          description: "Your customer connection request has been submitted successfully"
        });
      } else {
        const errorData = await response.json().catch(() => null);
        toast({
          title: "Error submitting request",
          description: errorData?.message || "An unexpected error occurred",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Error submitting customer request:", error);
      toast({
        title: "Error submitting request",
        description: "An unexpected error occurred",
        variant: "destructive"
      });
    } finally {
      setIsSubmittingCustomer(false);
    }
  };
  
  return (
    <div className="space-y-6">
      {/* Supplier Connection Section */}
      <div>
        <h3 className="text-lg font-medium">Connect with us</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-3">
          Submit a connection request to join us as a supplier
        </p>
        <Button 
          disabled={isSubmittingSupplier || isSubmittingCustomer}
          className="w-full" 
          onClick={handleSupplierSubmit}
          data-testid="button-connect-supplier"
        >
          {isSubmittingSupplier ? "Submitting..." : "Connect with us"}
        </Button>
      </div>
      
      {/* Divider */}
      <div className="border-t border-border"></div>
      
      {/* Buybill Promotion Section */}
      <div>
        <h3 className="text-lg font-medium">Find out more about Buybill</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-3">
          Power your business with Buybill
        </p>
        <Button 
          className="w-full bg-[#A0F9BE] hover:bg-[#8FE8AD] text-[#1E1E28] font-medium rounded-md" 
          asChild
        >
          <a 
            href="https://www.buybill.co" 
            target="_blank" 
            rel="noopener noreferrer"
            data-testid="button-discover-buybill"
          >
            Discover Buybill
          </a>
        </Button>
      </div>
    </div>
  );
};

// Social media link component
const SocialMediaLink = ({ 
  url, 
  icon: Icon, 
  label 
}: { 
  url: string | null;
  icon: React.ComponentType<any>;
  label: string;
}) => {
  if (!url) return null;
  
  return (
    <a 
      href={url.startsWith('http') ? url : `https://${url}`} 
      target="_blank" 
      rel="noopener noreferrer"
      className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
      aria-label={`Visit ${label}`}
    >
      <Icon className="h-4 w-4" />
      <span className="text-sm">{label}</span>
    </a>
  );
};

export default function PublicProfilePage() {
  // Parse the URL to get the company ID from the route params
  const path = window.location.pathname;
  console.log("Public profile path:", path);
  const pathSegments = path.split('/');
  console.log("Path segments:", pathSegments);
  const companyId = pathSegments[pathSegments.length - 1] || "";
  console.log("Extracted company ID:", companyId);
  
  // If we're on /public/companies/... path, redirect to the correct /companies/... path
  if (path.startsWith('/public/companies/') && companyId) {
    console.log("Redirecting to canonical URL...");
    // Use window.history to avoid a full page reload
    window.history.replaceState({}, '', `/companies/${companyId}`);
  }
  
  const { data: company, isLoading, error } = useQuery({
    queryKey: [`/api/public/companies/${companyId}`],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/public/companies/${companyId}`);
      if (!response.ok) {
        throw new Error("Company not found");
      }
      return response.json();
    },
    enabled: !!companyId,
    retry: false
  });
  
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }
  
  if (error || !company) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Card className="w-full max-w-2xl mx-auto">
          <CardHeader>
            <CardTitle className="text-2xl">Organization Not Found</CardTitle>
            <CardDescription>
              The organization profile you're looking for doesn't exist or is no longer available.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-background py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row gap-8">
          {/* Main content */}
          <div className="flex-1">
            <Card className="mb-8">
              <CardHeader className="flex flex-row items-center gap-4">
                {company.logo && (
                  <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-md border border-border">
                    <img 
                      src={company.logo} 
                      alt={`${company.name} logo`} 
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
                <div>
                  <CardTitle className="text-3xl font-bold">{company.name}</CardTitle>
                  {company.organizationType && (
                    <CardDescription className="text-muted-foreground">
                      {company.organizationType}
                      {company.companyNumber && (
                        <span className="ml-2">• Company No: {company.companyNumber}</span>
                      )}
                    </CardDescription>
                  )}
                </div>
              </CardHeader>
              
              <CardContent className="space-y-6">
                {company.description && (
                  <div>
                    <h3 className="text-lg font-medium mb-2">About</h3>
                    <p className="text-muted-foreground">{company.description}</p>
                  </div>
                )}
                
                {company.industry && (
                  <div>
                    <h3 className="text-lg font-medium mb-2">Industry</h3>
                    <p className="text-muted-foreground">{company.industry}</p>
                  </div>
                )}
                
                {/* SIC Codes Section */}
                {Array.isArray(company.sicCodes) && company.sicCodes.length > 0 && (
                  <div>
                    <h3 className="text-lg font-medium mb-2">SIC Codes</h3>
                    <ul className="list-disc list-inside text-muted-foreground">
                      {company.sicCodes.map((code: string, index: number) => (
                        <li key={index} className="mb-1">{code}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {company.website && (
                    <div>
                      <h3 className="text-sm font-medium mb-1">Website</h3>
                      <a 
                        href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-primary hover:underline"
                      >
                        <ExternalLink className="h-4 w-4" />
                        {company.website.replace(/^https?:\/\//, '')}
                      </a>
                    </div>
                  )}
                </div>
                
                {(company.address || company.city || company.state || company.country) && (
                  <div>
                    <h3 className="text-lg font-medium mb-2">Location</h3>
                    <address className="not-italic text-muted-foreground">
                      {company.address && <div>{company.address}</div>}
                      <div>
                        {company.city && <span>{company.city}</span>}
                        {company.state && <span>, {company.state}</span>}
                        {company.zipCode && <span> {company.zipCode}</span>}
                      </div>
                      {company.country && <div>{company.country}</div>}
                    </address>
                  </div>
                )}
                
                <div>
                  <h3 className="text-lg font-medium mb-2">Connect</h3>
                  <div className="flex flex-wrap gap-4">
                    <SocialMediaLink url={company.linkedin} icon={Linkedin} label="LinkedIn" />
                    <SocialMediaLink url={company.facebook} icon={Facebook} label="Facebook" />
                    <SocialMediaLink url={company.instagram} icon={Instagram} label="Instagram" />
                    <SocialMediaLink url={company.twitter} icon={Twitter} label="Twitter" />
                    <SocialMediaLink url={company.tiktok} icon={SiTiktok} label="TikTok" />
                  </div>
                </div>
                
                {/* ESG Criteria Section */}
                {((company as any).isCarbonNeutral || 
                  (company as any).isFemaleOwned || 
                  (company as any).isLGBTOwned || 
                  (company as any).isVeteranBusiness || 
                  (company as any).isSmallBusiness || 
                  (company as any).isMinorityOwned || 
                  (company as any).isDbsChecked || 
                  (company as any).isIso14001 || 
                  (company as any).isSocialValueBusiness ||
                  (company as any).isDisabilityOwned ||
                  (company as any).isBCorpCertified ||
                  (company as any).isLivingWageEmployer) && (
                  <div className="mt-6">
                    <h3 className="text-lg font-medium mb-2">ESG Criteria</h3>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(company as any).isCarbonNeutral && <Badge variant="outline" className="bg-green-50">Carbon Neutral</Badge>}
                      {(company as any).isFemaleOwned && <Badge variant="outline" className="bg-purple-50">Female Owned</Badge>}
                      {(company as any).isLGBTOwned && <Badge variant="outline" className="bg-pink-50">LGBT Owned</Badge>}
                      {(company as any).isVeteranBusiness && <Badge variant="outline" className="bg-blue-50">Veteran Business</Badge>}
                      {(company as any).isSmallBusiness && <Badge variant="outline" className="bg-yellow-50">Small Business</Badge>}
                      {(company as any).isMinorityOwned && <Badge variant="outline" className="bg-orange-50">Minority Owned</Badge>}
                      {(company as any).isDisabilityOwned && <Badge variant="outline" className="bg-amber-50">Disability Owned</Badge>}
                      {(company as any).isDbsChecked && <Badge variant="outline" className="bg-gray-50">DBS Checked</Badge>}
                      {(company as any).isIso14001 && <Badge variant="outline" className="bg-teal-50">ISO 14001</Badge>}
                      {(company as any).isSocialValueBusiness && <Badge variant="outline" className="bg-indigo-50">Social Value</Badge>}
                      {(company as any).isBCorpCertified && <Badge variant="outline" className="bg-cyan-50">B Corp Certified</Badge>}
                      {(company as any).isLivingWageEmployer && <Badge variant="outline" className="bg-lime-50">Living Wage Employer</Badge>}
                    </div>
                  </div>
                )}

                {/* Image Gallery Section - Moved below Connect section */}
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-3">Image Gallery</h3>
                  <ImageGallery companyId={company.id} isPublic={true} />
                </div>
              </CardContent>
            </Card>
            
            <div className="flex items-center justify-center gap-2 text-muted-foreground text-sm">
              <FileCheck className="h-4 w-4" />
              <span>Verified organization profile</span>
            </div>
          </div>
          
          {/* Side content - Supplier Request Form and Compliance Status */}
          <div className="w-full md:w-64 lg:w-80">
            <Card className="mb-6">
              <CardContent className="pt-6">
                <ConnectionForm companyId={company.uniqueId} />
              </CardContent>
            </Card>
            
            {/* Compliance Status component */}
            <ComplianceStatus companyUniqueId={company.uniqueId} />
          </div>
        </div>
      </div>
    </div>
  );
}