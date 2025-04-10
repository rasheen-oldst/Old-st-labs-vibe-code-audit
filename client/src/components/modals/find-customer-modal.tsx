import { useState } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { X, Search, Building2, MapPin, Briefcase, Link2, ExternalLink, Loader2 } from "lucide-react";
import { Building } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

// Define the company search result type
interface CompanySearchResult {
  id: number;
  uniqueId: string;
  name: string;
  organizationType?: string;
  city?: string;
  country?: string;
  industry?: string;
  logo?: string;
}

interface FindCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function FindCustomerModal({ isOpen, onClose }: FindCustomerModalProps) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [selectedCompany, setSelectedCompany] = useState<CompanySearchResult | null>(null);
  const [requestMessage, setRequestMessage] = useState("");
  const [showRequestForm, setShowRequestForm] = useState(false);
  
  // Handle search input change with debounce
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    
    // Debounce search to avoid too many API calls
    clearTimeout(Number(localStorage.getItem("customerSearchTimeout")));
    const timeoutId = setTimeout(() => {
      setDebouncedSearchTerm(value);
    }, 300);
    localStorage.setItem("customerSearchTimeout", timeoutId.toString());
  };
  
  // Search query
  const {
    data: searchResults,
    isLoading,
    isError,
  } = useQuery<CompanySearchResult[]>({
    queryKey: ["/api/public/companies/search", debouncedSearchTerm],
    queryFn: async () => {
      if (!debouncedSearchTerm || debouncedSearchTerm.length < 2) return [];
      const res = await apiRequest("GET", `/api/public/companies/search?query=${encodeURIComponent(debouncedSearchTerm)}`);
      return await res.json();
    },
    enabled: debouncedSearchTerm.length >= 2,
  });
  
  // Create customer connection mutation
  const createConnectionMutation = useMutation({
    mutationFn: async (data: { supplierCompanyId: number, customerCompanyId: number, requestMessage: string }) => {
      const res = await apiRequest("POST", "/api/customer-connections", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-customer"] });
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-supplier"] });
      toast({
        title: "Connection request sent",
        description: "Your request has been sent to the customer organization",
      });
      setSelectedCompany(null);
      setRequestMessage("");
      setShowRequestForm(false);
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to send request",
        description: error.message || "Please try again later",
        variant: "destructive",
      });
    },
  });
  
  // Handle connect button click to show request form
  const handleConnectClick = (company: CompanySearchResult) => {
    setSelectedCompany(company);
    setShowRequestForm(true);
  };
  
  // Handle submission of connection request
  const handleSubmitRequest = async () => {
    if (!selectedCompany) return;
    
    await createConnectionMutation.mutate({
      supplierCompanyId: selectedCompany.id, // User is connecting TO this customer
      customerCompanyId: selectedCompany.id,  // This will be replaced with the user's company ID on the server
      requestMessage: requestMessage,
    });
  };
  
  // Get placeholder image if no logo
  const getPlaceholderInitial = (name: string) => {
    return name.charAt(0).toUpperCase();
  };
  
  // Open company public profile in a new tab
  const openPublicProfile = (uniqueId: string) => {
    window.open(`/companies/${uniqueId}`, '_blank');
  };
  
  // Reset search when modal closes
  const handleCloseModal = () => {
    setSearchTerm("");
    setDebouncedSearchTerm("");
    setSelectedCompany(null);
    setRequestMessage("");
    setShowRequestForm(false);
    onClose();
  };
  
  // Go back to search from request form
  const handleBackToSearch = () => {
    setShowRequestForm(false);
    setSelectedCompany(null);
    setRequestMessage("");
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={handleCloseModal}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-neutral-800">Find Customers</DialogTitle>
          <DialogDescription className="text-neutral-500">
            {showRequestForm 
              ? "Request a connection with this organization" 
              : "Search for organizations to connect with as customers"}
          </DialogDescription>
          <Button
            className="absolute top-3 right-3 h-7 w-7 p-0"
            variant="ghost"
            onClick={handleCloseModal}
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>
        
        {!showRequestForm ? (
          <>
            {/* Search input */}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search by company name, ID, city or country..."
                className="pl-9 pr-4 py-2"
                value={searchTerm}
                onChange={handleSearchChange}
              />
            </div>
            
            {/* Search results */}
            <div className="max-h-[450px] overflow-y-auto">
              {isLoading && debouncedSearchTerm && (
                <>
                  <Skeleton className="h-24 w-full mb-2" />
                  <Skeleton className="h-24 w-full mb-2" />
                  <Skeleton className="h-24 w-full" />
                </>
              )}
              
              {isError && (
                <div className="text-center py-6">
                  <p className="text-red-500 mb-2">An error occurred while searching</p>
                  <Button variant="outline" onClick={() => setDebouncedSearchTerm(searchTerm)}>
                    Retry
                  </Button>
                </div>
              )}
              
              {!isLoading && !isError && debouncedSearchTerm && searchResults && searchResults.length === 0 && (
                <div className="text-center py-6">
                  <Building className="h-12 w-12 mx-auto text-gray-300" />
                  <p className="mt-2 text-gray-500">No companies found matching "{debouncedSearchTerm}"</p>
                </div>
              )}
              
              {!isLoading && searchResults && searchResults.length > 0 && (
                <div className="space-y-3">
                  {searchResults.map((company) => (
                    <Card key={company.uniqueId} className="p-3 hover:shadow-md transition-shadow">
                      <div className="flex items-start">
                        <div className="flex-shrink-0 mr-3">
                          {company.logo ? (
                            <img 
                              src={company.logo} 
                              alt={company.name} 
                              className="h-12 w-12 rounded-md object-cover"
                            />
                          ) : (
                            <div className="h-12 w-12 rounded-md bg-primary text-white flex items-center justify-center font-bold text-lg">
                              {getPlaceholderInitial(company.name)}
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-medium text-neutral-800 truncate">
                                {company.name}
                              </h4>
                              <p className="text-xs text-neutral-500">{company.uniqueId}</p>
                            </div>
                            <div className="flex space-x-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                className="flex items-center gap-1"
                                onClick={() => openPublicProfile(company.uniqueId)}
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>View</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex items-center gap-1"
                                onClick={() => handleConnectClick(company)}
                              >
                                <Link2 className="h-3.5 w-3.5" />
                                <span>Connect</span>
                              </Button>
                            </div>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2 text-xs text-neutral-600">
                            {company.organizationType && (
                              <div className="flex items-center">
                                <Building2 className="h-3.5 w-3.5 mr-1" />
                                <span>{company.organizationType}</span>
                              </div>
                            )}
                            {company.city && company.country && (
                              <div className="flex items-center">
                                <MapPin className="h-3.5 w-3.5 mr-1" />
                                <span>{company.city}, {company.country}</span>
                              </div>
                            )}
                            {company.industry && (
                              <div className="flex items-center">
                                <Briefcase className="h-3.5 w-3.5 mr-1" />
                                <span>{company.industry}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
              
              {!debouncedSearchTerm && (
                <div className="text-center py-8">
                  <Search className="h-12 w-12 mx-auto text-gray-300" />
                  <p className="mt-2 text-gray-500">Enter a search term to find potential customers</p>
                  <p className="text-xs text-gray-400 mt-1">You can search by company name, ID, city or country</p>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Request connection form */
          <div>
            {selectedCompany && (
              <div className="mb-4">
                <div className="flex items-center space-x-3 p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div className="flex-shrink-0">
                    {selectedCompany.logo ? (
                      <img 
                        src={selectedCompany.logo} 
                        alt={selectedCompany.name} 
                        className="h-12 w-12 rounded-md object-cover"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-md bg-primary text-white flex items-center justify-center font-bold text-lg">
                        {getPlaceholderInitial(selectedCompany.name)}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="font-medium text-neutral-800">{selectedCompany.name}</h3>
                    <p className="text-sm text-neutral-500">{selectedCompany.uniqueId}</p>
                    {selectedCompany.city && selectedCompany.country && (
                      <p className="text-xs text-neutral-600 mt-1">
                        <MapPin className="h-3 w-3 inline-block mr-1" />
                        {selectedCompany.city}, {selectedCompany.country}
                      </p>
                    )}
                  </div>
                </div>
                
                <div className="mt-4">
                  <label className="block text-sm font-medium text-neutral-700 mb-1">
                    Connection Request Message
                  </label>
                  <Textarea
                    placeholder="Introduce yourself and explain why you'd like to connect with this organization..."
                    className="resize-none h-24"
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                  />
                  <p className="text-xs text-neutral-500 mt-1">
                    This message will be visible to the organization when they review your connection request.
                  </p>
                </div>
                
                <div className="flex justify-between mt-6">
                  <Button variant="outline" onClick={handleBackToSearch}>
                    Back to Search
                  </Button>
                  <Button 
                    onClick={handleSubmitRequest}
                    disabled={createConnectionMutation.isPending || !requestMessage.trim()}
                  >
                    {createConnectionMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>Send Connection Request</>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}