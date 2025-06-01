import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { CustomerConnection } from "@shared/schema";
import { Users, Leaf, UserCheck } from "lucide-react";

interface SupplierData {
  name: string;
  value: number;
  color: string;
  icon: React.ReactNode;
}

export function SupplierDemographicsChart() {
  const { data: supplierConnections } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-customer"],
  });

  // Calculate demographics from real supplier data
  const totalSuppliers = supplierConnections?.length || 0;
  const approvedSuppliers = supplierConnections?.filter(conn => conn.status === 'approved').length || 0;
  
  // Mock calculations for demo - in real implementation these would come from supplier profile data
  const carbonNeutralSuppliers = Math.floor(approvedSuppliers * 0.3); // 30% carbon neutral
  const femaleOwnedSuppliers = Math.floor(approvedSuppliers * 0.25); // 25% female owned
  const localSuppliers = Math.floor(approvedSuppliers * 0.6); // 60% local suppliers
  const otherSuppliers = approvedSuppliers - carbonNeutralSuppliers - femaleOwnedSuppliers - localSuppliers;

  const data: SupplierData[] = [
    {
      name: 'Carbon Neutral',
      value: carbonNeutralSuppliers,
      color: '#22c55e',
      icon: <Leaf className="h-4 w-4" />
    },
    {
      name: 'Female Owned',
      value: femaleOwnedSuppliers,
      color: '#8b5cf6',
      icon: <UserCheck className="h-4 w-4" />
    },
    {
      name: 'Local Suppliers',
      value: localSuppliers,
      color: '#3b82f6',
      icon: <Users className="h-4 w-4" />
    },
    {
      name: 'Standard',
      value: Math.max(0, otherSuppliers),
      color: '#6b7280',
      icon: <Users className="h-4 w-4" />
    }
  ].filter(item => item.value > 0);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <div className="flex items-center gap-2 mb-1">
            {data.icon}
            <span className="font-medium">{data.name}</span>
          </div>
          <p className="text-sm text-gray-600">
            {data.value} suppliers ({totalSuppliers > 0 ? Math.round((data.value / totalSuppliers) * 100) : 0}%)
          </p>
        </div>
      );
    }
    return null;
  };

  if (totalSuppliers === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" />
            Supplier Demographics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[200px] text-gray-500">
            <div className="text-center">
              <Users className="h-12 w-12 mx-auto mb-2 text-gray-300" />
              <p>No supplier data available</p>
              <p className="text-sm">Connect with suppliers to see demographics</p>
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
          <Users className="h-5 w-5 text-blue-600" />
          Supplier Demographics
        </CardTitle>
        <p className="text-sm text-gray-600">{totalSuppliers} total suppliers</p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={90}
              paddingAngle={2}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        
        <div className="grid grid-cols-2 gap-3 mt-4">
          {data.map((item, index) => (
            <div key={index} className="flex items-center gap-2 text-sm">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: item.color }}
              />
              <span className="text-gray-700">{item.name}</span>
              <span className="text-gray-500 ml-auto">{item.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}