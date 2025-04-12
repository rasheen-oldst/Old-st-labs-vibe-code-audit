import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Vendor } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Plus,
  Search,
  MoreHorizontal,
  Building,
  Mail,
  Phone,
  Calendar,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { PotentialSuppliersCarousel } from "@/components/suppliers/potential-suppliers-carousel";
import InviteVendorModal from "@/components/modals/invite-vendor-modal";
import FindSupplierModal from "@/components/modals/find-supplier-modal";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import ApprovedSuppliersList from "@/components/suppliers/approved-suppliers-list";

export default function Vendors() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isFindModalOpen, setIsFindModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [vendorToDelete, setVendorToDelete] = useState<number | null>(null);
  
  // Fetch vendors
  const { 
    data: vendors, 
    isLoading 
  } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });
  
  // Update vendor status mutation
  const updateVendorStatus = useMutation({
    mutationFn: async ({ id, status }: { id: number, status: string }) => {
      const res = await apiRequest("PUT", `/api/vendors/${id}`, { status });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors"] });
      toast({
        title: "Vendor status updated",
        description: "The vendor status has been successfully updated.",
      });
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Delete vendor mutation
  const deleteVendor = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/vendors/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendors"] });
      toast({
        title: "Vendor deleted",
        description: "The vendor has been successfully deleted.",
      });
      setVendorToDelete(null);
    },
    onError: (error) => {
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Filter vendors based on search and active tab
  const filteredVendors = vendors?.filter(vendor => {
    const matchesSearch = vendor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         vendor.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         vendor.contactEmail.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (activeTab === "all") return matchesSearch;
    if (activeTab === "pending") return matchesSearch && vendor.status === "pending";
    if (activeTab === "approved") return matchesSearch && vendor.status === "approved";
    if (activeTab === "rejected") return matchesSearch && vendor.status === "rejected";
    
    return matchesSearch;
  });
  
  // Handle vendor status update
  const handleUpdateStatus = (id: number, status: string) => {
    updateVendorStatus.mutate({ id, status });
  };
  
  // Handle vendor deletion
  const handleDeleteVendor = (id: number) => {
    deleteVendor.mutate(id);
  };
  
  // Format vendor type for display
  const formatType = (type: string) => {
    return type.charAt(0).toUpperCase() + type.slice(1);
  };
  
  // Format date for display
  const formatDate = (date: Date | null) => {
    if (!date) return "N/A";
    return format(new Date(date), "MMM dd, yyyy");
  };
  
  // Check if user can edit vendors
  const canEdit = user?.role === "administrator" || user?.role === "user";
  
  // Count vendors by status
  const pendingCount = vendors?.filter(v => v.status === "pending").length || 0;
  const approvedCount = vendors?.filter(v => v.status === "approved").length || 0;
  const rejectedCount = vendors?.filter(v => v.status === "rejected").length || 0;
  
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Suppliers</h2>
        <p className="text-neutral-500">Manage your suppliers and business relationships</p>
      </div>
      
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between space-y-2 sm:space-y-0">
          <CardTitle>Supplier Management</CardTitle>
          {canEdit && (
            <div className="flex space-x-2">
              <Button 
                variant="outline" 
                onClick={() => setIsFindModalOpen(true)}
              >
                <Search className="mr-2 h-4 w-4" />
                Find Suppliers
              </Button>
              <Button onClick={() => setIsInviteModalOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Invite Supplier
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {/* Search bar */}
          <div className="flex mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search suppliers..."
                className="pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
            <TabsList className="grid grid-cols-4 w-full md:w-1/2">
              <TabsTrigger value="all">
                All
                <Badge variant="secondary" className="ml-2">{vendors?.length || 0}</Badge>
              </TabsTrigger>
              <TabsTrigger value="pending">
                Pending
                <Badge variant="secondary" className="ml-2">{pendingCount}</Badge>
              </TabsTrigger>
              <TabsTrigger value="approved">
                Approved
                <Badge variant="secondary" className="ml-2">{approvedCount}</Badge>
              </TabsTrigger>
              <TabsTrigger value="rejected">
                Rejected
                <Badge variant="secondary" className="ml-2">{rejectedCount}</Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>
          
          {/* Vendors grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : filteredVendors && filteredVendors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVendors.map((vendor) => (
                <Card key={vendor.id} className="hover:shadow-md transition-all border">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-medium text-neutral-800">{vendor.name}</h4>
                      <Badge 
                        className={
                          vendor.status === "approved" ? "bg-green-100 text-green-800" :
                          vendor.status === "rejected" ? "bg-red-100 text-red-800" :
                          "bg-yellow-100 text-yellow-800"
                        }
                      >
                        {vendor.status.charAt(0).toUpperCase() + vendor.status.slice(1)}
                      </Badge>
                    </div>
                    
                    <p className="text-sm text-neutral-600 mb-3">
                      {vendor.description || `${formatType(vendor.type)} based in ${vendor.name}`}
                    </p>
                    
                    <div className="text-xs text-neutral-500 space-y-1 mb-4">
                      <div className="flex items-center">
                        <Building className="h-3.5 w-3.5 mr-2" />
                        <span>{formatType(vendor.type)}</span>
                      </div>
                      <div className="flex items-center">
                        <Mail className="h-3.5 w-3.5 mr-2" />
                        <span>{vendor.contactEmail}</span>
                      </div>
                      {vendor.contactPhone && (
                        <div className="flex items-center">
                          <Phone className="h-3.5 w-3.5 mr-2" />
                          <span>{vendor.contactPhone}</span>
                        </div>
                      )}
                      <div className="flex items-center">
                        <Calendar className="h-3.5 w-3.5 mr-2" />
                        <span>Invited: {formatDate(vendor.invitedAt)}</span>
                      </div>
                    </div>
                    
                    {canEdit && (
                      <div className="flex space-x-2">
                        {vendor.status === "pending" && (
                          <>
                            <Button 
                              variant="default" 
                              className="flex-1"
                              onClick={() => handleUpdateStatus(vendor.id, "approved")}
                              disabled={updateVendorStatus.isPending}
                            >
                              {updateVendorStatus.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle className="mr-1 h-4 w-4" />
                              )}
                              Approve
                            </Button>
                            <Button 
                              variant="outline" 
                              className="flex-1"
                              onClick={() => handleUpdateStatus(vendor.id, "rejected")}
                              disabled={updateVendorStatus.isPending}
                            >
                              {updateVendorStatus.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <XCircle className="mr-1 h-4 w-4" />
                              )}
                              Reject
                            </Button>
                          </>
                        )}
                        
                        {(vendor.status === "approved" || vendor.status === "rejected") && (
                          <>
                            <Button 
                              variant="outline" 
                              className="flex-1"
                              disabled={updateVendorStatus.isPending}
                            >
                              View Details
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {vendor.status === "approved" && (
                                  <DropdownMenuItem onClick={() => handleUpdateStatus(vendor.id, "rejected")}>
                                    Reject Supplier
                                  </DropdownMenuItem>
                                )}
                                {vendor.status === "rejected" && (
                                  <DropdownMenuItem onClick={() => handleUpdateStatus(vendor.id, "approved")}>
                                    Approve Supplier
                                  </DropdownMenuItem>
                                )}
                                <AlertDialog open={vendorToDelete === vendor.id} onOpenChange={(open) => {
                                  if (!open) setVendorToDelete(null);
                                }}>
                                  <AlertDialogTrigger asChild>
                                    <DropdownMenuItem 
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        setVendorToDelete(vendor.id);
                                      }}
                                      className="text-red-600"
                                    >
                                      Delete Supplier
                                    </DropdownMenuItem>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        This will permanently delete the supplier "{vendor.name}". 
                                        This action cannot be undone.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDeleteVendor(vendor.id)}
                                        className="bg-destructive text-destructive-foreground"
                                      >
                                        {deleteVendor.isPending ? "Deleting..." : "Delete"}
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div>
              <div className="text-center py-8">
                <Building className="mx-auto h-12 w-12 text-neutral-300" />
                <h3 className="mt-4 text-lg font-medium text-neutral-700">No suppliers found</h3>
                <p className="mt-1 text-neutral-500">
                  {searchTerm ? 
                    "Try adjusting your search" : 
                    "Invite your first supplier to get started"}
                </p>
                {canEdit && !searchTerm && (
                  <Button 
                    onClick={() => setIsInviteModalOpen(true)}
                    className="mt-4"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Invite Supplier
                  </Button>
                )}
              </div>
              
              {/* Show potential suppliers carousel only when not searching */}
              {!searchTerm && (
                <PotentialSuppliersCarousel 
                  currentCompanyId={user?.companyId || 0}
                  onInvite={(companyId) => {
                    // Open the invite modal or handle the invite logic here
                    setIsInviteModalOpen(true);
                  }}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Invite Supplier Modal */}
      <InviteVendorModal 
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
      />
      
      {/* Find Supplier Modal */}
      <FindSupplierModal
        isOpen={isFindModalOpen}
        onClose={() => setIsFindModalOpen(false)}
      />
      
      {/* Approved Suppliers List */}
      <ApprovedSuppliersList />
    </div>
  );
}
