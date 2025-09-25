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

// Form validation schemas
const aiDocumentSchema = z.object({
  documentType: z.string().min(1, "Document type is required"),
  prompt: z.string().min(10, "Please provide a detailed description (at least 10 characters)"),
});

const manualDocumentSchema = z.object({
  title: z.string().min(1, "Title is required"),
  content: z.string().min(1, "Content is required"),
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
      documentType: "",
      prompt: "",
    },
  });

  const manualForm = useForm<ManualDocumentForm>({
    resolver: zodResolver(manualDocumentSchema),
    defaultValues: {
      title: "",
      content: "",
      documentType: "",
    },
  });

  // Document creation mutations
  const createAIDocument = useMutation({
    mutationFn: async (data: AIDocumentForm) => {
      const response = await apiRequest("POST", "/api/business-documents/ai-generate", {
        body: JSON.stringify({
          documentType: data.documentType,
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
      const response = await apiRequest("POST", "/api/business-documents", {
        body: JSON.stringify({
          title: data.title,
          content: data.content,
          documentType: data.documentType,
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
          const [companyRes, userRes, directorsRes] = await Promise.all([
            fetch('/api/companies/current'),
            fetch('/api/user'),
            fetch('/api/company-directors')
          ]);

          const company = await companyRes.json();
          const userData = await userRes.json();
          const companyDirectors = await directorsRes.json();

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
      aiForm.reset();
      manualForm.reset();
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
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-gray-50 p-3 rounded-lg">
                          <div className="flex items-center gap-2 mb-2">
                            <Building2 className="h-4 w-4 text-blue-600" />
                            <span className="text-sm font-medium">Company</span>
                          </div>
                          <div className="text-sm text-gray-700">{modalData.company?.name}</div>
                        </div>
                        
                        <div className="bg-gray-50 p-3 rounded-lg">
                          <div className="flex items-center gap-2 mb-2">
                            <User className="h-4 w-4 text-green-600" />
                            <span className="text-sm font-medium">User</span>
                          </div>
                          <div className="text-sm text-gray-700">
                            {modalData.userData?.firstName} {modalData.userData?.lastName}
                          </div>
                        </div>
                      </div>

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
                                <SelectItem value="business-plan">Business Plan</SelectItem>
                                <SelectItem value="proposal">Proposal</SelectItem>
                                <SelectItem value="contract">Contract</SelectItem>
                                <SelectItem value="policy">Policy</SelectItem>
                                <SelectItem value="report">Report</SelectItem>
                                <SelectItem value="memo">Memo</SelectItem>
                                <SelectItem value="letter">Letter</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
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
                              <SelectItem value="business-plan">Business Plan</SelectItem>
                              <SelectItem value="proposal">Proposal</SelectItem>
                              <SelectItem value="contract">Contract</SelectItem>
                              <SelectItem value="policy">Policy</SelectItem>
                              <SelectItem value="report">Report</SelectItem>
                              <SelectItem value="memo">Memo</SelectItem>
                              <SelectItem value="letter">Letter</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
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