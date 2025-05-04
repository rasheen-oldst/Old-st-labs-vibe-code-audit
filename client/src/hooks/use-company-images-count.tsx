import { useQuery } from "@tanstack/react-query";

/**
 * Hook to fetch and count images for a specific company
 * @param companyId The company ID to fetch images for
 * @returns The number of images associated with the company
 */
export function useCompanyImagesCount(companyId?: number) {
  const { data } = useQuery({
    queryKey: companyId ? [`/api/company-images/${companyId}`] : null,
    enabled: !!companyId,
  });
  
  return data ? data.length : 0;
}