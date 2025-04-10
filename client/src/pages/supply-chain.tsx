import { useQuery } from "@tanstack/react-query";
import { Vendor } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Building2, Route, Plus, ArrowRight, AlertTriangle, AlertCircle, Users, Network, CheckCircle, XCircle, Clock, MoreVertical, ExternalLink } from "lucide-react";
import { useState } from "react";
import InviteVendorModal from "@/components/modals/invite-vendor-modal";
import FindCustomerModal from "@/components/modals/find-customer-modal";
import { ConnectedCustomersList } from "@/components/customers/connected-customers-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Helper function to render compliance status indicators
const getStatusIndicator = (status: string | boolean | null | undefined) => {
  if (status === 'current' || status === true) {
    // Green for current/valid
    return <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-green-500"></span>;
  } else if (status === 'renewal_due') {
    // Amber for renewal due
    return <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-amber-500"></span>;
  } else if (status === 'expired' || status === false) {
    // Red for expired
    return <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-red-500"></span>;
  } else {
    // Grey for unknown or missing
    return <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-gray-300"></span>;
  }
};
import { cn } from "@/lib/utils";
import { addMonths, isAfter, isBefore, parseISO } from "date-fns";

export default function SupplyChain() {
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isFindCustomerModalOpen, setIsFindCustomerModalOpen] = useState(false);
  
  // Fetch vendors for supply chain visualization
  const { data: vendors, isLoading } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });
  
  // Get only approved vendors
  const approvedVendors = vendors?.filter(vendor => vendor.status === "approved") || [];
  
  // Group vendors by type
  const vendorsByType = approvedVendors.reduce((acc, vendor) => {
    const type = vendor.type;
    if (!acc[type]) {
      acc[type] = [];
    }
    acc[type].push(vendor);
    return acc;
  }, {} as Record<string, Vendor[]>);
  
  const vendorTypes = Object.keys(vendorsByType);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Supply Chain</h2>
        <p className="text-neutral-500">Visualize and manage your supply chain connections</p>
      </div>
      
      {/* Quick stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-sm text-neutral-500 mb-1">Total Suppliers</p>
              <h3 className="text-2xl font-semibold text-neutral-800">
                {isLoading ? <Skeleton className="h-8 w-16" /> : approvedVendors.length}
              </h3>
            </div>
            <div className="h-10 w-10 bg-primary bg-opacity-10 rounded-full flex items-center justify-center">
              <Route className="h-5 w-5 text-primary" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-sm text-neutral-500 mb-1">Supplier Types</p>
              <h3 className="text-2xl font-semibold text-neutral-800">
                {isLoading ? <Skeleton className="h-8 w-16" /> : vendorTypes.length}
              </h3>
            </div>
            <div className="h-10 w-10 bg-blue-500 bg-opacity-10 rounded-full flex items-center justify-center">
              <Building2 className="h-5 w-5 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-sm text-neutral-500 mb-1">Network Reach</p>
              <h3 className="text-2xl font-semibold text-neutral-800">
                {isLoading ? <Skeleton className="h-8 w-16" /> : "Regional"}
              </h3>
            </div>
            <div className="h-10 w-10 bg-green-500 bg-opacity-10 rounded-full flex items-center justify-center">
              <Network className="h-5 w-5 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Tabs for Supply Chain and Customers */}
      <Tabs defaultValue="suppliers" className="mb-6">
        <TabsList className="mb-4">
          <TabsTrigger value="suppliers" className="flex items-center gap-2">
            <Route className="h-4 w-4" />
            <span>Suppliers</span>
          </TabsTrigger>
          <TabsTrigger value="customers" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>Customers</span>
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="suppliers">
          {/* Supply Chain Visualization */}
          <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Supply Chain Map</CardTitle>
              <Button onClick={() => setIsInviteModalOpen(true)} variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                Add Supplier
              </Button>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="h-96">
                  <Skeleton className="h-full w-full" />
                </div>
              ) : approvedVendors.length === 0 ? (
                <div className="text-center py-12">
                  <AlertCircle className="h-12 w-12 mx-auto text-neutral-300" />
                  <h3 className="mt-4 text-lg font-medium text-neutral-700">No connections found</h3>
                  <p className="mt-1 text-neutral-500">Add approved suppliers to visualize your supply chain</p>
                  <Button
                    onClick={() => setIsInviteModalOpen(true)}
                    className="mt-4"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Supplier
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-max">
                    <div className="relative p-8">
                      {/* Your company node */}
                      <div className="flex justify-center mb-12">
                        <div className="bg-primary text-white px-6 py-4 rounded-lg shadow-md inline-flex items-center">
                          <Building2 className="h-5 w-5 mr-2" />
                          <span className="font-semibold">Your Company</span>
                        </div>
                      </div>
                      
                      {/* Connectors */}
                      <div className="flex justify-center mb-8">
                        <div className="grid grid-cols-5 gap-8">
                          {vendorTypes.map((type, index) => (
                            <div key={type} className="flex flex-col items-center">
                              <div className="h-16 border-l border-dashed border-neutral-300"></div>
                              <ArrowRight className="h-4 w-4 text-neutral-400 mb-2" />
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      {/* Vendor types */}
                      <div className="grid grid-cols-5 gap-8 mb-8">
                        {vendorTypes.map((type, index) => (
                          <div key={type} className="flex flex-col items-center">
                            <div className="bg-blue-100 text-blue-800 px-4 py-2 rounded-lg shadow-sm mb-4">
                              {type.charAt(0).toUpperCase() + type.slice(1)}s
                              <Badge className="ml-2 bg-white text-blue-800">{vendorsByType[type].length}</Badge>
                            </div>
                            <div className="h-8 border-l border-dashed border-neutral-300"></div>
                          </div>
                        ))}
                      </div>
                      
                      {/* Vendor grids */}
                      <div className="grid grid-cols-5 gap-8">
                        {vendorTypes.map((type) => (
                          <div key={type} className="flex flex-col items-center">
                            <div className="space-y-3 w-full">
                              {vendorsByType[type].map((vendor) => (
                                <div key={vendor.id} className="bg-white border border-neutral-200 p-3 rounded-md shadow-sm text-sm hover:shadow-md transition-shadow">
                                  <p className="font-medium text-neutral-800">{vendor.name}</p>
                                  <p className="text-neutral-500 text-xs mt-1">{vendor.contactName}</p>
                                </div>
                              ))}
                              {vendorsByType[type].length === 0 && (
                                <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-md text-sm flex items-center">
                                  <AlertTriangle className="h-4 w-4 text-yellow-500 mr-2" />
                                  <span className="text-yellow-700">No suppliers</span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* Approved Suppliers List */}
          <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Approved Suppliers List</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : approvedVendors.length === 0 ? (
                <div className="text-center py-8 border border-dashed rounded-lg">
                  <AlertCircle className="h-12 w-12 mx-auto text-neutral-300" />
                  <h3 className="mt-4 text-lg font-medium text-neutral-700">No approved suppliers found</h3>
                  <p className="mt-1 text-neutral-500">Add and approve suppliers to see them here</p>
                  <Button
                    onClick={() => setIsInviteModalOpen(true)}
                    className="mt-4"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Supplier
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-neutral-200">
                        <th className="text-left px-4 py-3 font-medium">Supplier Organization</th>
                        <th className="text-center px-4 py-3 font-medium">ISO 9001</th>
                        <th className="text-center px-4 py-3 font-medium">ISO 14001</th>
                        <th className="text-center px-4 py-3 font-medium">Carbon Neutral</th>
                        <th className="text-center px-4 py-3 font-medium">Professional Indemnity</th>
                        <th className="text-center px-4 py-3 font-medium">Privacy Policy</th>
                        <th className="text-center px-4 py-3 font-medium">Supply Chain Policy</th>
                        <th className="text-right px-4 py-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvedVendors.map((vendor) => (
                        <tr key={vendor.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                          <td className="px-4 py-3">
                            <div className="font-medium">{vendor.name}</div>
                            <div className="text-xs text-neutral-500">{vendor.type}</div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              {getStatusIndicator(vendor.iso9001Status)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              {getStatusIndicator(vendor.iso14001Status)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              {getStatusIndicator(vendor.isCarbonNeutral)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              {getStatusIndicator(vendor.piInsuranceStatus)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              {getStatusIndicator(vendor.hasPrivacyPolicy)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex justify-center">
                              {getStatusIndicator(vendor.hasSupplyChainPolicy)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="customers">
          {/* Connected Customers List */}
          <ConnectedCustomersList />
        </TabsContent>
      </Tabs>
      
      {/* Modals */}
      <InviteVendorModal 
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
      />
      
      <FindCustomerModal
        isOpen={isFindCustomerModalOpen}
        onClose={() => setIsFindCustomerModalOpen(false)}
      />
    </div>
  );
}
