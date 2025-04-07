import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Document } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  FileText, 
  Eye, 
  Download, 
  MoreHorizontal, 
  Plus, 
  Search, 
  Filter,
  Trash2
} from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import UploadDocumentModal from "@/components/modals/upload-document-modal";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export default function Documents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [documentToDelete, setDocumentToDelete] = useState<number | null>(null);
  
  // Fetch documents
  const { 
    data: documents, 
    isLoading 
  } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });
  
  // Delete document mutation
  const deleteDocument = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/documents/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({
        title: "Document deleted",
        description: "The document has been successfully deleted.",
      });
      setDocumentToDelete(null);
    },
    onError: (error) => {
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Handle document deletion
  const handleDeleteDocument = (id: number) => {
    deleteDocument.mutate(id);
  };
  
  // Filter and search documents
  const filteredDocuments = documents?.filter(doc => {
    let matchesSearch = true;
    let matchesType = true;
    let matchesStatus = true;
    
    if (searchTerm) {
      matchesSearch = doc.name.toLowerCase().includes(searchTerm.toLowerCase());
    }
    
    if (filterType && filterType !== "all") {
      matchesType = doc.type === filterType;
    }
    
    if (filterStatus && filterStatus !== "all") {
      matchesStatus = doc.status === filterStatus;
    }
    
    return matchesSearch && matchesType && matchesStatus;
  });
  
  // Get unique document types and statuses for filters
  const documentTypes = documents?.length 
    ? documents.map(doc => doc.type)
        .filter((value, index, self) => self.indexOf(value) === index)
    : [];
  const documentStatuses = documents?.length 
    ? documents.map(doc => doc.status)
        .filter((value, index, self) => self.indexOf(value) === index)
    : [];
  
  // Format document status for display
  const formatStatus = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>;
      case "expired":
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Expired</Badge>;
      case "expiring_soon":
        return <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">Expiring Soon</Badge>;
      case "for_review":
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">For Review</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">{status}</Badge>;
    }
  };
  
  // Format document type for display
  const formatType = (type: string) => {
    return type.charAt(0).toUpperCase() + type.slice(1);
  };
  
  // Check if user can edit documents
  const canEdit = user?.role === "administrator" || user?.role === "user";
  
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Documents</h2>
        <p className="text-neutral-500">Manage your company documents, certifications, and files</p>
      </div>
      
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between space-y-2 sm:space-y-0">
          <CardTitle>Document Library</CardTitle>
          {canEdit && (
            <Button onClick={() => setIsUploadModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Upload Document
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {/* Search and filters */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
              <Input
                placeholder="Search documents..."
                className="pl-8"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <div className="w-40">
                <Select value={filterType} onValueChange={(value) => setFilterType(value)}>
                  <SelectTrigger>
                    <div className="flex items-center">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Type" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {documentTypes.map((type) => (
                      <SelectItem key={type} value={type || "unknown"}>{formatType(type || "unknown")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-40">
                <Select value={filterStatus} onValueChange={(value) => setFilterStatus(value)}>
                  <SelectTrigger>
                    <div className="flex items-center">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Status" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    {documentStatuses.map((status) => (
                      <SelectItem key={status} value={status || "unknown"}>
                        {status ? status.charAt(0).toUpperCase() + status.replace('_', ' ').slice(1) : "Unknown"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          
          {/* Documents table */}
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : filteredDocuments && filteredDocuments.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expiration</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocuments.map((doc) => (
                    <TableRow key={doc.id} className="hover:bg-neutral-50">
                      <TableCell>
                        <div className="flex items-center">
                          <FileText className="text-blue-500 mr-2 h-5 w-5" />
                          <span className="font-medium text-neutral-800">{doc.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-neutral-600">
                        {formatType(doc.type)}
                      </TableCell>
                      <TableCell>
                        {formatStatus(doc.status)}
                      </TableCell>
                      <TableCell className="text-neutral-600">
                        {doc.expirationDate ? format(new Date(doc.expirationDate), 'MMM dd, yyyy') : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end items-center space-x-1">
                          <Button variant="ghost" size="icon" title="View">
                            <Eye className="h-4 w-4 text-primary" />
                          </Button>
                          <Button variant="ghost" size="icon" title="Download">
                            <Download className="h-4 w-4 text-neutral-600" />
                          </Button>
                          {canEdit && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4 text-neutral-600" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem>Edit details</DropdownMenuItem>
                                <AlertDialog open={documentToDelete === doc.id} onOpenChange={(open) => {
                                  if (!open) setDocumentToDelete(null);
                                }}>
                                  <AlertDialogTrigger asChild>
                                    <DropdownMenuItem 
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        setDocumentToDelete(doc.id);
                                      }}
                                      className="text-red-600"
                                    >
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Delete
                                    </DropdownMenuItem>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        This will permanently delete the document "{doc.name}". 
                                        This action cannot be undone.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDeleteDocument(doc.id)}
                                        className="bg-destructive text-destructive-foreground"
                                      >
                                        {deleteDocument.isPending ? "Deleting..." : "Delete"}
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8">
              <FileText className="mx-auto h-12 w-12 text-neutral-300" />
              <h3 className="mt-4 text-lg font-medium text-neutral-700">No documents found</h3>
              <p className="mt-1 text-neutral-500">
                {searchTerm || filterType !== "all" || filterStatus !== "all" ? 
                  "Try adjusting your search or filters" : 
                  "Upload your first document to get started"}
              </p>
              {canEdit && (!searchTerm && filterType === "all" && filterStatus === "all") && (
                <Button 
                  onClick={() => setIsUploadModalOpen(true)}
                  className="mt-4"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Upload Document
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Upload Document Modal */}
      <UploadDocumentModal 
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
    </div>
  );
}
