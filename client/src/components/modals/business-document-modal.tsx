import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDocumentContent } from "@/lib/format-document-content";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, RefreshCcw } from "lucide-react";

// Document creation form schema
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
  content: z.string().min(1), // Minimal validation since we'll check in onSubmit
  isoStandard: z.enum([
    "ISO 9001", 
    "ISO 14001", 
    "ISO 27001", 
    "ISO 45001", 
    "ISO 22301", 
    "ISO 50001", 
    "None"
  ]).default("None"),
  isPubliclyAvailable: z.boolean().default(false),
  useAI: z.boolean().default(false)
});

type FormValues = z.infer<typeof formSchema>;

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BusinessDocumentModal({ isOpen, onClose }: BusinessDocumentModalProps) {
  const { toast } = useToast();
  const [currentTab, setCurrentTab] = useState("manual");
  const [generatedContent, setGeneratedContent] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Create form with validation
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      type: "Policy",
      content: "",
      isoStandard: "None",
      isPubliclyAvailable: false,
      useAI: false
    }
  });

  // Watch form values for AI generation
  const documentType = form.watch("type");
  const useAI = form.watch("useAI");

  // Create business document mutation
  const createBusinessDocument = useMutation({
    mutationFn: async (data: FormValues) => {
      // Use generated content if available and AI is enabled
      const finalContent = (useAI && generatedContent) ? generatedContent : data.content;

      // Create form data with the correct content
      const formData = {
        ...data,
        content: finalContent
      };

      const response = await apiRequest("POST", "/api/business-documents", formData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      toast({
        title: "Document created",
        description: "The business document has been created successfully.",
      });
      onClose();
      form.reset();
      setGeneratedContent("");
    },
    onError: (error) => {
      toast({
        title: "Failed to create document",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // AI Content generation mutation
  const generateContent = useMutation({
    mutationFn: async (promptData: {
      documentType: string;
      title: string;
      isoStandard?: string;
    }) => {
      setIsGenerating(true);
      const response = await apiRequest("POST", "/api/ai/generate-document", promptData);
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedContent(data.content);
      setIsGenerating(false);
      toast({
        title: "Content generated",
        description: "AI has generated a draft document for you to review.",
      });
    },
    onError: (error) => {
      setIsGenerating(false);
      toast({
        title: "Failed to generate content",
        description: error.message || "Please check if xAI API key is configured",
        variant: "destructive"
      });
    }
  });

  // Handle form submission
  const onSubmit = (data: FormValues) => {
    // Use generated content if AI is enabled
    const finalContent = (useAI && generatedContent) ? generatedContent : data.content;
    
    // Validate content length
    if (finalContent.length < 10) {
      toast({
        title: "Invalid content",
        description: "Document content must be at least 10 characters",
        variant: "destructive"
      });
      return;
    }
    
    // Make sure form data includes the content
    form.setValue("content", finalContent);
    
    createBusinessDocument.mutate({
      ...data,
      content: finalContent
    });
  };

  // Handle AI generation
  const handleGenerate = () => {
    const title = form.getValues("title");
    const isoStandard = form.getValues("isoStandard");
    
    if (!title) {
      toast({
        title: "Missing information",
        description: "Please provide a document title before generating content",
        variant: "destructive"
      });
      return;
    }

    generateContent.mutate({ 
      documentType: documentType,
      title: title,
      isoStandard: isoStandard
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Business Document</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="manual" onValueChange={setCurrentTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="manual">Manual Creation</TabsTrigger>
            <TabsTrigger value="ai">AI Assistant</TabsTrigger>
          </TabsList>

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
                  name="isPubliclyAvailable"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 pt-6">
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
              </div>

              {currentTab === "ai" && (
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="useAI"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>Use AI-generated content</FormLabel>
                          <FormDescription>
                            Use AI to generate document content based on your organization profile and document type
                          </FormDescription>
                        </div>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={handleGenerate}
                      disabled={isGenerating}
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <RefreshCcw className="h-4 w-4 mr-2" />
                          Generate Content
                        </>
                      )}
                    </Button>
                  </div>

                  {generatedContent && (
                    <div className="border p-4 rounded-md bg-slate-50">
                      <h3 className="text-sm font-medium mb-2">AI Generated Content</h3>
                      <div 
                        className="text-sm text-slate-600 prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: formatDocumentContent(generatedContent) }}
                      />
                    </div>
                  )}
                </div>
              )}

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => {
                  // Update form content when AI content is generated and AI is enabled
                  if (useAI && generatedContent && field.value !== generatedContent) {
                    // We need to use setTimeout to ensure this happens after render
                    setTimeout(() => {
                      form.setValue("content", generatedContent);
                    }, 0);
                  }
                  
                  return (
                    <FormItem>
                      <FormLabel>Document Content</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Enter document content..." 
                          className="min-h-[200px]"
                          {...field}
                          value={useAI && generatedContent ? generatedContent : field.value}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createBusinessDocument.isPending}
                >
                  {createBusinessDocument.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Creating...
                    </>
                  ) : (
                    "Create Document"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}