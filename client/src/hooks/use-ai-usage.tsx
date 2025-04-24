import { useQuery } from "@tanstack/react-query";

// Interface for AI usage data returned from the API
export interface AiUsageData {
  currentMonth: {
    count: number;
    year: number;
    month: number;
  };
  isLimitReached: boolean;
  isPremium: boolean;
  freeLimit: number;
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
      currentMonth: {
        count: 0,
        year: new Date().getFullYear(),
        month: new Date().getMonth() + 1
      },
      isLimitReached: false,
      isPremium: false,
      freeLimit: 10
    }
  });

  const remainingFreeUsage = aiUsage 
    ? Math.max(0, aiUsage.freeLimit - aiUsage.currentMonth.count)
    : 0;
  
  const usagePercentage = aiUsage 
    ? Math.min(100, Math.round((aiUsage.currentMonth.count / aiUsage.freeLimit) * 100)) 
    : 0;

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