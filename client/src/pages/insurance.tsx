import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Insurance as InsuranceType } from "@shared/schema";
import { PDFViewer } from "@/components/pdf-viewer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Loader2, Shield, FileText, CalendarClock, 
  Plus, Trash2, Edit, Save, X, AlertTriangle,
  CheckCircle, BadgeInfo, ArchiveIcon, FileCheck,
  CircleDollarSign, Clipboard, Eye, Search,
  Download
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { format, differenceInDays, parseISO } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

// Create a form schema for insurance
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];

// Helper function to clean currency input
function cleanCurrencyValue(value: string): string {
  // Remove currency symbols, spaces, and commas, keep only numbers and decimals
  return value.replace(/[£$€¥₹₽¢₦₨₩₪₫₡₲₴₵₸₼₾₿\s,]/g, '');
}

// Helper function to format currency for display
function formatCurrency(value: string | number | null): string {
  if (!value) return "-";
  
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numValue)) return "-";
  
  // Format with British pound symbol and proper number formatting
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(numValue);
}

// Helper function to invalidate all related queries
function invalidateRelatedQueries(queryClient: any, refetch: any) {
  // Invalidate the cache to fetch fresh data
  queryClient.invalidateQueries({ queryKey: ["/api/insurances"] });
  // Also invalidate dashboard and compliance queries that depend on insurance data
  queryClient.invalidateQueries({ queryKey: ["/api/certifications"] });
  queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
  // Invalidate compliance status endpoints 
  queryClient.invalidateQueries({ queryKey: ["/api/public/companies"] });
  queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
  // Force immediate refetch
  refetch();
}

const insuranceFormSchema = z.object({
  type: z.string().min(2, { message: "Type is required and must be at least 2 characters" }),
  issuer: z.string().min(2, { message: "Issuer is required and must be at least 2 characters" }),
  policyNumber: z.string().optional(),
  value: z.string()
    .min(1, { message: "Coverage amount is required" })
    .refine((val) => {
      const cleaned = cleanCurrencyValue(val);
      return !isNaN(parseFloat(cleaned)) && parseFloat(cleaned) > 0;
    }, { message: "Please enter a valid coverage amount" }),
  expiryDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Please enter a valid date",
  }),
  certificateFile: z
    .any()
    .optional()
    .refine((file) => {
      if (!file || file === "" || typeof file === "string") return true;
      return file instanceof File && file.size <= MAX_FILE_SIZE;
    }, "File size must be less than 5MB")
    .refine((file) => {
      if (!file || file === "" || typeof file === "string") return true;
      return file instanceof File && ACCEPTED_FILE_TYPES.includes(file.type);
    }, "Only PDF and image files are allowed"),
  status: z.enum(["current", "renewal_due", "expired", "archived"]).optional(),
});

type InsuranceFormValues = z.infer<typeof insuranceFormSchema>;

// Function to determine insurance status based on expiration date
function getStatusFromDate(expiryDateStr: string): "current" | "renewal_due" | "expired" {
  try {
    const expiryDate = parseISO(expiryDateStr);
    const today = new Date();
    const daysUntilExpiry = differenceInDays(expiryDate, today);
    
    if (daysUntilExpiry < 0) {
      return "expired";
    } else if (daysUntilExpiry <= 30) {
      return "renewal_due";
    } else {
      return "current";
    }
  } catch (error) {
    // If date parsing fails, default to expired
    return "expired";
  }
}

// Helper component for status badge
function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "current":
      return (
        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
          <CheckCircle className="h-3 w-3 mr-1" />
          Current
        </Badge>
      );
    case "renewal_due":
      return (
        <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">
          <AlertTriangle className="h-3 w-3 mr-1" />
          Renewal Due
        </Badge>
      );
    case "expired":
      return (
        <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
          <AlertTriangle className="h-3 w-3 mr-1" />
          Expired
        </Badge>
      );
    case "archived":
      return (
        <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">
          <ArchiveIcon className="h-3 w-3 mr-1" />
          Archived
        </Badge>
      );
    default:
      return (
        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
          <BadgeInfo className="h-3 w-3 mr-1" />
          {status}
        </Badge>
      );
  }
}

export default function InsurancePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState<string>("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState<boolean>(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState<boolean>(false);
  const [editingInsurance, setEditingInsurance] = useState<InsuranceType | null>(null);
  const [certificatePreview, setCertificatePreview] = useState<string | null>(null);
  const [isCertificateViewerOpen, setIsCertificateViewerOpen] = useState<boolean>(false);
  const [currentCertificate, setCurrentCertificate] = useState<string | null>(null);
  
  // Insurance list query
  const { data: insurances, isLoading, refetch } = useQuery<InsuranceType[]>({
    queryKey: ["/api/insurances"],
    staleTime: 0, // Always consider data stale to force refresh
    gcTime: 0, // Don't cache for long to ensure fresh data
  });
  
  // Set up form
  const form = useForm<InsuranceFormValues>({
    resolver: zodResolver(insuranceFormSchema),
    defaultValues: {
      type: "",
      issuer: "",
      policyNumber: "",
      value: "",
      expiryDate: format(new Date(), "yyyy-MM-dd"),
      status: "current",
    },
  });
  
  // Create insurance mutation
  const createInsurance = useMutation({
    mutationFn: async (data: InsuranceFormValues) => {
      // Clean the currency value before sending to backend
      const cleanedData = {
        ...data,
        value: cleanCurrencyValue(data.value)
      };
      
      // Handle file upload if there is one
      if (cleanedData.certificateFile instanceof File) {
        const reader = new FileReader();
        const certificateDataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(cleanedData.certificateFile);
        });
        
        // Replace the file object with the data URL
        cleanedData.certificateFile = certificateDataUrl;
      }
      
      // Set the status based on expiry date
      cleanedData.status = getStatusFromDate(cleanedData.expiryDate);
      
      const res = await apiRequest("POST", "/api/insurances", cleanedData);
      return await res.json();
    },
    onSuccess: () => {
      // Clear the form and close the dialog
      form.reset();
      setIsAddDialogOpen(false);
      setIsViewDialogOpen(false);
      setCertificatePreview(null);
      
      // Invalidate all related queries
      invalidateRelatedQueries(queryClient, refetch);
      
      toast({
        title: "Insurance added",
        description: "The insurance record has been successfully added.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to add insurance",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Update insurance mutation
  const updateInsurance = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: InsuranceFormValues }) => {
      // Clean the currency value before sending to backend
      const cleanedData = {
        ...data,
        value: cleanCurrencyValue(data.value)
      };
      
      // Handle file upload if there is one
      if (cleanedData.certificateFile instanceof File) {
        const reader = new FileReader();
        const certificateDataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(cleanedData.certificateFile);
        });
        
        // Replace the file object with the data URL
        cleanedData.certificateFile = certificateDataUrl;
      }
      
      // Set the status based on expiry date if not archived
      if (cleanedData.status !== "archived") {
        cleanedData.status = getStatusFromDate(cleanedData.expiryDate);
      }
      
      const res = await apiRequest("PUT", `/api/insurances/${id}`, cleanedData);
      return await res.json();
    },
    onSuccess: () => {
      // Clear the form and editing state
      form.reset();
      setEditingInsurance(null);
      setIsAddDialogOpen(false);
      setIsViewDialogOpen(false);
      setCertificatePreview(null);
      
      // Invalidate all related queries
      invalidateRelatedQueries(queryClient, refetch);
      
      toast({
        title: "Insurance updated",
        description: "The insurance record has been successfully updated.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to update insurance",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Delete insurance mutation
  const deleteInsurance = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/insurances/${id}`);
      return await res.json();
    },
    onSuccess: () => {
      // Invalidate all related queries
      invalidateRelatedQueries(queryClient, refetch);
      
      toast({
        title: "Insurance deleted",
        description: "The insurance record has been successfully deleted.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to delete insurance",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Archive insurance mutation
  const archiveInsurance = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("PUT", `/api/insurances/${id}`, { status: "archived" });
      return await res.json();
    },
    onSuccess: () => {
      // Invalidate all related queries
      invalidateRelatedQueries(queryClient, refetch);
      
      toast({
        title: "Insurance archived",
        description: "The insurance record has been archived.",
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to archive insurance",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Handle certificate file change
  const handleCertificateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    form.setValue("certificateFile", file);
    
    // Create a preview
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCertificatePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      // For PDF files, just show an icon
      setCertificatePreview("pdf");
    }
  };
  
  // Handle view button click
  const handleView = (insurance: InsuranceType) => {
    setEditingInsurance(insurance);
    
    // Parse the insurance data for the form
    form.reset({
      type: insurance.type,
      issuer: insurance.issuer,
      policyNumber: insurance.policyNumber || "",
      value: insurance.value || "",
      expiryDate: format(new Date(insurance.expiryDate), "yyyy-MM-dd"),
      status: insurance.status as "current" | "renewal_due" | "expired" | "archived",
    });
    
    // Set certificate preview if there is one
    if (insurance.certificateFile) {
      if (insurance.certificateFile.startsWith("data:image")) {
        setCertificatePreview(insurance.certificateFile);
      } else if (insurance.certificateFile.startsWith("data:application/pdf")) {
        setCertificatePreview("pdf");
      }
    }
    
    setIsViewDialogOpen(true);
  };
  
  // Handle add button click
  const handleAdd = () => {
    setEditingInsurance(null);
    form.reset({
      type: "",
      issuer: "",
      policyNumber: "",
      value: "",
      expiryDate: format(new Date(), "yyyy-MM-dd"),
      status: "current",
    });
    setCertificatePreview(null);
    setIsAddDialogOpen(true);
  };
  
  // Filter insurances based on selected tab
  const filteredInsurances = insurances?.filter((insurance) => {
    // For "all" tab, exclude archived documents
    if (selectedTab === "all" && insurance.status === "archived") {
      return false;
    }
    
    // For other tabs, only show documents matching that status
    if (selectedTab !== "all" && insurance.status !== selectedTab) {
      return false;
    }
    
    return true;
  });
  
  // Calculate counts for each status
  const counts = {
    current: insurances?.filter(insurance => insurance.status === "current").length || 0,
    renewal_due: insurances?.filter(insurance => insurance.status === "renewal_due").length || 0,
    expired: insurances?.filter(insurance => insurance.status === "expired").length || 0,
    archived: insurances?.filter(insurance => insurance.status === "archived").length || 0,
    // For "all", exclude archived
    all: insurances?.filter(insurance => insurance.status !== "archived").length || 0,
  };
  
  // Form submission handler
  function onSubmit(data: InsuranceFormValues) {
    // Validate the value field (coverage amount) is provided
    if (!data.value || data.value.trim() === '') {
      toast({
        title: "Validation Error",
        description: "Coverage amount is required",
        variant: "destructive",
      });
      form.setError('value', { 
        type: 'manual', 
        message: 'Coverage amount is required' 
      });
      return;
    }
    
    // Validate other required fields
    if (!data.type || data.type.trim() === '') {
      toast({
        title: "Validation Error",
        description: "Insurance type is required",
        variant: "destructive",
      });
      form.setError('type', { 
        type: 'manual',
        message: 'Insurance type is required' 
      });
      return;
    }
    
    if (!data.issuer || data.issuer.trim() === '') {
      toast({
        title: "Validation Error",
        description: "Issuer is required",
        variant: "destructive",
      });
      form.setError('issuer', { 
        type: 'manual',
        message: 'Issuer is required' 
      });
      return;
    }
    
    if (!data.expiryDate || data.expiryDate.trim() === '') {
      toast({
        title: "Validation Error",
        description: "Expiry date is required",
        variant: "destructive",
      });
      form.setError('expiryDate', { 
        type: 'manual',
        message: 'Expiry date is required' 
      });
      return;
    }

    // All validation passed, submit the form
    if (editingInsurance) {
      updateInsurance.mutate({ id: editingInsurance.id, data });
    } else {
      createInsurance.mutate(data);
    }
  }
  
  // Handle archive action
  const handleArchive = (id: number) => {
    archiveInsurance.mutate(id);
    setIsViewDialogOpen(false);
  };
  
  // Handle certificate view
  const handleViewCertificate = (certificate: string) => {
    // Ensure we have a valid certificate URL or data
    if (!certificate) {
      // Show error only if certificate is invalid
      toast({
        title: "Certificate Error",
        description: "No valid certificate found to display.",
        variant: "destructive",
      });
      return;
    }
    
    // For PDFs, open directly in a new tab
    if (certificate.startsWith('data:application/pdf')) {
      // Open PDF in a new tab
      const newWindow = window.open();
      if (newWindow) {
        newWindow.document.write(`
          <html>
            <head>
              <title>Insurance Certificate</title>
              <style>
                body, html { margin: 0; padding: 0; height: 100%; overflow: hidden; }
                iframe { width: 100%; height: 100%; border: none; }
              </style>
            </head>
            <body>
              <iframe src="${certificate}"></iframe>
            </body>
          </html>
        `);
        newWindow.document.close();
      } else {
        // If popup was blocked, tell the user
        toast({
          title: "Popup Blocked",
          description: "Please allow popups to view certificates in a new tab.",
          variant: "destructive",
        });
        
        // Fall back to the viewer
        setCurrentCertificate(certificate);
        setIsCertificateViewerOpen(true);
      }
    } else {
      // For images, use our existing viewer
      setCurrentCertificate(certificate);
      setIsCertificateViewerOpen(true);
    }
    
    // Log for debugging
    console.log("Opening certificate:", certificate.substring(0, 100) + "...");
  };
  
  // Check if user has permission to edit
  const canEdit = user?.role === "administrator" || user?.role === "user";
  
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-full max-w-md" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  
  return (
    <div>
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-semibold text-neutral-800 mb-1">Insurance Management</h2>
          <p className="text-neutral-500">View and manage insurance policies for your company</p>
        </div>
        {canEdit && (
          <Button onClick={handleAdd} className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            <span>Add Insurance</span>
          </Button>
        )}
      </div>
      
      {/* Status tabs */}
      <Tabs defaultValue="all" value={selectedTab} onValueChange={setSelectedTab} className="w-full mb-6">
        <TabsList className="grid grid-cols-5 w-full max-w-xl">
          <TabsTrigger value="all">
            All
            <span className="ml-1.5 inline-flex h-5 w-auto min-w-[20px] items-center justify-center rounded-full bg-primary/10 px-1.5 text-xs font-medium text-primary">
              {counts.all}
            </span>
          </TabsTrigger>
          <TabsTrigger value="current">
            Current
            <span className="ml-1.5 inline-flex h-5 w-auto min-w-[20px] items-center justify-center rounded-full bg-green-100 px-1.5 text-xs font-medium text-green-800">
              {counts.current}
            </span>
          </TabsTrigger>
          <TabsTrigger value="renewal_due">
            Renewal Due
            <span className="ml-1.5 inline-flex h-5 w-auto min-w-[20px] items-center justify-center rounded-full bg-yellow-100 px-1.5 text-xs font-medium text-yellow-800">
              {counts.renewal_due}
            </span>
          </TabsTrigger>
          <TabsTrigger value="expired">
            Expired
            <span className="ml-1.5 inline-flex h-5 w-auto min-w-[20px] items-center justify-center rounded-full bg-red-100 px-1.5 text-xs font-medium text-red-800">
              {counts.expired}
            </span>
          </TabsTrigger>
          <TabsTrigger value="archived">
            Archived
            <span className="ml-1.5 inline-flex h-5 w-auto min-w-[20px] items-center justify-center rounded-full bg-gray-100 px-1.5 text-xs font-medium text-gray-800">
              {counts.archived}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
      

      
      {/* Insurance table */}
      {filteredInsurances && filteredInsurances.length > 0 ? (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Insurance Type</TableHead>
                  <TableHead>Issuer</TableHead>
                  <TableHead>Policy Number</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Certificate</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInsurances.map((insurance) => (
                  <TableRow key={insurance.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {insurance.type}
                        <StatusBadge status={insurance.status} />
                      </div>
                    </TableCell>
                    <TableCell>{insurance.issuer}</TableCell>
                    <TableCell>{insurance.policyNumber || "-"}</TableCell>
                    <TableCell>{format(new Date(insurance.expiryDate), "MMM d, yyyy")}</TableCell>
                    <TableCell>{formatCurrency(insurance.value)}</TableCell>
                    <TableCell>
                      {insurance.certificateFile ? (
                        <Button
                          variant="link"
                          className="p-0 h-auto text-primary hover:underline flex items-center"
                          onClick={(e) => {
                            // Prevent any form submission
                            e.preventDefault();
                            e.stopPropagation();
                            // View the certificate
                            handleViewCertificate(insurance.certificateFile || '');
                          }}
                        >
                          <FileCheck className="h-4 w-4 mr-1" />
                          View
                        </Button>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleView(insurance)}
                          className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Amend</span>
                        </Button>
                        
                        {canEdit && insurance.status === "archived" && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="flex items-center gap-1 text-red-500 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This action cannot be undone. This will permanently delete the insurance record.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteInsurance.mutate(insurance.id)}
                                  className="bg-red-500 hover:bg-red-600"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-8 text-center">
          <Shield className="h-12 w-12 text-neutral-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No Insurance Records Found</h3>
          <p className="text-neutral-500 mb-6 max-w-md mx-auto">
            {selectedTab !== "all" 
              ? `There are no insurance records with the "${selectedTab.replace('_', ' ')}" status.` 
              : "Start adding insurance records to keep track of your company's coverage."}
          </p>
          {canEdit && (
            <Button onClick={handleAdd} className="flex items-center gap-2 mx-auto">
              <Plus className="h-4 w-4" />
              <span>Add Insurance</span>
            </Button>
          )}
        </div>
      )}
      
      {/* Add Insurance Dialog */}
      <Dialog 
        open={isAddDialogOpen} 
        onOpenChange={(open) => {
          if (!open) {
            setIsAddDialogOpen(false);
            // We don't trigger any success toast here
            // Toast will only be shown by mutation success callbacks
          }
        }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Add Insurance
            </DialogTitle>
            <DialogDescription>
              Enter the details of the insurance policy
            </DialogDescription>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Insurance Type</FormLabel>
                    <FormControl>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        value={field.value}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select insurance type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Public Liability">Public Liability</SelectItem>
                          <SelectItem value="Employers' Liability">Employers' Liability</SelectItem>
                          <SelectItem value="Professional Indemnity">Professional Indemnity</SelectItem>
                          <SelectItem value="Directors & Officers">Directors & Officers</SelectItem>
                          <SelectItem value="General Liability">General Liability</SelectItem>
                          <SelectItem value="Product Liability">Product Liability</SelectItem>
                          <SelectItem value="Cyber Insurance">Cyber Insurance</SelectItem>
                          <SelectItem value="Property Insurance">Property Insurance</SelectItem>
                          <SelectItem value="Business Interruption">Business Interruption</SelectItem>
                          <SelectItem value="Commercial Auto">Commercial Auto</SelectItem>
                          <SelectItem value="Workers Compensation">Workers Compensation</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="issuer"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issuer</FormLabel>
                    <FormControl>
                      <Input placeholder="Insurance company name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="policyNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Policy Number</FormLabel>
                    <FormControl>
                      <Input placeholder="Policy number (optional)" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Value</FormLabel>
                    <FormControl>
                      <Input placeholder="Coverage amount" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="expiryDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiry Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="certificateFile"
                render={({ field: { value, onChange, ...fieldProps } }) => (
                  <FormItem>
                    <FormLabel>Certificate</FormLabel>
                    <FormControl>
                      <div className="flex flex-col gap-3">
                        <Input
                          type="file"
                          accept={ACCEPTED_FILE_TYPES.join(",")}
                          onChange={handleCertificateChange}
                          {...fieldProps}
                        />
                        
                        {certificatePreview && (
                          <div className="border rounded-md p-2 mt-2">
                            {certificatePreview === "pdf" ? (
                              <div className="flex items-center text-blue-600">
                                <FileText className="h-6 w-6 mr-2" />
                                <span>PDF Document</span>
                              </div>
                            ) : (
                              <img src={certificatePreview} alt="Certificate preview" className="max-h-32 object-contain" />
                            )}
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter className="gap-2 sm:gap-0">
                <Button variant="outline" type="button" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      
      {/* View/Edit Insurance Dialog */}
      <Dialog 
        open={isViewDialogOpen} 
        onOpenChange={(open) => {
          if (!open) {
            setIsViewDialogOpen(false);
            // We don't trigger any success toast here
            // Toast will only be shown by mutation success callbacks
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingInsurance ? `${editingInsurance.type} Insurance` : "View Insurance"}
            </DialogTitle>
            <DialogDescription>
              View or edit the insurance details
            </DialogDescription>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Insurance Type</FormLabel>
                    <FormControl>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        value={field.value}
                        disabled={!canEdit}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select insurance type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Public Liability">Public Liability</SelectItem>
                          <SelectItem value="Employers' Liability">Employers' Liability</SelectItem>
                          <SelectItem value="Professional Indemnity">Professional Indemnity</SelectItem>
                          <SelectItem value="Directors & Officers">Directors & Officers</SelectItem>
                          <SelectItem value="General Liability">General Liability</SelectItem>
                          <SelectItem value="Product Liability">Product Liability</SelectItem>
                          <SelectItem value="Cyber Insurance">Cyber Insurance</SelectItem>
                          <SelectItem value="Property Insurance">Property Insurance</SelectItem>
                          <SelectItem value="Business Interruption">Business Interruption</SelectItem>
                          <SelectItem value="Commercial Auto">Commercial Auto</SelectItem>
                          <SelectItem value="Workers Compensation">Workers Compensation</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="issuer"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issuer</FormLabel>
                    <FormControl>
                      <Input placeholder="Insurance company name" {...field} disabled={!canEdit} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="policyNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Policy Number</FormLabel>
                    <FormControl>
                      <Input placeholder="Policy number (optional)" {...field} disabled={!canEdit} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Value</FormLabel>
                    <FormControl>
                      <Input placeholder="Coverage amount" {...field} disabled={!canEdit} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="expiryDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expiry Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} disabled={!canEdit} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="certificateFile"
                render={({ field: { value, onChange, ...fieldProps } }) => (
                  <FormItem>
                    <FormLabel>Certificate</FormLabel>
                    <FormControl>
                      <div className="flex flex-col gap-3">
                        {canEdit && (
                          <Input
                            type="file"
                            accept={ACCEPTED_FILE_TYPES.join(",")}
                            onChange={handleCertificateChange}
                            {...fieldProps}
                          />
                        )}
                        
                        {certificatePreview && (
                          <div className="border rounded-md p-2 mt-2">
                            {certificatePreview === "pdf" ? (
                              <div className="flex items-center text-blue-600">
                                <FileText className="h-6 w-6 mr-2" />
                                <span>PDF Document</span>
                              </div>
                            ) : (
                              <img src={certificatePreview} alt="Certificate preview" className="max-h-32 object-contain" />
                            )}
                          </div>
                        )}
                        
                        {editingInsurance?.certificateFile && (
                          <Button
                            variant="link"
                            className="p-0 h-auto text-primary hover:underline flex items-center"
                            onClick={(e) => {
                              // Prevent any parent form submission
                              e.preventDefault();
                              e.stopPropagation();
                              // View the certificate
                              handleViewCertificate(editingInsurance.certificateFile || '');
                            }}
                          >
                            <FileCheck className="h-4 w-4 mr-1" />
                            View Certificate
                          </Button>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setIsViewDialogOpen(false)}
                >
                  Close
                </Button>
                
                {canEdit && editingInsurance && editingInsurance.status !== "archived" && (
                  <Button
                    variant="outline"
                    type="button"
                    className="border-amber-500 text-amber-600 hover:bg-amber-50"
                    onClick={() => handleArchive(editingInsurance.id)}
                  >
                    <ArchiveIcon className="h-4 w-4 mr-1" />
                    Archive
                  </Button>
                )}
                
                {canEdit && (
                  <Button type="submit">Save</Button>
                )}
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      
      {/* Certificate Viewer Dialog */}
      <Dialog 
        open={isCertificateViewerOpen} 
        onOpenChange={(open) => {
          if (!open) {
            setIsCertificateViewerOpen(false);
            // We don't trigger any success toast here
          }
        }}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Certificate Viewer</DialogTitle>
            <DialogDescription>
              View the insurance certificate
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-2 flex flex-col items-center">
            {currentCertificate && (
              <>
                {(currentCertificate && currentCertificate.startsWith('data:image')) ? (
                  <div className="w-full flex flex-col items-center">
                    <img 
                      src={currentCertificate} 
                      alt="Insurance Certificate" 
                      className="max-w-full max-h-[70vh] object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-full flex flex-col items-center border rounded bg-white">
                    {/* PDF Viewer component using PDF.js */}
                    <PDFViewer pdfData={currentCertificate || ''} />
                  </div>
                )}
                
                {!((currentCertificate && currentCertificate.startsWith('data:image'))) && (
                  <div className="flex justify-end mt-4">
                    <Button 
                      variant="outline" 
                      onClick={() => setIsCertificateViewerOpen(false)}
                    >
                      Close
                    </Button>
                  </div>
                )}
                
                {(currentCertificate && currentCertificate.startsWith('data:image')) && (
                  <div className="flex gap-4 mt-4">
                    <Button 
                      variant="outline" 
                      onClick={() => setIsCertificateViewerOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      onClick={() => {
                        // Create a temporary anchor and trigger a download
                        const link = document.createElement('a');
                        link.href = currentCertificate;
                        link.download = 'insurance-certificate.jpg';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      className="flex items-center gap-2"
                    >
                      <Download className="h-4 w-4" />
                      Download Image
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}