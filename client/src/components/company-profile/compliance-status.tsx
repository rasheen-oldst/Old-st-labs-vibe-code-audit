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
  // Determine if we're in a public view or logged-in view
  const isPublicView = window.location.pathname.includes('/public/');
  
  // Fetch company data using the appropriate endpoint
  const { data: company } = useQuery<any>({
    queryKey: [isPublicView 
      ? `/api/public/companies/${companyUniqueId}`
      : `/api/companies/${companyUniqueId}`
    ],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Add more specific console logs to check company data
  React.useEffect(() => {
    if (company) {
      // Show clearer log specifically for Carbon Neutral
      console.log("CARBON NEUTRAL DEBUGGING");
      console.log("is_carbon_neutral field:", company.is_carbon_neutral);
      console.log("Type:", typeof company.is_carbon_neutral);
      console.log("Strict equality check:", company.is_carbon_neutral === true);
      console.log("String value check:", String(company.is_carbon_neutral));
      
      // Convert to real boolean and log
      const carbonNeutralStatus = Boolean(company.is_carbon_neutral);
      console.log("Boolean conversion:", carbonNeutralStatus);
      
      // IMPORTANT: This effect will run whenever company data changes
      // So we can see in real-time when the checkbox is toggled
    }
  }, [company]);

  // Fetch certifications using the appropriate endpoint
  const { data: certifications = [] } = useQuery<any[]>({
    queryKey: [isPublicView
      ? `/api/public/companies/${companyUniqueId}/certifications`
      : `/api/certifications`
    ],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Fetch insurances using the appropriate endpoint
  const { data: insurances = [] } = useQuery<any[]>({
    queryKey: [isPublicView
      ? `/api/public/companies/${companyUniqueId}/insurances`
      : `/api/insurances`
    ],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Fetch business documents (policies) using the appropriate endpoint
  const { data: businessDocuments = [] } = useQuery<any[]>({
    queryKey: [isPublicView
      ? `/api/public/companies/${companyUniqueId}/business-documents`
      : `/api/business-documents`
    ],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Simple function to determine status of each item
  const getComplianceStatus = (type: string, key: string) => {
    // CARBON NEUTRAL STATUS
    // Completely isolated from all other logic
    if (type === 'company' && key === 'isCarbonNeutral') {
      // Ultra-direct approach
      // Extract the value from the object with ?. to handle undefined safely
      const carbonValue = company?.is_carbon_neutral;
      
      // Use === true to force a true boolean check, not truthy/falsy
      const isChecked = carbonValue === true;
      
      // Log values for debugging
      console.log(`CARBON NEUTRAL: [${company?.uniqueId}]`, 
        `Raw value: [${String(carbonValue)}]`, 
        `Type: [${typeof carbonValue}]`, 
        `Status: [${isChecked ? 'CHECKED/GREEN' : 'NOT CHECKED/GREY'}]`
      );
      
      // Return the status based on the boolean check
      return isChecked ? 'current' : 'none';
    }
    
    // ISO Certifications
    if (type === 'certification') {
      const cert = certifications.find(c => c.type.includes(key));
      return cert ? cert.status : 'none';
    }
    
    // Insurance
    if (type === 'insurance') {
      const insurance = insurances.find(i => 
        i.type.toLowerCase().includes(key.toLowerCase())
      );
      return insurance ? insurance.status : 'expired';
    }
    
    // Policy documents
    if (type === 'document') {
      const doc = businessDocuments.find(d => 
        d.title?.toLowerCase().includes(key.toLowerCase())
      );
      
      if (!doc) return 'none';
      
      if (doc.status === 'Published') return 'current';
      if (doc.status === 'Draft') return 'renewal_due';
      if (doc.status === 'Archived') return 'expired';
      
      return 'none';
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

  // Log data to help debug policy document status
  React.useEffect(() => {
    if (businessDocuments.length > 0) {
      console.log("Business documents available for compliance check:", businessDocuments);
    }
  }, [businessDocuments]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-md font-medium">Compliance Status</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {complianceTypes.map((item) => {
            const status = getComplianceStatus(item.type, item.key);
            const statusColor = getStatusColor(status);
            const statusLabel = getStatusLabel(status);
            
            return (
              <div key={item.key} className="grid grid-cols-[1fr,140px] items-center">
                <span className="text-sm">{item.name}</span>
                <div className="flex items-center">
                  <div className="w-4 flex justify-center">
                    <Circle className={`h-3 w-3 fill-current ${statusColor}`} />
                  </div>
                  <span className="text-xs text-muted-foreground ml-2">{statusLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};