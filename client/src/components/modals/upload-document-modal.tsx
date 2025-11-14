import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertDocumentSchema } from "@shared/schema";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { X, Loader2, UploadCloud } from "lucide-react";

// Define file upload schema
const uploadDocumentSchema = insertDocumentSchema.omit({
  uploadedBy: true,
  companyId: true,
  vendorId: true,
  publicAccessToken: true,
}).extend({
  file: z.instanceof(File).optional(),
});

type UploadDocumentFormValues = z.infer<typeof uploadDocumentSchema>;

interface UploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UploadDocumentModal({ isOpen, onClose }: UploadDocumentModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // Define form with validation
  const form = useForm<UploadDocumentFormValues>({
    resolver: zodResolver(uploadDocumentSchema),
    defaultValues: {
      name: "",
      type: "insurance",
      status: "active",
      expirationDate: undefined,
      filePath: "",
      isPublic: false,
    },
  });

  // Define mutation for uploading document
  const uploadDocument = useMutation({
    mutationFn: async (data: UploadDocumentFormValues) => {
      if (!selectedFile) {
        throw new Error("No file selected");
      }
      
      // Step 1: Request presigned upload URL from backend
      const presignedRes = await apiRequest("POST", "/api/storage/upload-url", {
        filename: selectedFile.name,
        category: 'documents',
        contentType: selectedFile.type,
      });
      
      if (!presignedRes.ok) {
        throw new Error('Failed to get upload URL');
      }
      
      const { uploadURL, objectPath } = await presignedRes.json();
      
      // Step 2: Upload file directly to App Storage using presigned URL
      const uploadRes = await fetch(uploadURL, {
        method: 'PUT',
        body: selectedFile,
        headers: {
          'Content-Type': selectedFile.type,
        },
      });
      
      if (!uploadRes.ok) {
        throw new Error('Failed to upload file to storage');
      }
      
      // Step 3: Create the document record with App Storage path
      const documentData = {
        ...data,
        filePath: objectPath,
      };
      
      const res = await apiRequest("POST", "/api/documents", documentData);
      return await res.json();
    },
    onSuccess: async () => {
      // Force refetch of documents to ensure the list updates immediately
      await queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      await queryClient.refetchQueries({ queryKey: ["/api/documents"] });
      
      toast({
        title: "Document uploaded successfully",
        description: "The document has been added to your library.",
      });
      handleClose();
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handle file selection
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      setSelectedFile(files[0]);
    }
  };

  // Handle drag and drop
  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    
    const files = event.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      // Check if file type is acceptable
      const acceptedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/jpg', 'image/png'];
      if (acceptedTypes.includes(file.type)) {
        setSelectedFile(file);
      } else {
        toast({
          title: "Invalid file type",
          description: "Please upload a PDF, DOC, DOCX, JPG, or PNG file",
          variant: "destructive",
        });
      }
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };

  // Trigger file input click
  const triggerFileInput = () => {
    document.getElementById("file-upload")?.click();
  };

  // Handle form submission
  const onSubmit = (data: UploadDocumentFormValues) => {
    if (!user) return;
    if (!selectedFile) {
      toast({
        title: "File required",
        description: "Please select a file to upload",
        variant: "destructive",
      });
      return;
    }
    
    uploadDocument.mutate(data);
  };

  // Reset form and close modal
  const handleClose = () => {
    form.reset();
    setSelectedFile(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-neutral-800">Upload Document</DialogTitle>
          <DialogDescription className="text-neutral-500">
            Add a document to your company's library
          </DialogDescription>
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
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Document Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter document name" {...field} />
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
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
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
            
            <FormField
              control={form.control}
              name="expirationDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Expiration Date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                      onChange={(e) => {
                        // Convert the string value from the date input to a Date object
                        const dateValue = e.target.value ? new Date(e.target.value) : undefined;
                        field.onChange(dateValue);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="isPublic"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="checkbox-make-public"
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>
                      Make document public
                    </FormLabel>
                    <FormDescription>
                      Public documents can be viewed by anyone with the link. Private documents are only accessible to your organization members.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />
            
            <div 
              className="border-2 border-dashed border-neutral-300 rounded-md p-6 flex flex-col items-center justify-center bg-neutral-50 cursor-pointer" 
              onClick={triggerFileInput}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
            >
              <input
                type="file"
                id="file-upload"
                className="hidden"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              />
              <UploadCloud className="h-8 w-8 text-neutral-400 mb-2" />
              {selectedFile ? (
                <div className="text-center">
                  <p className="text-sm font-medium text-primary">{selectedFile.name}</p>
                  <p className="text-xs text-neutral-500 mt-1">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  <Button
                    variant="link"
                    type="button"
                    className="text-xs h-auto p-0 mt-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <>
                  <p className="text-sm text-neutral-600 mb-1">
                    Drag and drop your file here or
                  </p>
                  <Button variant="link" type="button" className="h-auto p-0">
                    browse files
                  </Button>
                  <p className="text-xs text-neutral-500 mt-2">
                    Max file size: 10MB. Accepted formats: PDF, DOC, JPG, PNG
                  </p>
                </>
              )}
            </div>
            
            <div className="flex justify-end space-x-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={uploadDocument.isPending}
              >
                {uploadDocument.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  "Upload Document"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
