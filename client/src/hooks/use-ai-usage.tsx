import { useQuery } from "@tanstack/react-query";

// Interface for AI usage data returned from the API
export interface AiUsageData {
  totalUsage: number;
  freeLimit: number;
  hasSubscription: boolean;
  remaining: number | "unlimited";
  isLimitReached: boolean;
}

export function useAiUsage() {
  const { 
    data: aiUsage, 
    isLoading, 
    error, 
    refetch 
  } = useQuery<AiUsageData>({
    queryKey: ["/api/ai-usage"],
    staleTime: 1000 * 60 * 5, // Refresh every 5 minutes
    retry: 1,
    retryDelay: 1000,
    // Set default values in case the API fails
    placeholderData: {
      totalUsage: 0,
      freeLimit: 10,
      hasSubscription: false,
      remaining: 10,
      isLimitReached: false
    }
  });

  const remainingFreeUsage = aiUsage?.hasSubscription 
    ? "unlimited" 
    : (typeof aiUsage?.remaining === "number" ? aiUsage.remaining : 0);
  
  const usagePercentage = aiUsage?.hasSubscription 
    ? 0 
    : (aiUsage ? Math.min(100, Math.round((aiUsage.totalUsage / aiUsage.freeLimit) * 100)) : 0);

  return {
    aiUsage,
    isLoading,
    error,
    refetch,
    remainingFreeUsage,
    usagePercentage,
    getMonthName: (month: number) => {
      return new Date(0, month - 1).toLocaleString('default', { month: 'long' });
    }
  };
}