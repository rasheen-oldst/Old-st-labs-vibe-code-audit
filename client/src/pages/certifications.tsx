import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Certification as CertificationType } from "@shared/schema";

import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Loader2, FileCheck, FileText, CalendarClock, 
  Plus, Trash2, Edit, Save, X, AlertTriangle,
  CheckCircle, BadgeInfo, ArchiveIcon,
  Clipboard, Eye, Search, Download
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { format, differenceInDays, parseISO, addYears } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

// Create a form schema for certification
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];

const certificationFormSchema = z.object({
  type: z.string().min(2, { message: "Type is required and must be at least 2 characters" }),
  issuer: z.string().min(2, { message: "Issuer is required and must be at least 2 characters" }),
  certificationNumber: z.string().optional(),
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

type CertificationFormValues = z.infer<typeof certificationFormSchema>;

// Function to determine certification status based on expiration date
function getStatusFromDate(dateValue: string | Date | null): "current" | "renewal_due" | "expired" {
  try {
    if (!dateValue) {
      // No date provided, default to expired
      return "expired";
    }
    
    let expiryDate: Date;
    
    if (typeof dateValue === "string") {
      expiryDate = parseISO(dateValue);
    } else {
      expiryDate = dateValue;
    }
    
    // Check if the date is valid
    if (isNaN(expiryDate.getTime())) {
      return "expired";
    }
    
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
    console.error("Error calculating status from date:", error);
    // If date parsing fails, default to expired
    return "expired";
  }
}

// Helper component for status badge
function StatusBadge({ status }: { status: string }) {
  let badgeVariant: "outline" | "destructive" | "default" | "secondary" = "outline";
  let icon = <BadgeInfo className="h-4 w-4 mr-1" />;
  
  switch (status) {
    case "current":
      badgeVariant = "default";
      icon = <CheckCircle className="h-4 w-4 mr-1" />;
      break;
    case "renewal_due":
      badgeVariant = "secondary";
      icon = <AlertTriangle className="h-4 w-4 mr-1" />;
      break;
    case "expired":
      badgeVariant = "destructive";
      icon = <X className="h-4 w-4 mr-1" />;
      break;
    case "archived":
      badgeVariant = "outline";
      icon = <ArchiveIcon className="h-4 w-4 mr-1" />;
      break;
  }
  
  return (
    <Badge variant={badgeVariant as any} className="flex items-center capitalize">
      {icon}
      {status.replace('_', ' ')}
    </Badge>
  );
}

type CertificationFormProps = {
  initialData?: CertificationType;
  onSuccess: () => void;
  onCancel: () => void;
  isEditing?: boolean;
};

function CertificationForm({ initialData, onSuccess, onCancel, isEditing = false }: CertificationFormProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filePreview, setFilePreview] = useState<string | null>(initialData?.certificateFile || null);
  
  // Initialize form with initial data or defaults
  const form = useForm<CertificationFormValues>({
    resolver: zodResolver(certificationFormSchema),
    defaultValues: initialData 
      ? {
          type: initialData.type || '',
          issuer: initialData.issuer || '',
          certificationNumber: initialData.certificationNumber || '',
          expiryDate: initialData.expiryDate ? format(new Date(initialData.expiryDate), 'yyyy-MM-dd') : '',
          status: initialData.status || 'current',
        } 
      : {
          type: '',
          issuer: '',
          certificationNumber: '',
          expiryDate: '',
          status: 'current',
        },
  });
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    
    if (file) {
      // Set the file in the form
      form.setValue('certificateFile', file);
      
      // Create a file preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setFilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };
  
  const onSubmit = async (data: CertificationFormValues) => {
    setIsSubmitting(true);
    
    try {
      const formData = new FormData();
      
      // Set the status based on the expiry date
      // When editing, preserve archived status, otherwise calculate new status
      const status = (isEditing && initialData?.status === "archived") 
        ? "archived" 
        : getStatusFromDate(data.expiryDate);
      
      // Add all form fields to formData
      formData.append('type', data.type);
      formData.append('issuer', data.issuer);
      formData.append('certificationNumber', data.certificationNumber || '');
      formData.append('expiryDate', data.expiryDate);
      formData.append('status', status);
      
      // Add the file if it's a File object
      if (data.certificateFile instanceof File) {
        formData.append('certificateFile', data.certificateFile);
      } else if (initialData?.certificateFile && typeof data.certificateFile !== 'string') {
        // Keep existing file if no new one was selected
        formData.append('certificateFile', initialData.certificateFile);
      }
      
      // Send the data to the server
      if (isEditing && initialData) {
        // Update existing certification
        await apiRequest('PUT', `/api/certifications/${initialData.id}`, formData, true);
        toast({
          title: "Certification updated",
          description: "The certification has been successfully updated.",
        });
      } else {
        // Create new certification
        await apiRequest('POST', '/api/certifications', formData, true);
        toast({
          title: "Certification added",
          description: "The certification has been successfully added.",
        });
      }
      
      // Invalidate and force refresh the data
      await queryClient.invalidateQueries({ queryKey: ['/api/certifications'] });
      await queryClient.refetchQueries({ queryKey: ['/api/certifications'] });
      
      // Call onSuccess callback
      onSuccess();
    } catch (error) {
      console.error('Error submitting certification:', error);
      toast({
        title: "Error",
        description: "There was an error saving the certification. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            {/* Certification Type */}
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type of Certification</FormLabel>
                  <Select 
                    onValueChange={field.onChange} 
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select certification type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="ISO 9001:2015">ISO 9001:2015 - Quality Management</SelectItem>
                      <SelectItem value="ISO 14001:2015">ISO 14001:2015 - Environmental Management</SelectItem>
                      <SelectItem value="ISO 27001:2022">ISO 27001:2022 - Information Security</SelectItem>
                      <SelectItem value="ISO 45001:2018">ISO 45001:2018 - Occupational Health & Safety</SelectItem>
                      <SelectItem value="Cyber Essentials">Cyber Essentials</SelectItem>
                      <SelectItem value="Cyber Essentials Plus">Cyber Essentials Plus</SelectItem>
                      <SelectItem value="PAS 2060">PAS 2060 - Carbon Neutrality</SelectItem>
                      <SelectItem value="B Corp Certification">B Corp Certification</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Issuer */}
            <FormField
              control={form.control}
              name="issuer"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Certification Body</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. BSI, SGS, NQA" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Certification Number */}
            <FormField
              control={form.control}
              name="certificationNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Certification Number (Optional)</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. ISO-9001-12345" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Expiry Date */}
            <FormField
              control={form.control}
              name="expiryDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Expiry Date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e.target.value);
                        // Also update the status based on the new date
                        if (e.target.value) {
                          const newStatus = getStatusFromDate(e.target.value);
                          form.setValue('status', newStatus);
                        }
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            {/* Status */}
            {isEditing && (
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="current">Current</SelectItem>
                        <SelectItem value="renewal_due">Renewal Due</SelectItem>
                        <SelectItem value="expired">Expired</SelectItem>
                        <SelectItem value="archived">Archived</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
          
          <div className="space-y-4">
            {/* Certificate File Upload */}
            <FormItem>
              <FormLabel>Upload Certificate</FormLabel>
              <FormControl>
                <div className="border border-neutral-200 rounded-md p-4">
                  <div className="flex items-center justify-center flex-col">
                    {filePreview ? (
                      <div className="w-full">
                        <div className="bg-neutral-100 rounded-md p-4 mb-4 text-center">
                          <FileText className="h-10 w-10 text-neutral-400 mx-auto mb-2" />
                          <p className="text-sm text-neutral-600 mb-4">Certificate file uploaded</p>
                          
                          <div className="flex gap-2 justify-center mb-4">
                            {initialData?.certificateFile && (
                              <>
                                <a 
                                  href={`/api/files/certifications/${typeof initialData.certificateFile === 'string' && initialData.certificateFile.includes('/') 
                                    ? initialData.certificateFile.split('/').pop() 
                                    : initialData.certificateFile}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground"
                                >
                                  <Eye className="h-4 w-4 mr-1" /> View
                                </a>
                                <a 
                                  href={`/api/files/certifications/${typeof initialData.certificateFile === 'string' && initialData.certificateFile.includes('/') 
                                    ? initialData.certificateFile.split('/').pop() 
                                    : initialData.certificateFile}`}
                                  download={`${initialData.type || 'Certificate'}.pdf`}
                                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground"
                                >
                                  <Download className="h-4 w-4 mr-1" /> Download
                                </a>
                              </>
                            )}
                          </div>
                          
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={() => {
                              form.setValue('certificateFile', undefined);
                              setFilePreview(null);
                            }}
                          >
                            Remove & Upload Different File
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <FileCheck className="h-10 w-10 text-neutral-300 mb-2" />
                        <p className="text-sm text-neutral-500 mb-4">
                          Drag & drop your certificate or click to browse
                        </p>
                        <Button asChild variant="outline">
                          <label>
                            <input
                              type="file"
                              className="hidden"
                              onChange={handleFileChange}
                              accept=".pdf,.png,.jpg,.jpeg"
                            />
                            Select File
                          </label>
                        </Button>
                        <p className="text-xs text-neutral-400 mt-2">
                          PDF or image files, max 5MB
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </FormControl>
              <FormMessage>
                {form.formState.errors.certificateFile?.message?.toString()}
              </FormMessage>
            </FormItem>
          </div>
        </div>
        
        {/* Form Buttons */}
        <div className="flex justify-end space-x-2">
          <Button variant="outline" type="button" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? 'Update Certification' : 'Add Certification'}
          </Button>
        </div>
      </form>
    </Form>
  );
}

// Helper function to safely extract the filename from a certification file path
function getCertificateFileName(certificateFile: string | null): string | null {
  if (!certificateFile) return null;
  
  if (typeof certificateFile === 'string') {
    const parts = certificateFile.split('/');
    return parts.length > 1 ? parts[parts.length - 1] : certificateFile;
  }
  
  return certificateFile;
}

export default function CertificationsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingCertification, setEditingCertification] = useState<CertificationType | null>(null);
  const [deletingCertification, setDeletingCertification] = useState<CertificationType | null>(null);
  const [archivingCertification, setArchivingCertification] = useState<CertificationType | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Fetch certifications data
  const { data: certifications, isLoading, error, refetch } = useQuery<CertificationType[]>({
    queryKey: ['/api/certifications'],
    enabled: !!user,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0 // Always consider data stale to force refetch
  });
  
  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/certifications/${id}`);
    },
    onSuccess: async () => {
      toast({
        title: "Certification deleted",
        description: "The certification has been successfully deleted."
      });
      setDeletingCertification(null);
      
      // Force a complete refetch
      await queryClient.invalidateQueries({ queryKey: ['/api/certifications'] });
      await refetch();
    },
    onError: (error) => {
      console.error('Error deleting certification:', error);
      toast({
        title: "Error",
        description: "There was an error deleting the certification.",
        variant: "destructive",
      });
    }
  });
  
  // Archive mutation
  const archiveMutation = useMutation({
    mutationFn: async (certification: CertificationType) => {
      const formData = new FormData();
      
      // Add necessary fields to the form data
      formData.append('type', certification.type);
      formData.append('issuer', certification.issuer);
      formData.append('certificationNumber', certification.certificationNumber || '');
      formData.append('expiryDate', certification.expiryDate ? new Date(certification.expiryDate).toISOString() : '');
      formData.append('status', 'archived');
      
      // Include the certificate file if it exists
      if (certification.certificateFile) {
        formData.append('certificateFile', certification.certificateFile);
      }
      
      await apiRequest('PUT', `/api/certifications/${certification.id}`, formData, true);
    },
    onSuccess: async () => {
      toast({
        title: "Certification archived",
        description: "The certification has been successfully archived."
      });
      setArchivingCertification(null);
      
      // Force a complete refetch
      await queryClient.invalidateQueries({ queryKey: ['/api/certifications'] });
      await refetch();
    },
    onError: (error) => {
      console.error('Error archiving certification:', error);
      toast({
        title: "Error",
        description: "There was an error archiving the certification.",
        variant: "destructive",
      });
    }
  });
  
  // Filter certifications
  const filteredCertifications = certifications?.filter((certification) => {
    // Skip archived certifications unless explicitly showing them
    if (!showArchived && certification.status === "archived") return false;
    
    // Apply search filter if there's a search term
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        certification.type.toLowerCase().includes(searchLower) ||
        certification.issuer.toLowerCase().includes(searchLower) ||
        (certification.certificationNumber && certification.certificationNumber.toLowerCase().includes(searchLower))
      );
    }
    
    // Apply tab filter
    switch (activeTab) {
      case "current":
        return certification.status === "current";
      case "renewal":
        return certification.status === "renewal_due";
      case "expired":
        return certification.status === "expired";
      case "archived":
        return certification.status === "archived";
      case "all":
      default:
        return true;
    }
  });
  
  const handleEdit = (certification: CertificationType) => {
    setEditingCertification(certification);
    setShowForm(true);
  };
  
  const handleDelete = (certification: CertificationType) => {
    setDeletingCertification(certification);
  };
  
  const handleArchive = (certification: CertificationType) => {
    setArchivingCertification(certification);
  };
  
  const handleCloseForm = () => {
    setShowForm(false);
    setEditingCertification(null);
  };
  
  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingCertification(null);
    // Force a refetch of the data
    refetch();
  };
  
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Certifications</h1>
          <p className="text-neutral-500">Manage your organization's certifications</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Certification
        </Button>
      </div>
      
      {/* Tab filters */}
      <div className="mb-6">
        <div className="inline-flex items-center rounded-lg shadow-sm border p-1 mb-4">
          <Button 
            variant={activeTab === "all" ? "default" : "ghost"}
            className="rounded-md"
            onClick={() => setActiveTab("all")}
          >
            All {certifications && <Badge className="ml-1" variant="outline">{certifications.length}</Badge>}
          </Button>
          <Button 
            variant={activeTab === "current" ? "default" : "ghost"}
            className="rounded-md"
            onClick={() => setActiveTab("current")}
          >
            Current {certifications && <Badge className="ml-1" variant="outline">{certifications?.filter(c => c.status === "current").length}</Badge>}
          </Button>
          <Button 
            variant={activeTab === "renewal" ? "default" : "ghost"}
            className="rounded-md"
            onClick={() => setActiveTab("renewal")}
          >
            Renewal Due {certifications && <Badge className="ml-1" variant="outline">{certifications?.filter(c => c.status === "renewal_due").length}</Badge>}
          </Button>
          <Button 
            variant={activeTab === "expired" ? "default" : "ghost"}
            className="rounded-md"
            onClick={() => setActiveTab("expired")}
          >
            Expired {certifications && <Badge className="ml-1" variant="outline">{certifications?.filter(c => c.status === "expired").length}</Badge>}
          </Button>
          <Button 
            variant={activeTab === "archived" ? "default" : "ghost"}
            className="rounded-md"
            onClick={() => setActiveTab("archived")}
          >
            Archived {certifications && <Badge className="ml-1" variant="outline">{certifications?.filter(c => c.status === "archived").length}</Badge>}
          </Button>
        </div>
        

      </div>
      
      {/* Certification table */}
      {isLoading ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Certification Type</TableHead>
                <TableHead>Issuer</TableHead>
                <TableHead>Certification Number</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Certificate</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...Array(3)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : error ? (
        <div className="bg-red-50 p-4 rounded-md text-red-800">
          <p>Error loading certifications. Please try again later.</p>
        </div>
      ) : filteredCertifications && filteredCertifications.length > 0 ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Certification Type</TableHead>
                <TableHead>Issuer</TableHead>
                <TableHead>Certification Number</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Certificate</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCertifications.map((certification) => {
                // Calculate days until expiry
                let expiryDate: Date;
                let daysUntilExpiry = 0;
                
                // Use a safer approach to handle the date
                try {
                  if (!certification.expiryDate) {
                    // If there's no expiry date at all, use a default date in the future
                    // to avoid showing as expired
                    const futureDate = new Date();
                    futureDate.setFullYear(futureDate.getFullYear() + 1);
                    expiryDate = futureDate;
                  } else if (certification.expiryDate instanceof Date) {
                    // If it's already a Date object, use it directly
                    expiryDate = certification.expiryDate;
                  } else {
                    // Handle string date from API - could be ISO format or other
                    const dateStr = String(certification.expiryDate);
                    
                    // Debug log to see what's coming from the API
                    console.log(`Raw expiry date from API for ${certification.type}:`, certification.expiryDate, 
                                `Type:`, typeof certification.expiryDate);
                    
                    if (dateStr.includes('T')) {
                      // Looks like an ISO format date
                      expiryDate = parseISO(dateStr);
                    } else {
                      // Try regular date parsing
                      expiryDate = new Date(dateStr);
                    }
                    
                    console.log(`Parsed date for ${certification.type}:`, expiryDate);
                    
                    // Validate the parsed date
                    if (isNaN(expiryDate.getTime())) {
                      throw new Error(`Invalid date format: ${dateStr}`);
                    }
                  }
                  
                  // Calculate days until expiry (positive if date is in future, negative if in past)
                  daysUntilExpiry = differenceInDays(expiryDate, new Date());
                } catch (error) {
                  console.error("Error parsing date for certification:", certification.id, error);
                  // In case of parsing error, use today's date
                  expiryDate = new Date();
                  daysUntilExpiry = 0;
                }
                
                // Determine status badge
                let statusBadge;
                if (certification.status === "current") {
                  statusBadge = <Badge className="bg-green-100 text-green-800 hover:bg-green-100"><CheckCircle className="h-3 w-3 mr-1" /> Current</Badge>;
                } else if (certification.status === "renewal_due") {
                  statusBadge = <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100"><AlertTriangle className="h-3 w-3 mr-1" /> Renewal Due</Badge>;
                } else if (certification.status === "expired") {
                  statusBadge = <Badge className="bg-red-100 text-red-800 hover:bg-red-100"><AlertTriangle className="h-3 w-3 mr-1" /> Expired</Badge>;
                } else if (certification.status === "archived") {
                  statusBadge = <Badge className="bg-neutral-100 text-neutral-800 hover:bg-neutral-100"><ArchiveIcon className="h-3 w-3 mr-1" /> Archived</Badge>;
                }
                
                return (
                  <TableRow key={certification.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {statusBadge}
                        <span>{certification.type}</span>
                      </div>
                    </TableCell>
                    <TableCell>{certification.issuer}</TableCell>
                    <TableCell>{certification.certificationNumber || "-"}</TableCell>
                    <TableCell>
                      {format(expiryDate, "MMM d, yyyy")}
                      {daysUntilExpiry <= 30 && daysUntilExpiry > 0 && (
                        <div className="text-xs text-yellow-600 font-medium">
                          {daysUntilExpiry} days left
                        </div>
                      )}
                      {daysUntilExpiry <= 0 && (
                        <div className="text-xs text-red-600 font-medium">
                          Expired
                        </div>
                      )}
                      {certification.status === "archived" && (
                        <div className="text-xs text-neutral-600 font-medium">
                          Archived
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {certification.certificateFile ? (
                        <a 
                          href={`/api/files/certifications/${typeof certification.certificateFile === 'string' && certification.certificateFile.includes('/') 
                            ? certification.certificateFile.split('/').pop() 
                            : certification.certificateFile}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          <Eye className="h-4 w-4 mr-1" /> View
                        </a>
                      ) : (
                        <Badge variant="outline">No file</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="outline" size="icon" onClick={() => handleEdit(certification)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        {certification.status !== "archived" && (
                          <Button variant="outline" size="icon" onClick={() => handleArchive(certification)}>
                            <ArchiveIcon className="h-4 w-4" />
                          </Button>
                        )}
                        <Button variant="outline" size="icon" onClick={() => handleDelete(certification)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="text-center py-12 bg-neutral-50 rounded-lg">
          <FileCheck className="h-12 w-12 text-neutral-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-neutral-600">No certifications found</h3>
          <p className="text-neutral-500 mb-6">
            {searchTerm 
              ? "No certifications match your search criteria." 
              : "You haven't added any certifications yet."}
          </p>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Your First Certification
          </Button>
        </div>
      )}
      
      {/* Add/Edit Form Dialog */}
      {showForm && (
        <Dialog open={showForm} onOpenChange={(open) => !open && handleCloseForm()}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{editingCertification ? 'Edit Certification' : 'Add New Certification'}</DialogTitle>
              <DialogDescription>
                {editingCertification
                  ? 'Update the certification details below.'
                  : 'Fill in the details to add a new certification to your organization profile.'}
              </DialogDescription>
            </DialogHeader>
            <CertificationForm
              initialData={editingCertification || undefined}
              onSuccess={handleFormSuccess}
              onCancel={handleCloseForm}
              isEditing={!!editingCertification}
            />
          </DialogContent>
        </Dialog>
      )}
      
      {/* Delete Confirmation Dialog */}
      <AlertDialog 
        open={!!deletingCertification} 
        onOpenChange={(open) => !open && setDeletingCertification(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the certification "{deletingCertification?.type}" issued by "{deletingCertification?.issuer}".
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              className="bg-red-600 hover:bg-red-700"
              onClick={() => deletingCertification && deleteMutation.mutate(deletingCertification.id)}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Archive Confirmation Dialog */}
      <AlertDialog 
        open={!!archivingCertification} 
        onOpenChange={(open) => !open && setArchivingCertification(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Certification?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive the certification "{archivingCertification?.type}". 
              Archived certifications are hidden from the main view but can still be accessed.
              You can restore it later if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => archivingCertification && archiveMutation.mutate(archivingCertification)}
            >
              {archiveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      

    </div>
  );
}