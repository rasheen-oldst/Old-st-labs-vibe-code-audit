import { useState, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Document, BusinessDocument } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { useModal } from "@/contexts/modal-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDocumentContent } from "@/lib/format-document-content";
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { 
  FileText, 
  Eye, 
  Download, 
  MoreHorizontal, 
  Plus, 
  Search, 
  Filter,
  Trash2,
  FileEdit,
  FileClock,
  Archive,
  Play,
  Globe,
  Lock,
  Copy,
  Check
} from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import UploadDocumentModal from "@/components/modals/upload-document-modal";
// BusinessDocumentModal is now managed globally
import EditBusinessDocumentModal from "@/components/modals/edit-business-document-modal";
import EditDocumentModal from "@/components/modals/edit-document-modal";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export default function Documents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { openBusinessDocModal } = useModal();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  
  // 1) Prove whether the page is remounting (not just the modal)
  const mountId = useRef(crypto.randomUUID());
  useEffect(() => console.log('📄 Documents MOUNT', mountId.current), []);
  useEffect(() => () => console.log('📄 Documents UNMOUNT', mountId.current), []);
  
  // Modal is now managed globally - no local state needed
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [documentToDelete, setDocumentToDelete] = useState<number | null>(null);
  const [currentTab, setCurrentTab] = useState<string>(() => {
    // Load last selected tab from localStorage, default to "business" for new users
    return localStorage.getItem('documents-tab') || "business";
  });
  const [businessDocFilter, setBusinessDocFilter] = useState<string>("all");
  const [businessStatusFilter, setBusinessStatusFilter] = useState<string>("all");
  const [documentToPublish, setDocumentToPublish] = useState<number | null>(null);
  const [documentToArchive, setDocumentToArchive] = useState<number | null>(null);
  const [copiedDocId, setCopiedDocId] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [documentToEdit, setDocumentToEdit] = useState<BusinessDocument | null>(null);
  const [isEditDocumentModalOpen, setIsEditDocumentModalOpen] = useState(false);
  const [generalDocumentToEdit, setGeneralDocumentToEdit] = useState<Document | null>(null);
  
  // Modal functions now come from global context
  const handleCreateDocument = useCallback(() => {
    openBusinessDocModal();
  }, [openBusinessDocModal]);
  
  // Fetch regular documents - allow refetching to show updates immediately
  const { 
    data: documents, 
    isLoading 
  } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
    staleTime: 0, // Always consider data stale so updates show immediately
    refetchOnWindowFocus: false,
    refetchOnMount: true, // Refetch when component mounts to see updates
    refetchOnReconnect: false,
  });
  
  // Fetch business documents - allow refetching to show updates immediately
  const {
    data: businessDocuments,
    isLoading: isLoadingBusinessDocs
  } = useQuery<BusinessDocument[]>({
    queryKey: ["/api/business-documents"],
    staleTime: 0, // Always consider data stale so updates show immediately
    refetchOnWindowFocus: false,
    refetchOnMount: true, // Refetch when component mounts to see updates
    refetchOnReconnect: false,
  });
  
  // Fetch company data to check if user is a director
  const { data: currentCompany } = useQuery({
    queryKey: ["/api/companies/current-org"],
    staleTime: 10 * 60 * 1000,
  });
  
  // Check if current user is a director
  const isDirector = currentCompany?.directors?.some((director: any) => 
    director.email && user?.email && director.email.toLowerCase() === user.email.toLowerCase()
  ) ?? false;
  
  // Delete document mutation
  const deleteDocument = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/documents/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/documents"] });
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
  
  // Delete business document mutation
  const deleteBusinessDocument = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/business-documents/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/business-documents"] });
      toast({
        title: "Document deleted",
        description: "The business document has been successfully deleted.",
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
  
  // Publish business document mutation 
  const publishBusinessDocument = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("POST", `/api/business-documents/${id}/publish`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to publish document");
      }
      return response.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/business-documents"] });
      toast({
        title: "Document published",
        description: "The document has been published successfully.",
      });
      setDocumentToPublish(null);
    },
    onError: (error: Error) => {
      const isDirectorError = error.message?.includes("Only directors can publish");
      
      toast({
        title: isDirectorError ? "Director Approval Required" : "Publish failed",
        description: isDirectorError 
          ? "Only directors can publish documents. Please contact a director listed in the Organisation Profile to approve and publish this document."
          : error.message,
        variant: "destructive",
      });
    },
  });
  
  // Archive business document mutation
  const archiveBusinessDocument = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("POST", `/api/business-documents/${id}/archive`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/business-documents"] });
      toast({
        title: "Document archived",
        description: "The document has been archived successfully.",
      });
      setDocumentToArchive(null);
    },
    onError: (error) => {
      toast({
        title: "Archive failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Handle document deletion
  const handleDeleteDocument = (id: number) => {
    if (currentTab === "regular") {
      deleteDocument.mutate(id);
    } else {
      deleteBusinessDocument.mutate(id);
    }
  };
  
  // Handle business document publishing
  const handlePublishDocument = (id: number) => {
    publishBusinessDocument.mutate(id);
  };
  
  // Handle business document archiving
  const handleArchiveDocument = (id: number) => {
    archiveBusinessDocument.mutate(id);
  };
  
  // Toggle document public status
  const toggleDocumentPublic = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("PATCH", `/api/documents/${id}/toggle-public`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/documents"] });
      toast({
        title: "Document visibility updated",
        description: "The document's public access has been toggled successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to toggle visibility",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Copy public link to clipboard
  const handleCopyPublicLink = (doc: Document) => {
    if (!doc.publicAccessToken) return;
    
    // Use friendly URL if available, otherwise fall back to token URL
    const publicUrl = doc.companyUniqueId && doc.publicSlug
      ? `${window.location.origin}/companies/${doc.companyUniqueId}/documents/${doc.publicSlug}`
      : `${window.location.origin}/api/public-documents/${doc.publicAccessToken}`;
    
    navigator.clipboard.writeText(publicUrl);
    setCopiedDocId(doc.id);
    
    toast({
      title: "Link copied",
      description: "Public link copied to clipboard",
    });
    
    // Reset copied state after 2 seconds
    setTimeout(() => setCopiedDocId(null), 2000);
  };
  
  // Filter and search regular documents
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
  
  // Filter and search business documents
  const filteredBusinessDocs = businessDocuments?.filter(doc => {
    let matchesSearch = true;
    let matchesType = true;
    let matchesStatus = true;
    
    if (searchTerm) {
      matchesSearch = doc.title.toLowerCase().includes(searchTerm.toLowerCase());
    }
    
    if (businessDocFilter && businessDocFilter !== "all") {
      matchesType = doc.type === businessDocFilter;
    }
    
    if (businessStatusFilter && businessStatusFilter !== "all") {
      if (businessStatusFilter === "ReviewDue") {
        // Check if document is published and review date is due (today or earlier)
        matchesStatus = doc.status.toLowerCase() === "published" && 
          (doc.reviewDate ? new Date(doc.reviewDate) <= new Date() : false);
      } else {
        // Case insensitive comparison
        matchesStatus = doc.status.toLowerCase() === businessStatusFilter.toLowerCase();
      }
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
  
  // Get unique business document types and statuses
  const businessDocTypes = businessDocuments?.length
    ? businessDocuments.map(doc => doc.type)
        .filter((value, index, self) => self.indexOf(value) === index)
    : [];
    
  const businessDocStatuses = businessDocuments?.length
    ? businessDocuments.map(doc => doc.status)
        .filter((value, index, self) => self.indexOf(value) === index)
    : [];
  
  // Format regular document status for display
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
  
  // Format business document status for display
  const formatBusinessStatus = (status: string) => {
    // Convert status to lowercase for case-insensitive comparison
    const statusLower = status.toLowerCase();
    
    switch (statusLower) {
      case "draft":
        return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Draft</Badge>;
      case "published":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Published</Badge>;
      case "reviewdue":
        return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Review Due</Badge>;
      case "archived":
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Archived</Badge>;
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
        <p className="text-neutral-500">
          Manage your company documents, policies, procedures, and files
        </p>
      </div>
      
      <Tabs value={currentTab} onValueChange={(val) => {
        setCurrentTab(val);
        localStorage.setItem('documents-tab', val);
      }}>
        <TabsList className="mb-6">
          <TabsTrigger value="regular">General Documents</TabsTrigger>
          <TabsTrigger value="business">Business Documents</TabsTrigger>
        </TabsList>
        
        <TabsContent value="regular">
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
                            <div className="flex items-center gap-2">
                              {formatStatus(doc.status)}
                              {doc.isPublic ? (
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                  <Globe className="h-3 w-3 mr-1" />
                                  Public
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">
                                  <Lock className="h-3 w-3 mr-1" />
                                  Private
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-neutral-600">
                            {doc.expirationDate ? format(new Date(doc.expirationDate), 'MMM dd, yyyy') : 'N/A'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end items-center space-x-1">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                title="View"
                                onClick={() => {
                                  const url = doc.isPublic && doc.publicAccessToken
                                    ? `/api/public-documents/${doc.publicAccessToken}`
                                    : `/api/documents/${doc.id}/view`;
                                  window.open(url, '_blank');
                                }}
                                data-testid={`button-view-${doc.id}`}
                              >
                                <Eye className="h-4 w-4 text-primary" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                title="Download"
                                onClick={() => {
                                  const url = doc.isPublic && doc.publicAccessToken
                                    ? `/api/public-documents/${doc.publicAccessToken}`
                                    : `/api/documents/${doc.id}/view`;
                                  window.open(url, '_blank');
                                }}
                                data-testid={`button-download-${doc.id}`}
                              >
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
                                    <DropdownMenuItem 
                                      onSelect={() => {
                                        setGeneralDocumentToEdit(doc);
                                        setIsEditDocumentModalOpen(true);
                                      }}
                                    >
                                      Edit details
                                    </DropdownMenuItem>
                                    <DropdownMenuItem 
                                      onSelect={() => toggleDocumentPublic.mutate(doc.id)}
                                      data-testid={`button-toggle-public-${doc.id}`}
                                    >
                                      {doc.isPublic ? (
                                        <>
                                          <Lock className="mr-2 h-4 w-4" />
                                          Make Private
                                        </>
                                      ) : (
                                        <>
                                          <Globe className="mr-2 h-4 w-4" />
                                          Make Public
                                        </>
                                      )}
                                    </DropdownMenuItem>
                                    {doc.isPublic && doc.publicAccessToken && (
                                      <DropdownMenuItem 
                                        onSelect={() => handleCopyPublicLink(doc)}
                                        data-testid={`button-copy-link-${doc.id}`}
                                      >
                                        {copiedDocId === doc.id ? (
                                          <>
                                            <Check className="mr-2 h-4 w-4 text-green-600" />
                                            Copied!
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="mr-2 h-4 w-4" />
                                            Copy Public Link
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                    )}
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
        </TabsContent>
        
        <TabsContent value="business">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between space-y-2 sm:space-y-0">
              <CardTitle>Business Documents</CardTitle>
              {canEdit && (
                <Button onClick={handleCreateDocument}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Business Document
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {/* Status Tabs */}
              <Tabs defaultValue="all" className="mb-6">
                <TabsList>
                  <TabsTrigger value="all" onClick={() => setBusinessStatusFilter("all")}>All</TabsTrigger>
                  <TabsTrigger value="Draft" onClick={() => setBusinessStatusFilter("Draft")}>Draft</TabsTrigger>
                  <TabsTrigger value="Published" onClick={() => setBusinessStatusFilter("Published")}>Published</TabsTrigger>
                  <TabsTrigger value="ReviewDue" onClick={() => setBusinessStatusFilter("ReviewDue")}>Review Due</TabsTrigger>
                  <TabsTrigger value="Archived" onClick={() => setBusinessStatusFilter("Archived")}>Archived</TabsTrigger>
                </TabsList>
              </Tabs>
                
              {/* Search and filters */}
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
                  <Input
                    placeholder="Search business documents..."
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <div className="w-40">
                    <Select 
                      value={businessDocFilter} 
                      onValueChange={(value) => setBusinessDocFilter(value)}
                    >
                      <SelectTrigger>
                        <div className="flex items-center">
                          <Filter className="mr-2 h-4 w-4" />
                          <SelectValue placeholder="Type" />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="Strategy">Strategy</SelectItem>
                        <SelectItem value="Policy">Policy</SelectItem>
                        <SelectItem value="Procedure">Procedure</SelectItem>
                        <SelectItem value="Checklist">Checklist</SelectItem>
                        <SelectItem value="Form">Form</SelectItem>
                        <SelectItem value="Manual">Manual</SelectItem>
                        <SelectItem value="Plan">Plan</SelectItem>
                        <SelectItem value="Report">Report</SelectItem>
                        <SelectItem value="Template">Template</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              
              {/* Business Documents table */}
              {isLoadingBusinessDocs ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : filteredBusinessDocs && filteredBusinessDocs.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document ID</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Version</TableHead>
                        <TableHead>Review Date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredBusinessDocs.map((doc) => (
                        <TableRow key={doc.id} className="hover:bg-neutral-50">
                          <TableCell>
                            <div className="flex items-center">
                              <span className="font-medium text-neutral-800">{doc.documentId}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center">
                              <FileText className="text-blue-500 mr-2 h-5 w-5" />
                              <button 
                                className="font-medium text-neutral-800 hover:text-blue-600 text-left underline-offset-4 hover:underline transition-colors cursor-pointer"
                                onClick={() => {
                                  // For business documents, create a new tab with the content
                                  // since they're stored as content in the database
                                  if (doc.content) {
                                    const newWindow = window.open('', '_blank');
                                    if (newWindow) {
                                      newWindow.document.write(`
                                        <html>
                                          <head>
                                            <title>${doc.title} - ${doc.documentId}</title>
                                            <style>
                                              body {
                                                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
                                                line-height: 1.6;
                                                color: #333;
                                                max-width: 800px;
                                                margin: 0 auto;
                                                padding: 2rem;
                                              }
                                              h1, h2, h3, h4, h5, h6 {
                                                margin-top: 1.5em;
                                                margin-bottom: 0.5em;
                                              }
                                              p {
                                                margin-bottom: 1em;
                                              }
                                              pre {
                                                background: #f5f5f5;
                                                padding: 1em;
                                                border-radius: 5px;
                                                overflow: auto;
                                              }
                                              code {
                                                background: #f5f5f5;
                                                padding: 0.2em 0.4em;
                                                border-radius: 3px;
                                              }
                                              blockquote {
                                                border-left: 4px solid #ddd;
                                                padding-left: 1em;
                                                color: #666;
                                              }
                                              .document-header {
                                                border-bottom: 1px solid #eee;
                                                margin-bottom: 2em;
                                                padding-bottom: 1em;
                                              }
                                              .document-info {
                                                font-size: 0.9em;
                                                color: #666;
                                                margin-bottom: 1em;
                                              }
                                              /* Prose styling */
                                              .prose {
                                                color: #333;
                                              }
                                              .prose h1 {
                                                font-size: 2rem;
                                                font-weight: 700;
                                                margin-top: 1.5rem;
                                                margin-bottom: 1rem;
                                              }
                                              .prose h2 {
                                                font-size: 1.5rem;
                                                font-weight: 600;
                                                margin-top: 1.4rem;
                                                margin-bottom: 0.8rem;
                                              }
                                              .prose h3 {
                                                font-size: 1.25rem;
                                                font-weight: 600;
                                                margin-top: 1.3rem;
                                                margin-bottom: 0.6rem;
                                              }
                                              .prose p {
                                                margin-top: 0.5rem;
                                                margin-bottom: 1rem;
                                              }
                                              .prose ul, .prose ol {
                                                margin-left: 2rem;
                                                margin-bottom: 1rem;
                                              }
                                              .prose strong {
                                                font-weight: 600;
                                              }
                                            </style>
                                          </head>
                                          <body>
                                            <div class="document-header">
                                              <h1>${doc.title}</h1>
                                              <div class="document-info">
                                                <p><strong>Document Control Information</strong></p>
                                                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                                                  <p>Document ID: ${doc.documentId}</p>
                                                  <p>Status: ${doc.status}</p>
                                                  <p>Version: ${doc.version}</p>
                                                  <p>Type: ${doc.type}</p>
                                                  ${doc.createdAt ? `<p>Date created: ${format(new Date(doc.createdAt), 'MMM dd, yyyy')}</p>` : ''}
                                                  ${doc.reviewDate ? `<p>Review date: ${format(new Date(doc.reviewDate), 'MMM dd, yyyy')}</p>` : ''}
                                                  ${doc.isoStandard && doc.isoStandard !== "None" ? `<p>ISO Standard: ${doc.isoStandard}</p>` : ''}
                                                  ${doc.creatorName ? `<p>Creator: ${doc.creatorName}</p>` : ''}
                                                </div>
                                              </div>
                                            </div>
                                            <div class="prose prose-lg max-w-none">
                                              ${formatDocumentContent(doc.content)}
                                            </div>
                                          </body>
                                        </html>
                                      `);
                                      newWindow.document.close();
                                    }
                                  }
                                }}
                              >
                                {doc.title}
                              </button>
                            </div>
                          </TableCell>
                          <TableCell className="text-neutral-600">{doc.type}</TableCell>
                          <TableCell>{formatBusinessStatus(doc.status)}</TableCell>
                          <TableCell className="text-neutral-600">{doc.version}</TableCell>
                          <TableCell className="text-neutral-600">
                            {doc.reviewDate ? format(new Date(doc.reviewDate), 'MMM dd, yyyy') : 'N/A'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end items-center space-x-1">
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                title="View Document"
                                onClick={() => {
                                  // For business documents, create a new tab with the content
                                  // since they're stored as content in the database
                                  if (doc.content) {
                                    const newWindow = window.open('', '_blank');
                                    if (newWindow) {
                                      newWindow.document.write(`
                                        <html>
                                          <head>
                                            <title>${doc.title} - ${doc.documentId}</title>
                                            <style>
                                              body {
                                                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
                                                line-height: 1.6;
                                                color: #333;
                                                max-width: 800px;
                                                margin: 0 auto;
                                                padding: 2rem;
                                              }
                                              h1, h2, h3, h4, h5, h6 {
                                                margin-top: 1.5em;
                                                margin-bottom: 0.5em;
                                              }
                                              p {
                                                margin-bottom: 1em;
                                              }
                                              pre {
                                                background: #f5f5f5;
                                                padding: 1em;
                                                border-radius: 5px;
                                                overflow: auto;
                                              }
                                              code {
                                                background: #f5f5f5;
                                                padding: 0.2em 0.4em;
                                                border-radius: 3px;
                                              }
                                              blockquote {
                                                border-left: 4px solid #ddd;
                                                padding-left: 1em;
                                                color: #666;
                                              }
                                              .document-header {
                                                border-bottom: 1px solid #eee;
                                                margin-bottom: 2em;
                                                padding-bottom: 1em;
                                              }
                                              .document-info {
                                                font-size: 0.9em;
                                                color: #666;
                                                margin-bottom: 1em;
                                              }
                                              /* Prose styling */
                                              .prose {
                                                color: #333;
                                              }
                                              .prose h1 {
                                                font-size: 2rem;
                                                font-weight: 700;
                                                margin-top: 1.5rem;
                                                margin-bottom: 1rem;
                                              }
                                              .prose h2 {
                                                font-size: 1.5rem;
                                                font-weight: 600;
                                                margin-top: 1.4rem;
                                                margin-bottom: 0.8rem;
                                              }
                                              .prose h3 {
                                                font-size: 1.25rem;
                                                font-weight: 600;
                                                margin-top: 1.3rem;
                                                margin-bottom: 0.6rem;
                                              }
                                              .prose p {
                                                margin-top: 0.5rem;
                                                margin-bottom: 1rem;
                                              }
                                              .prose ul, .prose ol {
                                                margin-left: 2rem;
                                                margin-bottom: 1rem;
                                              }
                                              .prose strong {
                                                font-weight: 600;
                                              }
                                            </style>
                                          </head>
                                          <body>
                                            <div class="document-header">
                                              <h1>${doc.title}</h1>
                                              <div class="document-info">
                                                <p><strong>Document Control Information</strong></p>
                                                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                                                  <p>Document ID: ${doc.documentId}</p>
                                                  <p>Status: ${doc.status}</p>
                                                  <p>Version: ${doc.version}</p>
                                                  <p>Type: ${doc.type}</p>
                                                  ${doc.createdAt ? `<p>Date created: ${format(new Date(doc.createdAt), 'MMM dd, yyyy')}</p>` : ''}
                                                  ${doc.reviewDate ? `<p>Review date: ${format(new Date(doc.reviewDate), 'MMM dd, yyyy')}</p>` : ''}
                                                  ${doc.isoStandard && doc.isoStandard !== "None" ? `<p>ISO Standard: ${doc.isoStandard}</p>` : ''}
                                                  ${doc.creatorName ? `<p>Creator: ${doc.creatorName}</p>` : ''}
                                                </div>
                                              </div>
                                            </div>
                                            <div class="prose prose-lg max-w-none">
                                              ${formatDocumentContent(doc.content)}
                                            </div>
                                          </body>
                                        </html>
                                      `);
                                      newWindow.document.close();
                                    }
                                  }
                                }}
                              >
                                <Eye className="h-4 w-4 text-primary" />
                              </Button>
                              
                              {canEdit && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon">
                                      <MoreHorizontal className="h-4 w-4 text-neutral-600" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        setDocumentToEdit(doc);
                                        setIsEditModalOpen(true);
                                      }}
                                    >
                                      <FileEdit className="mr-2 h-4 w-4" />
                                      Edit document
                                    </DropdownMenuItem>
                                    
                                    {doc.status === "Draft" && isDirector && (
                                      <AlertDialog open={documentToPublish === doc.id} onOpenChange={(open) => {
                                        if (!open) setDocumentToPublish(null);
                                      }}>
                                        <AlertDialogTrigger asChild>
                                          <DropdownMenuItem 
                                            onSelect={(e) => {
                                              e.preventDefault();
                                              setDocumentToPublish(doc.id);
                                            }}
                                            className="text-green-600"
                                          >
                                            <Play className="mr-2 h-4 w-4" />
                                            Publish
                                          </DropdownMenuItem>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                          <AlertDialogHeader>
                                            <AlertDialogTitle>Publish document?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                              This will publish "{doc.title}" making it available to all users.
                                              A review date will be automatically set.
                                            </AlertDialogDescription>
                                          </AlertDialogHeader>
                                          <AlertDialogFooter>
                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                            <AlertDialogAction
                                              onClick={() => handlePublishDocument(doc.id)}
                                              className="bg-green-600 text-white"
                                            >
                                              {publishBusinessDocument.isPending ? "Publishing..." : "Publish"}
                                            </AlertDialogAction>
                                          </AlertDialogFooter>
                                        </AlertDialogContent>
                                      </AlertDialog>
                                    )}
                                    
                                    {doc.status === "Draft" && !isDirector && (
                                      <DropdownMenuItem 
                                        disabled
                                        className="text-muted-foreground"
                                      >
                                        <Play className="mr-2 h-4 w-4" />
                                        Publish (Directors Only)
                                      </DropdownMenuItem>
                                    )}
                                    
                                    {doc.status === "Published" && (
                                      <AlertDialog open={documentToArchive === doc.id} onOpenChange={(open) => {
                                        if (!open) setDocumentToArchive(null);
                                      }}>
                                        <AlertDialogTrigger asChild>
                                          <DropdownMenuItem 
                                            onSelect={(e) => {
                                              e.preventDefault();
                                              setDocumentToArchive(doc.id);
                                            }}
                                            className="text-amber-600"
                                          >
                                            <Archive className="mr-2 h-4 w-4" />
                                            Archive
                                          </DropdownMenuItem>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                          <AlertDialogHeader>
                                            <AlertDialogTitle>Archive document?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                              This will archive "{doc.title}" making it no longer active.
                                            </AlertDialogDescription>
                                          </AlertDialogHeader>
                                          <AlertDialogFooter>
                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                            <AlertDialogAction
                                              onClick={() => handleArchiveDocument(doc.id)}
                                            >
                                              {archiveBusinessDocument.isPending ? "Archiving..." : "Archive"}
                                            </AlertDialogAction>
                                          </AlertDialogFooter>
                                        </AlertDialogContent>
                                      </AlertDialog>
                                    )}
                                    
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
                                            This will permanently delete the document "{doc.title}". 
                                            This action cannot be undone.
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                                          <AlertDialogAction
                                            onClick={() => handleDeleteDocument(doc.id)}
                                            className="bg-destructive text-destructive-foreground"
                                          >
                                            {deleteBusinessDocument.isPending ? "Deleting..." : "Delete"}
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
                  <h3 className="mt-4 text-lg font-medium text-neutral-700">No business documents found</h3>
                  <p className="mt-1 text-neutral-500">
                    {searchTerm || businessDocFilter !== "all" || businessStatusFilter !== "all" ? 
                      "Try adjusting your search or filters" : 
                      "Create your first business document to get started"}
                  </p>
                  {canEdit && (!searchTerm && businessDocFilter === "all" && businessStatusFilter === "all") && (
                    <Button 
                      onClick={handleCreateDocument}
                      className="mt-4"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Create Business Document
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      {/* Upload Document Modal */}
      <UploadDocumentModal 
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
      
      {/* Business Document Modal is now managed globally in App.tsx */}
      
      {/* Edit Business Document Modal */}
      <EditBusinessDocumentModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setDocumentToEdit(null);
        }}
        document={documentToEdit}
      />
      
      {/* Edit General Document Modal */}
      <EditDocumentModal
        isOpen={isEditDocumentModalOpen}
        onClose={() => {
          setIsEditDocumentModalOpen(false);
          setGeneralDocumentToEdit(null);
        }}
        document={generalDocumentToEdit}
      />
    </div>
  );
}
