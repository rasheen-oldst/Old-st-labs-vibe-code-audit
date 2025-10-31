import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useModal } from "@/contexts/modal-context";
import { formatDocumentContent } from "@/lib/format-document-content";
import 'react-quill/dist/quill.snow.css';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  Loader2, 
  FileEdit,
  FileText,
  Pencil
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
  "Social Value",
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
  content: z.string().optional(), // Make content optional in the schema and validate in onSubmit
  isPubliclyAvailable: z.boolean().default(false)
});

type FormValues = z.infer<typeof formSchema>;

// No props needed - using global modal state

export default function BusinessDocumentModal() {
  // Get global modal state and functions
  const {
    businessDocModal,
    closeBusinessDocModal,
    setBusinessDocModalGenerating,
    setBusinessDocModalEditing,
    setBusinessDocModalContent,
    setBusinessDocModalFormData,
    resetBusinessDocModal
  } = useModal();

  const { isOpen, isGenerating, isEditing, hasGeneratedContent, content: modalContent, formData } = businessDocModal;
  const { toast } = useToast();
  const [currentTab, setCurrentTab] = useState("ai");
  // Use global state for generated content - local state for editor content
  const [editorContent, setEditorContent] = useState("");
  const [documentTopicStandards, setDocumentTopicStandards] = useState<string>("");
  // Remove local isEditing - using global state now
  
  // Get today's date and review date for the document
  // Using direct Date objects rather than ISO strings to avoid validation errors
  const today = new Date();
  const reviewDate = new Date(today);
  reviewDate.setFullYear(reviewDate.getFullYear() + 1); // Set to exactly 1 year ahead
  
  // Formatted dates for display in the UI and passing to the AI service
  const todayFormatted = today.toISOString().split('T')[0];
  const reviewDateFormatted = reviewDate.toISOString().split('T')[0];
  
  // Define the Quill editor modules/formats with more formatting options
  const editorModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{'header': [1, 2, 3, 4, 5, 6, false]}],
      [{'size': ['small', false, 'large', 'huge']}],
      [{'list': 'ordered'}, {'list': 'bullet'}],
      [{'align': ['', 'center', 'right', 'justify']}],
      [{'color': []}, {'background': []}],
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

  // Manual fetch for company and user data to avoid React Query crashes
  const [company, setCompany] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [isLoadingCompanyData, setIsLoadingCompanyData] = useState(false);
  
  // Fetch company and user data when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsLoadingCompanyData(true);
      
      // Always fetch company data for currently selected organization
      if (!company) {
        apiRequest("GET", "/api/companies/current-org")
          .then(response => response.json())
          .then(data => setCompany(data))
          .catch(error => console.error("Failed to fetch company data:", error))
          .finally(() => setIsLoadingCompanyData(false));
      } else {
        setIsLoadingCompanyData(false);
      }
      
      // Always fetch user data when modal opens (don't condition on company)
      if (!userData) {
        apiRequest("GET", "/api/user")
          .then(response => response.json())
          .then(data => setUserData(data))
          .catch(error => {
            console.error("Failed to fetch user data:", error);
            setUserData(null);
          });
      }
    }
  }, [isOpen, company, userData]);
  
  // Reset data when modal closes
  useEffect(() => {
    if (!isOpen) {
      console.log("🔧 DEBUG: Resetting modal state because modal closed");
      setCompany(null);
      setUserData(null);
      setCompanyDirectors([]);
      // Note: Don't clear setGeneratedContent here - it's managed externally now
      setEditorContent("");
      setBusinessDocModalEditing(false);
      form.reset();
    }
  }, [isOpen]); // Removed form dependency to prevent unwanted resets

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
      "Social Value": "ISO 26000:2010, ISO 20400:2017, UN Sustainable Development Goals (SDGs), Social Value Act 2012, UN Global Compact, GRI Standards",
      "Supply Chain": "ISO 28000, ISO 28001, ISO 28002, ISO 20400, ISO 22301, ISO 44001"
    };
    
    setDocumentTopicStandards(standardsMap[selectedTopic] || "");
    
    // Update the document title when topic or document type changes
    if (selectedTopic && selectedDocumentType && company?.name) {
      const suggestedTitle = `${company.name} ${selectedTopic} ${selectedDocumentType}`;
      form.setValue("title", suggestedTitle);
    }
  }, [selectedTopic, selectedDocumentType, company]);

  // Get formatted creator name - ensure we're using the actual user data
  const creatorName = userData?.firstName && userData?.lastName
    ? `${userData.firstName} ${userData.lastName}`
    : userData?.username || "Current User";
    
  // Debug userData to see what we're getting
  console.log("👤 USER DATA DEBUG:", { userData, creatorName });
    
  // Manual fetch for company directors to avoid React Query crashes
  const [companyDirectors, setCompanyDirectors] = useState<any[]>([]);
  
  // Fetch company directors data
  useEffect(() => {
    if (isOpen && company?.id && companyDirectors.length === 0) {
      apiRequest("GET", "/api/company-directors")
        .then(response => response.json())
        .then(data => setCompanyDirectors(Array.isArray(data) ? data : []))
        .catch(error => {
          console.error("Failed to fetch company directors:", error);
          setCompanyDirectors([]);
        });
    }
  }, [isOpen, company?.id, companyDirectors.length]);

  // Get the first director from the list for approval section
  const firstDirector = companyDirectors && companyDirectors.length > 0 ? companyDirectors[0] : null;
  
  // Check if current user is a director
  const isUserDirector = userData?.email && companyDirectors.some((director: any) => 
    director.email && director.email.toLowerCase() === userData.email.toLowerCase()
  );
  
  // Generate document control header HTML - without title for drafts as it will be shown in the metadata
  const generateDocumentControl = () => {
    // Use the actual document version if editing, otherwise default to 1.0 for new documents
    const documentVersion = formData?.version || "1.0";
    // Make sure we have user data before generating - if not, don't generate yet
    if (!userData) {
      console.log("⚠️ DOCUMENT CONTROL: Waiting for user data before generating document control");
      return `<div style="margin-bottom: 20px;"><p>Loading document control information...</p></div>`;
    }
    return `<div style="margin-bottom: 20px; padding-bottom: 10px; border-bottom: 1px solid #ccc;">
      <div style="font-size: 12px; color: #555;">
        <p><strong>Document Control Information</strong></p>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px;">
          <p>Version: ${documentVersion}</p>
          <p>Date created: ${todayFormatted}</p>
          <p>Review date: ${reviewDateFormatted}</p>
          ${company ? `<p>Company: ${company.name}</p>` : ''}
          <p>Creator: ${creatorName}</p>
        </div>
      </div>
    </div>`;
  };
  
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

  // Create business document (draft) - manual implementation to avoid React Query crashes
  const [isDraftSaving, setIsDraftSaving] = useState(false);
  
  const createBusinessDocumentDraft = async (data: FormValues) => {
    setIsDraftSaving(true);
    try {
      const result = await createDocumentWithStatus(data, "Draft");
      console.log("Document draft saved successfully:", result);
      
      // Force refetch of business documents to ensure the list updates immediately
      await queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      
      toast({
        title: "Draft saved",
        description: "The document has been saved as a draft.",
      });
      
      // No external state to update - content managed internally
      
      closeBusinessDocModal();
      form.reset();
      setBusinessDocModalContent("", false);
      setEditorContent("");
      setBusinessDocModalEditing(false);
    } catch (error: any) {
      toast({
        title: "Failed to save draft",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setIsDraftSaving(false);
    }
  };

  // Create and publish business document - manual implementation to avoid React Query crashes
  const [isPublishSaving, setIsPublishSaving] = useState(false);
  
  const createBusinessDocumentPublished = async (data: FormValues) => {
    setIsPublishSaving(true);
    try {
      const document = await createDocumentWithStatus(data, "Draft");
      
      // Now publish it
      const response = await apiRequest("POST", `/api/business-documents/${document.id}/publish`);
      
      if (!response.ok) {
        const errorResponse = await response.json();
        throw new Error(errorResponse.message || "Failed to publish document");
      }
      
      const result = await response.json();
      console.log("Document created and published successfully:", result);
      
      // Force refetch of business documents to ensure the list updates immediately
      await queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/business-documents"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      
      toast({
        title: "Document published",
        description: "The document has been created and published successfully.",
      });
      
      // No external state to update - content managed internally
      
      closeBusinessDocModal();
      form.reset();
      setBusinessDocModalContent("", false);
      setEditorContent("");
      setBusinessDocModalEditing(false);
    } catch (error: any) {
      toast({
        title: "Failed to create and publish document",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setIsPublishSaving(false);
    }
  };

  // Helper function to create document with specified status
  const createDocumentWithStatus = async (data: FormValues, status: "Draft" | "Published") => {
    // Format the title to include organization name first
    let formattedTitle = data.title || `${data.documentType} for ${data.topic}`;
    if (company?.name && !formattedTitle.startsWith(company.name)) {
      formattedTitle = `${company.name} ${data.topic} ${data.documentType}`;
    }
    
    // Get the document content
    let finalContent = editorContent || modalContent || data.content;
    
    // Convert ISO string dates to Date objects to fix validation error
    const createdDate = new Date(today);
    const reviewDueDate = new Date(reviewDate);
    
    // Create form data with the generated content
    const formData = {
      title: formattedTitle,
      type: data.documentType,
      content: finalContent,
      publiclyAvailable: data.isPubliclyAvailable,
      category: data.topic,
      description: `${data.documentType} for ${data.topic}`,
      status: status,
      createdAt: createdDate,
      reviewDate: reviewDueDate,
      keywords: [data.topic, data.documentType],
      createdBy: userData?.id,
      creatorName: creatorName,
      isoStandard: documentTopicStandards.includes("ISO 9001") ? "ISO 9001" : 
                   documentTopicStandards.includes("ISO 14001") ? "ISO 14001" :
                   documentTopicStandards.includes("ISO 27001") ? "ISO 27001" :
                   documentTopicStandards.includes("ISO 45001") ? "ISO 45001" :
                   documentTopicStandards.includes("ISO 22301") ? "ISO 22301" :
                   documentTopicStandards.includes("ISO 50001") ? "ISO 50001" : "None"
    };
    
    console.log("Submitting document data:", formData);

    const response = await apiRequest("POST", "/api/business-documents", formData);
    
    if (!response.ok) {
      const errorResponse = await response.json();
      throw new Error(errorResponse.message || "Failed to create document");
    }
    
    const jsonResponse = await response.json();
    console.log("Response from server:", jsonResponse);
    return jsonResponse;
  };

  // AI Content generation - using global state now
  // isGenerating is from global state - isCloseLocked is local state for modal close behavior
  const [isCloseLocked, setIsCloseLocked] = useState(false);
  
  // Debug component lifecycle
  useEffect(() => {
    console.log("🔧 LIFECYCLE: BusinessDocumentModal mounted");
    return () => {
      console.log("🔧 LIFECYCLE: BusinessDocumentModal unmounting", {
        isOpen,
        isGenerating,
        isCloseLocked,
        stackTrace: new Error().stack
      });
    };
  }, []);
  
  useEffect(() => {
    console.log("🔧 STATE: Modal state changed", { 
      isOpen, 
      isGenerating, 
      isCloseLocked,
      hasGeneratedContent: !!modalContent 
    });
  }, [isOpen, isGenerating, isCloseLocked, modalContent]);
  
  const generateContent = async () => {
    setBusinessDocModalGenerating(true);
    try {
      // Ensure we have a valid title
      if (!form.getValues("title") && company?.name) {
        const suggestedTitle = `${company.name} ${selectedTopic} ${selectedDocumentType}`;
        form.setValue("title", suggestedTitle);
      }
      
      const promptData = {
        documentType: selectedDocumentType,
        topic: selectedTopic,
        standards: documentTopicStandards,
        title: form.getValues("title") || `${selectedDocumentType} for ${selectedTopic}`,
        // Include creator and company info to prevent placeholder data in generated content
        creatorName: creatorName,
        companyName: company?.name || "Your Company",
        currentDate: todayFormatted,
        reviewDate: reviewDateFormatted
      };
      
      console.log("Generating content with prompt:", promptData);
      const response = await apiRequest("POST", "/api/ai/generate-document", promptData);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to generate document");
      }
      
      const data = await response.json();
      
      // Process the content - remove any duplicate headers or document control sections
      const rawContent = data.content;
      
      // Remove any "Document Control Information" sections from the AI-generated content
      // as we'll add our own properly formatted version
      let processedContent = rawContent
        .replace(/# .+?(\r?\n|\r)/, '') // Remove the first heading (title)
        .replace(/#+\s*Document\s+Control\s+Information[\s\S]*?(?=#+|$)/, '') // Remove document control section
        .replace(/\|?\s*Version\s*\|?\s*Date\s*\|?\s*Approved\s+By[\s\S]*?(?=#+|$)/, '') // Remove version tables
        .replace(/\s*\|?\s*1\.0[\s\S]*?John\s+Doe[\s\S]*?(?=#+|$)/, '') // Remove any John Doe references
        .replace(/Document\s+Approval[\s\S]*?(?=#+|$)/, ''); // Remove any existing approval sections
      
      // Format the processed content
      let formattedContent = formatDocumentContent(processedContent);
      
      // Set the formatted content directly without adding another document control section
      // The document control will be handled by the main form content
      const finalContent = formattedContent;
      console.log("🚀 AI SUCCESS: About to set content", { 
        contentLength: finalContent?.length, 
        hasContent: !!finalContent,
        currentEditing: isEditing 
      });
      
      // Set content locally only - never update external state during AI generation
      // This prevents parent re-renders that unmount the modal
      form.setValue("content", finalContent);
      
      // Switch to editing mode so user can edit the generated content
      setBusinessDocModalEditing(true);
      
      // Lock modal from closing for 5 seconds to prevent external cache invalidations from closing it
      // AI generation increments usage counter which triggers AI usage query refetches in parent components
      setIsCloseLocked(true);
      setTimeout(() => {
        setIsCloseLocked(false);
      }, 5000);
      
      console.log("🚀 AI SUCCESS: Content set, editing enabled");
      
      toast({
        title: "Content generated",
        description: "AI has generated a draft document for you to review.",
      });
    } catch (error: any) {
      const isLimitError = error.message?.includes("free AI interactions") || error.message?.includes("upgrade to Boost");
      
      toast({
        title: isLimitError ? "Usage Limit Reached" : "Failed to generate content",
        description: isLimitError 
          ? "You've used all 10 free AI interactions. Go to Settings > Upgrade to get Boost for unlimited access."
          : error.message || "Please check if xAI API key is configured",
        variant: "destructive"
      });
      
      // If limit error, navigate after showing toast
      if (isLimitError) {
        setTimeout(() => {
          window.location.href = "/upgrade";
        }, 2000);
      }
    } finally {
      setBusinessDocModalGenerating(false);
    }
  };

  // Handle form submission for publishing
  const onSubmit = async (data: FormValues) => {
    await validateAndSubmit(data, "publish");
  };

  // Handle draft submission
  const onSaveDraft = async () => {
    const data = form.getValues();
    await validateAndSubmit(data, "draft");
  };

  // Validate and submit helper function
  const validateAndSubmit = async (data: FormValues, action: "draft" | "publish") => {
    // Validate content length
    const contentToCheck = editorContent || modalContent || data.content;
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
      const suggestedTitle = `${company.name} ${data.topic} ${data.documentType}`;
      form.setValue("title", suggestedTitle);
      data.title = suggestedTitle;
    }
    
    // Only add approver section for published documents, not drafts
    let finalContent = editorContent || modalContent || data.content;
    if (action === "publish" && finalContent && !finalContent.includes("Document Approval")) {
      const approverSection = generateDocumentApprover();
      finalContent = finalContent + approverSection;
      // Update the state to show the complete content
      if (editorContent) {
        setEditorContent(finalContent);
      } else {
        setBusinessDocModalContent(finalContent, true);
      }
      form.setValue("content", finalContent);
    }
    
    if (action === "draft") {
      await createBusinessDocumentDraft(data);
    } else {
      await createBusinessDocumentPublished(data);
    }
  };

  // Handle AI generation
  const handleGenerate = async () => {
    if (!selectedTopic || !selectedDocumentType) {
      toast({
        title: "Missing information",
        description: "Please select both a topic and document type before generating content",
        variant: "destructive"
      });
      return;
    }

    await generateContent();
  };

  // Toggle edit mode
  const handleEditToggle = () => {
    if (!isEditing) {
      // When starting to edit, initialize with generated content
      if (!editorContent && modalContent) {
        setEditorContent(modalContent);
        form.setValue("content", modalContent);
      }
    } else {
      // When leaving edit mode (going back to view mode)
      // No need to auto-add approval section since drafts shouldn't have them
    }
    setBusinessDocModalEditing(!isEditing);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      console.log("🔧 DEBUG: Dialog onOpenChange called", { 
        open, 
        isOpen, 
        isGenerating, 
        isCloseLocked,
        stackTrace: new Error().stack 
      });
      
      // Pass through to parent's onOpenChange for debugging
      onOpenChange?.(open);
      
      // Prevent modal from closing during AI generation or when close is locked
      if (!open && (isGenerating || isCloseLocked)) {
        console.log("🔧 DEBUG: Prevented modal close during AI generation or close lock");
        return;
      }
      
      if (!open) {
        console.log("🔧 DEBUG: Dialog requesting close, calling protectedOnClose()");
        closeBusinessDocModal();
      }
    }}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Document</DialogTitle>
          <DialogDescription>
            Create a new business document using our AI assistant or manual editor
          </DialogDescription>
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
                          disabled={isGenerating}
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
                          disabled={!selectedTopic || isGenerating}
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
                          disabled={isGenerating}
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
                          disabled={isGenerating}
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
                        Generate Document Content
                      </>
                    )}
                  </Button>
                </div>
              )}

              {/* Document content */}
              <div className="mt-2 border rounded-md overflow-hidden">
                <div className="flex justify-between items-center border-b p-2 bg-gray-50">
                  <h3 className="text-sm font-medium">Document Content</h3>
                  
                  {/* Edit button - always shown if there's content */}
                  {(modalContent || editorContent) && (
                    <Button 
                      type="button" 
                      variant="ghost" 
                      size="sm"
                      onClick={handleEditToggle}
                      disabled={isGenerating}
                    >
                      {isEditing ? (
                        <>
                          <FileText className="h-4 w-4 mr-1" />
                          View
                        </>
                      ) : (
                        <>
                          <Pencil className="h-4 w-4 mr-1" />
                          Edit
                        </>
                      )}
                    </Button>
                  )}
                </div>
                
                {isGenerating ? (
                  <div className="p-8 flex justify-center items-center">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                    <span className="ml-2 text-gray-600">Generating document content...</span>
                  </div>
                ) : (
                  <FormField
                    control={form.control}
                    name="content"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <div className="min-h-[400px]">
                            {!isEditing && (modalContent || editorContent) ? (
                              // Display formatted content in view mode
                              <div 
                                className="p-5 min-h-[400px] max-h-[600px] overflow-y-auto" 
                                dangerouslySetInnerHTML={{ 
                                  __html: editorContent || modalContent || "No content yet. Generate or enter content."
                                }}
                              />
                            ) : (
                              // Show editor in edit mode
                              <ReactQuill 
                                theme="snow"
                                modules={editorModules}
                                value={editorContent || modalContent || field.value}
                                onChange={(content) => {
                                  field.onChange(content);
                                  setEditorContent(content);
                                }}
                                placeholder="Enter document content or use the AI generation button above to create content..."
                                className="min-h-[400px]"
                              />
                            )}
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
                  onClick={closeBusinessDocModal}
                >
                  Cancel
                </Button>
                <Button 
                  type="button"
                  variant="outline"
                  onClick={onSaveDraft}
                  disabled={isDraftSaving || isPublishSaving || isGenerating}
                >
                  {isDraftSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Saving draft...
                    </>
                  ) : (
                    "Save Draft"
                  )}
                </Button>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span>
                        <Button 
                          type="submit" 
                          disabled={!isUserDirector || isDraftSaving || isPublishSaving || isGenerating}
                          data-testid="button-create-publish"
                        >
                          {isPublishSaving ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                              Creating & publishing...
                            </>
                          ) : (
                            "Create & Publish Document"
                          )}
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!isUserDirector && (
                      <TooltipContent>
                        <p className="max-w-xs">Only directors can publish documents. Save as draft and contact a director listed in the Organisation Profile to approve and publish.</p>
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
              </DialogFooter>
            </form>
          </Form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}