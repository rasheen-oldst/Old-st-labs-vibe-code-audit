import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Insurance as InsuranceType } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Loader2, Shield, FileText, CalendarClock, 
  Plus, Trash2, Edit, Save, X, AlertTriangle,
  CheckCircle, BadgeInfo, ArchiveIcon, FileCheck,
  CircleDollarSign, Clipboard
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { format, differenceInDays, parseISO } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Create a form schema for insurance
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_FILE_TYPES = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];

const insuranceFormSchema = z.object({
  type: z.string().min(2, { message: "Type must be at least 2 characters" }),
  issuer: z.string().min(2, { message: "Issuer must be at least 2 characters" }),
  policyNumber: z.string().optional(),
  value: z.string().optional(),
  expiryDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Please enter a valid date",
  }),
  certificateFile: z
    .any()
    .optional()
    .refine((file) => {
      if (!file || file === "") return true;
      return file instanceof File && file.size <= MAX_FILE_SIZE;
    }, "File size must be less than 5MB")
    .refine((file) => {
      if (!file || file === "") return true;
      return file instanceof File && ACCEPTED_FILE_TYPES.includes(file.type);
    }, "Only PDF, JPEG, JPG and PNG files are accepted"),
  status: z.enum(["current", "renewal_due", "expired", "archived"]).default("current"),
});

type InsuranceFormValues = z.infer<typeof insuranceFormSchema>;

// Helper function to determine insurance status based on expiry date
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
  const baseClasses = "flex items-center gap-1";
  
  switch (status) {
    case "current":
      return (
        <Badge className={cn(baseClasses, "bg-green-100 text-green-800 hover:bg-green-200")}>
          <CheckCircle className="h-3 w-3" /> Current
        </Badge>
      );
    case "renewal_due":
      return (
        <Badge className={cn(baseClasses, "bg-yellow-100 text-yellow-800 hover:bg-yellow-200")}>
          <AlertTriangle className="h-3 w-3" /> Renewal Due
        </Badge>
      );
    case "expired":
      return (
        <Badge className={cn(baseClasses, "bg-red-100 text-red-800 hover:bg-red-200")}>
          <AlertTriangle className="h-3 w-3" /> Expired
        </Badge>
      );
    case "archived":
      return (
        <Badge className={cn(baseClasses, "bg-gray-100 text-gray-800 hover:bg-gray-200")}>
          <ArchiveIcon className="h-3 w-3" /> Archived
        </Badge>
      );
    default:
      return (
        <Badge className={cn(baseClasses, "bg-blue-100 text-blue-800 hover:bg-blue-200")}>
          <BadgeInfo className="h-3 w-3" /> {status}
        </Badge>
      );
  }
}

export default function InsurancePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState<string>("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState<boolean>(false);
  const [editingInsurance, setEditingInsurance] = useState<InsuranceType | null>(null);
  const [certificatePreview, setCertificatePreview] = useState<string | null>(null);
  
  // Insurance list query
  const { data: insurances, isLoading, refetch } = useQuery<InsuranceType[]>({
    queryKey: ["/api/insurances"],
    onSuccess: (data) => {
      console.log("Received insurances:", data);
    },
    onError: (error) => {
      console.error("Failed to fetch insurances:", error);
    }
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
      // Handle file upload if there is one
      if (data.certificateFile instanceof File) {
        const reader = new FileReader();
        const certificateDataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(data.certificateFile);
        });
        
        // Replace the file object with the data URL
        data = {
          ...data,
          certificateFile: certificateDataUrl,
        };
      }
      
      // Set the status based on expiry date
      data.status = getStatusFromDate(data.expiryDate);
      
      const res = await apiRequest("POST", "/api/insurances", data);
      return await res.json();
    },
    onSuccess: () => {
      // Clear the form and close the dialog
      form.reset();
      setIsAddDialogOpen(false);
      setCertificatePreview(null);
      
      // Invalidate the cache to fetch fresh data
      queryClient.invalidateQueries({ queryKey: ["/api/insurances"] });
      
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
      // Handle file upload if there is one
      if (data.certificateFile instanceof File) {
        const reader = new FileReader();
        const certificateDataUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(data.certificateFile);
        });
        
        // Replace the file object with the data URL
        data = {
          ...data,
          certificateFile: certificateDataUrl,
        };
      }
      
      // Set the status based on expiry date
      data.status = getStatusFromDate(data.expiryDate);
      
      const res = await apiRequest("PUT", `/api/insurances/${id}`, data);
      return await res.json();
    },
    onSuccess: () => {
      // Clear the form and editing state
      form.reset();
      setEditingInsurance(null);
      setIsAddDialogOpen(false);
      setCertificatePreview(null);
      
      // Invalidate the cache to fetch fresh data
      queryClient.invalidateQueries({ queryKey: ["/api/insurances"] });
      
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
      // Invalidate the cache to fetch fresh data
      queryClient.invalidateQueries({ queryKey: ["/api/insurances"] });
      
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
      // Invalidate the cache to fetch fresh data
      queryClient.invalidateQueries({ queryKey: ["/api/insurances"] });
      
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
  
  // Handle edit button click
  const handleEdit = (insurance: InsuranceType) => {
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
    
    setIsAddDialogOpen(true);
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
    if (selectedTab === "all") return true;
    return insurance.status === selectedTab;
  });
  
  // Form submission handler
  function onSubmit(data: InsuranceFormValues) {
    if (editingInsurance) {
      updateInsurance.mutate({ id: editingInsurance.id, data });
    } else {
      createInsurance.mutate(data);
    }
  }
  
  // Check if user has permission to edit
  const canEdit = user?.role === "administrator" || user?.role === "user";
  
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-full max-w-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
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
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="current">Current</TabsTrigger>
          <TabsTrigger value="renewal_due">Renewal Due</TabsTrigger>
          <TabsTrigger value="expired">Expired</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
      </Tabs>
      
      {/* Insurance list */}
      {filteredInsurances && filteredInsurances.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredInsurances.map((insurance) => (
            <Card key={insurance.id} className="overflow-hidden flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start mb-1">
                  <CardTitle className="text-lg">{insurance.type}</CardTitle>
                  <StatusBadge status={insurance.status} />
                </div>
                <CardDescription>{insurance.issuer}</CardDescription>
              </CardHeader>
              <CardContent className="pb-2 flex-grow">
                <div className="space-y-3">
                  {insurance.policyNumber && (
                    <div className="flex items-center text-sm">
                      <Clipboard className="h-4 w-4 mr-2 text-neutral-500" />
                      <span className="font-medium">Policy No:</span>
                      <span className="ml-2">{insurance.policyNumber}</span>
                    </div>
                  )}
                  
                  <div className="flex items-center text-sm">
                    <CalendarClock className="h-4 w-4 mr-2 text-neutral-500" />
                    <span className="font-medium">Expires:</span>
                    <span className="ml-2">
                      {format(new Date(insurance.expiryDate), "MMM d, yyyy")}
                    </span>
                  </div>
                  
                  {insurance.value && (
                    <div className="flex items-center text-sm">
                      <CircleDollarSign className="h-4 w-4 mr-2 text-neutral-500" />
                      <span className="font-medium">Value:</span>
                      <span className="ml-2">{insurance.value}</span>
                    </div>
                  )}
                  
                  {insurance.certificateFile && (
                    <div className="flex items-center text-sm">
                      <FileCheck className="h-4 w-4 mr-2 text-neutral-500" />
                      <span className="font-medium">Certificate:</span>
                      <a 
                        href={insurance.certificateFile} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="ml-2 text-primary hover:underline"
                      >
                        View
                      </a>
                    </div>
                  )}
                </div>
              </CardContent>
              {canEdit && (
                <CardFooter className="flex justify-end gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(insurance)}
                    className="flex items-center gap-1"
                  >
                    <Edit className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Button>
                  
                  {insurance.status !== "archived" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => archiveInsurance.mutate(insurance.id)}
                      className="flex items-center gap-1"
                    >
                      <ArchiveIcon className="h-3.5 w-3.5" />
                      <span>Archive</span>
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deleteInsurance.mutate(insurance.id)}
                      className="flex items-center gap-1 text-red-500 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </Button>
                  )}
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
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
      
      {/* Add/Edit Insurance Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingInsurance ? "Edit Insurance" : "Add Insurance"}
            </DialogTitle>
            <DialogDescription>
              {editingInsurance 
                ? "Update the insurance details below" 
                : "Enter the details of the insurance policy"}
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
                          <SelectItem value="Business Interruption">Business Interruption</SelectItem>
                          <SelectItem value="Property Insurance">Property Insurance</SelectItem>
                          <SelectItem value="Vehicle Insurance">Vehicle Insurance</SelectItem>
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
                    <FormLabel>Insurance Provider</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. ABC Insurance" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="policyNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Policy Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Optional" {...field} />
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
                      <FormLabel>Coverage Value</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. £5,000,000" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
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
                render={({ field: { value, onChange, ...field } }) => (
                  <FormItem>
                    <FormLabel>Certificate</FormLabel>
                    <FormControl>
                      <div className="flex flex-col space-y-2">
                        <Input
                          type="file"
                          accept={ACCEPTED_FILE_TYPES.join(",")}
                          onChange={handleCertificateChange}
                          {...field}
                        />
                        
                        {/* Show preview */}
                        {certificatePreview && (
                          <div className="mt-2 border rounded p-2 flex items-center justify-center">
                            {certificatePreview === "pdf" ? (
                              <div className="flex items-center text-neutral-700">
                                <FileText className="h-8 w-8 mr-2" />
                                <span>PDF Document</span>
                              </div>
                            ) : (
                              <img 
                                src={certificatePreview} 
                                alt="Certificate preview" 
                                className="max-h-32 object-contain" 
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <DialogFooter className="mt-6">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsAddDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createInsurance.isPending || updateInsurance.isPending}
                >
                  {(createInsurance.isPending || updateInsurance.isPending) && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingInsurance ? "Update" : "Add"} Insurance
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}