import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { FileText, Sparkles, User, Building2 } from "lucide-react";

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Topic and document type mappings from CSV data
const TOPICS = [
  {
    value: "data-protection-privacy",
    label: "Data Protection & Privacy",
    standards: "ISO/IEC 27701:2019 – Privacy Information Management; ISO/IEC 29100 – Privacy Framework; ISO/IEC 29134 – Privacy Impact Assessment; ISO/IEC 29151 – Personally Identifiable Information Protection; UK GDPR Guidelines; ICO Accountability Framework"
  },
  {
    value: "environmental",
    label: "Environmental",
    standards: "ISO 14001:2015 – Environmental Management Systems; ISO 14004 – General Guidelines; ISO 14006 – Eco-design; ISO 14064 – Greenhouse Gases; ISO 14046 – Water Footprint; ISO 14067 – Carbon Footprint; ISO 14090 – Climate Change Adaptation"
  },
  {
    value: "health-safety",
    label: "Health & Safety",
    standards: "ISO 45001:2018 – Occupational Health and Safety Management Systems; ISO 45003:2021 – Psychological Health and Safety at Work; ISO 45002 – General Guidelines; ISO 45004 – Performance Evaluation"
  },
  {
    value: "information-security",
    label: "Information Security",
    standards: "ISO/IEC 27001:2022 – Information Security Management Systems; ISO/IEC 27002 – Code of Practice; ISO/IEC 27005 – Information Security Risk Management; ISO/IEC 27017 – Cloud Security; ISO/IEC 27018 – Protection of Personal Data in Cloud; ISO/IEC 27701 – Privacy Information Management"
  },
  {
    value: "mental-health",
    label: "Mental Health",
    standards: "ISO 45003:2021 – Psychological Health and Safety at Work; WHO Guidance on Mental Health Policy and Strategic Action Plans; ISO 45001:2018 – Occupational Health and Safety Management Systems; National Institute for Health and Care Excellence (NICE) Guidelines"
  },
  {
    value: "modern-slavery",
    label: "Modern Slavery",
    standards: "ISO 37001 – Anti-bribery Management Systems; ISO 20400 – Sustainable Procurement; BS 25700:2022 – Organizational Responses to Modern Slavery; ISO/CD 37200 – Managing the Risk of Modern Slavery; UK Modern Slavery Act 2015; UN Guiding Principles on Business and Human Rights"
  },
  {
    value: "quality",
    label: "Quality",
    standards: "ISO 9001:2015 – Quality Management Systems; ISO 9004 – Quality of an Organization; ISO 10001 – Customer Satisfaction Codes of Conduct; ISO 10002 – Complaints Handling; ISO 10003 – Dispute Resolution; ISO 10004 – Monitoring and Measuring; ISO 10005 – Quality Plans; ISO 10006 – Quality Management in Projects; ISO 10007 – Configuration Management; ISO 10008 – E-commerce Transactions"
  },
  {
    value: "risk-management",
    label: "Risk Management",
    standards: "ISO 31000:2018 – Risk Management Guidelines; ISO 31010 – Risk Assessment Techniques; ISO/IEC 31022 – Legal Risk Management; ISO 22301 – Business Continuity Management; ISO 22317 – Business Impact Analysis; ISO 22320 – Emergency Management"
  },
  {
    value: "supply-chain",
    label: "Supply Chain",
    standards: "ISO 28000 – Security Management Systems for the Supply Chain; ISO 28001 – Best Practices for Supply Chain Security; ISO 28002 – Resilience in the Supply Chain; ISO 20400 – Sustainable Procurement; ISO 22301 – Business Continuity Management; ISO 44001 – Collaborative Business Relationship Management"
  }
];

const DOCUMENT_TYPES = [
  { value: "policy", label: "Policy" },
  { value: "strategy", label: "Strategy" },
  { value: "plan", label: "Plan" },
  { value: "procedure", label: "Procedure" },
  { value: "checklist", label: "Checklist" }
];

// Form validation schemas
const aiDocumentSchema = z.object({
  topic: z.string().min(1, "Topic is required"),
  documentType: z.string().min(1, "Document type is required"),
  prompt: z.string().min(10, "Please provide a detailed description (at least 10 characters)"),
});

const manualDocumentSchema = z.object({
  title: z.string().min(1, "Title is required"),
  content: z.string().min(1, "Content is required"),
  topic: z.string().min(1, "Topic is required"),
  documentType: z.string().min(1, "Document type is required"),
});

type AIDocumentForm = z.infer<typeof aiDocumentSchema>;
type ManualDocumentForm = z.infer<typeof manualDocumentSchema>;

export default function BusinessDocumentModal({ isOpen, onClose }: BusinessDocumentModalProps) {
  const [currentTab, setCurrentTab] = useState("ai");
  const [modalData, setModalData] = useState<any>(null);
  const { toast } = useToast();

  // Form instances
  const aiForm = useForm<AIDocumentForm>({
    resolver: zodResolver(aiDocumentSchema),
    defaultValues: {
      topic: "",
      documentType: "",
      prompt: "",
    },
  });

  const manualForm = useForm<ManualDocumentForm>({
    resolver: zodResolver(manualDocumentSchema),
    defaultValues: {
      title: "",
      content: "",
      topic: "",
      documentType: "",
    },
  });

  // Document creation mutations
  const createAIDocument = useMutation({
    mutationFn: async (data: AIDocumentForm) => {
      const selectedTopic = TOPICS.find(topic => topic.value === data.topic);
      const response = await apiRequest("POST", "/api/business-documents/ai-generate", {
        body: JSON.stringify({
          topic: data.topic,
          topicLabel: selectedTopic?.label,
          documentType: data.documentType,
          relevantStandards: selectedTopic?.standards,
          prompt: data.prompt,
          companyData: modalData?.company,
          userData: modalData?.userData,
          directors: modalData?.companyDirectors,
        }),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      toast({
        title: "Document created",
        description: "Your AI-generated document has been created successfully.",
      });
      onClose();
      aiForm.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Creation failed",
        description: error.message || "Failed to create document",
        variant: "destructive",
      });
    },
  });

  const createManualDocument = useMutation({
    mutationFn: async (data: ManualDocumentForm) => {
      const selectedTopic = TOPICS.find(topic => topic.value === data.topic);
      const response = await apiRequest("POST", "/api/business-documents", {
        body: JSON.stringify({
          title: data.title,
          content: data.content,
          topic: data.topic,
          topicLabel: selectedTopic?.label,
          documentType: data.documentType,
          relevantStandards: selectedTopic?.standards,
        }),
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business-documents"] });
      toast({
        title: "Document created",
        description: "Your document has been created successfully.",
      });
      onClose();
      manualForm.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Creation failed",
        description: error.message || "Failed to create document",
        variant: "destructive",
      });
    },
  });

  // ALTERNATIVE APPROACH: Manual fetch without useQuery
  useEffect(() => {
    if (isOpen && !modalData) {
      const fetchData = async () => {
        try {
          // Use fetch directly instead of useQuery
          // Get session info to ensure we have the current selected organization
          const [sessionRes, userRes, directorsRes] = await Promise.all([
            fetch('/api/session/org'),
            fetch('/api/user'),
            fetch('/api/company-directors')
          ]);

          const sessionData = await sessionRes.json();
          const userData = await userRes.json();
          const companyDirectors = await directorsRes.json();

          // Use the current organization from session (matches selected company dropdown)
          const company = sessionData.currentOrg;

          if (!company) {
            setModalData({ error: 'No organization selected. Please select an organization from the dropdown.' });
            return;
          }

          setModalData({ company, userData, companyDirectors });
        } catch (error) {
          console.error('Error fetching modal data:', error);
          setModalData({ error: 'Failed to load data' });
        }
      };

      fetchData();
    }
  }, [isOpen, modalData]);

  // Reset modal data when closing
  useEffect(() => {
    if (!isOpen) {
      setModalData(null);
      aiForm.reset({
        topic: "",
        documentType: "",
        prompt: "",
      });
      manualForm.reset({
        title: "",
        content: "",
        topic: "",
        documentType: "",
      });
    }
  }, [isOpen, aiForm, manualForm]);

  const onSubmitAI = (data: AIDocumentForm) => {
    createAIDocument.mutate(data);
  };

  const onSubmitManual = (data: ManualDocumentForm) => {
    createManualDocument.mutate(data);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-lg font-semibold">Create Business Document</h2>
            <p className="text-sm text-gray-600 mt-1">
              Create professional business documents with AI assistance or manual creation
            </p>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl font-bold"
          >
            ×
          </button>
        </div>
        <div className="p-6">
          <Tabs defaultValue="ai" onValueChange={setCurrentTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="ai">AI Document Generation</TabsTrigger>
              <TabsTrigger value="manual">Manual Creation</TabsTrigger>
            </TabsList>

            <TabsContent value="ai" className="space-y-4">
              <div className="space-y-6">
                <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-4 rounded-lg border">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-5 w-5 text-purple-600" />
                    <h3 className="font-medium text-gray-900">AI Document Generation</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    Let AI create professional business documents using your company information.
                  </p>
                </div>

                {!modalData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <div className="text-sm text-gray-500">Loading company data...</div>
                    </div>
                  </div>
                ) : modalData.error ? (
                  <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                    <div className="text-sm text-red-600">
                      Error: {modalData.error}
                    </div>
                  </div>
                ) : (
                  <Form {...aiForm}>
                    <form onSubmit={aiForm.handleSubmit(onSubmitAI)} className="space-y-4">

                      <FormField
                        control={aiForm.control}
                        name="topic"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Topic (Discipline)</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-topic">
                                  <SelectValue placeholder="Select topic/discipline" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {TOPICS.map((topic) => (
                                  <SelectItem key={topic.value} value={topic.value}>
                                    {topic.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={aiForm.control}
                        name="documentType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Document Type</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-document-type">
                                  <SelectValue placeholder="Select document type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {DOCUMENT_TYPES.map((docType) => (
                                  <SelectItem key={docType.value} value={docType.value}>
                                    {docType.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={aiForm.control}
                        name="prompt"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea
                                {...field}
                                data-testid="textarea-ai-prompt"
                                placeholder="Describe the document you want to create. Be specific about the purpose, audience, and key points to include..."
                                className="min-h-24"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="flex justify-end gap-2 pt-4">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={onClose}
                          data-testid="button-cancel-ai"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={createAIDocument.isPending}
                          data-testid="button-generate-ai"
                        >
                          {createAIDocument.isPending ? "Generating..." : "Generate Document"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                )}
              </div>
            </TabsContent>

            <TabsContent value="manual" className="space-y-4">
              <div className="space-y-6">
                <div className="bg-gradient-to-r from-green-50 to-blue-50 p-4 rounded-lg border">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="h-5 w-5 text-green-600" />
                    <h3 className="font-medium text-gray-900">Manual Document Creation</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    Create a custom document with your own content and formatting.
                  </p>
                </div>

                <Form {...manualForm}>
                  <form onSubmit={manualForm.handleSubmit(onSubmitManual)} className="space-y-4">
                    <FormField
                      control={manualForm.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Document Title</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              data-testid="input-document-title"
                              placeholder="Enter document title"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={manualForm.control}
                      name="topic"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Topic (Discipline)</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-manual-topic">
                                <SelectValue placeholder="Select topic/discipline" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {TOPICS.map((topic) => (
                                <SelectItem key={topic.value} value={topic.value}>
                                  {topic.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={manualForm.control}
                      name="documentType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Document Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-manual-document-type">
                                <SelectValue placeholder="Select document type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {DOCUMENT_TYPES.map((docType) => (
                                <SelectItem key={docType.value} value={docType.value}>
                                  {docType.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={manualForm.control}
                      name="content"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Content</FormLabel>
                          <FormControl>
                            <Textarea
                              {...field}
                              data-testid="textarea-document-content"
                              placeholder="Enter your document content here..."
                              className="min-h-32"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end gap-2 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onClose}
                        data-testid="button-cancel-manual"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createManualDocument.isPending}
                        data-testid="button-create-manual"
                      >
                        {createManualDocument.isPending ? "Creating..." : "Create Document"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 pt-4 border-t mt-4">
            <button 
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}