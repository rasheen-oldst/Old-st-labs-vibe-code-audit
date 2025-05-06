import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { insertRiskSchema, Risk } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";

interface AddRiskModalProps {
  open: boolean;
  onClose: () => void;
}

// Custom Zod schema for form validation
const formSchema = insertRiskSchema.extend({
  impact: z.preprocess(
    (value) => (value ? parseInt(value as string, 10) : undefined),
    z.number().min(1).max(5)
  ),
  likelihood: z.preprocess(
    (value) => (value ? parseInt(value as string, 10) : undefined),
    z.number().min(1).max(5)
  ),
  reviewDate: z.preprocess(
    (value) => (value ? new Date(value as string) : undefined),
    z.date().optional()
  ),
});

// Extract the inferred input type from the schema
type FormValues = z.infer<typeof formSchema>;

const AddRiskModal = ({ open, onClose }: AddRiskModalProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Define the form
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "quality",
      impact: 3,
      likelihood: 3,
      currentControls: "",
      actionPlan: "",
      owner: "",
      status: "open",
      reviewDate: undefined,
    },
  });

  // Create risk mutation
  const createRiskMutation = useMutation({
    mutationFn: async (riskData: FormValues) => {
      setIsSubmitting(true);
      try {
        console.log("Sending risk data to API:", riskData);
        
        const response = await fetch("/api/risks", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(riskData),
        });

        console.log("Response status:", response.status);
        
        if (!response.ok) {
          const errorData = await response.json();
          console.error("API error response:", errorData);
          throw new Error(errorData.message || "Failed to create risk");
        }

        const responseData = await response.json();
        console.log("API success response:", responseData);
        return responseData;
      } catch (error) {
        console.error("Error in mutation:", error);
        throw error;
      } finally {
        setIsSubmitting(false);
      }
    },
    onSuccess: (data: Risk) => {
      toast({
        title: "Risk created",
        description: `Risk "${data.title}" has been successfully created.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      onClose();
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to create risk: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Form submission handler
  const onSubmit = (data: FormValues) => {
    console.log("Form submission started");
    console.log("Submitting risk data:", data);
    console.log("Form state:", form.formState);
    
    // Check if there are any form validation errors
    if (Object.keys(form.formState.errors).length > 0) {
      console.error("Form validation errors:", form.formState.errors);
      toast({
        title: "Validation Error",
        description: "Please check the form for errors",
        variant: "destructive",
      });
      return;
    }
    
    // Add companyId if missing (will be overridden by server anyway)
    const submissionData = {
      ...data,
      // Make sure we have the right types
      impact: typeof data.impact === 'string' ? parseInt(data.impact, 10) : data.impact,
      likelihood: typeof data.likelihood === 'string' ? parseInt(data.likelihood, 10) : data.likelihood,
    };
    
    console.log("Processed submission data:", submissionData);
    console.log("Calling mutation");
    
    // Call the mutation with a try/catch for extra safety
    try {
      createRiskMutation.mutate(submissionData);
      console.log("Mutation called successfully");
    } catch (err) {
      console.error("Error calling mutation:", err);
      toast({
        title: "Error",
        description: "Failed to submit form data",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Risk</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              console.log("Form event intercepted");
              form.handleSubmit(onSubmit)(e);
            }} 
            className="space-y-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Risk Title */}
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Risk Title*</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter risk title" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Risk Category */}
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category*</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="quality">Quality</SelectItem>
                        <SelectItem value="environmental">Environmental</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      ISO 9001 (Quality) or ISO 14001 (Environmental)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Status */}
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status*</FormLabel>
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
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="mitigating">Mitigating</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                        <SelectItem value="accepted">Accepted</SelectItem>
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
                  <FormItem className="md:col-span-2">
                    <FormLabel>Description*</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe the risk in detail"
                        rows={3}
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />



              {/* Impact */}
              <FormField
                control={form.control}
                name="impact"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Impact (1-5)*</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value.toString()}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select impact level" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="1">1 - Negligible</SelectItem>
                        <SelectItem value="2">2 - Minor</SelectItem>
                        <SelectItem value="3">3 - Moderate</SelectItem>
                        <SelectItem value="4">4 - Major</SelectItem>
                        <SelectItem value="5">5 - Severe</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      How severe would the impact be?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Likelihood */}
              <FormField
                control={form.control}
                name="likelihood"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Likelihood (1-5)*</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value.toString()}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select likelihood level" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="1">1 - Rare</SelectItem>
                        <SelectItem value="2">2 - Unlikely</SelectItem>
                        <SelectItem value="3">3 - Possible</SelectItem>
                        <SelectItem value="4">4 - Likely</SelectItem>
                        <SelectItem value="5">5 - Almost Certain</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      How likely is this risk to occur?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Current Controls */}
              <FormField
                control={form.control}
                name="currentControls"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Current Controls</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe current control measures"
                        rows={3}
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormDescription>
                      What controls are currently in place for this risk?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Action Plan */}
              <FormField
                control={form.control}
                name="actionPlan"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Action Plan</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe planned mitigation measures"
                        rows={3}
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormDescription>
                      What actions will be taken to address this risk?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Owner */}
              <FormField
                control={form.control}
                name="owner"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Risk Owner*</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Who is responsible for this risk?" 
                        {...field} 
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Review Date */}
              <FormField
                control={form.control}
                name="reviewDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Review Date</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                      />
                    </FormControl>
                    <FormDescription>
                      When should this risk be reviewed?
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Risk
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AddRiskModal;