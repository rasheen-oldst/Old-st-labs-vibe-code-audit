import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Bell, Search, X, LogOut, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { useOrganizations } from "@/hooks/use-organizations";
import { useAlerts } from "@/hooks/use-alerts";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import OrganizationSwitcher from "@/components/organization-switcher";

// Map paths to titles
const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/company": "Organisation Profile",
  "/documents": "Documents",
  "/vendors": "Vendors",
  "/supply-chain": "Supply Chain",
  "/reports": "Reports",
};

export default function Header({ onMenuToggle }: { onMenuToggle: () => void }) {
  const [location] = useLocation();
  const [pageTitle, setPageTitle] = useState("Dashboard");
  const { user, logoutMutation } = useAuth();
  const { currentOrgId } = useOrganizations();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ type: string; title: string; link: string }[]>([]);
  
  // Use the alerts hook to get total alerts
  const { alertInsurances, alertCertifications, alertContracts, totalAlerts } = useAlerts();
  
  // Fetch company data for current organization with no stale time to ensure we have fresh data after logo updates
  const { data: companyData, isLoading: isCompanyLoading } = useQuery({
    queryKey: ["/api/companies", currentOrgId],
    queryFn: async () => {
      if (!currentOrgId) return null;
      const response = await fetch(`/api/companies/${currentOrgId}`);
      if (!response.ok) {
        console.error('Failed to fetch company data:', response.statusText);
        return null;
      }
      const data = await response.json();
      console.log('Company data fetched:', data);
      return data;
    },
    enabled: !!currentOrgId,
    staleTime: 5 * 60 * 1000, // 5 minutes - prevent frequent refetches that cause page remounts
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // Update page title based on current location
  useEffect(() => {
    setPageTitle(pageTitles[location] || "Dashboard");
  }, [location]);

  // Mock search function - in a real app, this would query the backend
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.trim() === "") {
      setSearchResults([]);
      return;
    }

    // Demo search results
    const mockResults = [
      { type: "Document", title: "Health & Safety Certificate", link: "/documents/1" },
      { type: "Insurance", title: "Public Liability Insurance", link: "/company?tab=insurance" },
      { type: "Vendor", title: "ABC Contractors Ltd", link: "/vendors/1" },
    ].filter(item => 
      item.title.toLowerCase().includes(query.toLowerCase()) || 
      item.type.toLowerCase().includes(query.toLowerCase())
    );
    
    setSearchResults(mockResults);
  };

  return (
    <header className="bg-white border-b border-neutral-200 px-4 h-16 flex items-center justify-between fixed top-0 left-0 right-0 z-10">
      <div className="flex items-center">
        <button
          className="mr-4 text-neutral-500 md:hidden"
          onClick={onMenuToggle}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>
        
        <div className="flex items-center space-x-3">
          <div className="h-12 w-12 flex items-center justify-center">
            {currentOrgId && companyData?.logo ? (
              <img 
                src={companyData.logo} 
                alt={companyData?.name || "Organisation logo"} 
                className="object-contain max-h-full max-w-full"
              />
            ) : (
              <div className="flex items-center justify-center h-full w-full bg-primary/10 text-primary font-medium">
                {companyData?.name?.substring(0, 2).toUpperCase() || "OP"}
              </div>
            )}
          </div>
          <h1 className="text-xl font-semibold text-[#1E1E28] hidden sm:flex items-center">
            <span>{companyData?.name || "Organisation"}</span>
            <span className="font-semibold ml-2">Operations Hub</span>
          </h1>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {/* Organization Switcher */}
        <OrganizationSwitcher />

        {/* Search */}
        <Button variant="ghost" size="icon" onClick={() => setIsSearchOpen(true)}>
          <Search className="h-5 w-5 text-neutral-500" />
        </Button>

        {/* Notifications - Shows total alerts from sidebar */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5 text-neutral-500" />
              {totalAlerts > 0 && (
                <Badge className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 p-0 flex items-center justify-center">
                  <span className="text-[10px]">{totalAlerts}</span>
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Alerts</span>
              {totalAlerts > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {totalAlerts}
                </Badge>
              )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            
            {/* Insurance alerts */}
            {alertInsurances.length > 0 && (
              <>
                {alertInsurances.map((insurance, idx) => (
                  <DropdownMenuItem key={`ins-${idx}`} className="py-3 px-4 cursor-pointer">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-sm">{insurance.type} Insurance</p>
                        <p className="text-xs text-neutral-500 mt-1">
                          Status: <span className="font-medium text-amber-500 capitalize">{insurance.status}</span> - 
                          Expires: {new Date(insurance.expiryDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </>
            )}
            
            {/* Certification alerts */}
            {alertCertifications.length > 0 && (
              <>
                {alertCertifications.map((cert, idx) => (
                  <DropdownMenuItem key={`cert-${idx}`} className="py-3 px-4 cursor-pointer">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-sm">{cert.type}</p>
                        <p className="text-xs text-neutral-500 mt-1">
                          Status: <span className="font-medium text-amber-500 capitalize">{cert.status}</span> - 
                          Expires: {new Date(cert.expiryDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </>
            )}
            
            {/* Contract alerts */}
            {alertContracts.length > 0 && (
              <>
                {alertContracts.map((contract, idx) => (
                  <DropdownMenuItem key={`con-${idx}`} className="py-3 px-4 cursor-pointer">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-sm">{contract.name || 'Contract'}</p>
                        <p className="text-xs text-neutral-500 mt-1">
                          Expires: {new Date(contract.expiryDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuItem>
                ))}
              </>
            )}
            
            {/* No alerts message */}
            {totalAlerts === 0 && (
              <div className="py-4 px-4 text-center text-sm text-neutral-500">
                No alerts at this time
              </div>
            )}
            
            {totalAlerts > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  className="py-2 text-center text-primary font-medium"
                  onClick={() => window.location.href = '/'}
                >
                  View all alerts
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Logout Button */}
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => {
            logoutMutation.mutate();
            // Redirect will happen automatically via the ProtectedRoute
          }}
          title="Logout"
        >
          <LogOut className="h-5 w-5 text-neutral-500" />
        </Button>
      </div>

      {/* Search Dialog */}
      <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
        <DialogContent className="sm:max-w-md">
          <div className="flex flex-col space-y-4">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-neutral-500" />
              <Input
                type="text"
                placeholder="Search documents, vendors, insurances..."
                className="flex-1"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                autoFocus
              />
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsSearchOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="max-h-80 overflow-y-auto">
              {searchResults.length > 0 ? (
                <div className="space-y-2">
                  {searchResults.map((result, idx) => (
                    <a 
                      key={idx} 
                      href={result.link} 
                      className="flex items-center p-2 hover:bg-neutral-100 rounded-md transition-colors"
                      onClick={() => setIsSearchOpen(false)}
                    >
                      <div className="flex-1">
                        <p className="font-medium">{result.title}</p>
                        <p className="text-xs text-neutral-500">{result.type}</p>
                      </div>
                    </a>
                  ))}
                </div>
              ) : searchQuery ? (
                <p className="text-center text-neutral-500 py-4">No results found</p>
              ) : (
                <p className="text-center text-neutral-500 py-4">Start typing to search</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
