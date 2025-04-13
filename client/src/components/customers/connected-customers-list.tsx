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
    // If no certification found at all
    if (!certification) {
      return { status: 'grey' as const, tooltip: 'Not available' };
    }
    
    // Check for database status first - we want to use this value if available
    if (certification.status) {
      console.log(`Using database status for certification: ${certification.type} -> ${certification.status}`);
      
      // Map database status values to UI status values exactly as per rules
      if (certification.status.toLowerCase() === 'expired') {
        return { status: 'red' as const, tooltip: 'Expired' };
      } else if (certification.status.toLowerCase() === 'renewal_due' || certification.status.toLowerCase() === 'renewal due') {
        return { status: 'amber' as const, tooltip: 'Renewal Due' };
      } else if (certification.status.toLowerCase() === 'current' || certification.status.toLowerCase() === 'in date') {
        return { status: 'green' as const, tooltip: 'Valid' };
      } else {
        // Any other status we don't recognize
        return { status: 'grey' as const, tooltip: certification.status || 'Status unknown' };
      }
    }
    
    // If we don't have a status, try to calculate from expiry date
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
        tooltip: `Expired` 
      };
    }
    
    if (daysUntilExpiry <= 90) {
      return { 
        status: 'amber' as const, 
        tooltip: `Renewal Due` 
      };
    }
    
    return { 
      status: 'green' as const, 
      tooltip: `Valid` 
    };
  };
  
  // Helper function to determine insurance compliance status
  const getInsuranceStatus = (insurance: any, type: 'public' | 'professional') => {
    // If no insurance found at all
    if (!insurance) {
      // According to rules, we should show RED if there's no insurance for liability types
      return { 
        status: 'red' as const, 
        tooltip: `No ${type === 'public' ? 'Public Liability' : 'Professional Indemnity'} Insurance` 
      };
    }
    
    // Check for database status first - we want to use this value if available
    if (insurance.status) {
      console.log(`Using database status for insurance: ${insurance.type} -> ${insurance.status}`);
      
      // Map database status values to UI status values exactly as per the rules
      if (insurance.status.toLowerCase() === 'expired') {
        return { status: 'red' as const, tooltip: 'Expired' };
      } else if (insurance.status.toLowerCase() === 'renewal_due' || insurance.status.toLowerCase() === 'renewal due') {
        return { status: 'amber' as const, tooltip: 'Renewal Due' };
      } else if (insurance.status.toLowerCase() === 'current' || insurance.status.toLowerCase() === 'in date') {
        return { status: 'green' as const, tooltip: 'Valid' };
      } else {
        // Any other status would be treated as not having insurance
        return { 
          status: 'red' as const, 
          tooltip: `Invalid ${type === 'public' ? 'Public Liability' : 'Professional Indemnity'} Insurance` 
        };
      }
    }
    
    // If we don't have a status, try to calculate from expiry date
    if (!insurance.expiryDate) {
      return { 
        status: 'red' as const, 
        tooltip: `No Expiry Date for ${type === 'public' ? 'Public Liability' : 'Professional Indemnity'} Insurance` 
      };
    }
    
    const daysUntilExpiry = getDaysUntilExpiry(new Date(insurance.expiryDate));
    
    if (daysUntilExpiry === null) {
      return { 
        status: 'red' as const, 
        tooltip: `Invalid Expiry Date for ${type === 'public' ? 'Public Liability' : 'Professional Indemnity'} Insurance` 
      };
    }
    
    if (daysUntilExpiry < 0) {
      return { 
        status: 'red' as const, 
        tooltip: `Expired Insurance` 
      };
    }
    
    if (daysUntilExpiry <= 30) {
      return { 
        status: 'amber' as const, 
        tooltip: `Renewal Due` 
      };
    }
    
    return { 
      status: 'green' as const, 
      tooltip: `Valid Insurance` 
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
        console.log("Fetching compliance data for connected organizations...");
        
        // Get both types of connections to show in the table
        let connectionsToProcess: CustomerConnection[] = [];
        
        // Include both supplier and customer approved connections
        if (asSupplierConnections.length > 0) {
          connectionsToProcess = [
            ...connectionsToProcess,
            ...asSupplierConnections.filter(c => c.status === "approved")
          ];
        } 
        
        if (asCustomerConnections.length > 0) {
          connectionsToProcess = [
            ...connectionsToProcess,
            ...asCustomerConnections.filter(c => c.status === "approved")
          ];
        }
        
        console.log(`Found ${connectionsToProcess.length} total connections to process`);
        
        // Create a map to store compliance data by company ID
        const complianceDataMap = new Map<number, CustomerComplianceData>();
        
        // Process all the connections
        for (const connection of connectionsToProcess) {
          // Determine which company to show based on if we're viewing as supplier or customer
          const isSupplierConnection = asSupplierConnections.includes(connection);
          const companyToShow = isSupplierConnection 
            ? connection.customerCompany 
            : connection.supplierCompany;
          
          if (companyToShow) {
            const companyId = isSupplierConnection 
              ? connection.customerCompanyId
              : connection.supplierCompanyId;
            
            console.log(`Processing ${isSupplierConnection ? 'customer' : 'supplier'} company: ${companyToShow.name} (${companyToShow.uniqueId})`);
            
            // Initialize company in the map if it doesn't exist
            if (!complianceDataMap.has(companyId) && companyToShow) {
              try {
                // Fetch company compliance data
                console.log(`Fetching compliance data for ${companyToShow.uniqueId}...`);
                const response = await fetch(`/api/public/companies/${companyToShow.uniqueId}/compliance`);
                
                if (response.ok) {
                  const complianceData = await response.json();
                  console.log("Compliance data received:", complianceData);
                  
                  // Process certifications (ISO)
                  // Find both ISO certifications
                  const iso9001Cert = complianceData.certifications.find((c: { type: string }) => 
                    c.type.toLowerCase().includes('iso') && c.type.includes('9001'));
                  const iso14001Cert = complianceData.certifications.find((c: { type: string }) => 
                    c.type.toLowerCase().includes('iso') && c.type.includes('14001'));
                  
                  console.log(`ISO 9001 certification for ${companyToShow.name}:`, iso9001Cert);
                  console.log(`ISO 14001 certification for ${companyToShow.name}:`, iso14001Cert);
                  
                  // Process insurance data
                  const publicLiabilityIns = complianceData.insurances.find((i: { type: string }) => 
                    i.type.toLowerCase().includes('public liability'));
                  const professionalIndemnityIns = complianceData.insurances.find((i: { type: string }) => 
                    i.type.toLowerCase().includes('professional') && i.type.toLowerCase().includes('indemnity'));
                  
                  console.log(`Public Liability insurance for ${companyToShow.name}:`, publicLiabilityIns);
                  console.log(`Professional Indemnity insurance for ${companyToShow.name}:`, professionalIndemnityIns);
                  
                  // Process ESG data - Carbon Neutral is a boolean flag
                  const isCarbonNeutral = complianceData.carbonNeutral === true;
                  console.log(`Carbon neutral value for ${companyToShow.name}: ${complianceData.carbonNeutral} (${typeof complianceData.carbonNeutral})`);
                  
                  // Use businessDocuments instead of policies since that's what the API returns
                  const businessDocuments = complianceData.businessDocuments || [];
                  const privacyPolicy = businessDocuments.find((p: any) => 
                    p.title?.toLowerCase().includes('privacy'));
                  const supplyChainPolicy = businessDocuments.find((p: any) => 
                    p.title?.toLowerCase().includes('supply chain'));
                  
                  // Check if policies are published and in date according to rules
                  // Privacy Policy: GREEN if in date AND published, GREY if not
                  const hasPrivacyPolicy = privacyPolicy?.status === 'Published' && 
                    (privacyPolicy?.statusDate === 'current' || privacyPolicy?.statusDate === 'in date');
                  
                  // Supply Chain Policy: GREEN if in date AND published, GREY if not
                  const hasSupplyChainPolicy = supplyChainPolicy?.status === 'Published' && 
                    (supplyChainPolicy?.statusDate === 'current' || supplyChainPolicy?.statusDate === 'in date');
                  
                  console.log(`Policy check for ${companyToShow.name}:`, { 
                    privacyPolicy: privacyPolicy?.title, 
                    privacyStatus: privacyPolicy?.status,
                    privacyStatusDate: privacyPolicy?.statusDate,
                    privacyIsPublished: hasPrivacyPolicy,
                    supplyChainPolicy: supplyChainPolicy?.title,
                    supplyChainStatus: supplyChainPolicy?.status,
                    supplyChainStatusDate: supplyChainPolicy?.statusDate,
                    supplyChainIsPublished: hasSupplyChainPolicy,
                  });
                  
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
                    publicLiability: getInsuranceStatus(publicLiabilityIns, 'public'),
                    professionalIndemnity: getInsuranceStatus(professionalIndemnityIns, 'professional'),
                    privacyPolicy: hasPrivacyPolicy
                      ? { status: 'green', tooltip: 'Privacy Policy Available' }
                      : { status: 'grey', tooltip: 'Privacy Policy Not Available' },
                    supplyChainPolicy: hasSupplyChainPolicy
                      ? { status: 'green', tooltip: 'Supply Chain Policy Available' }
                      : { status: 'grey', tooltip: 'Supply Chain Policy Not Available' }
                  });
                  console.log(`Compliance data processed for ${companyToShow.name}`);
                } else {
                  console.warn(`Failed to fetch compliance data for ${companyToShow.uniqueId}`, 
                    `Status: ${response.status}`);
                  
                  // If response not OK, use default placeholders
                  complianceDataMap.set(companyId, {
                    id: companyId,
                    name: companyToShow.name,
                    uniqueId: companyToShow.uniqueId,
                    iso9001: { status: 'grey', tooltip: 'Data not available' },
                    iso14001: { status: 'grey', tooltip: 'Data not available' },
                    carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
                    publicLiability: { status: 'red', tooltip: 'No Public Liability Insurance' },
                    professionalIndemnity: { status: 'red', tooltip: 'No Professional Indemnity Insurance' },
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
                  publicLiability: { status: 'red', tooltip: 'No Public Liability Insurance' },
                  professionalIndemnity: { status: 'red', tooltip: 'No Professional Indemnity Insurance' },
                  privacyPolicy: { status: 'grey', tooltip: 'Not available' },
                  supplyChainPolicy: { status: 'grey', tooltip: 'Not available' }
                });
              }
            }
          }
        }
        
        // Convert map to array and update state
        const complianceDataArray = Array.from(complianceDataMap.values());
        console.log(`Setting compliance data for ${complianceDataArray.length} companies:`, complianceDataArray);
        setCustomerComplianceData(complianceDataArray);
      } catch (error) {
        console.error("Error fetching compliance data:", error);
      }
    };
    
    // Call the async function
    fetchComplianceData();
  }, [asSupplierConnections, asCustomerConnections, isLoadingAsSupplier, isLoadingAsCustomer, certificationsLoading, insurancesLoading]);

  // Prepare pending connections to show at the top - only where we are the supplier
  const pendingConnections = [
    ...asSupplierConnections.filter(c => c.status === "pending")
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
                        // Only show supplier connections where we are the supplier (showing our customers)
                        ...asSupplierConnections.filter(c => c.status !== "pending")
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
                                  // For supplier connections, show the customer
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
                            {/* Since these are supplier connections, they are our customer */}
                            They are our customer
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
                                {connection.status === "approved" && (
                                  <DropdownMenuItem onClick={() => handleOpenRemoveDialog(connection)}>
                                    <UserX className="mr-2 h-4 w-4" />
                                    <span>Remove Connection</span>
                                  </DropdownMenuItem>
                                )}
                                {connection.requestMessage && (
                                  <DropdownMenuItem onClick={() => {
                                    toast({
                                      title: "Request Message",
                                      description: connection.requestMessage,
                                    });
                                  }}>
                                    <History className="mr-2 h-4 w-4" />
                                    <span>View Request Message</span>
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Connected Customers List with Compliance Status */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Connected Customers</span>
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="inline-flex items-center rounded-full border p-1 text-xs">
                    <Info className="h-4 w-4 text-neutral-500" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left">
                  <p className="max-w-sm">This table shows all your connected customers and their current compliance status</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px] font-medium">Customer Name</TableHead>
                  <TableHead className="text-center font-medium">ISO 9001</TableHead>
                  <TableHead className="text-center font-medium">ISO 14001</TableHead>
                  <TableHead className="text-center font-medium">Carbon Neutral</TableHead>
                  <TableHead className="text-center font-medium">Public Liability</TableHead>
                  <TableHead className="text-center font-medium">Professional Indemnity</TableHead>
                  <TableHead className="text-center font-medium">Privacy Policy</TableHead>
                  <TableHead className="text-center font-medium">Supply Chain Policy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  // Loading skeletons
                  Array(3).fill(0).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell><Skeleton className="h-5 w-[180px]" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    </TableRow>
                  ))
                ) : customerComplianceData.length > 0 ? (
                  // Actual data
                  customerComplianceData.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium">
                        <Link to={`/public/companies/${customer.uniqueId}`} className="flex items-center hover:underline text-blue-600">
                          {customer.name}
                          <ExternalLink className="ml-1 h-3 w-3" />
                        </Link>
                      </TableCell>
                      <TableCell>{renderStatusIndicator(customer.iso9001.status, customer.iso9001.tooltip)}</TableCell>
                      <TableCell>{renderStatusIndicator(customer.iso14001.status, customer.iso14001.tooltip)}</TableCell>
                      <TableCell>{renderStatusIndicator(customer.carbonNeutral.status, customer.carbonNeutral.tooltip)}</TableCell>
                      <TableCell>{renderStatusIndicator(customer.publicLiability.status, customer.publicLiability.tooltip)}</TableCell>
                      <TableCell>{renderStatusIndicator(customer.professionalIndemnity.status, customer.professionalIndemnity.tooltip)}</TableCell>
                      <TableCell>{renderStatusIndicator(customer.privacyPolicy.status, customer.privacyPolicy.tooltip)}</TableCell>
                      <TableCell>{renderStatusIndicator(customer.supplyChainPolicy.status, customer.supplyChainPolicy.tooltip)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  // Empty state
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <p className="text-sm text-neutral-500">No connected customers yet</p>
                        <p className="text-xs text-neutral-400 mt-1">Use the "Find Customers" feature to connect with customers</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex items-center space-x-2 text-xs text-neutral-500">
            <div className="flex items-center">
              <div className="h-2 w-2 rounded-full bg-green-500 mr-1"></div>
              <span>Valid</span>
            </div>
            <div className="flex items-center">
              <div className="h-2 w-2 rounded-full bg-amber-400 mr-1"></div>
              <span>Expiring Soon</span>
            </div>
            <div className="flex items-center">
              <div className="h-2 w-2 rounded-full bg-red-500 mr-1"></div>
              <span>Expired</span>
            </div>
            <div className="flex items-center">
              <div className="h-2 w-2 rounded-full bg-gray-300 mr-1"></div>
              <span>Not Available</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Find Customer Modal */}
      <FindCustomerModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
      />

      {/* Remove Connection Alert Dialog */}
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
              disabled={deleteConnectionMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteConnectionMutation.isPending ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}