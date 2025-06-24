import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { CircleDollarSign, Lock, Unlock, ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";

interface AiUsageData {
  totalUsage: number;
  freeLimit: number;
  hasSubscription: boolean;
  remaining: number | "unlimited";
  isLimitReached: boolean;
}

export default function AiUsageCard() {
  const { data: aiUsage, isLoading } = useQuery<AiUsageData>({
    queryKey: ["/api/ai-usage"],
  });
  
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

  if (!aiUsage) return null;

  const usagePercentage = aiUsage.hasSubscription 
    ? 0 
    : Math.min(100, (aiUsage.totalUsage / aiUsage.freeLimit) * 100);
  
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <CircleDollarSign className="h-5 w-5 text-primary" />
            AI Usage
            {aiUsage.hasSubscription ? (
              <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700 border-blue-200">
                Boost
              </Badge>
            ) : null}
          </CardTitle>
          {aiUsage.isLimitReached ? (
            <Badge variant="destructive" className="flex gap-1 items-center">
              <Lock className="h-3 w-3" /> Limit Reached
            </Badge>
          ) : (
            <Badge variant="outline" className={
              aiUsage.hasSubscription 
                ? "bg-blue-50 text-blue-700 border-blue-200 flex gap-1 items-center"
                : "bg-green-50 text-green-700 border-green-200 flex gap-1 items-center"
            }>
              <Unlock className="h-3 w-3" /> 
              {aiUsage.hasSubscription ? "Unlimited" : `${aiUsage.remaining} Remaining`}
            </Badge>
          )}
        </div>
        <CardDescription>
          {aiUsage.hasSubscription 
            ? "Unlimited AI interactions with Boost subscription"
            : `Lifetime usage (${aiUsage.totalUsage} / ${aiUsage.freeLimit} total)`
          }
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!aiUsage.hasSubscription && (
          <Progress value={usagePercentage} className="h-2 mb-4" />
        )}
        
        <p className="text-sm text-muted-foreground mb-4">
          {aiUsage.hasSubscription 
            ? "You have unlimited AI interactions with Susan, your operations director."
            : aiUsage.isLimitReached
              ? "You've used all 10 free AI interactions. Upgrade to Boost for unlimited access."
              : `${aiUsage.remaining} of ${aiUsage.freeLimit} free AI interactions remaining (lifetime).`
          }
        </p>

        {!aiUsage.hasSubscription && (
          <Link href="/upgrade">
            <Button variant="outline" size="sm" className="w-full">
              Upgrade to Boost <ArrowUpRight className="h-4 w-4 ml-1" />
            </Button>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}