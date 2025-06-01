import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { Company, BusinessDocument, Certification, CarbonEmissions } from "@shared/schema";
import { Leaf, TrendingUp, Award, FileText } from "lucide-react";

interface MaturityScore {
  category: string;
  score: number;
  maxScore: number;
  description: string;
  icon: React.ReactNode;
  color: string;
}

export function SustainabilityMaturityChart() {
  const { data: company } = useQuery<Company>({
    queryKey: ["/api/companies", 1],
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

  // Calculate maturity scores based on real data
  const calculateMaturityScores = (): MaturityScore[] => {
    const scores: MaturityScore[] = [];

    // 1. Policy Framework Score (based on business documents)
    const sustainabilityDocs = businessDocuments?.filter(doc => 
      doc.status === 'Published' && 
      (doc.type === 'Policy' || doc.type === 'Strategy') &&
      (doc.title?.toLowerCase().includes('environment') || 
       doc.title?.toLowerCase().includes('sustainability') ||
       doc.content?.toLowerCase().includes('environmental'))
    ) || [];
    
    const policyScore = Math.min(10, sustainabilityDocs.length * 3);
    scores.push({
      category: 'Policy Framework',
      score: policyScore,
      maxScore: 10,
      description: `${sustainabilityDocs.length} published sustainability policies`,
      icon: <FileText className="h-4 w-4" />,
      color: '#3b82f6'
    });

    // 2. Certification Score (based on environmental certifications)
    const envCertifications = certifications?.filter(cert => 
      cert.status === 'current' && 
      (cert.type.includes('14001') || cert.type.includes('50001') || cert.type.includes('Carbon'))
    ) || [];
    
    const certificationScore = Math.min(10, envCertifications.length * 4);
    scores.push({
      category: 'Certifications',
      score: certificationScore,
      maxScore: 10,
      description: `${envCertifications.length} current environmental certifications`,
      icon: <Award className="h-4 w-4" />,
      color: '#10b981'
    });

    // 3. Carbon Management Score (based on carbon data and carbon neutral status)
    let carbonScore = 0;
    if (carbonEmissions && carbonEmissions.length > 0) {
      carbonScore += 4; // Has carbon data
    }
    if (company?.isCarbonNeutral) {
      carbonScore += 6; // Is carbon neutral
    }
    if (company?.organizationalContext && company.organizationalContext.length > 100) {
      carbonScore += 2; // Has environmental context
    }
    
    scores.push({
      category: 'Carbon Management',
      score: Math.min(10, carbonScore),
      maxScore: 10,
      description: company?.isCarbonNeutral ? 'Carbon neutral organization' : 'Carbon management in progress',
      icon: <Leaf className="h-4 w-4" />,
      color: '#22c55e'
    });

    // 4. Organizational Context Score (based on ISO 14001 context)
    const contextLength = company?.organizationalContext?.length || 0;
    const contextScore = contextLength > 0 ? Math.min(10, Math.floor(contextLength / 200) + 3) : 0;
    scores.push({
      category: 'Environmental Context',
      score: contextScore,
      maxScore: 10,
      description: contextLength > 0 ? 'Environmental management system defined' : 'No environmental context defined',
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