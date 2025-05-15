import React, { useState, useCallback } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, ImagePlus, Save } from "lucide-react";
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { CompanyImage } from '@shared/schema';

interface CompanyImageFormProps {
  companyId: number;
  onSuccess: () => void;
  existingImage?: CompanyImage;
  isEdit?: boolean;
  maxImages?: number;
  currentCount?: number;
}

export const CompanyImageForm: React.FC<CompanyImageFormProps> = ({ 
  companyId,
  onSuccess,
  existingImage,
  isEdit = false,
  maxImages = 10,
  currentCount = 0
}) => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(existingImage?.imagePath || null);
  const [caption, setCaption] = useState<string>(existingImage?.caption || '');
  const [displayOrder, setDisplayOrder] = useState<number>(existingImage?.displayOrder || 0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      setIsUploading(true);
      console.log('Uploading image for company ID:', companyId);
      
      try {
        const response = await fetch('/api/company-images', {
          method: 'POST',
          body: formData,
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to upload image');
        }
        
        return await response.json();
      } catch (error) {
        console.error('Upload fetch error:', error);
        throw error;
      } finally {
        setIsUploading(false);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-images'] });
      toast({
        title: "Success",
        description: "Your image has been added to the gallery."
      });
      onSuccess();
      // Clear form data
      setImageFile(null);
      setPreviewUrl(null);
      setCaption('');
      setDisplayOrder(0);
    },
    onError: (error: Error) => {
      console.error('Upload error:', error);
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Image file handler
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // File size validation
      if (file.size > 5 * 1024 * 1024) { // 5MB
        toast({
          title: "File too large",
          description: "Image must be less than 5MB",
          variant: "destructive",
        });
        e.target.value = ''; // Clear the input
        return;
      }
      
      // File type validation
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file",
          variant: "destructive",
        });
        e.target.value = ''; // Clear the input
        return;
      }
      
      setImageFile(file);
      
      // Create preview URL
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImageFile(null);
      setPreviewUrl(null);
    }
  };

  // Submit handler
  const handleSubmit = useCallback((e?: React.FormEvent) => {
    // If event exists, prevent form submission from causing page reload
    if (e) {
      e.preventDefault();
      e.stopPropagation(); // Also stop propagation to parent elements
    }
    
    console.log("Image upload form submit triggered");
    
    if (isEdit && existingImage) {
      // Edit functionality would go here
      // For now we're focused on fixing the upload process
      toast({
        title: "Edit image",
        description: "Image editing is not implemented yet."
      });
      return;
    } else {
      // Upload new image
      if (!imageFile) {
        toast({
          title: "No image selected",
          description: "Please select an image file to upload.",
          variant: "destructive",
        });
        return;
      }
      
      const formData = new FormData();
      formData.append('image', imageFile);
      formData.append('companyId', companyId.toString());
      
      if (caption) {
        formData.append('caption', caption);
      }
      
      formData.append('displayOrder', displayOrder.toString());
      
      console.log("Submitting image upload with formData:", {
        imageFile: imageFile.name,
        companyId,
        caption,
        displayOrder
      });
      
      // Perform the upload
      uploadMutation.mutate(formData);
    }
  }, [isEdit, existingImage, imageFile, companyId, caption, displayOrder, uploadMutation, toast]);

  // Check if upload limit reached
  const isLimitReached = !isEdit && currentCount >= maxImages;

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        {/* Image Upload Field (only for new images) */}
        {!isEdit && (
          <div className="space-y-2">
            <label className="text-sm font-medium">Image</label>
            <Input
              type="file"
              accept="image/*"
              disabled={isUploading || isLimitReached}
              onChange={handleImageChange}
            />
            {isLimitReached && (
              <p className="text-destructive text-sm">
                Maximum number of images reached ({maxImages})
              </p>
            )}
            {previewUrl && (
              <div className="mt-2 h-[200px] w-full flex justify-center border rounded-md overflow-hidden">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="object-contain h-full"
                />
              </div>
            )}
          </div>
        )}

        {/* Image Caption Field */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Caption (optional)</label>
          <Input
            placeholder="Enter a caption for this image"
            disabled={isUploading}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        {/* Display Order Field */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Display Order</label>
          <Input
            type="number"
            min={0}
            max={99}
            disabled={isUploading}
            value={displayOrder}
            onChange={(e) => setDisplayOrder(parseInt(e.target.value) || 0)}
          />
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <Button
            onClick={handleSubmit}
            disabled={isUploading || (!isEdit && isLimitReached)}
          >
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isEdit ? "Saving..." : "Uploading..."}
              </>
            ) : (
              <>
                {isEdit ? (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                ) : (
                  <>
                    <ImagePlus className="mr-2 h-4 w-4" />
                    Upload Image
                  </>
                )}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};