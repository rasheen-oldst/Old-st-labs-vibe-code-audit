import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { Company, BusinessDocument, Certification, CarbonEmissions, Risk } from "@shared/schema";
import { Leaf, TrendingUp, Award, FileText } from "lucide-react";
import { useOrganizations } from "@/hooks/use-organizations";

interface MaturityScore {
  category: string;
  score: number;
  maxScore: number;
  description: string;
  icon: React.ReactNode;
  color: string;
}

export function SustainabilityMaturityChart() {
  const { currentOrganization } = useOrganizations();
  
  const { data: company } = useQuery<Company>({
    queryKey: ["/api/companies", currentOrganization?.id],
    enabled: !!currentOrganization?.id,
  });

  const { data: businessDocuments } = useQuery<BusinessDocument[]>({
    queryKey: ["/api/business-documents"],
  });

  const { data: certifications } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
  });

  const { data: carbonEmissions } = useQuery<CarbonEmissions[]>({
    queryKey: ["/api/carbon-emissions"],
  });

  const { data: risks } = useQuery<Risk[]>({
    queryKey: ["/api/risks"],
  });

  // Calculate maturity scores based on real data with updated criteria
  const calculateMaturityScores = (): MaturityScore[] => {
    const scores: MaturityScore[] = [];

    // 1. Environmental Policy Score (10/10 if at least one active environmental policy)
    const environmentalPolicies = businessDocuments?.filter(doc => 
      doc.status === 'Published' && 
      (doc.type === 'Policy' || doc.type === 'Strategy') &&
      (doc.title?.toLowerCase().includes('environment') || 
       doc.title?.toLowerCase().includes('sustainability') ||
       doc.content?.toLowerCase().includes('environmental'))
    ) || [];
    
    const policyScore = environmentalPolicies.length > 0 ? 10 : 0;
    scores.push({
      category: 'Environmental Policy',
      score: policyScore,
      maxScore: 10,
      description: environmentalPolicies.length > 0 ? 'Active environmental policy in place' : 'No environmental policies published',
      icon: <FileText className="h-4 w-4" />,
      color: '#3b82f6'
    });

    // 2. Environmental Risk Assessment (2 points per environmental risk, max 10)
    const environmentalRisks = risks?.filter(risk => 
      risk.category === 'environmental'
    ) || [];
    
    const riskScore = Math.min(10, environmentalRisks.length * 2);
    scores.push({
      category: 'Environmental Risks',
      score: riskScore,
      maxScore: 10,
      description: `${environmentalRisks.length} environmental risks identified`,
      icon: <Award className="h-4 w-4" />,
      color: '#10b981'
    });

    // 3. Carbon Emissions Tracking (10/10 if 5+ months of data)
    const carbonMonths = carbonEmissions?.length || 0;
    const carbonScore = carbonMonths >= 5 ? 10 : Math.min(10, carbonMonths * 2);
    
    scores.push({
      category: 'Carbon Tracking',
      score: carbonScore,
      maxScore: 10,
      description: carbonMonths >= 5 ? 'Comprehensive carbon tracking' : `${carbonMonths} months of carbon data`,
      icon: <Leaf className="h-4 w-4" />,
      color: '#22c55e'
    });

    // 4. AI-Generated Environmental Context (10/10 if context generated with AI)
    const hasContext = company?.organizationalContext && company.organizationalContext.length > 500;
    const contextScore = hasContext ? 10 : 0;
    scores.push({
      category: 'Environmental Context',
      score: contextScore,
      maxScore: 10,
      description: hasContext ? 'AI-generated environmental context' : 'No environmental context defined',
      icon: <TrendingUp className="h-4 w-4" />,
      color: '#8b5cf6'
    });

    return scores;
  };

  const maturityScores = calculateMaturityScores();
  const overallScore = maturityScores.reduce((sum, score) => sum + score.score, 0);
  const maxOverallScore = maturityScores.reduce((sum, score) => sum + score.maxScore, 0);
  const overallPercentage = maxOverallScore > 0 ? Math.round((overallScore / maxOverallScore) * 100) : 0;

  const getMaturityLevel = (percentage: number): { level: string; color: string } => {
    if (percentage >= 80) return { level: 'Advanced', color: '#22c55e' };
    if (percentage >= 60) return { level: 'Developing', color: '#f59e0b' };
    if (percentage >= 40) return { level: 'Basic', color: '#ef4444' };
    return { level: 'Initial', color: '#6b7280' };
  };

  const maturityLevel = getMaturityLevel(overallPercentage);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <Leaf className="h-5 w-5 text-green-600" />
          Sustainability Maturity Score
        </CardTitle>
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold" style={{ color: maturityLevel.color }}>
            {overallScore}/{maxOverallScore}
          </div>
          <div className="flex items-center gap-2">
            <div 
              className="px-2 py-1 rounded-full text-xs font-medium text-white"
              style={{ backgroundColor: maturityLevel.color }}
            >
              {maturityLevel.level}
            </div>
            <span className="text-sm text-gray-600">{overallPercentage}%</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {maturityScores.map((score, index) => (
          <div key={index} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div style={{ color: score.color }}>
                  {score.icon}
                </div>
                <span className="font-medium text-sm">{score.category}</span>
              </div>
              <span className="text-sm text-gray-600">
                {score.score}/{score.maxScore}
              </span>
            </div>
            <Progress 
              value={(score.score / score.maxScore) * 100} 
              className="h-2"
              style={{
                backgroundColor: '#f3f4f6'
              }}
            />
            <p className="text-xs text-gray-500">{score.description}</p>
          </div>
        ))}
        
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="text-xs text-gray-600">
            <p className="mb-1"><strong>Improvement Areas:</strong></p>
            {maturityScores
              .filter(score => score.score < score.maxScore * 0.7)
              .map((score, index) => (
                <p key={index}>• {score.category}: {score.description}</p>
              ))
            }
            {maturityScores.every(score => score.score >= score.maxScore * 0.7) && (
              <p>• Excellent sustainability management system in place</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}