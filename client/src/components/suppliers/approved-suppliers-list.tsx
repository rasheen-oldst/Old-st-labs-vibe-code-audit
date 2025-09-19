import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Info, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { useOrganizations } from "@/hooks/use-organizations";

interface SupplierComplianceData {
  id: number;
  name: string;
  uniqueId: string;
  iso9001: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
  iso14001: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
  carbonNeutral: { status: 'green' | 'grey'; tooltip: string; };
  publicLiability: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
  professionalIndemnity: { status: 'green' | 'amber' | 'red' | 'grey'; tooltip: string; };
  privacyPolicy: { status: 'green' | 'grey'; tooltip: string; };
  supplyChainPolicy: { status: 'green' | 'grey'; tooltip: string; };
}

export default function ApprovedSuppliersList() {
  const { user } = useAuth();
  const { currentOrgId } = useOrganizations();
  const [supplierComplianceData, setSupplierComplianceData] = useState<SupplierComplianceData[]>([]);
  
  // Fetch customer connections where we are the customer for current organization
  const { data: customerConnections = [], isLoading: connectionsLoading } = useQuery<any[]>({
    queryKey: ["/api/customer-connections/as-customer", currentOrgId],
    enabled: !!currentOrgId,
  });

  // Calculate days until expiry
  const getDaysUntilExpiry = (expiryDate: Date | null) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    const differenceInTime = expiry.getTime() - today.getTime();
    return Math.ceil(differenceInTime / (1000 * 3600 * 24));
  };

  // Format date for display
  const formatDate = (date: Date | null) => {
    if (!date) return "N/A";
    return format(new Date(date), "MMM dd, yyyy");
  };

  // Determine certification status based on expiry date
  const getCertificationStatus = (expiryDate: Date | null, status: string | null) => {
    if (!expiryDate || status === "expired") return { status: 'red' as const, tooltip: 'Expired' };
    
    const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
    
    if (daysUntilExpiry === null) return { status: 'grey' as const, tooltip: 'Not available' };
    if (daysUntilExpiry <= 0) return { status: 'red' as const, tooltip: 'Expired' };
    if (daysUntilExpiry <= 90) return { status: 'amber' as const, tooltip: `Expiring soon (${daysUntilExpiry} days)` };
    return { status: 'green' as const, tooltip: `Valid until ${formatDate(expiryDate)}` };
  };

  // Fetch compliance data for all connected suppliers
  useEffect(() => {
    if (connectionsLoading || !currentOrgId) return;
    
    // Filter for approved connections where we are the customer (our suppliers)
    // FIXED: Ensure we only show suppliers in the approved suppliers list (not customers)
    // So here we filter for connections where we are the customerCompanyId
    const approvedConnections = customerConnections?.filter(connection => 
      connection.status === "approved" &&
      connection.customerCompanyId === currentOrgId
    ) || [];
    
    console.log(`Found ${approvedConnections.length} approved supplier connections`);
    
    if (approvedConnections.length === 0) {
      setSupplierComplianceData([]);
      return;
    }
    
    // Create a map to store compliance data for each connection
    const complianceDataMap = new Map<number, SupplierComplianceData>();
    
    // Fetch compliance data for each connected supplier
    const fetchComplianceData = async () => {
      try {
        for (const connection of approvedConnections) {
          // For connections where we are the customer, the supplier is the other company
          if (!connection.supplierCompany) continue;
          
          // When we are the customer, the supplierCompanyId is the ID of the supplier company
          const companyId = connection.supplierCompanyId;
          const name = connection.supplierCompany?.name || `Supplier ${companyId}`;
          const uniqueId = connection.supplierCompany?.uniqueId || `A${companyId.toString().padStart(7, '0')}`;
          
          console.log(`Fetching compliance data for supplier ${name} (${uniqueId})`);
          
          // Fetch compliance data for this supplier - use uniqueId for API call
          try {
            const response = await fetch(`/api/public/companies/${uniqueId}/compliance`);
            
            if (response.ok) {
              const data = await response.json();
              
              // Find ISO 9001 certification
              const iso9001Cert = data.certifications?.find(
                (cert: any) => cert.type.includes("9001")
              );
              
              // Find ISO 14001 certification
              const iso14001Cert = data.certifications?.find(
                (cert: any) => cert.type.includes("14001")
              );
              
              // Find public liability insurance
              const publicLiabilityIns = data.insurances?.find(
                (ins: any) => ins.type.includes("Public Liability")
              );
              
              // Find professional indemnity insurance
              const professionalIndemnityIns = data.insurances?.find(
                (ins: any) => ins.type.includes("Professional Indemnity")
              );
              
              // Find privacy policy document
              const privacyPolicy = data.businessDocuments?.find(
                (doc: any) => doc.type.includes("Privacy Policy")
              );
              
              // Find supply chain policy document
              const supplyChainPolicy = data.businessDocuments?.find(
                (doc: any) => doc.type.includes("Supply Chain Policy") || doc.type.includes("Supplier Policy")
              );
              
              // Create compliance data object
              complianceDataMap.set(connection.id, {
                id: connection.id,
                name,
                uniqueId,
                iso9001: iso9001Cert 
                  ? getCertificationStatus(iso9001Cert.expiryDate, iso9001Cert.status)
                  : { status: 'grey', tooltip: 'Not available' },
                iso14001: iso14001Cert 
                  ? getCertificationStatus(iso14001Cert.expiryDate, iso14001Cert.status)
                  : { status: 'grey', tooltip: 'Not available' },
                carbonNeutral: { 
                  status: data.carbonNeutral ? 'green' : 'grey', 
                  tooltip: data.carbonNeutral ? 'Carbon Neutral' : 'Not Carbon Neutral' 
                },
                publicLiability: publicLiabilityIns 
                  ? getCertificationStatus(publicLiabilityIns.expiryDate, publicLiabilityIns.status)
                  : { status: 'grey', tooltip: 'Not available' },
                professionalIndemnity: professionalIndemnityIns 
                  ? getCertificationStatus(professionalIndemnityIns.expiryDate, professionalIndemnityIns.status)
                  : { status: 'grey', tooltip: 'Not available' },
                privacyPolicy: { 
                  status: privacyPolicy ? 'green' : 'grey', 
                  tooltip: privacyPolicy ? 'Available' : 'Not available' 
                },
                supplyChainPolicy: { 
                  status: supplyChainPolicy ? 'green' : 'grey', 
                  tooltip: supplyChainPolicy ? 'Available' : 'Not available' 
                }
              });
            } else {
              // If we couldn't get compliance data, use default values
              complianceDataMap.set(connection.id, {
                id: connection.id,
                name,
                uniqueId,
                iso9001: { status: 'grey', tooltip: 'Not available' },
                iso14001: { status: 'grey', tooltip: 'Not available' },
                carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
                publicLiability: { status: 'grey', tooltip: 'Not available' },
                professionalIndemnity: { status: 'grey', tooltip: 'Not available' },
                privacyPolicy: { status: 'grey', tooltip: 'Not available' },
                supplyChainPolicy: { status: 'grey', tooltip: 'Not available' }
              });
            }
          } catch (error) {
            console.error(`Error fetching compliance data for supplier ${companyId}:`, error);
            
            // If there's an error, use default values
            complianceDataMap.set(connection.id, {
              id: connection.id,
              name,
              uniqueId,
              iso9001: { status: 'grey', tooltip: 'Not available' },
              iso14001: { status: 'grey', tooltip: 'Not available' },
              carbonNeutral: { status: 'grey', tooltip: 'Information not available' },
              publicLiability: { status: 'grey', tooltip: 'Not available' },
              professionalIndemnity: { status: 'grey', tooltip: 'Not available' },
              privacyPolicy: { status: 'grey', tooltip: 'Not available' },
              supplyChainPolicy: { status: 'grey', tooltip: 'Not available' }
            });
          }
        }
        
        // Convert map to array and update state
        setSupplierComplianceData(Array.from(complianceDataMap.values()));
      } catch (error) {
        console.error("Error fetching compliance data:", error);
      }
    };
    
    fetchComplianceData();
  }, [customerConnections, connectionsLoading, currentOrgId]);

  // Render compliance status indicator
  const renderStatusIndicator = (status: 'green' | 'amber' | 'red' | 'grey', tooltip: string) => {
    const colorClasses = {
      green: "bg-green-500",
      amber: "bg-amber-400",
      red: "bg-red-500",
      grey: "bg-gray-300"
    };
    
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex justify-center">
              <div className={`w-3 h-3 rounded-full ${colorClasses[status]}`}></div>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const isLoading = connectionsLoading || !currentOrgId;

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Approved Suppliers List</span>
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="inline-flex items-center rounded-full border p-1 text-xs">
                  <Info className="h-4 w-4 text-neutral-500" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="left">
                <p className="max-w-sm">This table shows all your approved suppliers and their current compliance status</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px] font-medium">Supplier Name</TableHead>
                <TableHead className="text-center font-medium">ISO 9001</TableHead>
                <TableHead className="text-center font-medium">ISO 14001</TableHead>
                <TableHead className="text-center font-medium">Carbon Neutral</TableHead>
                <TableHead className="text-center font-medium">Public Liability</TableHead>
                <TableHead className="text-center font-medium">Professional Indemnity</TableHead>
                <TableHead className="text-center font-medium">Privacy Policy</TableHead>
                <TableHead className="text-center font-medium">Supply Chain Policy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                // Loading skeletons
                Array(3).fill(0).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    <TableCell><Skeleton className="h-5 w-[180px]" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                    <TableCell className="text-center"><Skeleton className="h-3 w-3 mx-auto rounded-full" /></TableCell>
                  </TableRow>
                ))
              ) : supplierComplianceData.length > 0 ? (
                // Actual data
                supplierComplianceData.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell className="font-medium">
                      <Link href={`/public/companies/${supplier.uniqueId}`} className="flex items-center hover:underline text-blue-600">
                        {supplier.name}
                        <ExternalLink className="ml-1 h-3 w-3" />
                      </Link>
                    </TableCell>
                    <TableCell>{renderStatusIndicator(supplier.iso9001.status, supplier.iso9001.tooltip)}</TableCell>
                    <TableCell>{renderStatusIndicator(supplier.iso14001.status, supplier.iso14001.tooltip)}</TableCell>
                    <TableCell>{renderStatusIndicator(supplier.carbonNeutral.status, supplier.carbonNeutral.tooltip)}</TableCell>
                    <TableCell>{renderStatusIndicator(supplier.publicLiability.status, supplier.publicLiability.tooltip)}</TableCell>
                    <TableCell>{renderStatusIndicator(supplier.professionalIndemnity.status, supplier.professionalIndemnity.tooltip)}</TableCell>
                    <TableCell>{renderStatusIndicator(supplier.privacyPolicy.status, supplier.privacyPolicy.tooltip)}</TableCell>
                    <TableCell>{renderStatusIndicator(supplier.supplyChainPolicy.status, supplier.supplyChainPolicy.tooltip)}</TableCell>
                  </TableRow>
                ))
              ) : (
                // Empty state
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <p className="text-sm text-neutral-500">No approved suppliers yet</p>
                      <p className="text-xs text-neutral-400 mt-1">Use the "Find Suppliers" feature to connect with suppliers</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="mt-4 flex items-center space-x-2 text-xs text-neutral-500">
          <div className="flex items-center">
            <div className="h-2 w-2 rounded-full bg-green-500 mr-1"></div>
            <span>Valid</span>
          </div>
          <div className="flex items-center">
            <div className="h-2 w-2 rounded-full bg-amber-400 mr-1"></div>
            <span>Expiring Soon</span>
          </div>
          <div className="flex items-center">
            <div className="h-2 w-2 rounded-full bg-red-500 mr-1"></div>
            <span>Expired</span>
          </div>
          <div className="flex items-center">
            <div className="h-2 w-2 rounded-full bg-gray-300 mr-1"></div>
            <span>Not Available</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}