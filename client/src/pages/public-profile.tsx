import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Facebook, FileCheck, Instagram, Linkedin, MessageSquare, Twitter } from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { useState } from "react";
import { ImageGallery } from "@/components/company-profile/image-gallery";
import { ComplianceStatus } from "@/components/company-profile/compliance-status";

// Form for supplier request
const SupplierRequestForm = ({ companyId }: { companyId: string }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !email) {
      toast({
        title: "Missing information",
        description: "Please provide your name and email",
        variant: "destructive"
      });
      return;
    }
    
    try {
      setIsSubmitting(true);
      
      // Get current user's company ID (if authenticated)
      let customerUniqueId = "";
      try {
        const userResponse = await apiRequest("GET", "/api/user");
        if (userResponse.ok) {
          const userData = await userResponse.json();
          if (userData.companyId) {
            const companyResponse = await apiRequest("GET", `/api/companies/${userData.companyId}`);
            if (companyResponse.ok) {
              const companyData = await companyResponse.json();
              customerUniqueId = companyData.uniqueId;
            }
          }
        }
      } catch (error) {
        // If not authenticated or no company found, continue with empty customerUniqueId
        console.error("Error fetching user company:", error);
      }
      
      // Submit the supplier request
      const response = await apiRequest("POST", "/api/public/supplier-requests", {
        supplierUniqueId: companyId,
        customerUniqueId: customerUniqueId,
        contactName: name,
        contactEmail: email
      });
      
      if (response.ok) {
        toast({
          title: "Request submitted",
          description: "Your supplier connection request has been submitted successfully"
        });
        setName("");
        setEmail("");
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
      setIsSubmitting(false);
    }
  };
  
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-lg font-medium">Become a supplier</h3>
      <p className="text-sm text-muted-foreground">Submit your information to connect with this organization</p>
      
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Your Name
        </label>
        <input
          type="text"
          id="name"
          className="w-full rounded-md border border-border p-2"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Your Email
        </label>
        <input
          type="email"
          id="email"
          className="w-full rounded-md border border-border p-2"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Submitting..." : "Request Connection"}
      </Button>
    </form>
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
                <SupplierRequestForm companyId={company.uniqueId} />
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