import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Document } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { CalendarIcon, Loader2, X } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

// Define form schema for editing document details
const editDocumentSchema = z.object({
  name: z.string().min(1, "Document name is required"),
  type: z.enum(["insurance", "certification", "contract", "license", "other"]),
  status: z.enum(["active", "expired", "expiring_soon", "for_review"]),
  expirationDate: z.date().optional(),
  isPublic: z.boolean().default(false),
});

type EditDocumentFormValues = z.infer<typeof editDocumentSchema>;

interface EditDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: Document | null;
}

export default function EditDocumentModal({ isOpen, onClose, document }: EditDocumentModalProps) {
  const { toast } = useToast();
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  
  // Initialize form with document data
  const form = useForm<EditDocumentFormValues>({
    resolver: zodResolver(editDocumentSchema),
    defaultValues: {
      name: document?.name || "",
      type: (document?.type as any) || "other",
      status: (document?.status as any) || "active",
      expirationDate: document?.expirationDate ? new Date(document.expirationDate) : undefined,
      isPublic: document?.isPublic || false,
    },
  });

  // Reset form when document changes
  React.useEffect(() => {
    if (document) {
      form.reset({
        name: document.name,
        type: (document.type as any),
        status: (document.status as any),
        expirationDate: document.expirationDate ? new Date(document.expirationDate) : undefined,
        isPublic: document.isPublic || false,
      });
    }
  }, [document, form]);

  // Update document mutation
  const updateDocument = useMutation({
    mutationFn: async (data: EditDocumentFormValues) => {
      if (!document) throw new Error("No document selected");
      
      const updateData = {
        name: data.name,
        type: data.type,
        status: data.status,
        // Send as YYYY-MM-DD format for date handling
        expirationDate: data.expirationDate ? data.expirationDate.toISOString().split('T')[0] : undefined,
        isPublic: data.isPublic,
      };
      
      const res = await apiRequest("PUT", `/api/documents/${document.id}`, updateData);
      return await res.json();
    },
    onSuccess: async () => {
      // Force refetch of documents to ensure the list updates immediately
      await queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/documents"] });
      
      toast({
        title: "Document updated",
        description: "The document details have been updated successfully.",
      });
      handleClose();
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handle form submission
  const onSubmit = (data: EditDocumentFormValues) => {
    updateDocument.mutate(data);
  };

  // Reset form and close modal
  const handleClose = () => {
    form.reset();
    setIsDatePickerOpen(false);
    onClose();
  };

  if (!document) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-neutral-800">Edit Document Details</DialogTitle>
          <Button
            className="absolute top-3 right-3 h-7 w-7 p-0"
            variant="ghost"
            onClick={handleClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Document Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Document Name</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Enter document name" 
                      {...field} 
                      className="focus-visible:ring-primary"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Document Type */}
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Document Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="focus:ring-primary">
                        <SelectValue placeholder="Select document type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="insurance">Insurance</SelectItem>
                      <SelectItem value="certification">Certification</SelectItem>
                      <SelectItem value="contract">Contract</SelectItem>
                      <SelectItem value="license">License</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Document Status */}
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="focus:ring-primary">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                      <SelectItem value="expiring_soon">Expiring Soon</SelectItem>
                      <SelectItem value="for_review">For Review</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Expiration Date */}
            <FormField
              control={form.control}
              name="expirationDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Expiration Date (Optional)</FormLabel>
                  <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full pl-3 text-left font-normal focus-visible:ring-primary",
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
                        onSelect={(date) => {
                          field.onChange(date);
                          setIsDatePickerOpen(false);
                        }}
                        disabled={(date) =>
                          date < new Date("1900-01-01")
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Public/Private Access Control */}
            <FormField
              control={form.control}
              name="isPublic"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border border-neutral-200 p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel className="text-sm font-medium">Public Access</FormLabel>
                    <FormDescription className="text-xs text-neutral-600">
                      Allow anyone with the link to view this document
                    </FormDescription>
                    <div className={cn(
                      "text-xs font-semibold mt-1",
                      field.value ? "text-green-600" : "text-red-600"
                    )}>
                      Currently: {field.value ? "Public" : "Private"}
                    </div>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-public-access"
                      className={cn(
                        field.value 
                          ? "data-[state=checked]:bg-green-600" 
                          : "data-[state=unchecked]:bg-red-600"
                      )}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Action Buttons */}
            <div className="flex justify-end space-x-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={updateDocument.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateDocument.isPending}
                className="bg-primary hover:bg-primary/90"
              >
                {updateDocument.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Document"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}