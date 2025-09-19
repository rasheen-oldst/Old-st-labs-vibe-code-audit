import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, Clock, AlertTriangle, Plus, FileText, Users, Sparkles, RefreshCw } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Insurance, Certification, Contract, BusinessDocument, Company, User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";

export function SuggestedActionsCard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentSuggestion, setCurrentSuggestion] = useState<string | null>(null);

  const { data: company } = useQuery<Company>({
    queryKey: [`/api/companies/${user?.companyId}`],
    enabled: !!user?.companyId,
  });

  const { data: insurances } = useQuery<Insurance[]>({
    queryKey: ["/api/insurances"],
    enabled: !!user,
  });

  const { data: certifications } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
    enabled: !!user,
  });

  const { data: contracts } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
    enabled: !!user,
  });

  const { data: businessDocuments } = useQuery<BusinessDocument[]>({
    queryKey: ["/api/business-documents"],
    enabled: !!user,
  });

  const { data: aiUsage } = useQuery({
    queryKey: ["/api/ai-usage"],
    enabled: !!user,
  });

  // Get AI suggestion mutation
  const generateSuggestionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/generate-business-suggestion", {
        companyData: company,
        insurances,
        certifications,
        contracts,
        businessDocuments,
      });
      return await response.json();
    },
    onSuccess: (data) => {
      setCurrentSuggestion(data.suggestion);
      // Invalidate AI usage to update counts
      queryClient.invalidateQueries({
        queryKey: ["/api/ai-usage"]
      });
    },
    onError: (error: any) => {
      // Don't show error toast for 401 (unauthorized) errors as these are expected after logout
      if (error.message?.includes('401') || error.message?.includes('Unauthorized')) {
        return;
      }
      
      toast({
        title: "Suggestion Generation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Check if user has used their free monthly suggestion
  const hasUsedFreeSuggestion = (aiUsage as any)?.currentMonth?.count > 0;

  // Auto-generate first suggestion when component loads
  useEffect(() => {
    // Don't do anything if user is not authenticated
    if (!user) return;
    
    if (user && company && !hasUsedFreeSuggestion && !currentSuggestion && !generateSuggestionMutation.isPending) {
      generateSuggestionMutation.mutate();
    }
  }, [user, company, hasUsedFreeSuggestion, currentSuggestion, generateSuggestionMutation.isPending]);

  const handleNewSuggestion = () => {
    // Don't generate suggestions if user is not authenticated
    if (!user) return;
    
    generateSuggestionMutation.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-blue-600" />
          Suggested Next Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {generateSuggestionMutation.isPending ? (
          <div className="flex items-center gap-3 p-3 rounded-lg border bg-gray-50">
            <RefreshCw className="h-5 w-5 animate-spin text-blue-600" />
            <div className="flex-1">
              <p className="text-sm text-gray-600">Generating AI-powered business suggestion...</p>
            </div>
          </div>
        ) : currentSuggestion ? (
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-3 rounded-lg border bg-blue-50 border-blue-200">
              <Users className="h-5 w-5 mt-0.5 text-blue-600" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="text-xs bg-blue-100 text-blue-800 border-blue-200">
                    AI-Powered
                  </Badge>
                </div>
                <p className="text-sm font-medium text-gray-800 leading-relaxed">{currentSuggestion}</p>
              </div>
            </div>
            
            <div className="flex justify-between items-center">
              <p className="text-xs text-gray-500">
                {!hasUsedFreeSuggestion ? "Free monthly suggestion" : `AI interactions used: ${aiUsage?.currentMonth?.count || 0}`}
              </p>
              <Button
                onClick={handleNewSuggestion}
                disabled={generateSuggestionMutation.isPending}
                size="sm"
                variant="outline"
                className="text-xs"
              >
                {generateSuggestionMutation.isPending ? (
                  <RefreshCw className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <RefreshCw className="h-3 w-3 mr-1" />
                )}
                New
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 p-3 rounded-lg border bg-gray-50">
            <Sparkles className="h-5 w-5 mt-0.5 text-gray-600" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="font-medium text-sm text-gray-900">Get AI Suggestions</h4>
              </div>
              <p className="text-xs text-gray-600 mb-2">Get personalized recommendations to improve your business maturity</p>
              <Button
                onClick={handleNewSuggestion}
                disabled={generateSuggestionMutation.isPending}
                size="sm"
                className="text-xs"
              >
                <Sparkles className="h-3 w-3 mr-1" />
                Get Suggestion
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}