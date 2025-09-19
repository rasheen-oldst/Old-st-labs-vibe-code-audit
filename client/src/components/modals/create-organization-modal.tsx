import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { X, Loader2, Building } from "lucide-react";

// Organization types from the schema
const organizationTypes = [
  "Sole trader",
  "Limited Company", 
  "Charity",
  "Community Interest Company",
  "Housing Association",
  "NHS Trust",
  "Local Authority",
  "School",
  "Academy",
  "University",
  "Partnership",
  "LLP",
  "Public Limited Company",
  "Government",
  "Educational",
  "Other"
] as const;

// Form validation schema
const createOrganizationSchema = z.object({
  name: z.string().min(1, "Organization name is required").max(100, "Organization name too long"),
  organizationType: z.enum(organizationTypes, {
    required_error: "Please select an organization type",
  }),
  description: z.string().optional(),
  industry: z.string().optional(),
  website: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
});

type FormValues = z.infer<typeof createOrganizationSchema>;

interface CreateOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (organization: { id: number; name: string; uniqueId: string; role: string }) => void;
}

export function CreateOrganizationModal({ isOpen, onClose, onSuccess }: CreateOrganizationModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<FormValues>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: {
      name: "",
      organizationType: undefined,
      description: "",
      industry: "",
      website: "",
    },
  });

  // Create organization mutation
  const createOrganization = useMutation({
    mutationFn: async (data: FormValues) => {
      const response = await apiRequest("POST", "/api/organizations", data);
      return response.json();
    },
    onSuccess: (organization) => {
      // Invalidate all organization-related queries
      queryClient.invalidateQueries({ queryKey: ["/api/me/orgs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/session/org"] });
      
      // Invalidate all data queries since we've switched to the new organization
      queryClient.invalidateQueries();

      toast({
        title: "Organization created successfully",
        description: `${organization.name} has been created and you are now the administrator.`,
      });

      // Call success callback if provided
      if (onSuccess) {
        onSuccess(organization);
      }

      // Reset form and close modal
      form.reset();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create organization",
        description: error.message || "An error occurred while creating the organization",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormValues) => {
    createOrganization.mutate(data);
  };

  const handleClose = () => {
    if (!createOrganization.isPending) {
      form.reset();
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-neutral-800 flex items-center gap-2">
            <Building className="h-5 w-5" />
            Create New Organization
          </DialogTitle>
          <DialogDescription className="text-neutral-500">
            Create a new organization and become its administrator. You can invite team members later.
          </DialogDescription>
          <Button
            className="absolute top-3 right-3 h-7 w-7 p-0"
            variant="ghost"
            onClick={handleClose}
            disabled={createOrganization.isPending}
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Organization Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Organization Name *</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Enter organization name" 
                      {...field}
                      data-testid="input-organization-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Organization Type */}
            <FormField
              control={form.control}
              name="organizationType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Organization Type *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-organization-type">
                        <SelectValue placeholder="Select organization type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {organizationTypes.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Brief description of what your organization does"
                      rows={3}
                      {...field}
                      data-testid="textarea-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Industry */}
            <FormField
              control={form.control}
              name="industry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Industry (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="e.g., Technology, Healthcare, Manufacturing" 
                      {...field}
                      data-testid="input-industry"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Website */}
            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      type="url"
                      placeholder="https://www.example.com" 
                      {...field}
                      data-testid="input-website"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Form Actions */}
            <div className="flex justify-end space-x-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={createOrganization.isPending}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createOrganization.isPending}
                data-testid="button-create-organization"
              >
                {createOrganization.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Organization"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateOrganizationModal;