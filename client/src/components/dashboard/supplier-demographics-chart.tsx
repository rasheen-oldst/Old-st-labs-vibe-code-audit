import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { useQuery } from "@tanstack/react-query";
import { CustomerConnection, Company } from "@shared/schema";
import { Users, Leaf, UserCheck } from "lucide-react";

export function SupplierDemographicsChart() {
  const { data: supplierConnections } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-customer"],
  });

  // Fetch company data for approved suppliers to get real statistics
  const { data: companies } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  // Calculate demographics from real supplier data
  const totalSuppliers = supplierConnections?.length || 0;
  const approvedSuppliers = supplierConnections?.filter(conn => conn.status === 'approved') || [];
  
  // Get real supplier company data
  const supplierCompanyIds = approvedSuppliers.map(conn => conn.supplierCompanyId);
  const supplierCompanies = companies?.filter(company => 
    supplierCompanyIds.includes(company.id)
  ) || [];

  // Calculate real carbon neutral and female-owned suppliers
  const carbonNeutralSuppliers = supplierCompanies.filter(company => 
    company.isCarbonNeutral === true
  ).length;
  
  const femaleOwnedSuppliers = supplierCompanies.filter(company => 
    company.isFemaleOwned === true
  ).length;
  
  const carbonNeutralPercentage = approvedSuppliers.length > 0 ? Math.round((carbonNeutralSuppliers / approvedSuppliers.length) * 100) : 0;
  const femaleOwnedPercentage = approvedSuppliers.length > 0 ? Math.round((femaleOwnedSuppliers / approvedSuppliers.length) * 100) : 0;

  // Data for carbon neutral donut chart
  const carbonNeutralData = [
    { name: 'Carbon Neutral', value: carbonNeutralSuppliers, color: '#22c55e' },
    { name: 'Standard', value: approvedSuppliers.length - carbonNeutralSuppliers, color: '#e5e7eb' }
  ].filter(item => item.value > 0);

  // Data for female-owned donut chart
  const femaleOwnedData = [
    { name: 'Female Owned', value: femaleOwnedSuppliers, color: '#8b5cf6' },
    { name: 'Standard', value: approvedSuppliers.length - femaleOwnedSuppliers, color: '#e5e7eb' }
  ].filter(item => item.value > 0);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium">{data.name}</span>
          </div>
          <p className="text-sm text-gray-600">
            {data.value} suppliers ({approvedSuppliers.length > 0 ? Math.round((data.value / approvedSuppliers.length) * 100) : 0}%)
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
        <p className="text-sm text-gray-600">{approvedSuppliers.length} approved suppliers</p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Carbon Neutral Suppliers Donut Chart */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Leaf className="h-4 w-4 text-green-600" />
              <span className="font-medium text-sm">Carbon Neutral Suppliers</span>
            </div>
            <span className="text-lg font-bold text-green-600">{carbonNeutralPercentage}%</span>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="w-24 h-24">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={carbonNeutralData.length > 0 ? carbonNeutralData : [{ name: 'No Data', value: 1, color: '#f3f4f6' }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={40}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {(carbonNeutralData.length > 0 ? carbonNeutralData : [{ name: 'No Data', value: 1, color: '#f3f4f6' }]).map((entry, index) => (
                      <Cell key={`carbon-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-500">{carbonNeutralSuppliers} out of {approvedSuppliers.length} suppliers</p>
            </div>
          </div>
        </div>

        {/* Female Owned Suppliers Donut Chart */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-sm">Female Owned Businesses</span>
            </div>
            <span className="text-lg font-bold text-purple-600">{femaleOwnedPercentage}%</span>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="w-24 h-24">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={femaleOwnedData.length > 0 ? femaleOwnedData : [{ name: 'No Data', value: 1, color: '#f3f4f6' }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={30}
                    outerRadius={40}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {(femaleOwnedData.length > 0 ? femaleOwnedData : [{ name: 'No Data', value: 1, color: '#f3f4f6' }]).map((entry, index) => (
                      <Cell key={`female-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-500">{femaleOwnedSuppliers} out of {approvedSuppliers.length} suppliers</p>
            </div>
          </div>
        </div>

        {/* Summary insight */}
        <div className="pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-600">
            <strong>Supply Chain Diversity:</strong> {carbonNeutralPercentage + femaleOwnedPercentage > 40 ? 'Strong' : carbonNeutralPercentage + femaleOwnedPercentage > 20 ? 'Developing' : 'Basic'} diversity profile
          </p>
        </div>
      </CardContent>
    </Card>
  );
}