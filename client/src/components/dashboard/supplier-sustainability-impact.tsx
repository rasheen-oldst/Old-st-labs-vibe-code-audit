import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { Truck, Building2, Leaf, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CustomerConnection, Company } from "@shared/schema";

export function SupplierSustainabilityImpact() {
  // Fetch supplier connections (where we are the customer)
  const { data: supplierConnections } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-customer"],
  });

  // Fetch all companies to get supplier details
  const { data: companies } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  // Get approved suppliers
  const approvedSuppliers = supplierConnections?.filter(conn => conn.status === "approved") || [];
  
  // Calculate sustainability metrics
  const supplierMetrics = approvedSuppliers.map(connection => {
    const supplier = companies?.find(c => c.id === connection.supplierCompanyId);
    return {
      id: connection.id,
      name: supplier?.name || 'Unknown Supplier',
      isCarbonNeutral: supplier?.isCarbonNeutral || false,
      isFemaleOwned: supplier?.isFemaleOwned || false,
      organizationType: supplier?.organizationType || 'Unknown',
      industry: supplier?.industry || 'Unknown'
    };
  });

  // Calculate impact data for chart
  const sustainabilityImpact = [
    {
      name: 'Carbon Neutral',
      value: supplierMetrics.filter(s => s.isCarbonNeutral).length,
      color: '#22c55e',
      icon: 'leaf'
    },
    {
      name: 'Female Owned',
      value: supplierMetrics.filter(s => s.isFemaleOwned).length,
      color: '#8b5cf6',
      icon: 'users'
    },
    {
      name: 'Standard',
      value: supplierMetrics.filter(s => !s.isCarbonNeutral && !s.isFemaleOwned).length,
      color: '#6b7280',
      icon: 'building'
    }
  ].filter(item => item.value > 0);

  // Calculate industry diversity
  const industryDiversity = supplierMetrics.reduce((acc, supplier) => {
    const industry = supplier.industry;
    acc[industry] = (acc[industry] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalSuppliers = supplierMetrics.length;
  const sustainableSuppliers = supplierMetrics.filter(s => s.isCarbonNeutral || s.isFemaleOwned).length;
  const sustainabilityPercentage = totalSuppliers > 0 ? Math.round((sustainableSuppliers / totalSuppliers) * 100) : 0;

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const percentage = totalSuppliers > 0 ? Math.round((data.value / totalSuppliers) * 100) : 0;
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
            {data.value} suppliers ({percentage}%)
          </p>
        </div>
      );
    }
    return null;
  };

  const getSustainabilityBadge = () => {
    if (sustainabilityPercentage >= 70) {
      return (
        <Badge className="bg-green-100 text-green-800 border-green-200">
          Excellent Impact
        </Badge>
      );
    } else if (sustainabilityPercentage >= 40) {
      return (
        <Badge className="bg-amber-100 text-amber-800 border-amber-200">
          Good Impact
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="bg-gray-100 text-gray-700">
          Growing Impact
        </Badge>
      );
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Truck className="h-5 w-5 text-purple-600" />
            Supplier Sustainability Impact
          </CardTitle>
          {getSustainabilityBadge()}
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <span>{sustainableSuppliers} sustainable</span>
          <span>•</span>
          <span>{totalSuppliers} total suppliers</span>
        </div>
      </CardHeader>
      <CardContent>
        {sustainabilityImpact.length > 0 ? (
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sustainabilityImpact}
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {sustainabilityImpact.map((entry, index) => (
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
        ) : (
          <div className="flex items-center justify-center h-[200px] text-gray-500">
            <div className="text-center">
              <Truck className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p>No supplier connections</p>
              <p className="text-sm">Connect with suppliers to track sustainability impact</p>
            </div>
          </div>
        )}
        
        {/* Impact metrics */}
        {totalSuppliers > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="flex items-center justify-center mb-1">
                  <Leaf className="h-4 w-4 text-green-600" />
                </div>
                <p className="text-sm font-semibold text-green-600">
                  {Math.round((supplierMetrics.filter(s => s.isCarbonNeutral).length / totalSuppliers) * 100)}%
                </p>
                <p className="text-xs text-gray-600">Carbon Neutral</p>
              </div>
              <div>
                <div className="flex items-center justify-center mb-1">
                  <Users className="h-4 w-4 text-purple-600" />
                </div>
                <p className="text-sm font-semibold text-purple-600">
                  {Math.round((supplierMetrics.filter(s => s.isFemaleOwned).length / totalSuppliers) * 100)}%
                </p>
                <p className="text-xs text-gray-600">Female Owned</p>
              </div>
              <div>
                <div className="flex items-center justify-center mb-1">
                  <Building2 className="h-4 w-4 text-blue-600" />
                </div>
                <p className="text-sm font-semibold text-blue-600">
                  {Object.keys(industryDiversity).length}
                </p>
                <p className="text-xs text-gray-600">Industries</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}