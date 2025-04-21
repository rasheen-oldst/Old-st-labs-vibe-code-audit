import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDocumentContent } from "@/lib/format-document-content";
import 'react-quill/dist/quill.snow.css';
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
import { 
  Loader2, 
  FileEdit,
  RefreshCcw,
  FileText,
  Bold,
  Italic,
  Underline,
  List,
  AlignLeft,
  AlignCenter,
  AlignRight
} from "lucide-react";
import ReactQuill from 'react-quill';

// Define the document topics from the table
const DOCUMENT_TOPICS = [
  "Data Protection & Privacy",
  "Environmental",
  "Health & Safety",
  "Information Security",
  "Mental Health",
  "Modern Slavery",
  "Quality",
  "Risk Management",
  "Supply Chain"
];

// Define the document types from the table
const DOCUMENT_TYPES = [
  "Policy",
  "Strategy",
  "Plan",
  "Procedure",
  "Checklist"
];

// Document creation form schema
const formSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  topic: z.string().min(1, "Please select a topic"),
  documentType: z.string().min(1, "Please select a document type"),
  content: z.string().min(1), // Minimal validation since we'll check in onSubmit
  isPubliclyAvailable: z.boolean().default(false)
});

type FormValues = z.infer<typeof formSchema>;

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BusinessDocumentModal({ isOpen, onClose }: BusinessDocumentModalProps) {
  const { toast } = useToast();
  const [currentTab, setCurrentTab] = useState("ai");
  const [generatedContent, setGeneratedContent] = useState("");
  const [editorContent, setEditorContent] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [documentTopicStandards, setDocumentTopicStandards] = useState<string>("");
  
  // Define the Quill editor modules/formats
  const editorModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{'header': [1, 2, 3, 4, 5, 6, false]}],
      [{'list': 'ordered'}, {'list': 'bullet'}],
      [{'align': []}],
      ['clean']
    ]
  };

  // Create form with validation
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      topic: "",
      documentType: "",
      content: "",
      isPubliclyAvailable: false
    }
  });

  // Watch form values
  const selectedTopic = form.watch("topic");
  const selectedDocumentType = form.watch("documentType");

  // Get the company data for organization context
  const { data: company } = useQuery({
    queryKey: ["/api/companies/current"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/companies/current");
      return response.json();
    },
    enabled: isOpen
  });

  // Update standards information when topic changes
  useEffect(() => {
    // Map of topics to their standards information
    const standardsMap: Record<string, string> = {
      "Data Protection & Privacy": "ISO/IEC 27701:2019, ISO/IEC 29100, ISO/IEC 29134, ISO/IEC 29151, UK GDPR, ICO Accountability Framework",
      "Environmental": "ISO 14001:2015, ISO 14004, ISO 14006, ISO 14064, ISO 14046, ISO 14067, ISO 14090",
      "Health & Safety": "ISO 45001:2018, ISO 45003:2021, ISO 45002, ISO 45004",
      "Information Security": "ISO/IEC 27001:2022, ISO/IEC 27002, ISO/IEC 27005, ISO/IEC 27017, ISO/IEC 27018, ISO/IEC 27701",
      "Mental Health": "ISO 45003:2021, WHO Guidance, ISO 45001:2018, NICE Guidelines",
      "Modern Slavery": "ISO 37001, ISO 20400, BS 25700:2022, ISO/CD 37200, UK Modern Slavery Act 2015, UN Guiding Principles",
      "Quality": "ISO 9001:2015, ISO 9004, ISO 10001-10008, ISO 10005 - Quality Plans",
      "Risk Management": "ISO 31000:2018, ISO 31010, ISO/IEC 31022, ISO 22301, ISO 22317, ISO 22320",
      "Supply Chain": "ISO 28000, ISO 28001, ISO 28002, ISO 20400, ISO 22301, ISO 44001"
    };
    
    setDocumentTopicStandards(standardsMap[selectedTopic] || "");
    
    // If topic changes, auto-generate content if we have both topic and document type
    if (selectedTopic && selectedDocumentType && isOpen) {
      handleGenerate();
    }
  }, [selectedTopic, selectedDocumentType, isOpen]);

  // Create business document mutation
  const createBusinessDocument = useMutation({
    mutationFn: async (data: FormValues) => {
      // Calculate the review date (created date + 364 days)
      const today = new Date();
      const reviewDate = new Date(today);
      reviewDate.setDate(reviewDate.getDate() + 364);
      
      // Get user data
      const { data: userData } = await apiRequest("GET", "/api/user").then(res => res.json());
      
      // Get the current date for document creation
      const createdAt = today.toISOString();
      
      // Format the title to include organization name first
      let formattedTitle = data.title || `${data.documentType} for ${data.topic}`;
      if (company?.name && !formattedTitle.startsWith(company.name)) {
        formattedTitle = `${company.name} ${data.topic} ${data.documentType}`;
      }
      
      // Create form data with the generated content
      const formData = {
        title: formattedTitle,
        type: data.documentType,
        content: editorContent || generatedContent || data.content,
        publiclyAvailable: data.isPubliclyAvailable,
        category: data.topic,
        description: `${data.documentType} for ${data.topic}`,
        status: "Draft", // Always start as draft to match server expectations
        createdAt: createdAt,
        reviewDate: reviewDate.toISOString(),
        keywords: [data.topic, data.documentType],
        // Add document creator's real name
        createdBy: userData?.id,
        creatorName: `${userData?.firstName} ${userData?.lastName}`,
        // Add relevant standards to the document description
        isoStandard: documentTopicStandards.includes("ISO 9001") ? "ISO 9001" : 
                     documentTopicStandards.includes("ISO 14001") ? "ISO 14001" :
                     documentTopicStandards.includes("ISO 27001") ? "ISO 27001" :
                     documentTopicStandards.includes("ISO 45001") ? "ISO 45001" :
                     documentTopicStandards.includes("ISO 22301") ? "ISO 22301" :
                     documentTopicStandards.includes("ISO 50001") ? "ISO 50001" : "None"
      };
      
      console.log("Submitting document data:", formData);

      const response = await apiRequest("POST", "/api/business-documents", formData);
      const jsonResponse = await response.json();
      console.log("Response from server:", jsonResponse);
      return jsonResponse;
    },
    onSuccess: (data) => {
      console.log("Document created successfully:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      
      // Once created, attempt to publish the document
      if (data && data.id) {
        // Call the publish endpoint
        apiRequest("POST", `/api/business-documents/${data.id}/publish`)
          .then(async (response) => {
            const publishResult = await response.json();
            console.log("Document published:", publishResult);
            
            toast({
              title: "Document published",
              description: "The document has been created and published successfully.",
            });
          })
          .catch(error => {
            console.error("Error publishing document:", error);
            toast({
              title: "Document created but not published",
              description: "The document was created as a draft but could not be published.",
              variant: "destructive"
            });
          });
      }
      
      onClose();
      form.reset();
      setGeneratedContent("");
      setEditorContent("");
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
    mutationFn: async () => {
      setIsGenerating(true);
      
      const title = form.getValues("title") || `${selectedDocumentType} for ${selectedTopic}`;
      if (title.trim().length === 0) {
        form.setValue("title", `${selectedDocumentType} for ${selectedTopic}`);
      }
      
      const promptData = {
        documentType: selectedDocumentType,
        topic: selectedTopic,
        standards: documentTopicStandards,
        title: form.getValues("title") || `${selectedDocumentType} for ${selectedTopic}`
      };
      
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
    // Validate content length
    const contentToCheck = editorContent || generatedContent || data.content;
    if (!contentToCheck || contentToCheck.trim().length < 10) {
      toast({
        title: "Invalid content",
        description: "Document content must be at least 10 characters",
        variant: "destructive"
      });
      return;
    }
    
    // Set the title in a consistent format if it's not already set
    if (!data.title && company?.name) {
      form.setValue("title", `${company.name} ${data.topic} ${data.documentType}`);
    }
    
    createBusinessDocument.mutate(data);
  };

  // Handle AI generation
  const handleGenerate = () => {
    if (!selectedTopic || !selectedDocumentType) {
      toast({
        title: "Missing information",
        description: "Please select both a topic and document type before generating content",
        variant: "destructive"
      });
      return;
    }

    generateContent.mutate();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Document</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="ai" onValueChange={setCurrentTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="ai">AI Document Generation</TabsTrigger>
            <TabsTrigger value="manual">Manual Creation</TabsTrigger>
          </TabsList>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="flex items-center gap-2 mb-6">
                <span className="text-sm font-medium text-gray-700">I need a</span>
                
                <div className="flex-1">
                  <FormField
                    control={form.control}
                    name="topic"
                    render={({ field }) => (
                      <FormItem>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select topic" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {DOCUMENT_TOPICS.map((topic) => (
                              <SelectItem key={topic} value={topic}>{topic}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="flex-1">
                  <FormField
                    control={form.control}
                    name="documentType"
                    render={({ field }) => (
                      <FormItem>
                        <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          disabled={!selectedTopic}
                        >
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select document type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {DOCUMENT_TYPES.map((type) => (
                              <SelectItem key={type} value={type}>{type}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
              
              {documentTopicStandards && (
                <div className="bg-blue-50 p-3 rounded-md mb-4">
                  <p className="text-xs text-blue-600 mb-1 font-semibold">Relevant Standards</p>
                  <p className="text-xs text-blue-800">{documentTopicStandards}</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Document Title</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder={selectedTopic && selectedDocumentType ? 
                            `${selectedDocumentType} for ${selectedTopic}` : 
                            "Enter document title"}
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isPubliclyAvailable"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 pt-8">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Make document public</FormLabel>
                        <FormDescription>
                          Make this document visible to external parties
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              {currentTab === "ai" && (
                <div className="flex justify-center mb-4">
                  <Button 
                    type="button" 
                    onClick={handleGenerate}
                    disabled={isGenerating || !selectedTopic || !selectedDocumentType}
                    className="w-full md:w-auto"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Generating Document...
                      </>
                    ) : (
                      <>
                        <FileText className="h-4 w-4 mr-2" />
                        Create Document
                      </>
                    )}
                  </Button>
                </div>
              )}

              {/* Document content */}
              <div className="mt-2 border rounded-md">
                <div className="flex justify-between items-center border-b p-2 bg-gray-50">
                  <h3 className="text-sm font-medium">Document Content</h3>
                  {currentTab === "ai" && generatedContent && (
                    <Button 
                      type="button" 
                      variant="ghost" 
                      size="sm"
                      onClick={() => setCurrentTab("manual")}
                    >
                      <FileEdit className="h-4 w-4 mr-1" />
                      Edit Content
                    </Button>
                  )}
                </div>
                
                {isGenerating ? (
                  <div className="p-8 flex justify-center items-center">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                    <span className="ml-2 text-gray-600">Generating document content...</span>
                  </div>
                ) : generatedContent ? (
                  <div className="p-2">
                    {/* Add document metadata/control information at the top */}
                    <div className="mb-4 p-3 bg-gray-50 rounded text-sm">
                      <h2 className="font-bold text-lg">
                        {form.getValues("title") || 
                          (company?.name ? 
                            `${company.name} ${selectedTopic} ${selectedDocumentType}` : 
                            `${selectedDocumentType} for ${selectedTopic}`)}
                      </h2>
                      <div className="mt-3 text-xs text-gray-600">
                        <p><strong>Document Control Information</strong></p>
                        <p>| Attribute | Details | {'-'.repeat(40)} | Version | 1.0 |</p>
                        <p>| Date | {new Date().toISOString().split('T')[0]} |</p>
                        <p>| Review date | {new Date(new Date().setDate(new Date().getDate() + 364)).toISOString().split('T')[0]} |</p>
                      </div>
                    </div>
                    
                    {/* Rich text editor with toolbar */}
                    <div className="border rounded">
                      <div className="bg-gray-50 p-2 border-b flex gap-1">
                        <button 
                          type="button"
                          className="p-1 hover:bg-gray-200 rounded"
                          onClick={() => {
                            // Handle editing
                            setEditorContent(generatedContent);
                            setCurrentTab("manual");
                          }}
                        >
                          <Bold className="h-4 w-4" />
                        </button>
                        <button 
                          type="button"
                          className="p-1 hover:bg-gray-200 rounded"
                          onClick={() => {
                            setEditorContent(generatedContent);
                            setCurrentTab("manual");
                          }}
                        >
                          <Italic className="h-4 w-4" />
                        </button>
                        <button 
                          type="button"
                          className="p-1 hover:bg-gray-200 rounded"
                          onClick={() => {
                            setEditorContent(generatedContent);
                            setCurrentTab("manual");
                          }}
                        >
                          <Underline className="h-4 w-4" />
                        </button>
                        <span className="border-r mx-1 h-6"></span>
                        <button 
                          type="button"
                          className="p-1 hover:bg-gray-200 rounded"
                          onClick={() => {
                            setEditorContent(generatedContent);
                            setCurrentTab("manual");
                          }}
                        >
                          <List className="h-4 w-4" />
                        </button>
                        <span className="border-r mx-1 h-6"></span>
                        <button 
                          type="button"
                          className="p-1 hover:bg-gray-200 rounded"
                          onClick={() => {
                            setEditorContent(generatedContent);
                            setCurrentTab("manual");
                          }}
                        >
                          <FileEdit className="h-4 w-4" />
                          <span className="ml-1 text-xs">Edit Content</span>
                        </button>
                      </div>
                      <div 
                        className="p-4 prose prose-sm max-w-none h-[400px] overflow-y-auto"
                        dangerouslySetInnerHTML={{ __html: formatDocumentContent(generatedContent) }}
                      />
                    </div>
                  </div>
                ) : (
                  <FormField
                    control={form.control}
                    name="content"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          {/* Show manual rich text editor interface */}
                          <div className="border-0 rounded-none min-h-[400px]">
                            <ReactQuill 
                              theme="snow"
                              modules={editorModules}
                              value={field.value}
                              onChange={(content) => {
                                field.onChange(content);
                                setEditorContent(content);
                              }}
                              placeholder="Enter document content or use the AI assistant..."
                              className="h-[360px]"
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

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
                      Creating document...
                    </>
                  ) : (
                    "Create & Publish Document"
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