import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { insertRiskSchema, Risk } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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

// Simplified type for the form data
interface FormData {
  title: string;
  description: string;
  category: "quality" | "environmental";
  impact: number;
  likelihood: number;
  currentControls?: string;
  actionPlan?: string;
  owner: string;
  status: "open" | "mitigating" | "closed" | "accepted";
  reviewDate?: string;
}

const AddRiskModal = ({ open, onClose }: AddRiskModalProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // State for form data
  const [formData, setFormData] = useState<FormData>({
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
  });
  
  // State for form errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Create risk mutation
  const createRiskMutation = useMutation({
    mutationFn: async (data: FormData) => {
      setIsSubmitting(true);
      
      console.log("Sending risk data to API:", data);
      
      try {
        // Convert impact and likelihood from string to number if needed
        const submissionData = {
          ...data,
          impact: typeof data.impact === 'string' ? parseInt(data.impact as string, 10) : data.impact,
          likelihood: typeof data.likelihood === 'string' ? parseInt(data.likelihood as string, 10) : data.likelihood,
          // Format date for API
          reviewDate: data.reviewDate ? new Date(data.reviewDate) : undefined
        };
        
        const response = await fetch("/api/risks", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(submissionData),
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
      
      // Reset form and close modal
      setFormData({
        title: "",
        description: "",
        category: "quality",
        impact: 3,
        likelihood: 3,
        currentControls: "",
        actionPlan: "",
        owner: "",
        status: "open",
        reviewDate: undefined
      });
      
      onClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to create risk: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Handle form input changes
  const handleChange = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error for this field if it exists
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  // Basic form validation
  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    // Required fields
    if (!formData.title) newErrors.title = "Title is required";
    if (!formData.description) newErrors.description = "Description is required";
    if (!formData.owner) newErrors.owner = "Owner is required";
    
    // Numeric fields
    if (formData.impact < 1 || formData.impact > 5) {
      newErrors.impact = "Impact must be between 1 and 5";
    }
    
    if (formData.likelihood < 1 || formData.likelihood > 5) {
      newErrors.likelihood = "Likelihood must be between 1 and 5";
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Form submission handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Form submitted with data:", formData);
    
    if (validateForm()) {
      console.log("Form is valid, submitting to API");
      
      // Add more extensive debugging
      console.log("Making direct fetch request to test API");
      
      // First, let's see if a direct fetch works
      fetch("/api/risks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          impact: typeof formData.impact === 'string' ? parseInt(formData.impact as string, 10) : formData.impact,
          likelihood: typeof formData.likelihood === 'string' ? parseInt(formData.likelihood as string, 10) : formData.likelihood,
          reviewDate: formData.reviewDate ? new Date(formData.reviewDate) : undefined
        }),
      })
      .then(response => {
        console.log("Direct fetch response status:", response.status);
        return response.json().then(data => {
          console.log("Direct fetch response data:", data);
          
          if (!response.ok) {
            throw new Error(data.message || "Error creating risk directly");
          }
          
          // Now let's try the mutation after we know the direct fetch works
          createRiskMutation.mutate(formData);
        });
      })
      .catch(error => {
        console.error("Direct fetch error:", error);
        toast({
          title: "API Error",
          description: `Failed to create risk: ${error.message}`,
          variant: "destructive",
        });
      });
    } else {
      console.error("Form validation failed:", errors);
      toast({
        title: "Validation Error",
        description: "Please check the form for errors",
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

        <form onSubmit={handleSubmit} className="space-y-6 py-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Risk Title */}
            <div className="md:col-span-2">
              <Label htmlFor="title">Risk Title*</Label>
              <Input 
                id="title"
                placeholder="Enter risk title" 
                value={formData.title} 
                onChange={(e) => handleChange("title", e.target.value)} 
                className={errors.title ? "border-red-500" : ""}
              />
              {errors.title && <p className="text-red-500 text-sm mt-1">{errors.title}</p>}
            </div>

            {/* Risk Category */}
            <div>
              <Label htmlFor="category">Category*</Label>
              <Select 
                value={formData.category} 
                onValueChange={(value) => handleChange("category", value)}
              >
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="quality">Quality</SelectItem>
                  <SelectItem value="environmental">Environmental</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground mt-1">
                ISO 9001 (Quality) or ISO 14001 (Environmental)
              </p>
            </div>

            {/* Status */}
            <div>
              <Label htmlFor="status">Status*</Label>
              <Select 
                value={formData.status} 
                onValueChange={(value) => handleChange("status", value as "open" | "mitigating" | "closed" | "accepted")}
              >
                <SelectTrigger id="status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="mitigating">Mitigating</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                  <SelectItem value="accepted">Accepted</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <Label htmlFor="description">Description*</Label>
              <Textarea
                id="description"
                placeholder="Describe the risk in detail"
                rows={3}
                value={formData.description || ""}
                onChange={(e) => handleChange("description", e.target.value)}
                className={errors.description ? "border-red-500" : ""}
              />
              {errors.description && <p className="text-red-500 text-sm mt-1">{errors.description}</p>}
            </div>

            {/* Impact */}
            <div>
              <Label htmlFor="impact">Impact (1-5)*</Label>
              <Select 
                value={formData.impact.toString()} 
                onValueChange={(value) => handleChange("impact", parseInt(value, 10))}
              >
                <SelectTrigger id="impact">
                  <SelectValue placeholder="Select impact level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - Negligible</SelectItem>
                  <SelectItem value="2">2 - Minor</SelectItem>
                  <SelectItem value="3">3 - Moderate</SelectItem>
                  <SelectItem value="4">4 - Major</SelectItem>
                  <SelectItem value="5">5 - Severe</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground mt-1">
                How severe would the impact be?
              </p>
              {errors.impact && <p className="text-red-500 text-sm mt-1">{errors.impact}</p>}
            </div>

            {/* Likelihood */}
            <div>
              <Label htmlFor="likelihood">Likelihood (1-5)*</Label>
              <Select 
                value={formData.likelihood.toString()} 
                onValueChange={(value) => handleChange("likelihood", parseInt(value, 10))}
              >
                <SelectTrigger id="likelihood">
                  <SelectValue placeholder="Select likelihood level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 - Rare</SelectItem>
                  <SelectItem value="2">2 - Unlikely</SelectItem>
                  <SelectItem value="3">3 - Possible</SelectItem>
                  <SelectItem value="4">4 - Likely</SelectItem>
                  <SelectItem value="5">5 - Almost Certain</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground mt-1">
                How likely is this risk to occur?
              </p>
              {errors.likelihood && <p className="text-red-500 text-sm mt-1">{errors.likelihood}</p>}
            </div>

            {/* Current Controls */}
            <div className="md:col-span-2">
              <Label htmlFor="currentControls">Current Controls</Label>
              <Textarea
                id="currentControls"
                placeholder="Describe current control measures"
                rows={3}
                value={formData.currentControls || ""}
                onChange={(e) => handleChange("currentControls", e.target.value)}
              />
              <p className="text-sm text-muted-foreground mt-1">
                What controls are currently in place for this risk?
              </p>
            </div>

            {/* Action Plan */}
            <div className="md:col-span-2">
              <Label htmlFor="actionPlan">Action Plan</Label>
              <Textarea
                id="actionPlan"
                placeholder="Describe planned mitigation measures"
                rows={3}
                value={formData.actionPlan || ""}
                onChange={(e) => handleChange("actionPlan", e.target.value)}
              />
              <p className="text-sm text-muted-foreground mt-1">
                What actions will be taken to address this risk?
              </p>
            </div>

            {/* Owner */}
            <div>
              <Label htmlFor="owner">Risk Owner*</Label>
              <Input 
                id="owner"
                placeholder="Who is responsible for this risk?" 
                value={formData.owner || ""} 
                onChange={(e) => handleChange("owner", e.target.value)}
                className={errors.owner ? "border-red-500" : ""}
              />
              {errors.owner && <p className="text-red-500 text-sm mt-1">{errors.owner}</p>}
            </div>

            {/* Review Date */}
            <div>
              <Label htmlFor="reviewDate">Review Date</Label>
              <Input
                id="reviewDate"
                type="date"
                value={formData.reviewDate || ""}
                onChange={(e) => handleChange("reviewDate", e.target.value)}
              />
              <p className="text-sm text-muted-foreground mt-1">
                When should this risk be reviewed?
              </p>
            </div>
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
      </DialogContent>
    </Dialog>
  );
};

export default AddRiskModal;