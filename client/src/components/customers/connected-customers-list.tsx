import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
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
        description: "The connection status has been updated",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "There was an error updating the connection",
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
      toast({
        title: "Connection removed",
        description: "The connection has been removed successfully",
      });
      setIsRemoveDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Removal failed",
        description: error.message || "There was an error removing the connection",
        variant: "destructive",
      });
    },
  });

  // Handle approve connection
  const handleApprove = (connection: CustomerConnection) => {
    updateConnectionMutation.mutate({ id: connection.id, status: "approved" });
  };

  // Handle reject connection
  const handleReject = (connection: CustomerConnection) => {
    updateConnectionMutation.mutate({ id: connection.id, status: "rejected" });
  };

  // Open remove dialog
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

  // Format date for precise display
  const formatDatePrecise = (date: Date | null) => {
    if (!date) return "N/A";
    return format(new Date(date), "MMM dd, yyyy");
  };

  // Determine certification status based on expiry date
  const getCertificationStatus = (expiryDate: Date | null, status: string | null) => {
    if (!expiryDate || status === "expired") return { status: 'red' as const, tooltip: 'Expired' };
    
    const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
    
    if (daysUntilExpiry === null) return { status: 'grey' as const, tooltip: 'Not available' };
    if (daysUntilExpiry <= 0) return { status: 'red' as const, tooltip: 'Expired' };
    if (daysUntilExpiry <= 90) return { status: 'amber' as const, tooltip: `Expiring soon (${daysUntilExpiry} days)` };
    return { status: 'green' as const, tooltip: `Valid until ${formatDatePrecise(expiryDate)}` };
  };

  // Render compliance status indicator
  const renderStatusIndicator = (status: 'green' | 'amber' | 'red' | 'grey', tooltip: string) => {
    const colorClasses = {
      green: "bg-green-500",
      amber: "bg-amber-400",
      red: "bg-red-500",
      grey: "bg-gray-300"
    };
    
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex justify-center">
              <div className={`w-3 h-3 rounded-full ${colorClasses[status]}`}></div>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  // Fetch compliance data for connected companies
  useEffect(() => {
    if (isLoadingAsSupplier || isLoadingAsCustomer) return;

    // Get all approved connections
    const approvedConnections = [
      ...asSupplierConnections.filter(c => c.status === "approved"),
      ...asCustomerConnections.filter(c => c.status === "approved")
    ];
    
    // Create a map to store compliance data by company ID
    const complianceDataMap = new Map<number, CustomerComplianceData>();
    
    // Define async function to fetch compliance data for each connected company
    const fetchComplianceData = async () => {
      try {
        for (const connection of approvedConnections) {
          // Determine which company ID to use
          const companyId = asSupplierConnections.some(c => c.id === connection.id)
            ? connection.customerCompanyId
            : connection.supplierCompanyId;
            
          // Get the connected company's name - since we have enhanced the API, we should now have real company data
          const name = asSupplierConnections.some(c => c.id === connection.id)
            ? connection.customerCompany?.name || `Customer ${connection.customerCompanyId}`
            : connection.supplierCompany?.name || `Supplier ${connection.supplierCompanyId}`;
          
          // Get the connected company's uniqueId - always use A format
          const uniqueId = asSupplierConnections.some(c => c.id === connection.id)
            ? connection.customerCompany?.uniqueId || `A${connection.customerCompanyId.toString().padStart(7, '0')}`
            : connection.supplierCompany?.uniqueId || `A${connection.supplierCompanyId.toString().padStart(7, '0')}`;
          
          // Fetch compliance data for this company
          try {
            const response = await fetch(`/api/public/companies/${companyId}/compliance`);
            
            if (response.ok) {
              const data = await response.json();
              
              // Find ISO 9001 certification
              const iso9001Cert = data.certifications?.find(
                (cert: any) => cert.type.includes("9001")
              );
              
              // Find ISO 14001 certification
              const iso14001Cert = data.certifications?.find(
                (cert: any) => cert.type.includes("14001")
              );
              
              // Find public liability insurance
              const publicLiabilityIns = data.insurances?.find(
                (ins: any) => ins.type.includes("Public Liability")
              );
              
              // Find professional indemnity insurance
              const professionalIndemnityIns = data.insurances?.find(
                (ins: any) => ins.type.includes("Professional Indemnity")
              );
              
              // Find privacy policy document
              const privacyPolicy = data.businessDocuments?.find(
                (doc: any) => doc.type.includes("Privacy Policy")
              );
              
              // Find supply chain policy document
              const supplyChainPolicy = data.businessDocuments?.find(
                (doc: any) => doc.type.includes("Supply Chain Policy") || doc.type.includes("Supplier Policy")
              );
              
              // Create compliance data object
              complianceDataMap.set(connection.id, {
                id: connection.id,
                name,
                uniqueId,
                iso9001: iso9001Cert 
                  ? getCertificationStatus(iso9001Cert.expiryDate, iso9001Cert.status)
                  : { status: 'grey', tooltip: 'Not available' },
                iso14001: iso14001Cert 
                  ? getCertificationStatus(iso14001Cert.expiryDate, iso14001Cert.status)
                  : { status: 'grey', tooltip: 'Not available' },
                carbonNeutral: { 
                  status: data.carbonNeutral ? 'green' : 'grey', 
                  tooltip: data.carbonNeutral ? 'Carbon Neutral' : 'Not Carbon Neutral' 
                },
                publicLiability: publicLiabilityIns 
                  ? getCertificationStatus(publicLiabilityIns.expiryDate, publicLiabilityIns.status)
                  : { status: 'grey', tooltip: 'Not available' },
                professionalIndemnity: professionalIndemnityIns 
                  ? getCertificationStatus(professionalIndemnityIns.expiryDate, professionalIndemnityIns.status)
                  : { status: 'grey', tooltip: 'Not available' },
                privacyPolicy: { 
                  status: privacyPolicy ? 'green' : 'grey', 
                  tooltip: privacyPolicy ? 'Available' : 'Not available' 
                },
                supplyChainPolicy: { 
                  status: supplyChainPolicy ? 'green' : 'grey', 
                  tooltip: supplyChainPolicy ? 'Available' : 'Not available' 
                }
              });
            } else {
              // If we couldn't get compliance data, use default values
              complianceDataMap.set(connection.id, {
                id: connection.id,
                name,
                uniqueId,
                iso9001: { status: 'grey', tooltip: 'Not available' },
                iso14001: { status: 'grey', tooltip: 'Not available' },
                carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
                publicLiability: { status: 'grey', tooltip: 'Not available' },
                professionalIndemnity: { status: 'grey', tooltip: 'Not available' },
                privacyPolicy: { status: 'grey', tooltip: 'Not available' },
                supplyChainPolicy: { status: 'grey', tooltip: 'Not available' }
              });
            }
          } catch (error) {
            console.error(`Error fetching compliance data for company ${companyId}:`, error);
            
            // If there's an error, use default values
            complianceDataMap.set(connection.id, {
              id: connection.id,
              name,
              uniqueId,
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
        
        // Convert map to array and update state
        setCustomerComplianceData(Array.from(complianceDataMap.values()));
      } catch (error) {
        console.error("Error fetching compliance data:", error);
      }
    };
    
    // Call the async function
    fetchComplianceData();
  }, [asSupplierConnections, asCustomerConnections, isLoadingAsSupplier, isLoadingAsCustomer]);

  // Prepare pending connections to show at the top
  const pendingConnections = [
    ...asSupplierConnections.filter(c => c.status === "pending"),
    ...asCustomerConnections.filter(c => c.status === "pending")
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
                                      {asSupplierConnections.some(c => c.id === connection.id)
                                        ? connection.customerCompany.name 
                                        : connection.supplierCompany.name}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </TableCell>
                          <TableCell>
                            {asSupplierConnections.some(c => c.id === connection.id)
                              ? "They are our customer" 
                              : "We are their customer"}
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
                        ...asSupplierConnections.filter(c => c.status !== "pending"),
                        ...asCustomerConnections.filter(c => c.status !== "pending")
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
                                  // Show appropriate company based on connection type
                                  <div className="flex items-center">
                                    <Building2 className="h-4 w-4 mr-2 text-neutral-500" />
                                    <span>
                                      {asSupplierConnections.some(c => c.id === connection.id)
                                        ? connection.customerCompany.name 
                                        : connection.supplierCompany.name}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </TableCell>
                          <TableCell>
                            {asSupplierConnections.some(c => c.id === connection.id)
                              ? "They are our customer" 
                              : "We are their customer"}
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
                                    : (asSupplierConnections.some(c => c.id === connection.id)
                                      ? connection.customerCompany?.uniqueId
                                      : connection.supplierCompany?.uniqueId)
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
                                      : (asSupplierConnections.some(c => c.id === connection.id)
                                        ? connection.customerCompany?.uniqueId
                                        : connection.supplierCompany?.uniqueId)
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