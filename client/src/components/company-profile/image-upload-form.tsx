import React, { useState } from 'react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, ImagePlus, Save } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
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

// Form schema for image upload
const imageUploadSchema = z.object({
  caption: z.string().max(100, "Caption must be 100 characters or less").optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).max(99).default(0),
});

// Form schema for editing image (no file upload)
const imageEditSchema = z.object({
  caption: z.string().max(100, "Caption must be 100 characters or less").optional().nullable(),
  displayOrder: z.coerce.number().int().min(0).max(99).default(0),
});

type FormValues = z.infer<typeof imageUploadSchema>;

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
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize the form with Zod validation
  const form = useForm<FormValues>({
    resolver: zodResolver(isEdit ? imageEditSchema : imageUploadSchema),
    defaultValues: {
      caption: existingImage?.caption || '',
      displayOrder: existingImage?.displayOrder || 0,
    }
  });

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      console.log('Uploading image for company ID:', companyId);
      console.log('FormData contains companyId:', formData.get('companyId'));
      
      // Debug what's inside the FormData
      for (const pair of (formData as any).entries()) {
        console.log(`FormData contains: ${pair[0]}: ${pair[1]}`);
      }
      
      try {
        const response = await fetch('/api/company-images', {
          method: 'POST',
          body: formData,
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to upload image');
        }
        
        const result = await response.json();
        console.log('Upload response:', result);
        return result;
      } catch (error) {
        console.error('Upload fetch error:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-images'] });
      toast({
        title: "Image uploaded",
        description: "Your image has been added to the gallery."
      });
      onSuccess();
      // Clear form data
      form.reset();
      setImageFile(null);
      setPreviewUrl(null);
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

  const updateMutation = useMutation({
    mutationFn: async (data: { caption?: string | null; displayOrder?: number }) => {
      if (!existingImage) throw new Error('No image to update');
      
      const response = await fetch(`/api/company-images/${existingImage.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update image');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-images'] });
      toast({
        title: "Image updated",
        description: "The image details have been updated."
      });
      onSuccess();
    },
    onError: (error: Error) => {
      console.error('Update error:', error);
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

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

  const onSubmit = (values: FormValues) => {
    if (isEdit) {
      // Edit existing image (caption and display order only)
      updateMutation.mutate({
        caption: values.caption,
        displayOrder: values.displayOrder,
      });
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
      
      if (values.caption) {
        formData.append('caption', values.caption);
      }
      
      formData.append('displayOrder', values.displayOrder.toString());
      
      uploadMutation.mutate(formData);
    }
  };

  // Check if upload limit reached
  const isLimitReached = !isEdit && currentCount >= maxImages;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Image Upload Field (only for new images) */}
        {!isEdit && (
          <FormItem>
            <FormLabel>Image</FormLabel>
            <FormControl>
              <div className="space-y-2">
                <Input
                  type="file"
                  accept="image/*"
                  disabled={uploadMutation.isPending || isLimitReached}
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
            </FormControl>
            <FormMessage />
          </FormItem>
        )}

        {/* Image Caption Field */}
        <FormField
          control={form.control}
          name="caption"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Caption (optional)</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter a caption for this image"
                  disabled={uploadMutation.isPending || updateMutation.isPending}
                  {...field}
                  value={field.value || ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Display Order Field */}
        <FormField
          control={form.control}
          name="displayOrder"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Display Order</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  max={99}
                  disabled={uploadMutation.isPending || updateMutation.isPending}
                  {...field}
                  onChange={(e) => field.onChange(e.target.value)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={
              uploadMutation.isPending || 
              updateMutation.isPending || 
              (!isEdit && isLimitReached)
            }
          >
            {uploadMutation.isPending || updateMutation.isPending ? (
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
      </form>
    </Form>
  );
};