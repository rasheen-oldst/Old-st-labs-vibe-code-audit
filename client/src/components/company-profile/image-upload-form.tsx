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
  onSuccess: () => void;
  existingImage?: CompanyImage;
  isEdit?: boolean;
  maxImages?: number;
  currentCount?: number;
}

// Form schema for image upload
const imageUploadSchema = z.object({
  image: z.instanceof(FileList).refine(
    (files) => !files || files.length === 1, 
    {
      message: "Please select one image file",
    }
  ).refine(
    (files) => {
      if (!files || files.length === 0) return true;
      return files[0].size <= 1024 * 1024; // 1MB max
    },
    {
      message: "Image must be less than 1MB",
    }
  ).refine(
    (files) => {
      if (!files || files.length === 0) return true;
      return files[0].type.startsWith('image/');
    },
    {
      message: "File must be an image",
    }
  ).optional(),
  caption: z.string().max(100, "Caption must be 100 characters or less").optional().nullable(),
  displayOrder: z.number().int().min(0).max(99).optional(),
});

// Form schema for editing image (no file upload)
const imageEditSchema = z.object({
  caption: z.string().max(100, "Caption must be 100 characters or less").optional().nullable(),
  displayOrder: z.number().int().min(0).max(99).optional(),
});

type ImageUploadValues = z.infer<typeof imageUploadSchema>;
type ImageEditValues = z.infer<typeof imageEditSchema>;

export const CompanyImageForm = ({ 
  onSuccess,
  existingImage,
  isEdit = false,
  maxImages = 10,
  currentCount = 0
}: CompanyImageFormProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(existingImage?.imagePath || null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ImageUploadValues | ImageEditValues>({
    resolver: zodResolver(isEdit ? imageEditSchema : imageUploadSchema),
    defaultValues: {
      caption: existingImage?.caption || '',
      displayOrder: existingImage?.displayOrder || 0,
    }
  });

  const uploadMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await fetch('/api/company-images', {
        method: 'POST',
        body: data,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to upload image');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-images'] });
      toast({
        title: "Image uploaded",
        description: "Your image has been added to the gallery."
      });
      onSuccess();
    },
    onError: (error) => {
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
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const onSubmit = (values: ImageUploadValues | ImageEditValues) => {
    if (isEdit) {
      // Edit existing image (caption and display order only)
      updateMutation.mutate({
        caption: values.caption,
        displayOrder: values.displayOrder,
      });
    } else {
      // Upload new image
      if (!values.image || values.image.length === 0) {
        toast({
          title: "No image selected",
          description: "Please select an image file to upload.",
          variant: "destructive",
        });
        return;
      }
      
      const formData = new FormData();
      formData.append('image', values.image[0]);
      if (values.caption) formData.append('caption', values.caption);
      if (values.displayOrder !== undefined) formData.append('displayOrder', values.displayOrder.toString());
      
      uploadMutation.mutate(formData);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setPreviewUrl(null);
    }
  };

  // Check if upload limit reached
  const isLimitReached = !isEdit && currentCount >= maxImages;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Image Upload Field (only for new images) */}
        {!isEdit && (
          <FormField
            control={form.control}
            name="image"
            render={({ field: { onChange, onBlur, value, ...field } }) => (
              <FormItem>
                <FormLabel>Image</FormLabel>
                <FormControl>
                  <div className="space-y-2">
                    <Input
                      type="file"
                      accept="image/*"
                      disabled={uploadMutation.isPending || isLimitReached}
                      onBlur={onBlur}
                      onChange={(e) => {
                        onChange(e.target.files);
                        handleImageChange(e);
                      }}
                      {...field}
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
          />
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
                  value={field.value || 0}
                  onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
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