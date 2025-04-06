import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, FileText, AlertTriangle, Download, Archive, Pencil, Trash2, Eye } from "lucide-react";
import { Contract, insertContractSchema, PaymentMilestone } from "@shared/schema";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller, useFieldArray } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Contract form validation schema
const formSchema = insertContractSchema.extend({
  startDate: z.date({
    required_error: "Start date is required",
  }),
  expiryDate: z.date({
    required_error: "Expiry date is required",
  }).refine(date => date > new Date(), {
    message: "Expiry date must be in the future",
  }),
  value: z.coerce.number().optional(),
  renewalPeriod: z.coerce.number().optional(),
  noticePeriod: z.coerce.number().optional(),
  paymentMilestones: z.array(z.object({
    date: z.date().optional(),
    amount: z.coerce.number().optional(),
    description: z.string().optional(),
    isPaid: z.boolean().default(false),
    paidDate: z.date().optional().nullable(),
  })).optional(),
  contractFile: z.any().optional(), // File input handling
}).refine(data => {
  // If auto-renew is true, renewalPeriod should be provided
  if (data.autoRenew && !data.renewalPeriod) {
    return false;
  }
  return true;
}, {
  message: "Renewal period is required when auto-renew is enabled",
  path: ["renewalPeriod"],
});

// Contract status calculation
function calculateContractStatus(contract: Contract): "current" | "expiring_soon" | "expired" | "archived" {
  if (contract.status === "archived") {
    return "archived";
  }
  
  const today = new Date();
  
  // Handle both Date objects and string dates
  let expiryDate: Date;
  if (typeof contract.expiryDate === 'string') {
    expiryDate = new Date(contract.expiryDate);
  } else if (contract.expiryDate instanceof Date) {
    expiryDate = contract.expiryDate;
  } else {
    // Default to current date if somehow invalid
    console.warn("Invalid expiry date format in contract", contract);
    expiryDate = new Date();
  }
  
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(today.getDate() + 30);
  
  if (expiryDate < today) {
    return "expired";
  } else if (expiryDate <= thirtyDaysFromNow) {
    return "expiring_soon";
  } else {
    return "current";
  }
}

// Status badge component
function StatusBadge({ status }: { status: "current" | "expiring_soon" | "expired" | "archived" }) {
  switch (status) {
    case "current":
      return <Badge className="bg-green-600">Current</Badge>;
    case "expiring_soon":
      return <Badge variant="warning" className="flex items-center"><AlertTriangle className="h-3 w-3 mr-1" /> Renewal Due</Badge>;
    case "expired":
      return <Badge variant="destructive">Expired</Badge>;
    case "archived":
      return <Badge variant="outline">Archived</Badge>;
    default:
      return null;
  }
}

// Payment milestone component
function PaymentMilestoneFields({ control, register, watch }: { control: any; register: any; watch: any; }) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "paymentMilestones",
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Payment Milestones</h3>
        <Button 
          type="button" 
          variant="ghost" 
          size="sm" 
          onClick={() => append({ date: undefined, amount: undefined, description: "", isPaid: false, paidDate: null })}
        >
          <Plus className="h-4 w-4 mr-1" /> Add Milestone
        </Button>
      </div>
      
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground italic">No payment milestones defined</p>
      ) : (
        <div className="space-y-6">
          {fields.map((field, index) => (
            <div key={field.id} className="p-4 border rounded-md relative">
              <Button 
                type="button" 
                variant="ghost" 
                size="icon" 
                className="absolute top-2 right-2 h-6 w-6" 
                onClick={() => remove(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Controller
                  control={control}
                  name={`paymentMilestones.${index}.date`}
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Due Date</FormLabel>
                      <DatePicker
                        date={field.value}
                        setDate={field.onChange}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <Input 
                      type="number" 
                      step="0.01" 
                      placeholder="0.00"
                      {...register(`paymentMilestones.${index}.amount`)} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
                
                <FormItem className="md:col-span-2">
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Milestone description"
                      {...register(`paymentMilestones.${index}.description`)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
                
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id={`paymentMilestones.${index}.isPaid`}
                    {...register(`paymentMilestones.${index}.isPaid`)}
                  />
                  <Label htmlFor={`paymentMilestones.${index}.isPaid`}>Payment Received</Label>
                </div>
                
                {watch(`paymentMilestones.${index}.isPaid`) && (
                  <Controller
                    control={control}
                    name={`paymentMilestones.${index}.paidDate`}
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Payment Date</FormLabel>
                        <DatePicker
                          date={field.value || undefined}
                          setDate={field.onChange}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Contracts() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"all" | "current" | "expiring" | "expired" | "archived">("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  
  // Fetch contracts
  const { data: contracts = [], isLoading } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
    enabled: !!user,
  });
  
  // Filter contracts based on active tab
  const filteredContracts = contracts.filter(contract => {
    const status = calculateContractStatus(contract);
    switch (activeTab) {
      case "all": return true;
      case "current": return status === "current";
      case "expiring": return status === "expiring_soon";
      case "expired": return status === "expired";
      case "archived": return status === "archived";
      default: return true;
    }
  });
  
  // Count contracts by status
  const contractCounts = {
    all: contracts.length,
    current: contracts.filter(c => calculateContractStatus(c) === "current").length,
    expiring: contracts.filter(c => calculateContractStatus(c) === "expiring_soon").length,
    expired: contracts.filter(c => calculateContractStatus(c) === "expired").length,
    archived: contracts.filter(c => calculateContractStatus(c) === "archived").length,
  };
  
  // Add contract form
  const addForm = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: "",
      counterpartyName: "",
      counterpartyContact: "",
      counterpartyEmail: "",
      counterpartyPhone: "",
      startDate: new Date(),
      expiryDate: new Date(new Date().setMonth(new Date().getMonth() + 12)), // 1 year from now
      value: undefined,
      currency: "GBP",
      autoRenew: false,
      renewalPeriod: undefined,
      noticePeriod: undefined,
      contractFile: undefined,
      notes: "",
      paymentTerms: "",
      paymentMilestones: [],
      status: "active",
      companyId: user?.companyId,
      createdBy: user?.id,
      updatedBy: user?.id,
    },
  });
  
  // Edit contract form
  const editForm = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: "",
      counterpartyName: "",
      counterpartyContact: "",
      counterpartyEmail: "",
      counterpartyPhone: "",
      startDate: new Date(),
      expiryDate: new Date(new Date().setMonth(new Date().getMonth() + 12)), // 1 year from now
      value: undefined,
      currency: "GBP",
      autoRenew: false,
      renewalPeriod: undefined,
      noticePeriod: undefined,
      contractFile: undefined,
      notes: "",
      paymentTerms: "",
      paymentMilestones: [],
      status: "active",
      companyId: user?.companyId,
      createdBy: user?.id,
      updatedBy: user?.id,
    },
  });
  
  // Reset and initialize the edit form when a contract is selected
  const initEditForm = (contract: Contract) => {
    let paymentMilestones: PaymentMilestone[] = [];
    
    // Parse payment milestones if they exist
    if (contract.paymentMilestones && typeof contract.paymentMilestones === 'string') {
      try {
        paymentMilestones = JSON.parse(contract.paymentMilestones);
        
        // Convert date strings to Date objects
        paymentMilestones = paymentMilestones.map(milestone => ({
          ...milestone,
          date: milestone.date ? new Date(milestone.date) : undefined,
          paidDate: milestone.paidDate ? new Date(milestone.paidDate) : null
        }));
      } catch (error) {
        console.error("Error parsing payment milestones", error);
      }
    }
    
    editForm.reset({
      ...contract,
      startDate: contract.startDate ? new Date(contract.startDate) : undefined,
      expiryDate: contract.expiryDate ? new Date(contract.expiryDate) : undefined,
      paymentMilestones,
      updatedBy: user?.id,
    });
  };
  
  // Create contract mutation
  const createContractMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      console.log("Submitting contract form data:", formData);
      const response = await apiRequest("POST", "/api/contracts", formData, true);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsAddOpen(false);
      addForm.reset();
      toast({
        title: "Contract created",
        description: "The contract has been successfully created.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Update contract mutation
  const updateContractMutation = useMutation({
    mutationFn: async (data: { id: number; formData: FormData }) => {
      console.log("Updating contract with ID:", data.id);
      const response = await apiRequest("PUT", `/api/contracts/${data.id}`, data.formData, true);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsEditOpen(false);
      setSelectedContract(null);
      toast({
        title: "Contract updated",
        description: "The contract has been successfully updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Archive contract mutation
  const archiveContractMutation = useMutation({
    mutationFn: async (data: { id: number }) => {
      const formData = new FormData();
      formData.append("status", "archived");
      
      console.log("Archiving contract with ID:", data.id);
      const response = await apiRequest("PUT", `/api/contracts/${data.id}`, formData, true);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsArchiveDialogOpen(false);
      setSelectedContract(null);
      toast({
        title: "Contract archived",
        description: "The contract has been archived successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to archive contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Delete contract mutation
  const deleteContractMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/contracts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      setIsDeleteDialogOpen(false);
      setSelectedContract(null);
      toast({
        title: "Contract deleted",
        description: "The contract has been permanently deleted.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete contract",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Handle form submissions
  const onAddSubmit = (values: z.infer<typeof formSchema>) => {
    console.log("Form submitted with values:", values);
    
    try {
      const formData = new FormData();
      
      // Ensure required fields are present
      if (!values.name || !values.type || !values.counterpartyName || !values.startDate || !values.expiryDate) {
        toast({
          title: "Missing required fields",
          description: "Please fill in all required fields marked with *",
          variant: "destructive",
        });
        return;
      }
      
      // Calculate status based on expiry date (similar to how certifications work)
      const status = calculateContractStatus({
        ...values,
        expiryDate: values.expiryDate || new Date(),
        status: "current" // Default status
      });
      
      // Set company ID and user ID
      formData.append('companyId', String(user?.companyId));
      formData.append('createdBy', String(user?.id));
      formData.append('updatedBy', String(user?.id));
      formData.append('status', status);
      
      // Append form fields to FormData
      Object.entries(values).forEach(([key, value]) => {
        console.log(`Processing field ${key}:`, value);
        
        if (key === 'contractFile' && value instanceof FileList && value.length > 0) {
          console.log("Appending file:", value[0].name);
          formData.append('contractFile', value[0]);
        } else if (key === 'paymentMilestones' && value) {
          formData.append('paymentMilestones', JSON.stringify(value));
        } else if (key === 'startDate' || key === 'expiryDate') {
          // Ensure we have a proper ISO string representation of the date for the server
          if (value instanceof Date) {
            // Use toISOString() to ensure proper date format
            const isoString = value.toISOString();
            console.log(`Converting ${key} Date to ISO string:`, isoString);
            formData.append(key, isoString);
          } else if (typeof value === 'string') {
            // If it's already a string, try to ensure it's in ISO format
            try {
              const dateObj = new Date(value);
              const isoString = dateObj.toISOString();
              console.log(`Converting ${key} string to ISO string:`, isoString);
              formData.append(key, isoString);
            } catch (err) {
              console.error(`Error converting ${key} string to date:`, err);
              formData.append(key, value);
            }
          } else {
            console.warn(`Invalid ${key} value:`, value);
            formData.append(key, '');
          }
        } else if (key === 'autoRenew') {
          formData.append(key, value ? 'true' : 'false');
        } else if (value !== undefined && value !== null && key !== 'status') { // Skip status as we set it above
          formData.append(key, String(value));
        }
      });
      
      // Log FormData contents for debugging (FormData can't be directly console.logged)
      for (const pair of formData.entries()) {
        console.log(`${pair[0]}: ${pair[1]}`);
      }
      
      createContractMutation.mutate(formData);
    } catch (error) {
      console.error("Error in form submission:", error);
      toast({
        title: "Form submission error",
        description: error instanceof Error ? error.message : "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };
  
  const onEditSubmit = (values: z.infer<typeof formSchema>) => {
    if (!selectedContract) return;
    
    const formData = new FormData();
    
    // Calculate status based on expiry date (similar to how certifications work)
    // But preserve archived status if it's already archived
    let status = "current";
    
    if (selectedContract.status === "archived") {
      status = "archived";
    } else {
      status = calculateContractStatus({
        ...values,
        expiryDate: values.expiryDate || new Date(),
        status: "current" // Default status
      });
    }
    
    formData.append('status', status);
    
    // Append form fields to FormData
    Object.entries(values).forEach(([key, value]) => {
      if (key === 'contractFile' && value instanceof FileList && value.length > 0) {
        formData.append('contractFile', value[0]);
      } else if (key === 'paymentMilestones' && value) {
        formData.append('paymentMilestones', JSON.stringify(value));
      } else if (key === 'startDate' || key === 'expiryDate') {
        // Ensure we have a proper ISO string representation of the date for the server
        if (value instanceof Date) {
          // Use toISOString() to ensure proper date format
          const isoString = value.toISOString();
          console.log(`Edit form: Converting ${key} Date to ISO string:`, isoString);
          formData.append(key, isoString);
        } else if (typeof value === 'string') {
          // If it's already a string, try to ensure it's in ISO format
          try {
            const dateObj = new Date(value);
            const isoString = dateObj.toISOString();
            console.log(`Edit form: Converting ${key} string to ISO string:`, isoString);
            formData.append(key, isoString);
          } catch (err) {
            console.error(`Edit form: Error converting ${key} string to date:`, err);
            formData.append(key, value);
          }
        } else {
          console.warn(`Edit form: Invalid ${key} value:`, value);
          formData.append(key, '');
        }
      } else if (key === 'autoRenew') {
        formData.append(key, value ? 'true' : 'false');
      } else if (value !== undefined && value !== null && key !== 'status') { // Skip status as we set it above
        formData.append(key, String(value));
      }
    });
    
    updateContractMutation.mutate({ id: selectedContract.id, formData });
  };
  
  // Download contract file
  const downloadContractFile = async (contract: Contract) => {
    if (!contract.contractFile) {
      toast({
        title: "No file available",
        description: "This contract does not have an associated file.",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const response = await fetch(`/api/documents/download?path=${encodeURIComponent(contract.contractFile)}`);
      if (!response.ok) throw new Error("Failed to download file");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = contract.contractFile.split('/').pop() || 'contract.pdf';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download the contract file",
        variant: "destructive",
      });
    }
  };
  
  // Open contract file in new tab
  const viewContractFile = (contract: Contract) => {
    if (!contract.contractFile) {
      toast({
        title: "No file available",
        description: "This contract does not have an associated file.",
        variant: "destructive",
      });
      return;
    }
    
    window.open(`/api/documents/view?path=${encodeURIComponent(contract.contractFile)}`, '_blank');
  };
  
  // Format currency
  const formatCurrency = (value: number | null | undefined, currency = "GBP") => {
    if (value === null || value === undefined) return "-";
    return new Intl.NumberFormat('en-GB', { 
      style: 'currency', 
      currency, 
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(value);
  };
  
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Contracts Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage and track all your business contracts in one place
          </p>
        </div>
        <Button onClick={() => setIsAddOpen(true)} disabled={user?.role === "viewer"}>
          <Plus className="mr-2 h-4 w-4" /> Add Contract
        </Button>
      </div>
      
      <Tabs defaultValue="all" value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
        <TabsList className="mb-4">
          <TabsTrigger value="all">
            All ({contractCounts.all})
          </TabsTrigger>
          <TabsTrigger value="current">
            Current ({contractCounts.current})
          </TabsTrigger>
          <TabsTrigger value="expiring">
            Renewal Due ({contractCounts.expiring})
          </TabsTrigger>
          <TabsTrigger value="expired">
            Expired ({contractCounts.expired})
          </TabsTrigger>
          <TabsTrigger value="archived">
            Archived ({contractCounts.archived})
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value={activeTab} className="mt-0">
          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredContracts.length === 0 ? (
            <Card>
              <CardContent className="pt-6 pb-4 text-center">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground opacity-50 mb-3" />
                <CardTitle className="text-lg font-medium mb-2">No contracts found</CardTitle>
                <CardDescription>
                  {activeTab === "all" 
                    ? "You haven't added any contracts yet. Click 'Add Contract' to get started." 
                    : `No contracts in the ${activeTab.replace('_', ' ')} category.`}
                </CardDescription>
              </CardContent>
            </Card>
          ) : (
            <div className="overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Counterparty</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[160px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredContracts.map((contract) => {
                    const status = calculateContractStatus(contract);
                    return (
                      <TableRow key={contract.id}>
                        <TableCell className="font-medium">{contract.name}</TableCell>
                        <TableCell>{contract.type}</TableCell>
                        <TableCell>{contract.counterpartyName}</TableCell>
                        <TableCell>{format(new Date(contract.expiryDate), "MMM d, yyyy")}</TableCell>
                        <TableCell>
                          <StatusBadge status={status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-1">
                            {contract.contractFile && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => viewContractFile(contract)}
                                title="View"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            
                            {contract.contractFile && (
                              <Button 
                                variant="ghost"
                                size="icon"
                                onClick={() => downloadContractFile(contract)}
                                title="Download"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            )}
                            
                            {user?.role !== "viewer" && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setSelectedContract(contract);
                                    initEditForm(contract);
                                    setIsEditOpen(true);
                                  }}
                                  title="Edit"
                                  disabled={contract.status === "archived"}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                
                                {contract.status !== "archived" && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => {
                                      setSelectedContract(contract);
                                      setIsArchiveDialogOpen(true);
                                    }}
                                    title="Archive"
                                  >
                                    <Archive className="h-4 w-4" />
                                  </Button>
                                )}
                                
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setSelectedContract(contract);
                                    setIsDeleteDialogOpen(true);
                                  }}
                                  title="Delete"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
      
      {/* Add Contract Sheet */}
      <Sheet open={isAddOpen} onOpenChange={setIsAddOpen}>
        <SheetContent side="right" className="w-full max-w-3xl sm:max-w-xl md:max-w-2xl lg:max-w-3xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add New Contract</SheetTitle>
          </SheetHeader>
          
          <Form {...addForm}>
            <form onSubmit={addForm.handleSubmit(onAddSubmit)} className="space-y-6 py-6">
              <ScrollArea className="h-[calc(100vh-180px)] pr-4">
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={addForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Contract name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={addForm.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Type*</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select contract type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Lease/Rental">Lease/Rental</SelectItem>
                              <SelectItem value="Marketing/Agency">Marketing/Agency</SelectItem>
                              <SelectItem value="Accounting/Financial">Accounting/Financial</SelectItem>
                              <SelectItem value="Consulting">Consulting</SelectItem>
                              <SelectItem value="Customer Agreement">Customer Agreement</SelectItem>
                              <SelectItem value="Supply Chain">Supply Chain</SelectItem>
                              <SelectItem value="SaaS/Software">SaaS/Software</SelectItem>
                              <SelectItem value="Employment">Employment</SelectItem>
                              <SelectItem value="Maintenance">Maintenance</SelectItem>
                              <SelectItem value="Insurance">Insurance</SelectItem>
                              <SelectItem value="Legal Services">Legal Services</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Counterparty Information</h3>
                    
                    <FormField
                      control={addForm.control}
                      name="counterpartyName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Counterparty Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Name of the other party" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={addForm.control}
                        name="counterpartyContact"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Person</FormLabel>
                            <FormControl>
                              <Input placeholder="Contact name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={addForm.control}
                        name="counterpartyEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Email</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="Email address" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={addForm.control}
                        name="counterpartyPhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Phone</FormLabel>
                            <FormControl>
                              <Input placeholder="Phone number" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Contract Details</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={addForm.control}
                        name="startDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Start Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={addForm.control}
                        name="expiryDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Expiry Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={addForm.control}
                        name="value"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contract Value</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" placeholder="Value" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={addForm.control}
                        name="currency"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Currency</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select currency" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="USD">USD - US Dollar</SelectItem>
                                <SelectItem value="EUR">EUR - Euro</SelectItem>
                                <SelectItem value="GBP">GBP - British Pound</SelectItem>
                                <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                                <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                                <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                                <SelectItem value="CHF">CHF - Swiss Franc</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <FormField
                      control={addForm.control}
                      name="autoRenew"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                          <div className="space-y-0.5">
                            <FormLabel className="text-base">Auto-Renewal</FormLabel>
                            <FormDescription>
                              Does this contract automatically renew?
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    
                    {addForm.watch("autoRenew") && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={addForm.control}
                          name="renewalPeriod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Renewal Period (months)</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="Renewal period" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={addForm.control}
                          name="noticePeriod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Notice Period (days)</FormLabel>
                              <FormControl>
                                <Input type="number" placeholder="Notice period" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                    
                    <FormField
                      control={addForm.control}
                      name="contractFile"
                      render={({ field: { value, onChange, ...fieldProps } }) => (
                        <FormItem>
                          <FormLabel>Contract File (PDF)</FormLabel>
                          <FormControl>
                            <Input
                              type="file"
                              accept=".pdf"
                              onChange={(e) => {
                                console.log("File input changed:", e.target.files);
                                onChange(e.target.files);
                              }}
                              {...fieldProps}
                            />
                          </FormControl>
                          <FormDescription>
                            Upload the contract document in PDF format
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Payment Information</h3>
                    
                    <FormField
                      control={addForm.control}
                      name="paymentTerms"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Terms</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter payment terms (e.g., Net 30, payment schedule, etc.)"
                              className="min-h-[80px]"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <PaymentMilestoneFields 
                      control={addForm.control} 
                      register={addForm.register}
                      watch={addForm.watch}
                    />
                  </div>
                  
                  <FormField
                    control={addForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Additional notes about the contract"
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </ScrollArea>
              
              <SheetFooter className="pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    addForm.reset();
                    setIsAddOpen(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createContractMutation.isPending}>
                  {createContractMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Contract
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
      
      {/* Edit Contract Sheet */}
      <Sheet open={isEditOpen} onOpenChange={setIsEditOpen}>
        <SheetContent side="right" className="w-full max-w-3xl sm:max-w-xl md:max-w-2xl lg:max-w-3xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Contract</SheetTitle>
          </SheetHeader>
          
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-6 py-6">
              <ScrollArea className="h-[calc(100vh-180px)] pr-4">
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={editForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Contract name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={editForm.control}
                      name="type"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contract Type*</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select contract type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Lease/Rental">Lease/Rental</SelectItem>
                              <SelectItem value="Marketing/Agency">Marketing/Agency</SelectItem>
                              <SelectItem value="Accounting/Financial">Accounting/Financial</SelectItem>
                              <SelectItem value="Consulting">Consulting</SelectItem>
                              <SelectItem value="Customer Agreement">Customer Agreement</SelectItem>
                              <SelectItem value="Supply Chain">Supply Chain</SelectItem>
                              <SelectItem value="SaaS/Software">SaaS/Software</SelectItem>
                              <SelectItem value="Employment">Employment</SelectItem>
                              <SelectItem value="Maintenance">Maintenance</SelectItem>
                              <SelectItem value="Insurance">Insurance</SelectItem>
                              <SelectItem value="Legal Services">Legal Services</SelectItem>
                              <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Counterparty Information</h3>
                    
                    <FormField
                      control={editForm.control}
                      name="counterpartyName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Counterparty Name*</FormLabel>
                          <FormControl>
                            <Input placeholder="Name of the other party" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={editForm.control}
                        name="counterpartyContact"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Person</FormLabel>
                            <FormControl>
                              <Input placeholder="Contact name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={editForm.control}
                        name="counterpartyEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Email</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="Email address" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={editForm.control}
                        name="counterpartyPhone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contact Phone</FormLabel>
                            <FormControl>
                              <Input placeholder="Phone number" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Contract Details</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={editForm.control}
                        name="startDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Start Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={editForm.control}
                        name="expiryDate"
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>Expiry Date*</FormLabel>
                            <DatePicker
                              date={field.value}
                              setDate={field.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={editForm.control}
                        name="value"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Contract Value</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                step="0.01" 
                                placeholder="Value" 
                                {...field}
                                value={field.value ?? ''}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={editForm.control}
                        name="currency"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Currency</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select currency" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="USD">USD - US Dollar</SelectItem>
                                <SelectItem value="EUR">EUR - Euro</SelectItem>
                                <SelectItem value="GBP">GBP - British Pound</SelectItem>
                                <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                                <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                                <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                                <SelectItem value="CHF">CHF - Swiss Franc</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <FormField
                      control={editForm.control}
                      name="autoRenew"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                          <div className="space-y-0.5">
                            <FormLabel className="text-base">Auto-Renewal</FormLabel>
                            <FormDescription>
                              Does this contract automatically renew?
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    
                    {editForm.watch("autoRenew") && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={editForm.control}
                          name="renewalPeriod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Renewal Period (months)</FormLabel>
                              <FormControl>
                                <Input 
                                  type="number" 
                                  placeholder="Renewal period" 
                                  {...field}
                                  value={field.value ?? ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={editForm.control}
                          name="noticePeriod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Notice Period (days)</FormLabel>
                              <FormControl>
                                <Input 
                                  type="number" 
                                  placeholder="Notice period" 
                                  {...field}
                                  value={field.value ?? ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                    
                    <FormField
                      control={editForm.control}
                      name="contractFile"
                      render={({ field: { value, onChange, ...fieldProps } }) => (
                        <FormItem>
                          <FormLabel>Contract File (PDF)</FormLabel>
                          <FormControl>
                            <Input
                              type="file"
                              accept=".pdf"
                              onChange={(e) => onChange(e.target.files)}
                              {...fieldProps}
                            />
                          </FormControl>
                          {selectedContract?.contractFile && (
                            <div className="flex items-center mt-2 text-sm text-muted-foreground">
                              <FileText className="h-4 w-4 mr-2" />
                              <span className="truncate">
                                Current file: {selectedContract.contractFile.split('/').pop()}
                              </span>
                            </div>
                          )}
                          <FormDescription>
                            Upload a new file to replace the current one
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Payment Information</h3>
                    
                    <FormField
                      control={editForm.control}
                      name="paymentTerms"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Terms</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter payment terms (e.g., Net 30, payment schedule, etc.)"
                              className="min-h-[80px]"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <PaymentMilestoneFields 
                      control={editForm.control} 
                      register={editForm.register}
                      watch={editForm.watch}
                    />
                  </div>
                  
                  <FormField
                    control={editForm.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Additional notes about the contract"
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </ScrollArea>
              
              <SheetFooter className="pt-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setIsEditOpen(false);
                    setSelectedContract(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={updateContractMutation.isPending}>
                  {updateContractMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </SheetFooter>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
      
      {/* Archive Confirmation Dialog */}
      <Dialog open={isArchiveDialogOpen} onOpenChange={setIsArchiveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive Contract</DialogTitle>
            <DialogDescription>
              Are you sure you want to archive this contract? Archived contracts will no longer appear in the main contract list but can still be viewed in the archive.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsArchiveDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              onClick={() => selectedContract && archiveContractMutation.mutate({ id: selectedContract.id })}
              disabled={archiveContractMutation.isPending}
            >
              {archiveContractMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Contract</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this contract? This action cannot be undone and all associated data will be permanently removed.
            </DialogDescription>
          </DialogHeader>
          <Alert variant="destructive" className="mt-4">
            <AlertTriangle className="h-4 w-4 mr-2" />
            <AlertDescription>
              This will permanently delete the contract and any uploaded files.
            </AlertDescription>
          </Alert>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => selectedContract && deleteContractMutation.mutate(selectedContract.id)}
              disabled={deleteContractMutation.isPending}
            >
              {deleteContractMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}