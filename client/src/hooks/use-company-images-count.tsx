import { useQuery } from "@tanstack/react-query";
import { CompanyImage } from "@shared/schema";

export function useCompanyImagesCount(companyId?: number) {
  const { data: images = [] } = useQuery<CompanyImage[]>({
    queryKey: ['/api/company-images'],
    refetchOnWindowFocus: false,
    enabled: !!companyId,
    onError: () => {
      console.error("Error fetching company images for count");
    }
  });

  return images?.length || 0;
}