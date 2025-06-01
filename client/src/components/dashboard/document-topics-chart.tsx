import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { BusinessDocument } from "@shared/schema";
import { FileText } from "lucide-react";

export function DocumentTopicsChart() {
  const { data: businessDocuments } = useQuery<BusinessDocument[]>({
    queryKey: ["/api/business-documents"],
  });

  // Define topic categories and their colors
  const topicCategories = {
    'Mental Health': { color: '#8b5cf6', keywords: ['mental health', 'wellbeing', 'wellness', 'psychological'] },
    'Modern Slavery': { color: '#ef4444', keywords: ['modern slavery', 'slavery', 'human trafficking', 'forced labor'] },
    'Environmental': { color: '#22c55e', keywords: ['environmental', 'sustainability', 'carbon', 'climate', 'emission'] },
    'Health & Safety': { color: '#f59e0b', keywords: ['health', 'safety', 'workplace safety', 'occupational'] },
    'Quality': { color: '#3b82f6', keywords: ['quality', 'iso 9001', 'quality management', 'standards'] },
    'Data Protection': { color: '#6366f1', keywords: ['data protection', 'gdpr', 'privacy', 'data security'] },
    'Anti-Corruption': { color: '#ec4899', keywords: ['anti-corruption', 'bribery', 'ethics', 'compliance'] },
    'Diversity & Inclusion': { color: '#10b981', keywords: ['diversity', 'inclusion', 'equality', 'discrimination'] },
    'Other': { color: '#6b7280', keywords: [] }
  };

  // Categorize documents by topic
  const categorizeDocument = (doc: BusinessDocument): string => {
    const searchText = `${doc.title || ''} ${doc.description || ''}`.toLowerCase();
    
    for (const [category, config] of Object.entries(topicCategories)) {
      if (category === 'Other') continue;
      
      if (config.keywords.some(keyword => searchText.includes(keyword.toLowerCase()))) {
        return category;
      }
    }
    
    return 'Other';
  };

  // Count documents by category
  const documentCounts = Object.keys(topicCategories).reduce((acc, category) => {
    acc[category] = 0;
    return acc;
  }, {} as Record<string, number>);

  businessDocuments?.forEach(doc => {
    const category = categorizeDocument(doc);
    documentCounts[category]++;
  });

  // Convert to chart data
  const chartData = Object.entries(documentCounts)
    .filter(([_, count]) => count > 0)
    .map(([category, count]) => ({
      name: category,
      value: count,
      color: topicCategories[category as keyof typeof topicCategories].color
    }));

  const totalDocuments = businessDocuments?.length || 0;

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const percentage = totalDocuments > 0 ? Math.round((data.value / totalDocuments) * 100) : 0;
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <div className="flex items-center gap-2 mb-1">
            <div 
              className="w-3 h-3 rounded-full" 
              style={{ backgroundColor: data.color }}
            />
            <span className="font-medium">{data.name}</span>
          </div>
          <p className="text-sm text-gray-600">
            {data.value} documents ({percentage}%)
          </p>
        </div>
      );
    }
    return null;
  };

  if (totalDocuments === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            Document Topics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[200px] text-gray-500">
            <div className="text-center">
              <FileText className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p>No documents available</p>
              <p className="text-sm">Upload documents to see topic distribution</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <FileText className="h-5 w-5 text-blue-600" />
          Document Topics
        </CardTitle>
        <p className="text-sm text-gray-600">{totalDocuments} total documents</p>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend 
                verticalAlign="bottom" 
                height={36}
                formatter={(value) => (
                  <span className="text-sm text-gray-700">{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        
        {/* Topic breakdown */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-600">
            <strong>Coverage:</strong> Documents span {chartData.length} topic areas, ensuring comprehensive policy coverage
          </p>
        </div>
      </CardContent>
    </Card>
  );
}