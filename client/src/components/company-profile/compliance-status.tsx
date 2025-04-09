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
  
  // Add console log to check company data when it changes
  React.useEffect(() => {
    if (company) {
      // Log the complete company object to debug
      console.log("Company data fetched:", company);
      
      // Try multiple ways to check if Carbon Neutral is true
      const carbonNeutralStatus = Boolean(
        company.isCarbonNeutral || 
        company.iscarbonneutral || 
        company.is_carbon_neutral
      );
      
      console.log("Carbon Neutral status (for debugging):", 
        "isCarbonNeutral:", company.isCarbonNeutral,
        "iscarbonneutral:", company.iscarbonneutral,
        "carbonNeutral:", company.carbonNeutral,
        "is_carbon_neutral:", company.is_carbon_neutral,
        "Final determined value:", carbonNeutralStatus
      );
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

  // Helper functions to determine status of each item based on the detailed rules
  const getComplianceStatus = (type: string, key: string) => {
    // Handle Carbon Neutral status based on ESG checkbox
    if (type === 'company' && key === 'isCarbonNeutral') {
      // IMPORTANT: The actual field name in the database is is_carbon_neutral 
      // We know this from looking at shared/schema.ts
      
      // Direct strict equality check to ensure we only get true when it's truly true
      // This is important - using "Boolean()" can convert other values to true
      const isCarbonNeutralChecked = company?.is_carbon_neutral === true;
      
      console.log(`Carbon Neutral Status Check:
        - Raw value from database: ${company?.is_carbon_neutral}
        - Type of value: ${typeof company?.is_carbon_neutral}
        - Is checked: ${isCarbonNeutralChecked}`);
      
      // GREEN if checkbox is checked, GREY if not checked - per client requirement
      return isCarbonNeutralChecked ? 'current' : 'none';
    }
    
    // ISO Certifications (ISO 9001 & ISO 14001)
    if (type === 'certification') {
      // Find relevant certification - use exact type match
      const cert = certifications.find((c: any) => c.type.includes(key));
      
      if (!cert) {
        console.log(`No ${key} certification found`);
        return 'none'; // No certification found = GREY
      }
      
      console.log(`Found ${key} certification with status: ${cert.status}`);
      
      // Return exact status for proper color coding
      // current = GREEN, renewal_due = AMBER, expired = RED
      return cert.status || 'none';
    }
    
    // Insurance handling (Professional Indemnity & Public Liability)
    if (type === 'insurance') {
      // Find relevant insurance
      const insurance = insurances.find((i: any) => 
        i.type.toLowerCase().includes(key.toLowerCase())
      );
      
      if (!insurance) {
        console.log(`No ${key} insurance found - showing as RED`);
        return 'expired'; // No insurance = RED (per requirements)
      }
      
      console.log(`Found ${key} insurance with status: ${insurance.status}`);
      
      // Return exact insurance status
      return insurance.status || 'none';
    }
    
    // Policy Document handling (Privacy Policy & Supply Chain Policy)
    if (type === 'document') {
      // Find relevant business document by title - case insensitive search for better matching
      const doc = businessDocuments.find((d: any) => {
        const title = d.title || '';
        const isMatch = title.toLowerCase().includes(key.toLowerCase());
        return isMatch;
      });
      
      // Log the result of the search
      console.log(`Business document search for "${key}": ${doc ? `Found (status: ${doc.status})` : 'Not found'}`);
      
      if (!doc) {
        return 'none'; // No document = GREY
      }
      
      // Map document status to our compliance status format:
      // Published = current/GREEN
      // Draft = renewal_due/AMBER
      // Archived = expired/RED
      if (doc.status === 'Published') {
        return 'current';
      } else if (doc.status === 'Draft') {
        return 'renewal_due';
      } else if (doc.status === 'Archived') {
        return 'expired';
      }
      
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