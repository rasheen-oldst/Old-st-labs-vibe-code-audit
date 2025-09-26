import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useOrganizations } from "@/hooks/use-organizations";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { BusinessDocument } from "@shared/schema";
import { Loader2, Download } from "lucide-react";
import { format, parse } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { CalendarIcon } from "lucide-react";
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

// Document edit form schema
const formSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  type: z.enum([
    "Strategy", 
    "Policy", 
    "Procedure", 
    "Checklist", 
    "Form", 
    "Manual", 
    "Plan", 
    "Report", 
    "Template", 
    "Other"
  ]),
  content: z.string().min(10, "Content must be at least 10 characters"),
  isoStandard: z.enum([
    "ISO 9001", 
    "ISO 14001", 
    "ISO 27001", 
    "ISO 45001", 
    "ISO 22301", 
    "ISO 50001", 
    "None"
  ]),
  isPubliclyAvailable: z.boolean(),
  reviewDate: z.date().optional()
});

type FormValues = z.infer<typeof formSchema>;

interface EditBusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: BusinessDocument | null;
}

export default function EditBusinessDocumentModal({ isOpen, onClose, document }: EditBusinessDocumentModalProps) {
  const { toast } = useToast();
  
  // Get today's date for the document approver section
  const today = new Date();
  const todayFormatted = today.toISOString().split('T')[0];
  
  // Get the company data for organization context
  const { currentOrgId } = useOrganizations();
  const { data: company } = useQuery({
    queryKey: ["/api/companies", currentOrgId],
    queryFn: async () => {
      if (!currentOrgId) return null;
      const response = await apiRequest("GET", `/api/companies/${currentOrgId}`);
      return response.json();
    },
    enabled: isOpen && !!currentOrgId
  });

  // Get the current user data for creator information
  const { data: userData } = useQuery({
    queryKey: ["/api/user"],
    queryFn: async () => {
      try {
        const response = await apiRequest("GET", "/api/user");
        return response.json();
      } catch (e) {
        return null;
      }
    },
    enabled: isOpen
  });
  
  // Get Director information for the document approver
  const { data: companyDirectors } = useQuery({
    queryKey: ["/api/company-directors"],
    queryFn: async () => {
      try {
        const response = await apiRequest("GET", "/api/company-directors");
        return response.json();
      } catch (e) {
        console.error("Failed to fetch company directors:", e);
        return [];
      }
    },
    enabled: isOpen && !!company?.id
  });
  
  // Get the first director from the list for approval section
  const firstDirector = companyDirectors && companyDirectors.length > 0 ? companyDirectors[0] : null;

  // Generate document approver section for the footer
  const generateDocumentApprover = () => {
    // Get the first director's full name and position if available
    const directorName = firstDirector ? firstDirector.name : 'Director';
    const directorPosition = firstDirector ? firstDirector.position : '';
    
    return `<div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #ccc;">
      <h3 style="font-size: 16px; margin-bottom: 10px;">Document Approval</h3>
      <p><strong>Approved by:</strong> <strong>${directorName}</strong></p>
      ${directorPosition ? `<p><strong>Position:</strong> ${directorPosition}</p>` : ''}
      <p><strong>Date:</strong> ${todayFormatted}</p>
    </div>`;
  };
  
  // Create form with validation
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      type: "Policy" as const,
      content: "",
      isoStandard: "None" as const,
      isPubliclyAvailable: false,
      reviewDate: undefined
    }
  });

  // Set up form values when document changes
  useEffect(() => {
    if (document) {
      form.reset({
        title: document.title,
        type: document.type as any,
        content: document.content || "",
        isoStandard: document.isoStandard as any || "None",
        isPubliclyAvailable: document.publiclyAvailable || false,
        reviewDate: document.reviewDate ? new Date(document.reviewDate) : undefined
      });
    }
  }, [document, form]);

  // Update business document mutation
  const updateBusinessDocument = useMutation({
    mutationFn: async (data: FormValues) => {
      if (!document) return null;
      
      const response = await apiRequest("PUT", `/api/business-documents/${document.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      // Refresh all document-related queries to ensure UI is up-to-date
      queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      
      toast({
        title: "Document updated",
        description: "The document has been updated successfully to the latest version.",
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Failed to update document",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Handle form submission
  const onSubmit = (data: FormValues) => {
    // First check if there's an existing approval section that needs to be updated
    if (data.content) {
      if (data.content.includes("Document Approval")) {
        // If an approval section exists, update it with the latest director info
        const approvalRegex = /<div[^>]*>[\s\S]*?Document\s+Approval[\s\S]*?<\/div>/i;
        const newApproverSection = generateDocumentApprover();
        
        // Replace the existing approval section with updated information
        data.content = data.content.replace(approvalRegex, newApproverSection);
      } else {
        // If no approval section exists, add one
        const approverSection = generateDocumentApprover();
        data.content = data.content + approverSection;
      }
      
      // Update the form value with the new content
      form.setValue("content", data.content);
    }
    
    updateBusinessDocument.mutate(data);
  };

  if (!document) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Business Document</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Document Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter document title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Document Type</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select document type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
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
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="isoStandard"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ISO Standard</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select ISO standard" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="ISO 9001">ISO 9001 - Quality Management</SelectItem>
                        <SelectItem value="ISO 14001">ISO 14001 - Environmental Management</SelectItem>
                        <SelectItem value="ISO 27001">ISO 27001 - Information Security</SelectItem>
                        <SelectItem value="ISO 45001">ISO 45001 - Occupational Health &amp; Safety</SelectItem>
                        <SelectItem value="ISO 22301">ISO 22301 - Business Continuity</SelectItem>
                        <SelectItem value="ISO 50001">ISO 50001 - Energy Management</SelectItem>
                        <SelectItem value="None">None</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Which ISO standard is this document compliant with?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reviewDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Review Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? (
                              format(field.value, "PPP")
                            ) : (
                              <span>Pick a date</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) =>
                            date < new Date(new Date().setHours(0, 0, 0, 0))
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormDescription>
                      When does this document need to be reviewed?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="isPubliclyAvailable"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Publicly Available</FormLabel>
                    <FormDescription>
                      Make this document visible to external parties
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Document Content</FormLabel>
                  <FormControl>
                    <div className="min-h-[300px] border rounded-md">
                      <ReactQuill 
                        theme="snow"
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Enter document content..."
                        modules={{
                          toolbar: [
                            ['bold', 'italic', 'underline'],
                            [{'header': 1}, {'header': 2}],
                            [{'list': 'ordered'}, {'list': 'bullet'}],
                            ['clean']
                          ]
                        }}
                        className="h-[250px]"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="flex items-center justify-between">
              <div>
                <Button
                  type="button"
                  variant="outline"
                  className="mr-2"
                  onClick={() => {
                    if (document) {
                      window.open(`/api/business-documents/${document.id}/pdf`, '_blank');
                    }
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
              </div>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="mr-2"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateBusinessDocument.isPending}
                >
                  {updateBusinessDocument.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Updating...
                    </>
                  ) : (
                    "Update Document"
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}