import { useQuery } from "@tanstack/react-query";
import { CompanyImage } from "@shared/schema";

export function useCompanyImagesCount(companyId?: number) {
  const { data: images = [] } = useQuery<CompanyImage[]>({
    queryKey: ['/api/company-images'],
    refetchOnWindowFocus: false,
    enabled: !!companyId,
    // Return empty array instead of throwing error
    // This helps us to always have a clean state even when the endpoint or permission isn't available
    onError: () => {
      return [];
    }
  });

  return images.length;
}