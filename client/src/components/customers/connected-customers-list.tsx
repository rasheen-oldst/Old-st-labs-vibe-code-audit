import { useState } from "react";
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
import { Building2, MoreVertical, ExternalLink, Eye, UserX, Clock, CheckCircle, XCircle, History } from "lucide-react";
import FindCustomerModal from "@/components/modals/find-customer-modal";
import { formatDistanceToNow } from "date-fns";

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

export default function ConnectedCustomersList() {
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
        variant: "success",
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
        return <Badge variant="success" className="flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Approved</Badge>;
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
                            {canProcessConnection(connection) && asSupplierConnections.some(c => c.id === connection.id) && (
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleApprove(connection)}
                                  disabled={updateConnectionMutation.isPending}
                                >
                                  Approve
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
                            )}
                            {!asSupplierConnections.some(c => c.id === connection.id) && (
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
                                  <Link to={`/companies/${connection.supplierCompanyId === connection.customerCompanyId 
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
                                    href={`/companies/${connection.supplierCompanyId === connection.customerCompanyId 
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