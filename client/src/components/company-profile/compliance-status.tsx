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
  { name: 'Cyber Insurance', type: 'insurance', key: 'Cyber' },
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

  // IMPORTANT FIX: Always use company-specific endpoints for fetching compliance data
  // This fixes the issue where the wrong company's data is displayed in public profiles
  
  // Fetch certifications using company-specific endpoint
  const { data: certifications = [] } = useQuery<any[]>({
    queryKey: [`/api/public/companies/${companyUniqueId}/certifications`],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Fetch insurances using company-specific endpoint
  const { data: insurances = [] } = useQuery<any[]>({
    queryKey: [`/api/public/companies/${companyUniqueId}/insurances`],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Fetch business documents (policies) using company-specific endpoint
  const { data: businessDocuments = [] } = useQuery<any[]>({
    queryKey: [`/api/public/companies/${companyUniqueId}/business-documents`],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Fetch compliance data directly from the compliance API endpoint
  // This endpoint consolidates all compliance information for a company
  const { data: complianceData = {} } = useQuery<any>({
    queryKey: [`/api/public/companies/${companyUniqueId}/compliance`],
    refetchOnWindowFocus: true,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Log the compliance data for debugging
  React.useEffect(() => {
    if (complianceData) {
      console.log("Compliance data from API for public profile:", complianceData);
    }
  }, [complianceData]);

  // Simple function to determine status of each item
  const getComplianceStatus = (type: string, key: string) => {
    // CARBON NEUTRAL STATUS
    // Completely isolated from all other logic
    if (type === 'company' && key === 'isCarbonNeutral') {
      // Extract the value directly from the data - use carbonNeutral value from compliance data API
      // or fallback to company.is_carbon_neutral from company API
      let carbonValue;
      if (typeof complianceData?.carbonNeutral === 'boolean') {
        // Use compliance data if available - IMPORTANT match with connected-customers-list.tsx
        carbonValue = complianceData.carbonNeutral;
      } else {
        // Fallback to company data
        carbonValue = company?.is_carbon_neutral;
      }
      
      // Use === true to force a true boolean check, not truthy/falsy
      // IMPORTANT: This exactly matches the connected-customers-list.tsx implementation
      const isChecked = carbonValue === true;
      
      // Log values for debugging
      console.log(`CARBON NEUTRAL: [${company?.uniqueId}]`, 
        `Raw value: [${String(carbonValue)}]`, 
        `Type: [${typeof carbonValue}]`, 
        `Source: ${typeof complianceData?.carbonNeutral === 'boolean' ? 'compliance API' : 'company API'}`,
        `Status: [${isChecked ? 'CHECKED/GREEN' : 'NOT CHECKED/GREY'}]`
      );
      
      // Return the status based on the boolean check
      return isChecked ? 'current' : 'none';
    }
    
    // ISO Certifications - Updated rules:
    // - Green if valid
    // - Amber if expiring within 90 days (3 months)
    // - Red if expired
    // - Grey if none available
    if (type === 'certification') {
      const cert = certifications.find(c => c.type.includes(key));
      
      // If no certification found, return 'none' (grey indicator)
      if (!cert) {
        console.log(`No ${key} certification found - marking as NONE/GREY`);
        return 'none';
      }
      
      // First check the expiry date to determine if it's actually expired
      // This takes precedence over the status field
      if (cert.expiryDate) {
        const expiryDate = new Date(cert.expiryDate);
        const today = new Date();
        
        // Validate date object
        if (!isNaN(expiryDate.getTime())) {
          const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          console.log(`${key} certification expires in ${daysUntilExpiry} days`);
          
          // If it's already expired based on date, return expired status regardless of what's in the database
          if (daysUntilExpiry < 0) {
            console.log(`${key} certification is EXPIRED based on date (${daysUntilExpiry} days)`);
            return 'expired';
          }
        }
      }
      
      // If we have a status field directly from database, use that
      if (cert.status) {
        console.log(`Using database status for ${key} certification: ${cert.status}`);
        return cert.status;
      }
      
      // If no status but we have an expiry date, calculate status based on expiry
      if (cert.expiryDate) {
        const expiryDate = new Date(cert.expiryDate);
        const today = new Date();
        
        // Validate date object
        if (isNaN(expiryDate.getTime())) {
          console.log(`Invalid expiry date for ${key} certification - marking as NONE/GREY`);
          return 'none';
        }
        
        const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        // At this point, we know it's not expired (would have returned above)
        if (daysUntilExpiry <= 90) { // 3 months warning period for certifications
          return 'renewal_due';
        }
        
        return 'current';
      }
      
      // Default to none if we can't determine status
      return 'none';
    }
    
    // Insurance - Updated rules:
    // - Green if valid
    // - Amber if expiring within 30 days
    // - Red if expired or not available
    if (type === 'insurance') {
      console.log(`Looking for ${key} insurance in:`, insurances.map(i => i.type));
      
      // Find all matching insurances, then prioritize non-archived ones
      const matchingInsurances = insurances.filter(i => 
        i.type.toLowerCase().includes(key.toLowerCase())
      );
      
      console.log(`Found ${matchingInsurances.length} matching ${key} insurances:`, matchingInsurances);
      
      // Prioritize non-archived insurances, then by most recent creation date
      const insurance = matchingInsurances
        .filter(i => i.status !== 'archived')  // Exclude archived first
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0] || // Get most recent
        matchingInsurances[0]; // Fallback to any match if all are archived
      
      console.log(`Selected insurance for ${key}:`, insurance);
      
      // If no insurance found, show as expired/red (according to updated business rule)
      if (!insurance) {
        console.log(`No ${key} insurance found - marking as EXPIRED/RED`);
        return 'expired';
      }
      
      // First check if it's expired based on date - this takes precedence over database status
      if (insurance.expiryDate) {
        const expiryDate = new Date(insurance.expiryDate);
        const today = new Date();
        
        // Check for valid date
        if (!isNaN(expiryDate.getTime())) {
          const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          console.log(`${key} insurance expires in ${daysUntilExpiry} days`);
          
          // If already expired based on current date, always mark as expired
          if (daysUntilExpiry < 0) {
            console.log(`${key} insurance is EXPIRED based on date (${daysUntilExpiry} days)`);
            return 'expired';
          }
        }
      }
      
      // Check the status field (explicit status from database)
      if (insurance.status) {
        console.log(`Using database status for ${key} insurance: ${insurance.status}`);
        return insurance.status;
      }
      
      // If we don't have a status, check expiry date
      if (!insurance.expiryDate) {
        console.log(`No expiry date for ${key} insurance - marking as EXPIRED/RED`);
        return 'expired';
      }
      
      // Calculate days until expiry
      const expiryDate = new Date(insurance.expiryDate);
      const today = new Date();
      
      // Validate date objects
      if (isNaN(expiryDate.getTime())) {
        console.log(`Invalid expiry date for ${key} insurance - marking as EXPIRED/RED`);
        return 'expired';
      }
      
      const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      
      // We already checked for expired above, so we know it's not expired here
      if (daysUntilExpiry <= 30) {
        return 'renewal_due';
      }
      
      return 'current';
    }
    
    // Policy documents - Updated rules:
    // - GREEN if published AND in date/current
    // - GREY if not published, draft, archived, or not available
    if (type === 'document') {
      const doc = businessDocuments.find(d => 
        d.title?.toLowerCase().includes(key.toLowerCase())
      );
      
      // IMPORTANT: This function exactly matches isPolicyActive in connected-customers-list.tsx
      const isPolicyActive = (policy: any): boolean => {
        if (!policy) return false;
        
        // 1. Check if published
        const isPublished = policy.status === 'Published';
        if (!isPublished) return false;
        
        // 2. Check if current status date
        const hasCurrentStatusDate = 
          policy.statusDate === 'current' || 
          policy.statusDate === 'in date';
        
        // 3. Check publish date (backup check if no status date)
        let isRecentlyPublished = false;
        if (policy.publishedAt) {
          const publishDate = new Date(policy.publishedAt);
          const today = new Date();
          if (!isNaN(publishDate.getTime())) {
            const daysSincePublished = Math.ceil((today.getTime() - publishDate.getTime()) / (1000 * 60 * 60 * 24));
            isRecentlyPublished = daysSincePublished <= 365; // Within last year
          }
        }
        
        // Return true if either condition is met
        return hasCurrentStatusDate || isRecentlyPublished;
      };
      
      // If no document found, return 'none' (grey indicator)
      if (!doc) {
        console.log(`No ${key} document found - marking as NONE/GREY`);
        return 'none';
      }
      
      console.log(`${key} document status check:`, {
        title: doc.title,
        status: doc.status,
        statusDate: doc.statusDate,
        publishDate: doc.publishedAt
      });
      
      // Use the exact same policy active check as in ConnectedCustomersList
      const isActive = isPolicyActive(doc);
      
      console.log(`${key} document activity check:`, {
        title: doc.title,
        isActive: isActive,
        status: doc.status,
        statusDate: doc.statusDate,
        isPublished: doc.status === 'Published',
        hasCurrentStatusDate: doc.statusDate === 'current' || doc.statusDate === 'in date'
      });
      
      if (isActive) {
        console.log(`${key} document is active - marking as CURRENT/GREEN`);
        return 'current';
      } else {
        console.log(`${key} document is not active - marking as NONE/GREY`);
        return 'none';
      }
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