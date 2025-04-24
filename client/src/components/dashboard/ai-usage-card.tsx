import { useAiUsage } from "@/hooks/use-ai-usage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleDollarSign, Lock, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function AiUsageCard() {
  const { 
    aiUsage, 
    isLoading, 
    remainingFreeUsage, 
    usagePercentage,
    getMonthName 
  } = useAiUsage();
  
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <Skeleton className="h-4 w-[250px] mb-2" />
          <Skeleton className="h-3 w-[200px]" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-full mb-4" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }
  
  const monthName = getMonthName(aiUsage?.currentMonth.month || 1);
  const year = aiUsage?.currentMonth.year || new Date().getFullYear();
  
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <CircleDollarSign className="h-5 w-5 text-primary" />
            AI Usage
            {aiUsage?.isPremium ? (
              <Badge variant="outline" className="ml-2 bg-primary/10 text-primary border-primary/20">
                Premium
              </Badge>
            ) : null}
          </CardTitle>
          {aiUsage?.isLimitReached ? (
            <Badge variant="destructive" className="flex gap-1 items-center">
              <Lock className="h-3 w-3" /> Limit Reached
            </Badge>
          ) : (
            <Badge variant="outline" className="flex gap-1 items-center bg-green-50 text-green-700 border-green-200">
              <Unlock className="h-3 w-3" /> {remainingFreeUsage} Remaining
            </Badge>
          )}
        </div>
        <CardDescription>
          {monthName} {year} usage ({aiUsage?.currentMonth.count || 0} / {aiUsage?.freeLimit || 10} credits)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Progress value={usagePercentage} className="h-2 mb-2" />
        <p className="text-sm text-muted-foreground mt-2">
          {aiUsage?.isPremium 
            ? "You have unlimited AI requests with your premium subscription."
            : aiUsage?.isLimitReached
              ? "You've reached your free limit. Upgrade to premium for unlimited AI requests."
              : `${remainingFreeUsage} free AI requests remaining this month.`
          }
        </p>
      </CardContent>
    </Card>
  );
}