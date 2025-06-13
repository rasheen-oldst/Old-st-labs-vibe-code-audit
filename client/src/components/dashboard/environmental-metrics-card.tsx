import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { Leaf, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface CarbonEmission {
  id: number;
  companyId: number;
  year: number;
  month: number;
  scope1: number;
  scope2: number;
  scope3: number;
  totalEmissions: number;
}

export function EnvironmentalMetricsCard() {
  const { data: carbonEmissions } = useQuery<CarbonEmission[]>({
    queryKey: ["/api/carbon-emissions"],
  });

  // Process data for chart
  const chartData = carbonEmissions?.map(emission => ({
    month: `${emission.year}-${emission.month.toString().padStart(2, '0')}`,
    total: emission.totalEmissions,
    scope1: emission.scope1,
    scope2: emission.scope2,
    scope3: emission.scope3,
  })).sort((a, b) => a.month.localeCompare(b.month)) || [];

  // Calculate trends
  const calculateTrend = () => {
    if (chartData.length < 2) return { direction: 'stable', percentage: 0 };
    
    const latest = chartData[chartData.length - 1];
    const previous = chartData[chartData.length - 2];
    
    if (previous.total === 0) return { direction: 'stable', percentage: 0 };
    
    const change = ((latest.total - previous.total) / previous.total) * 100;
    
    if (Math.abs(change) < 5) return { direction: 'stable', percentage: Math.abs(change) };
    return { 
      direction: change > 0 ? 'up' : 'down', 
      percentage: Math.abs(change) 
    };
  };

  const trend = calculateTrend();
  const latestEmissions = chartData.length > 0 ? chartData[chartData.length - 1].total : 0;

  const getTrendIcon = () => {
    switch (trend.direction) {
      case 'up': return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-green-500" />;
      default: return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  const getTrendBadge = () => {
    switch (trend.direction) {
      case 'up': return (
        <Badge variant="destructive" className="flex items-center gap-1">
          <TrendingUp className="h-3 w-3" />
          +{trend.percentage.toFixed(1)}%
        </Badge>
      );
      case 'down': return (
        <Badge variant="default" className="flex items-center gap-1 bg-green-100 text-green-800 border-green-200">
          <TrendingDown className="h-3 w-3" />
          -{trend.percentage.toFixed(1)}%
        </Badge>
      );
      default: return (
        <Badge variant="outline" className="flex items-center gap-1">
          <Minus className="h-3 w-3" />
          Stable
        </Badge>
      );
    }
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center gap-2 mb-1">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-sm">
                {entry.name}: {entry.value.toFixed(2)} tCO₂e
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Leaf className="h-5 w-5 text-green-600" />
            Environmental Metrics
          </CardTitle>
          {getTrendBadge()}
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <span>Latest: {(typeof latestEmissions === 'number' ? latestEmissions.toFixed(2) : '0.00')} tCO₂e</span>
          <span>•</span>
          <span>{chartData.length} months tracked</span>
        </div>
      </CardHeader>
      <CardContent>
        {chartData.length > 0 ? (
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 12 }}
                  stroke="#666"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  stroke="#666"
                  label={{ value: 'tCO₂e', angle: -90, position: 'insideLeft' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line 
                  type="monotone" 
                  dataKey="total" 
                  stroke="#22c55e" 
                  strokeWidth={2}
                  name="Total Emissions"
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex items-center justify-center h-[200px] text-gray-500">
            <div className="text-center">
              <Leaf className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p>No emissions data available</p>
              <p className="text-sm">Track carbon emissions to see trends</p>
            </div>
          </div>
        )}
        
        {/* Key metrics summary */}
        {chartData.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {chartData.length > 0 && typeof chartData[chartData.length - 1]?.scope1 === 'number' 
                    ? chartData[chartData.length - 1].scope1.toFixed(1) 
                    : '0.0'}
                </p>
                <p className="text-xs text-gray-600">Scope 1</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {chartData.length > 0 && typeof chartData[chartData.length - 1]?.scope2 === 'number' 
                    ? chartData[chartData.length - 1].scope2.toFixed(1) 
                    : '0.0'}
                </p>
                <p className="text-xs text-gray-600">Scope 2</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {chartData.length > 0 && typeof chartData[chartData.length - 1]?.scope3 === 'number' 
                    ? chartData[chartData.length - 1].scope3.toFixed(1) 
                    : '0.0'}
                </p>
                <p className="text-xs text-gray-600">Scope 3</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}