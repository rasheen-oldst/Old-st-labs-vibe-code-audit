import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Award, Calendar, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Certification } from "@shared/schema";

interface CertificationProgressChartProps {
  certifications: Certification[] | undefined;
  isLoading: boolean;
}

export function CertificationProgressChart({ certifications, isLoading }: CertificationProgressChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[200px] bg-gray-100 rounded animate-pulse"></div>
        </CardContent>
      </Card>
    );
  }

  // Process certification data for chart
  const certificationsByStatus = certifications?.reduce((acc, cert) => {
    const status = cert.status || 'unknown';
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  const chartData = [
    { 
      name: 'Current', 
      value: certificationsByStatus.current || 0,
      color: '#22c55e'
    },
    { 
      name: 'Renewal Due', 
      value: certificationsByStatus.renewal_due || 0,
      color: '#f59e0b'
    },
    { 
      name: 'Expired', 
      value: certificationsByStatus.expired || 0,
      color: '#ef4444'
    },
    { 
      name: 'Archived', 
      value: certificationsByStatus.archived || 0,
      color: '#6b7280'
    }
  ].filter(item => item.value > 0);

  // Calculate upcoming renewals (within 6 months)
  const upcomingRenewals = certifications?.filter(cert => {
    if (!cert.expiryDate || cert.status === 'archived') return false;
    const expiryDate = new Date(cert.expiryDate);
    const sixMonthsFromNow = new Date();
    sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);
    return expiryDate <= sixMonthsFromNow && expiryDate > new Date();
  }).length || 0;

  const totalCertifications = certifications?.length || 0;
  const activeCertifications = certificationsByStatus.current || 0;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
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
            {data.value} certification{data.value !== 1 ? 's' : ''}
          </p>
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
            <Award className="h-5 w-5 text-blue-600" />
            Certification Progress
          </CardTitle>
          {upcomingRenewals > 0 && (
            <Badge variant="outline" className="flex items-center gap-1 bg-amber-50 text-amber-700 border-amber-200">
              <Calendar className="h-3 w-3" />
              {upcomingRenewals} due soon
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <span>{activeCertifications} active</span>
          <span>•</span>
          <span>{totalCertifications} total</span>
        </div>
      </CardHeader>
      <CardContent>
        {chartData.length > 0 ? (
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 12 }}
                  stroke="#666"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  stroke="#666"
                  allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar 
                  dataKey="value" 
                  radius={[4, 4, 0, 0]}
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex items-center justify-center h-[200px] text-gray-500">
            <div className="text-center">
              <Award className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p>No certifications available</p>
              <p className="text-sm">Add certifications to track progress</p>
            </div>
          </div>
        )}
        
        {/* Key insights */}
        {totalCertifications > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <p className="text-lg font-semibold text-green-600">
                  {Math.round((activeCertifications / totalCertifications) * 100)}%
                </p>
                <p className="text-xs text-gray-600">Active Rate</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-semibold text-amber-600">
                  {upcomingRenewals}
                </p>
                <p className="text-xs text-gray-600">Due Soon</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}