import React, { useState } from 'react';
import { 
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi
} from "@/components/ui/carousel";
import { 
  Card, 
  CardContent,
  CardFooter,
  CardDescription
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ImagePlus,
  Trash2,
  Pen,
  X,
  Loader2,
  Image as ImageIcon
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { 
  useQuery, 
  useMutation, 
  useQueryClient 
} from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { CompanyImage } from '@shared/schema';
import { CompanyImageForm } from './image-upload-form';

interface ImageGalleryProps {
  companyId: number;
  isPublic?: boolean;
}

export const ImageGallery = ({ companyId, isPublic = false }: ImageGalleryProps) => {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);
  const [selectedImage, setSelectedImage] = useState<CompanyImage | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // For public view, we need to get the company's uniqueId from the route URL
  // For non-public view, we use the company ID directly
  const getPublicCompanyUniqueId = () => {
    if (isPublic) {
      // Get uniqueId from the current URL path if viewing a public profile
      const path = window.location.pathname;
      console.log("Current path:", path);
      
      // Try to match /companies/UNIQUEID or /public/companies/UNIQUEID
      const matches = path.match(/\/(?:public\/)?companies\/([^\/]+)/);
      if (matches && matches[1]) {
        console.log("Found uniqueId in URL:", matches[1]);
        return matches[1]; // Return the uniqueId from the URL
      } else {
        console.log("No uniqueId found in URL, using default uniqueId: A0000030");
        return "A0000030"; // Fallback to default company ID if not found
      }
    }
    return null;
  };

  const uniqueId = getPublicCompanyUniqueId();
  
  // Create the appropriate query based on whether this is public or private view
  const imageQueryKey = isPublic 
    ? [`/api/public/companies/${uniqueId}/images`] 
    : ['/api/company-images'];
  
  console.log('Image Gallery queryKey:', imageQueryKey);
  console.log('isPublic:', isPublic, 'companyId:', companyId, 'uniqueId:', uniqueId);
  
  const { data: images = [], isLoading, error } = useQuery<CompanyImage[]>({
    queryKey: imageQueryKey,
    refetchOnWindowFocus: false,
    enabled: isPublic ? !!(uniqueId || companyId) : !!companyId,
    onError: (error) => {
      console.error('Error fetching images:', error);
    },
    onSuccess: (data) => {
      console.log('Successfully fetched images:', data.length, 'images found');
      if (data.length > 0) {
        console.log('First image path:', data[0].imagePath);
      }
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (imageId: number) => {
      await apiRequest('DELETE', `/api/company-images/${imageId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-images'] });
      toast({
        title: "Image deleted",
        description: "The image has been removed from your gallery."
      });
      setIsDeleting(false);
      setSelectedImage(null);
    },
    onError: (error) => {
      toast({
        title: "Failed to delete image",
        description: error.message,
        variant: "destructive",
      });
      setIsDeleting(false);
    }
  });

  React.useEffect(() => {
    if (!api) {
      return;
    }

    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap() + 1);

    api.on("select", () => {
      setCurrent(api.selectedScrollSnap() + 1);
    });
  }, [api]);

  const handleDeleteImage = (image: CompanyImage) => {
    setSelectedImage(image);
    setIsDeleting(true);
  };

  const handleEditImage = (image: CompanyImage) => {
    setSelectedImage(image);
    setIsEditing(true);
  };

  const confirmDelete = () => {
    if (selectedImage) {
      deleteMutation.mutate(selectedImage.id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // We'll skip rendering the error state since we handle it in onError
  // and we just want to show empty state when there's an error

  if (!images || images.length === 0) {
    return (
      <div className="text-center p-8 border rounded-md bg-secondary/50">
        <div className="flex flex-col items-center justify-center gap-4">
          <ImageIcon className="h-10 w-10 text-muted-foreground" />
          <p className="text-muted-foreground">No images to display</p>
          {!isPublic && (
            <Button onClick={() => setIsUploading(true)}>
              <ImagePlus className="mr-2 h-4 w-4" />
              Upload First Image
            </Button>
          )}
        </div>
        {isUploading && (
          <Dialog open={isUploading} onOpenChange={setIsUploading}>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Upload Company Image</DialogTitle>
                <DialogDescription>
                  Add images to showcase your company. You can upload up to 10 images (max 1MB each).
                </DialogDescription>
              </DialogHeader>
              <CompanyImageForm 
                companyId={companyId}
                onSuccess={() => setIsUploading(false)}
                maxImages={10}
                currentCount={0}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <Carousel setApi={setApi} className="w-full">
        <CarouselContent>
          {images.map((image) => (
            <CarouselItem key={image.id} className="flex justify-center">
              <Card className="overflow-hidden border-0 shadow-sm">
                <CardContent className="p-0">
                  <div className="relative group">
                    <img 
                      src={
                        // Always ensure we have a leading slash for consistent path resolution
                        image.imagePath.startsWith('/') ? image.imagePath : `/${image.imagePath}`
                      } 
                      alt={image.caption || 'Company image'} 
                      className="object-cover w-full h-[300px]"
                      onError={(e) => {
                        console.error("Image failed to load:", image.imagePath);
                        // Log more details to help debug
                        console.log("Full image URL attempted:", window.location.origin + (image.imagePath.startsWith('/') ? image.imagePath : `/${image.imagePath}`));
                        e.currentTarget.src = "https://placehold.co/600x400/jpeg?text=Image+Unavailable";
                      }}
                    />
                    {!isPublic && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="flex gap-2">
                          <Button 
                            variant="secondary" 
                            size="sm"
                            onClick={() => handleEditImage(image)}
                          >
                            <Pen className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                          <Button 
                            variant="destructive" 
                            size="sm"
                            onClick={() => handleDeleteImage(image)}
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
                {image.caption && (
                  <CardFooter className="p-3 bg-secondary/50">
                    <CardDescription className="w-full text-center">
                      {image.caption}
                    </CardDescription>
                  </CardFooter>
                )}
              </Card>
            </CarouselItem>
          ))}
        </CarouselContent>
        <div className="flex justify-center py-2 items-center gap-2">
          <CarouselPrevious />
          <span className="text-sm text-muted-foreground">
            {current} / {count}
          </span>
          <CarouselNext />
        </div>
      </Carousel>

      {!isPublic && (
        <div className="flex justify-center">
          <Button 
            onClick={() => setIsUploading(true)} 
            disabled={images.length >= 10}
          >
            <ImagePlus className="mr-2 h-4 w-4" />
            {images.length >= 10 
              ? "Maximum images reached (10)" 
              : "Upload New Image"
            }
          </Button>
        </div>
      )}

      {/* Upload Dialog */}
      {isUploading && (
        <Dialog open={isUploading} onOpenChange={setIsUploading}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Upload Company Image</DialogTitle>
              <DialogDescription>
                Add images to showcase your company. You can upload up to 10 images (max 1MB each).
              </DialogDescription>
            </DialogHeader>
            <CompanyImageForm 
              companyId={companyId}
              onSuccess={() => setIsUploading(false)}
              maxImages={10}
              currentCount={images.length}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Dialog */}
      {isEditing && selectedImage && (
        <Dialog open={isEditing} onOpenChange={setIsEditing}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Edit Image Details</DialogTitle>
              <DialogDescription>
                Update the caption or display order for this image.
              </DialogDescription>
            </DialogHeader>
            <CompanyImageForm 
              companyId={companyId}
              onSuccess={() => setIsEditing(false)}
              existingImage={selectedImage}
              isEdit={true}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      {isDeleting && selectedImage && (
        <Dialog open={isDeleting} onOpenChange={setIsDeleting}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>Delete Image</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this image? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-center p-4">
              <img 
                src={selectedImage.imagePath} 
                alt="To delete" 
                className="h-32 object-contain"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button 
                variant="outline" 
                onClick={() => setIsDeleting(false)}
              >
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button 
                variant="destructive"
                onClick={confirmDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};