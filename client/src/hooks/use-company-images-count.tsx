import { useQuery } from "@tanstack/react-query";
import { CompanyImage } from "@shared/schema";

/**
 * Hook to fetch and count images for a specific company
 * @param companyId The company ID to fetch images for
 * @returns The number of images associated with the company
 */
export function useCompanyImagesCount(companyId?: number): number {
  // Query all company images and filter by company ID in memory
  const { data: images = [] } = useQuery<CompanyImage[]>({
    queryKey: ['/api/company-images'],
    enabled: !!companyId,
  });
  
  // Filter images by company ID if provided
  const filteredImages = companyId 
    ? images.filter(img => img.companyId === companyId)
    : [];
    
  return filteredImages.length;
}