import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { 
  ExternalLink, 
  Facebook, 
  FileCheck, 
  Instagram, 
  Linkedin, 
  MapPin, 
  Twitter, 
  Building2,
  CheckCircle2
} from "lucide-react";
import { SiTiktok } from "react-icons/si";
import { useState } from "react";
import { ImageGallery } from "@/components/company-profile/image-gallery";
import { ComplianceStatus } from "@/components/company-profile/compliance-status";

const ActionButtons = ({ 
  companyId, 
  isSubmittingSupplier,
  isSubmittingCustomer,
  onSupplierSubmit,
  onCustomerSubmit
}: { 
  companyId: string;
  isSubmittingSupplier: boolean;
  isSubmittingCustomer: boolean;
  onSupplierSubmit: (e: React.MouseEvent) => void;
  onCustomerSubmit: (e: React.MouseEvent) => void;
}) => {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold mb-1 text-[#1E1E28]">Connect as Supplier</h3>
        <p className="text-sm text-[#829BA5] mb-3">
          Submit a connection request to join them as a supplier
        </p>
        <Button 
          disabled={isSubmittingSupplier || isSubmittingCustomer}
          className="w-full h-12 bg-[#00BA5A] hover:bg-[#00A050] text-white font-medium" 
          onClick={onSupplierSubmit}
          data-testid="button-connect-supplier"
        >
          {isSubmittingSupplier ? "Submitting..." : "Connect as Supplier"}
        </Button>
      </div>
      
      <div className="border-t border-[#829BA5]/20 pt-4">
        <h3 className="text-base font-semibold mb-1 text-[#1E1E28]">Connect as Customer</h3>
        <p className="text-sm text-[#829BA5] mb-3">
          Submit a connection request to join them as a customer
        </p>
        <Button 
          disabled={isSubmittingSupplier || isSubmittingCustomer}
          className="w-full h-12 bg-[#00BA5A] hover:bg-[#00A050] text-white font-medium" 
          onClick={onCustomerSubmit}
          data-testid="button-connect-customer"
        >
          {isSubmittingCustomer ? "Submitting..." : "Connect as Customer"}
        </Button>
      </div>
      
      <div className="border-t border-[#829BA5]/20 pt-4">
        <h3 className="text-base font-semibold mb-1 text-[#1E1E28]">Find out more about Buybill</h3>
        <p className="text-sm text-[#829BA5] mb-3">
          Power your business with Buybill
        </p>
        <Button 
          className="w-full h-12 bg-[#A0F9BE] hover:bg-[#8FE8AD] text-[#1E1E28] font-medium rounded-md" 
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
      className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#829BA5]/20 text-[#829BA5] hover:text-[#00BA5A] hover:border-[#00BA5A] transition-colors"
      aria-label={`Visit ${label}`}
    >
      <Icon className="h-4 w-4" />
      <span className="text-sm font-medium">{label}</span>
    </a>
  );
};

export default function PublicProfilePage() {
  const [isSubmittingSupplier, setIsSubmittingSupplier] = useState(false);
  const [isSubmittingCustomer, setIsSubmittingCustomer] = useState(false);
  const [activeTab, setActiveTab] = useState("about");
  const { toast } = useToast();
  
  const path = window.location.pathname;
  const pathSegments = path.split('/');
  const companyId = pathSegments[pathSegments.length - 1] || "";
  
  if (path.startsWith('/public/companies/') && companyId) {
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
  
  const handleSupplierSubmit = async (e: React.MouseEvent) => {
    e.preventDefault();
    
    try {
      setIsSubmittingSupplier(true);
      const customerUniqueId = await getCurrentUserCompany();
      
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
  
  const handleCustomerSubmit = async (e: React.MouseEvent) => {
    e.preventDefault();
    
    try {
      setIsSubmittingCustomer(true);
      const supplierUniqueId = await getCurrentUserCompany();
      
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
  
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FAFAFA]">
        <div className="animate-spin h-12 w-12 border-4 border-[#00BA5A] border-t-transparent rounded-full"></div>
      </div>
    );
  }
  
  if (error || !company) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FAFAFA]">
        <Card className="w-full max-w-2xl mx-4">
          <CardHeader>
            <CardTitle className="text-2xl text-[#1E1E28]">Organization Not Found</CardTitle>
            <CardDescription className="text-[#829BA5]">
              The organization profile you're looking for doesn't exist or is no longer available.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }
  
  const hasESGCriteria = (
    (company as any).isCarbonNeutral || 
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
    (company as any).isLivingWageEmployer
  );
  
  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#1E1E28] to-[#2a2a3a] text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-start gap-6">
            {company.logo && (
              <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 border-white/10 bg-white p-2">
                <img 
                  src={company.logo} 
                  alt={`${company.name} logo`} 
                  className="h-full w-full object-contain"
                  loading="eager"
                />
              </div>
            )}
            <div className="flex-1">
              <h1 className="text-3xl md:text-4xl font-semibold mb-2 text-white">
                {company.name}
              </h1>
              {company.industry && (
                <p className="text-lg text-[#829BA5] mb-4">
                  {company.industry}
                </p>
              )}
              {company.organizationType && (
                <div className="flex items-center gap-2 text-sm text-white/80">
                  <Building2 className="h-4 w-4" />
                  <span>{company.organizationType}</span>
                  {company.companyNumber && (
                    <span className="text-white/60">• Company No: {company.companyNumber}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      
      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Tabbed Content (2/3) */}
          <div className="lg:col-span-2">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3 h-12 bg-white border border-[#829BA5]/20 p-1 rounded-lg">
                <TabsTrigger 
                  value="about"
                  className="data-[state=active]:bg-[#00BA5A] data-[state=active]:text-white font-medium rounded-md transition-all"
                  data-testid="tab-about"
                >
                  About
                </TabsTrigger>
                <TabsTrigger 
                  value="compliance"
                  className="data-[state=active]:bg-[#00BA5A] data-[state=active]:text-white font-medium rounded-md transition-all"
                  data-testid="tab-compliance"
                >
                  Compliance
                </TabsTrigger>
                <TabsTrigger 
                  value="gallery"
                  className="data-[state=active]:bg-[#00BA5A] data-[state=active]:text-white font-medium rounded-md transition-all"
                  data-testid="tab-gallery"
                >
                  Gallery
                </TabsTrigger>
              </TabsList>
              
              {/* About Tab */}
              <TabsContent value="about" className="mt-6">
                <Card className="border-[#829BA5]/20">
                  <CardContent className="p-8 space-y-8">
                    {company.description && (
                      <div>
                        <h2 className="text-xl font-semibold mb-3 text-[#1E1E28]">About Us</h2>
                        <p className="text-base text-[#1E1E28]/80 leading-relaxed">
                          {company.description}
                        </p>
                      </div>
                    )}
                    
                    {(company.address || company.city || company.state || company.country) && (
                      <div className="border-t border-[#829BA5]/20 pt-6">
                        <h3 className="text-lg font-semibold mb-3 text-[#1E1E28] flex items-center gap-2">
                          <MapPin className="h-5 w-5 text-[#00BA5A]" />
                          Location
                        </h3>
                        <address className="not-italic text-base text-[#1E1E28]/80 leading-relaxed">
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
                    
                    {company.website && (
                      <div className="border-t border-[#829BA5]/20 pt-6">
                        <h3 className="text-lg font-semibold mb-3 text-[#1E1E28]">Website</h3>
                        <a 
                          href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 text-[#00BA5A] hover:text-[#00A050] font-medium transition-colors"
                        >
                          <ExternalLink className="h-4 w-4" />
                          {company.website.replace(/^https?:\/\//, '')}
                        </a>
                      </div>
                    )}
                    
                    {Array.isArray(company.sicCodes) && company.sicCodes.length > 0 && (
                      <div className="border-t border-[#829BA5]/20 pt-6">
                        <h3 className="text-lg font-semibold mb-3 text-[#1E1E28]">SIC Codes</h3>
                        <ul className="space-y-2">
                          {company.sicCodes.map((code: string, index: number) => (
                            <li key={index} className="flex items-start gap-2 text-base text-[#1E1E28]/80">
                              <CheckCircle2 className="h-5 w-5 text-[#00BA5A] flex-shrink-0 mt-0.5" />
                              <span>{code}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    {(company.linkedin || company.facebook || company.instagram || company.twitter || company.tiktok) && (
                      <div className="border-t border-[#829BA5]/20 pt-6">
                        <h3 className="text-lg font-semibold mb-3 text-[#1E1E28]">Connect</h3>
                        <div className="flex flex-wrap gap-3">
                          <SocialMediaLink url={company.linkedin} icon={Linkedin} label="LinkedIn" />
                          <SocialMediaLink url={company.facebook} icon={Facebook} label="Facebook" />
                          <SocialMediaLink url={company.instagram} icon={Instagram} label="Instagram" />
                          <SocialMediaLink url={company.twitter} icon={Twitter} label="Twitter" />
                          <SocialMediaLink url={company.tiktok} icon={SiTiktok} label="TikTok" />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              {/* Compliance Tab */}
              <TabsContent value="compliance" className="mt-6">
                {activeTab === "compliance" && (
                  <div className="bg-white rounded-lg border border-[#829BA5]/20">
                    <ComplianceStatus companyUniqueId={company.uniqueId} />
                  </div>
                )}
              </TabsContent>
              
              {/* Gallery Tab */}
              <TabsContent value="gallery" className="mt-6">
                {activeTab === "gallery" && (
                  <Card className="border-[#829BA5]/20">
                    <CardContent className="p-8">
                      <h2 className="text-xl font-semibold mb-6 text-[#1E1E28]">Image Gallery</h2>
                      <ImageGallery companyId={company.id} isPublic={true} />
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </div>
          
          {/* Right Column - Sticky Sidebar (1/3) */}
          <div className="lg:col-span-1">
            <div className="sticky top-6 space-y-6">
              <Card className="border-[#829BA5]/20">
                <CardContent className="p-6">
                  <ActionButtons 
                    companyId={company.uniqueId}
                    isSubmittingSupplier={isSubmittingSupplier}
                    isSubmittingCustomer={isSubmittingCustomer}
                    onSupplierSubmit={handleSupplierSubmit}
                    onCustomerSubmit={handleCustomerSubmit}
                  />
                </CardContent>
              </Card>
              
              <Card className="border-[#829BA5]/20">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold flex items-center gap-2 text-[#1E1E28]">
                    <FileCheck className="h-5 w-5 text-[#00BA5A]" />
                    Verified Profile
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-[#829BA5]">
                    This is an official verified organization profile on Buybill
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
      
      {/* Trust Badges Strip */}
      {hasESGCriteria && (
        <section className="bg-white border-t border-[#829BA5]/20 py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <h2 className="text-2xl font-semibold mb-6 text-[#1E1E28]">ESG Commitments</h2>
            <div className="flex flex-wrap gap-3">
              {(company as any).isCarbonNeutral && (
                <Badge variant="outline" className="px-4 py-2 bg-[#A0F9BE]/20 text-[#00BA5A] border-[#00BA5A]/30 text-sm font-medium">
                  Carbon Neutral
                </Badge>
              )}
              {(company as any).isFemaleOwned && (
                <Badge variant="outline" className="px-4 py-2 bg-purple-50 text-purple-700 border-purple-200 text-sm font-medium">
                  Female Owned
                </Badge>
              )}
              {(company as any).isLGBTOwned && (
                <Badge variant="outline" className="px-4 py-2 bg-pink-50 text-pink-700 border-pink-200 text-sm font-medium">
                  LGBT Owned
                </Badge>
              )}
              {(company as any).isVeteranBusiness && (
                <Badge variant="outline" className="px-4 py-2 bg-blue-50 text-blue-700 border-blue-200 text-sm font-medium">
                  Veteran Business
                </Badge>
              )}
              {(company as any).isSmallBusiness && (
                <Badge variant="outline" className="px-4 py-2 bg-yellow-50 text-yellow-700 border-yellow-200 text-sm font-medium">
                  Small Business
                </Badge>
              )}
              {(company as any).isMinorityOwned && (
                <Badge variant="outline" className="px-4 py-2 bg-orange-50 text-orange-700 border-orange-200 text-sm font-medium">
                  Minority Owned
                </Badge>
              )}
              {(company as any).isDisabilityOwned && (
                <Badge variant="outline" className="px-4 py-2 bg-amber-50 text-amber-700 border-amber-200 text-sm font-medium">
                  Disability Owned
                </Badge>
              )}
              {(company as any).isDbsChecked && (
                <Badge variant="outline" className="px-4 py-2 bg-gray-50 text-gray-700 border-gray-200 text-sm font-medium">
                  DBS Checked
                </Badge>
              )}
              {(company as any).isIso14001 && (
                <Badge variant="outline" className="px-4 py-2 bg-teal-50 text-teal-700 border-teal-200 text-sm font-medium">
                  ISO 14001
                </Badge>
              )}
              {(company as any).isSocialValueBusiness && (
                <Badge variant="outline" className="px-4 py-2 bg-indigo-50 text-indigo-700 border-indigo-200 text-sm font-medium">
                  Social Value
                </Badge>
              )}
              {(company as any).isBCorpCertified && (
                <Badge variant="outline" className="px-4 py-2 bg-cyan-50 text-cyan-700 border-cyan-200 text-sm font-medium">
                  B Corp Certified
                </Badge>
              )}
              {(company as any).isLivingWageEmployer && (
                <Badge variant="outline" className="px-4 py-2 bg-lime-50 text-lime-700 border-lime-200 text-sm font-medium">
                  Living Wage Employer
                </Badge>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
