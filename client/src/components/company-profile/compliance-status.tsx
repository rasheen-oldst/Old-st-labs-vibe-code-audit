import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Circle } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface ComplianceStatusProps {
  companyUniqueId: string;
}

// Different certification/document types we want to display
const complianceTypes = [
  { name: 'ISO 9001', type: 'certification', key: 'ISO 9001' },
  { name: 'ISO 14001', type: 'certification', key: 'ISO 14001' },
  { name: 'Carbon Neutral', type: 'company', key: 'isCarbonNeutral' },
  { name: 'Professional Indemnity Insurance', type: 'insurance', key: 'Professional Indemnity' },
  { name: 'Public Liability Insurance', type: 'insurance', key: 'Public Liability' },
  { name: 'Privacy Policy', type: 'document', key: 'Privacy Policy' },
  { name: 'Supply Chain Policy', type: 'document', key: 'Supply Chain Policy' },
];

export const ComplianceStatus = ({ companyUniqueId }: ComplianceStatusProps) => {
  // Fetch the company data (for ESG statuses)
  const { data: company } = useQuery<any>({
    queryKey: [`/api/public/companies/${companyUniqueId}`],
    refetchOnWindowFocus: false,
  });

  // Fetch certifications 
  const { data: certifications = [] } = useQuery<any[]>({
    queryKey: [`/api/public/companies/${companyUniqueId}/certifications`],
    refetchOnWindowFocus: false,
  });
  
  // Fetch insurances
  const { data: insurances = [] } = useQuery<any[]>({
    queryKey: [`/api/public/companies/${companyUniqueId}/insurances`],
    refetchOnWindowFocus: false,
  });
  
  // Fetch documents
  const { data: documents = [] } = useQuery<any[]>({
    queryKey: [`/api/public/companies/${companyUniqueId}/documents`],
    refetchOnWindowFocus: false,
  });

  // Helper functions to determine status of each item
  const getComplianceStatus = (type: string, key: string) => {
    if (type === 'certification') {
      // Find relevant certification
      const cert = certifications.find((c: any) => c.type.includes(key));
      if (!cert) return 'none'; // No certification found
      
      return cert.status || 'none';
    }
    
    if (type === 'insurance') {
      // Find relevant insurance
      const insurance = insurances.find((i: any) => i.type.includes(key));
      if (!insurance) return 'none'; // No insurance found
      
      return insurance.status || 'none';
    }
    
    if (type === 'document') {
      // Find relevant document
      const doc = documents.find((d: any) => d.title.includes(key));
      return doc ? 'current' : 'none'; // If document exists, it's current
    }
    
    if (type === 'company' && company) {
      // Check ESG properties from company data
      // Use any type to handle dynamic property access
      return (company as any)[key] === true ? 'current' : 'none';
    }
    
    return 'none';
  };
  
  // Get color for each status
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'current':
        return 'text-green-500';
      case 'renewal_due':
        return 'text-amber-500';
      case 'expired':
        return 'text-red-500';
      case 'none':
      default:
        return 'text-gray-300';
    }
  };

  // Get label for each status
  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'current':
        return 'Current';
      case 'renewal_due':
        return 'Renewal Due';
      case 'expired':
        return 'Expired';
      case 'none':
      default:
        return 'Not Available';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-md font-medium">Compliance Status</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {complianceTypes.map((item) => {
            const status = getComplianceStatus(item.type, item.key);
            const statusColor = getStatusColor(status);
            const statusLabel = getStatusLabel(status);
            
            return (
              <li key={item.key} className="flex items-center justify-between">
                <span className="text-sm">{item.name}</span>
                <div className="flex items-center gap-2">
                  <Circle className={`h-3 w-3 fill-current ${statusColor}`} />
                  <span className="text-xs text-muted-foreground">{statusLabel}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
};