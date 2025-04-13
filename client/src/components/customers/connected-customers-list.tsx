import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Building2, MoreVertical, ExternalLink, Eye, UserX, Clock, CheckCircle, XCircle, History, Info, Loader2 } from "lucide-react";
import FindCustomerModal from "@/components/modals/find-customer-modal";
import { formatDistanceToNow, format } from "date-fns";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Certification, Insurance } from "@shared/schema";

// Type for customer connection
interface CustomerConnection {
  id: number;
  supplierCompanyId: number;
  customerCompanyId: number;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  updatedAt: string;
  notes: string | null;
  requestMessage: string | null;
  supplierCompany?: {
    id: number;
    name: string;
    uniqueId: string;
  };
  customerCompany?: {
    id: number;
    name: string;
    uniqueId: string;
  };
  requestedBy: number;
  processedBy: number | null;
  processedAt: string | null;
}

export function ConnectedCustomersList() {
  const { toast } = useToast();
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);
  const [selectedConnection, setSelectedConnection] = useState<CustomerConnection | null>(null);

  // Fetch connections where the user's company is the supplier
  const { 
    data: asSupplierConnections = [], 
    isLoading: isLoadingAsSupplier 
  } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-supplier"],
  });

  // Fetch connections where the user's company is the customer
  const { 
    data: asCustomerConnections = [], 
    isLoading: isLoadingAsCustomer 
  } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-customer"],
  });

  // Mutation to update connection status (approve/reject)
  const updateConnectionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "approved" | "rejected" }) => {
      const response = await apiRequest("PUT", `/api/customer-connections/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-supplier"] });
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-customer"] });
      toast({
        title: "Connection updated",
        description: "The connection has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update connection. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Mutation to delete connection
  const deleteConnectionMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/customer-connections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-supplier"] });
      queryClient.invalidateQueries({ queryKey: ["/api/customer-connections/as-customer"] });
      setIsRemoveDialogOpen(false);
      toast({
        title: "Connection removed",
        description: "The connection has been removed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove connection. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Handle connection approval
  const handleApprove = (connection: CustomerConnection) => {
    updateConnectionMutation.mutate({ id: connection.id, status: "approved" });
  };

  // Handle connection rejection
  const handleReject = (connection: CustomerConnection) => {
    updateConnectionMutation.mutate({ id: connection.id, status: "rejected" });
  };

  const handleOpenRemoveDialog = (connection: CustomerConnection) => {
    setSelectedConnection(connection);
    setIsRemoveDialogOpen(true);
  };

  // Remove connection after confirmation
  const handleRemoveConnection = () => {
    if (selectedConnection) {
      deleteConnectionMutation.mutate(selectedConnection.id);
    }
  };

  // Get badge variant based on status
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-100 text-green-800 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Approved</Badge>;
      case "rejected":
        return <Badge variant="destructive" className="flex items-center gap-1"><XCircle className="w-3 h-3" /> Rejected</Badge>;
      case "pending":
        return <Badge variant="outline" className="flex items-center gap-1"><Clock className="w-3 h-3" /> Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Format date for display
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    return formatDistanceToNow(new Date(dateString), { addSuffix: true });
  };

  // Determine if connection can be approved/rejected
  const canProcessConnection = (connection: CustomerConnection) => {
    return connection.status === "pending";
  };

  // Fetch certifications data for compliance status
  const { data: certifications = [], isLoading: certificationsLoading } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
  });

  // Fetch insurance data for compliance status
  const { data: insurances = [], isLoading: insurancesLoading } = useQuery<Insurance[]>({
    queryKey: ["/api/insurances"],
  });

  // Type for customer compliance data
  interface CustomerComplianceData {
    id: number;
    name: string;
    uniqueId: string;
    iso9001: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
    iso14001: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
    carbonNeutral: { status: 'green' | 'grey'; tooltip: string; };
    publicLiability: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
    professionalIndemnity: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
    privacyPolicy: { status: 'green' | 'grey'; tooltip: string; };
    supplyChainPolicy: { status: 'green' | 'grey'; tooltip: string; };
  }

  // State for customer compliance data
  const [customerComplianceData, setCustomerComplianceData] = useState<CustomerComplianceData[]>([]);

  // Calculate days until expiry
  const getDaysUntilExpiry = (expiryDate: Date | null) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    const differenceInTime = expiry.getTime() - today.getTime();
    return Math.ceil(differenceInTime / (1000 * 3600 * 24));
  };
  
  // Helper function to determine certification compliance status
  const getComplianceStatus = (certification: any) => {
    if (!certification) {
      return { status: 'grey' as const, tooltip: 'Not available' };
    }
    
    if (!certification.expiryDate) {
      return { status: 'grey' as const, tooltip: 'No expiry date available' };
    }
    
    const daysUntilExpiry = getDaysUntilExpiry(new Date(certification.expiryDate));
    
    if (daysUntilExpiry === null) {
      return { status: 'grey' as const, tooltip: 'Invalid expiry date' };
    }
    
    if (daysUntilExpiry < 0) {
      return { 
        status: 'red' as const, 
        tooltip: `Expired ${Math.abs(daysUntilExpiry)} days ago` 
      };
    }
    
    if (daysUntilExpiry <= 90) {
      return { 
        status: 'amber' as const, 
        tooltip: `Expiring soon (${daysUntilExpiry} days remaining)` 
      };
    }
    
    return { 
      status: 'green' as const, 
      tooltip: `Valid (expires in ${daysUntilExpiry} days)` 
    };
  };
  
  // Helper function to determine insurance compliance status
  const getInsuranceStatus = (insurance: any) => {
    if (!insurance) {
      return { status: 'grey' as const, tooltip: 'Not available' };
    }
    
    if (!insurance.expiryDate) {
      return { status: 'grey' as const, tooltip: 'No expiry date available' };
    }
    
    const daysUntilExpiry = getDaysUntilExpiry(new Date(insurance.expiryDate));
    
    if (daysUntilExpiry === null) {
      return { status: 'grey' as const, tooltip: 'Invalid expiry date' };
    }
    
    if (daysUntilExpiry < 0) {
      return { 
        status: 'red' as const, 
        tooltip: `Expired ${Math.abs(daysUntilExpiry)} days ago` 
      };
    }
    
    if (daysUntilExpiry <= 30) {
      return { 
        status: 'amber' as const, 
        tooltip: `Expiring soon (${daysUntilExpiry} days remaining)` 
      };
    }
    
    return { 
      status: 'green' as const, 
      tooltip: `Valid (expires in ${daysUntilExpiry} days)` 
    };
  };

  // Render status indicator for compliance table
  const renderStatusIndicator = (status: 'green' | 'amber' | 'red' | 'grey', tooltip: string) => {
    const bgColor = 
      status === 'green' ? 'bg-green-500' :
      status === 'amber' ? 'bg-amber-400' :
      status === 'red' ? 'bg-red-500' :
      'bg-gray-300';
    
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex justify-center">
              <div className={`h-3 w-3 rounded-full ${bgColor}`}></div>
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            <p className="max-w-xs text-xs">{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  // Effect to fetch compliance data for connected customers
  useEffect(() => {
    if (isLoadingAsSupplier || isLoadingAsCustomer || certificationsLoading || insurancesLoading) {
      return;
    }
    
    // Create a function to fetch the compliance data
    const fetchComplianceData = async () => {
      try {
        // Map to store compliance data for each company
        const complianceDataMap = new Map<number, CustomerComplianceData>();
        
        // Process customer connections (where we are the customer)
        if (!isLoadingAsCustomer && asCustomerConnections.length > 0) {
          // For each connection, get the supplier ID
          for (const connection of asCustomerConnections) {
            if (connection.status === "approved") {
              const companyId = connection.supplierCompanyId;
              
              // Get company details from connection
              const companyToShow = connection.supplierCompany;
            
              // Initialize company in the map if it doesn't exist
              if (!complianceDataMap.has(companyId) && companyToShow) {
                try {
                  console.log(`Fetching company details for ${companyToShow.uniqueId}`);
                  // First fetch company details to get the numeric ID
                  const companyResponse = await fetch(`/api/public/companies/${companyToShow.uniqueId}`);
                  
                  if (companyResponse.ok) {
                    const companyDetails = await companyResponse.json();
                    console.log(`Got company details for ${companyToShow.uniqueId}, numeric ID: ${companyDetails.id}`);
                    
                    // Then use the numeric ID to fetch compliance data
                    const response = await fetch(`/api/public/companies/${companyDetails.id}/compliance`);
                    
                    if (response.ok) {
                      const complianceData = await response.json();
                      console.log(`Got compliance data for ${companyToShow.name}:`, complianceData);
                      
                      // Process certifications (ISO)
                      const iso9001Cert = complianceData.certifications.find(
                        (c: { type: string }) => c.type.toLowerCase().includes('iso') && c.type.includes('9001')
                      );
                      const iso14001Cert = complianceData.certifications.find(
                        (c: { type: string }) => c.type.toLowerCase().includes('iso') && c.type.includes('14001')
                      );
                      
                      // Process insurance data
                      const publicLiabilityIns = complianceData.insurances.find(
                        (i: { type: string }) => i.type.toLowerCase().includes('public liability')
                      );
                      const professionalIndemnityIns = complianceData.insurances.find(
                        (i: { type: string }) => i.type.toLowerCase().includes('professional') && i.type.toLowerCase().includes('indemnity')
                      );
                      
                      // Process ESG and policies data
                      const isCarbonNeutral = complianceData.carbonNeutral || false;
                      const policies = complianceData.businessDocuments || [];
                      const hasPrivacyPolicy = policies.some(
                        (p: { type: string; isPublished: boolean }) => p.type.toLowerCase().includes('privacy') && p.isPublished
                      );
                      const hasSupplyChainPolicy = policies.some(
                        (p: { type: string; isPublished: boolean }) => p.type.toLowerCase().includes('supply chain') && p.isPublished
                      );
                      
                      // Add company to compliance data map with actual compliance data
                      complianceDataMap.set(companyId, {
                        id: companyId,
                        name: companyToShow.name,
                        uniqueId: companyToShow.uniqueId,
                        iso9001: getComplianceStatus(iso9001Cert),
                        iso14001: getComplianceStatus(iso14001Cert),
                        carbonNeutral: isCarbonNeutral 
                          ? { status: 'green', tooltip: 'Carbon Neutral' }
                          : { status: 'grey', tooltip: 'Not Carbon Neutral' },
                        publicLiability: getInsuranceStatus(publicLiabilityIns),
                        professionalIndemnity: getInsuranceStatus(professionalIndemnityIns),
                        privacyPolicy: hasPrivacyPolicy
                          ? { status: 'green', tooltip: 'Privacy Policy Available' }
                          : { status: 'grey', tooltip: 'Privacy Policy Not Available' },
                        supplyChainPolicy: hasSupplyChainPolicy
                          ? { status: 'green', tooltip: 'Supply Chain Policy Available' }
                          : { status: 'grey', tooltip: 'Supply Chain Policy Not Available' }
                      });
                    } else {
                      console.error(`Failed to fetch compliance data for ${companyToShow.name}, status: ${response.status}`);
                      // If response not OK, use default placeholders
                      complianceDataMap.set(companyId, {
                        id: companyId,
                        name: companyToShow.name,
                        uniqueId: companyToShow.uniqueId,
                        iso9001: { status: 'grey', tooltip: 'Data not available' },
                        iso14001: { status: 'grey', tooltip: 'Data not available' },
                        carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
                        publicLiability: { status: 'grey', tooltip: 'Data not available' },
                        professionalIndemnity: { status: 'grey', tooltip: 'Data not available' },
                        privacyPolicy: { status: 'grey', tooltip: 'Data not available' },
                        supplyChainPolicy: { status: 'grey', tooltip: 'Data not available' }
                      });
                    }
                  } else {
                    console.error(`Failed to fetch company details for ${companyToShow.uniqueId}, status: ${companyResponse.status}`);
                    // If company response not OK, use default placeholders
                    complianceDataMap.set(companyId, {
                      id: companyId,
                      name: companyToShow.name,
                      uniqueId: companyToShow.uniqueId,
                      iso9001: { status: 'grey', tooltip: 'Data not available' },
                      iso14001: { status: 'grey', tooltip: 'Data not available' },
                      carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
                      publicLiability: { status: 'grey', tooltip: 'Data not available' },
                      professionalIndemnity: { status: 'grey', tooltip: 'Data not available' },
                      privacyPolicy: { status: 'grey', tooltip: 'Data not available' },
                      supplyChainPolicy: { status: 'grey', tooltip: 'Data not available' }
                    });
                  }
                } catch (error) {
                  console.error(`Error fetching compliance data for company ${companyId}:`, error);
                  // If there's an error, use default placeholders
                  complianceDataMap.set(companyId, {
                    id: companyId,
                    name: companyToShow.name,
                    uniqueId: companyToShow.uniqueId,
                    iso9001: { status: 'grey', tooltip: 'Not available' },
                    iso14001: { status: 'grey', tooltip: 'Not available' },
                    carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
                    publicLiability: { status: 'grey', tooltip: 'Not available' },
                    professionalIndemnity: { status: 'grey', tooltip: 'Not available' },
                    privacyPolicy: { status: 'grey', tooltip: 'Not available' },
                    supplyChainPolicy: { status: 'grey', tooltip: 'Not available' }
                  });
                }
              }
            }
          }
        }
        
        // Convert map to array and update state
        setCustomerComplianceData(Array.from(complianceDataMap.values()));
      } catch (error) {
        console.error("Error fetching compliance data:", error);
      }
    };
    
    // Call the async function
    fetchComplianceData();
  }, [asSupplierConnections, asCustomerConnections, isLoadingAsSupplier, isLoadingAsCustomer, certificationsLoading, insurancesLoading]);

  // Prepare pending connections to show at the top - only where we are the supplier
  const pendingConnections = [
    ...asSupplierConnections.filter((c: CustomerConnection) => c.status === "pending")
  ];

  const isLoading = isLoadingAsSupplier || isLoadingAsCustomer;

  return (
    <>
      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Customer Connections</CardTitle>
            <CardDescription>Manage your connections with customer organizations</CardDescription>
          </div>
          <Button onClick={() => setIsCustomerModalOpen(true)}>
            Find Customers
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              {pendingConnections.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium mb-2 text-neutral-700">Pending Requests</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Organization</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingConnections.map((connection) => (
                        <TableRow key={connection.id}>
                          <TableCell className="font-medium">
                            {connection.supplierCompany && connection.customerCompany && (
                              <>
                                {connection.supplierCompanyId === connection.customerCompanyId ? (
                                  // If same company, show the other company
                                  <div className="flex items-center">
                                    <Building2 className="h-4 w-4 mr-2 text-neutral-500" />
                                    <span>{connection.customerCompany.name}</span>
                                  </div>
                                ) : (
                                  // Show appropriate company based on connection type
                                  <div className="flex items-center">
                                    <Building2 className="h-4 w-4 mr-2 text-neutral-500" />
                                    <span>
                                      {/* Since these are supplier connections, we show the customer */}
                                      {connection.customerCompany.name}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </TableCell>
                          <TableCell>
                            {/* Since these are supplier connections, they are our customers */}
                            They are our customer
                          </TableCell>
                          <TableCell>{formatDate(connection.createdAt)}</TableCell>
                          <TableCell>{getStatusBadge(connection.status)}</TableCell>
                          <TableCell className="text-right">
                            {canProcessConnection(connection) ? (
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApprove(connection)}
                                  disabled={updateConnectionMutation.isPending}
                                >
                                  {updateConnectionMutation.isPending && updateConnectionMutation.variables?.id === connection.id ? (
                                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                  ) : null}
                                  Accept
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => handleReject(connection)}
                                  disabled={updateConnectionMutation.isPending}
                                >
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <span className="text-sm text-neutral-500">Awaiting response</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* All Connections Table */}
              <div>
                <h3 className="text-sm font-medium mb-2 text-neutral-700">All Connections</h3>
                {asSupplierConnections.length === 0 && asCustomerConnections.length === 0 ? (
                  <div className="text-center py-8 border border-dashed rounded-lg">
                    <Building2 className="h-12 w-12 mx-auto text-neutral-300" />
                    <h3 className="mt-4 text-lg font-medium text-neutral-700">No connections found</h3>
                    <p className="mt-1 text-neutral-500">Search for organizations to connect with</p>
                    <Button
                      onClick={() => setIsCustomerModalOpen(true)}
                      className="mt-4"
                    >
                      Find Customers
                    </Button>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Organization</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Connected</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[
                        ...asCustomerConnections.filter((c: CustomerConnection) => c.status !== "pending")
                      ].map((connection) => (
                        <TableRow key={connection.id}>
                          <TableCell className="font-medium">
                            {connection.supplierCompany && connection.customerCompany && (
                              <>
                                {connection.supplierCompanyId === connection.customerCompanyId ? (
                                  // If same company, show the other company
                                  <div className="flex items-center">
                                    <Building2 className="h-4 w-4 mr-2 text-neutral-500" />
                                    <span>{connection.customerCompany.name}</span>
                                  </div>
                                ) : (
                                  // For customer connections, show the supplier
                                  <div className="flex items-center">
                                    <Building2 className="h-4 w-4 mr-2 text-neutral-500" />
                                    <span>
                                      {/* Since these are customer connections, we show the supplier */}
                                      {connection.supplierCompany.name}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </TableCell>
                          <TableCell>
                            {/* Since these are customer connections, we are their customer */}
                            We are their customer
                          </TableCell>
                          <TableCell>{formatDate(connection.createdAt)}</TableCell>
                          <TableCell>{getStatusBadge(connection.status)}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <Link to={`/public/companies/${connection.supplierCompanyId === connection.customerCompanyId 
                                    ? connection.customerCompany?.uniqueId
                                    : connection.supplierCompany?.uniqueId
                                  }`}>
                                    <div className="flex items-center">
                                      <Eye className="mr-2 h-4 w-4" />
                                      <span>View Profile</span>
                                    </div>
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <a 
                                    href={`/public/companies/${connection.supplierCompanyId === connection.customerCompanyId 
                                      ? connection.customerCompany?.uniqueId
                                      : connection.supplierCompany?.uniqueId
                                    }`} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                  >
                                    <div className="flex items-center">
                                      <ExternalLink className="mr-2 h-4 w-4" />
                                      <span>Open in New Tab</span>
                                    </div>
                                  </a>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleOpenRemoveDialog(connection)}>
                                  <div className="flex items-center text-red-600">
                                    <UserX className="mr-2 h-4 w-4" />
                                    <span>Remove</span>
                                  </div>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
              
              {/* Compliance Status Table */}
              {customerComplianceData.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-sm font-medium mb-2 text-neutral-700">Compliance Status</h3>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Customer Name</TableHead>
                          <TableHead className="text-center">ISO 9001</TableHead>
                          <TableHead className="text-center">ISO 14001</TableHead>
                          <TableHead className="text-center">Carbon Neutral</TableHead>
                          <TableHead className="text-center">Public Liability</TableHead>
                          <TableHead className="text-center">Professional Indemnity</TableHead>
                          <TableHead className="text-center">Privacy Policy</TableHead>
                          <TableHead className="text-center">Supply Chain Policy</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {customerComplianceData.map((company) => (
                          <TableRow key={company.id}>
                            <TableCell className="font-medium">
                              <Link to={`/public/companies/${company.uniqueId}`} className="hover:underline text-blue-600 flex items-center">
                                {company.name} <ExternalLink className="h-3 w-3 ml-1" />
                              </Link>
                            </TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.iso9001.status, company.iso9001.tooltip)}</TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.iso14001.status, company.iso14001.tooltip)}</TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.carbonNeutral.status, company.carbonNeutral.tooltip)}</TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.publicLiability.status, company.publicLiability.tooltip)}</TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.professionalIndemnity.status, company.professionalIndemnity.tooltip)}</TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.privacyPolicy.status, company.privacyPolicy.tooltip)}</TableCell>
                            <TableCell className="text-center">{renderStatusIndicator(company.supplyChainPolicy.status, company.supplyChainPolicy.tooltip)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  
                  {/* Legend for status indicators */}
                  <div className="mt-2 p-2 bg-neutral-50 rounded-md">
                    <div className="flex items-center gap-x-4 text-xs text-neutral-600">
                      <div className="flex items-center gap-x-1">
                        <div className="h-2.5 w-2.5 rounded-full bg-green-500"></div>
                        <span>Valid</span>
                      </div>
                      <div className="flex items-center gap-x-1">
                        <div className="h-2.5 w-2.5 rounded-full bg-amber-400"></div>
                        <span>Expiring Soon</span>
                      </div>
                      <div className="flex items-center gap-x-1">
                        <div className="h-2.5 w-2.5 rounded-full bg-red-500"></div>
                        <span>Expired</span>
                      </div>
                      <div className="flex items-center gap-x-1">
                        <div className="h-2.5 w-2.5 rounded-full bg-gray-300"></div>
                        <span>Not Available</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      
      {/* Alert dialog for removing connections */}
      <AlertDialog open={isRemoveDialogOpen} onOpenChange={setIsRemoveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Connection</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this connection? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleRemoveConnection}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleteConnectionMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Modal for finding new customers */}
      <FindCustomerModal 
        isOpen={isCustomerModalOpen} 
        onClose={() => setIsCustomerModalOpen(false)} 
      />
    </>
  );
}