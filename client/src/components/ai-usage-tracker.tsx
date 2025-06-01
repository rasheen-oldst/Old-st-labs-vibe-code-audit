import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Zap, Calendar, Crown } from "lucide-react";

interface AiUsageData {
  currentMonth: {
    count: number;
    year: number;
    month: number;
  };
  limits: {
    freeLimit: number;
    remaining: string | number;
    hasSubscription: boolean;
  };
}

export function AiUsageTracker() {
  const { data: usage, isLoading } = useQuery<AiUsageData>({
    queryKey: ["/api/ai-usage"],
  });

  if (isLoading || !usage) {
    return (
      <Card className="border-gray-200">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-700 flex items-center gap-2">
            <Zap className="h-4 w-4" />
            AI Usage
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-2 bg-gray-200 rounded mb-3"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { currentMonth, limits } = usage;
  const isSubscribed = limits.hasSubscription;
  const usagePercentage = isSubscribed 
    ? 0 
    : Math.min((currentMonth.count / limits.freeLimit) * 100, 100);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <Card className="border-gray-200">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-gray-700 flex items-center gap-2">
          <Zap className="h-4 w-4" />
          AI Usage
          {isSubscribed && (
            <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 text-xs">
              <Crown className="h-3 w-3 mr-1" />
              Premium
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Calendar className="h-4 w-4" />
          {monthNames[currentMonth.month - 1]} {currentMonth.year}
        </div>
        
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Used this month</span>
            <span className="font-medium text-gray-900">
              {currentMonth.count}
              {!isSubscribed && ` / ${limits.freeLimit}`}
            </span>
          </div>
          
          {!isSubscribed && (
            <>
              <Progress 
                value={usagePercentage} 
                className="h-2"
              />
              <div className="text-xs text-gray-500">
                {typeof limits.remaining === 'number' 
                  ? `${limits.remaining} requests remaining`
                  : 'Unlimited usage'
                }
              </div>
            </>
          )}
          
          {isSubscribed && (
            <div className="text-xs text-green-600 font-medium">
              ✓ Unlimited AI interactions
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}