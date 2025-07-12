import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Certification, Insurance } from "@shared/schema";

interface ComplianceSummaryCardProps {
  certifications: Certification[] | undefined;
  insurances: Insurance[] | undefined;
  isLoading: boolean;
}

export default function ComplianceSummaryCard({ certifications, insurances, isLoading }: ComplianceSummaryCardProps) {
  // Debug logging to understand what's happening
  console.log('ComplianceSummaryCard - insurances:', insurances);
  console.log('ComplianceSummaryCard - certifications:', certifications);
  
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <Skeleton className="h-4 w-[250px] mb-2" />
          <Skeleton className="h-3 w-[200px]" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }
  
  // Calculate compliance status
  const currentDate = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(currentDate.getDate() + 30);
  const ninetyDaysFromNow = new Date();
  ninetyDaysFromNow.setDate(currentDate.getDate() + 90);
  
  // Count items with various statuses - prioritize database status over date calculations
  // Also exclude archived records from compliance calculations
  const expired = [
    ...(certifications || []).filter(cert => {
      // Skip archived records
      if (cert.status === 'archived') return false;
      // Check database status first
      if (cert.status === 'expired') return true;
      if (cert.status === 'current') return false;
      // Fall back to date calculation if no status
      return new Date(cert.expiryDate) < currentDate;
    }),
    ...(insurances || []).filter(ins => {
      // Skip archived records
      if (ins.status === 'archived') return false;
      // Check database status first
      if (ins.status === 'expired') return true;
      if (ins.status === 'current') return false;
      // Fall back to date calculation if no status
      return new Date(ins.expiryDate) < currentDate;
    })
  ];
  
  const expiringSoon = [
    ...(certifications || []).filter(cert => {
      // Skip archived records
      if (cert.status === 'archived') return false;
      // Check database status first
      if (cert.status === 'renewal_due') return true;
      if (cert.status === 'current' || cert.status === 'expired') return false;
      // Fall back to date calculation if no status
      const expiryDate = new Date(cert.expiryDate);
      return expiryDate >= currentDate && expiryDate <= ninetyDaysFromNow;
    }),
    ...(insurances || []).filter(ins => {
      // Skip archived records
      if (ins.status === 'archived') return false;
      // Check database status first
      if (ins.status === 'renewal_due') return true;
      if (ins.status === 'current' || ins.status === 'expired') return false;
      // Fall back to date calculation if no status
      const expiryDate = new Date(ins.expiryDate);
      return expiryDate >= currentDate && expiryDate <= thirtyDaysFromNow;
    })
  ];
  
  const valid = [
    ...(certifications || []).filter(cert => {
      // Skip archived records
      if (cert.status === 'archived') return false;
      // Check database status first
      if (cert.status === 'current') return true;
      if (cert.status === 'expired' || cert.status === 'renewal_due') return false;
      // Fall back to date calculation if no status
      const expiryDate = new Date(cert.expiryDate);
      return expiryDate > ninetyDaysFromNow;
    }),
    ...(insurances || []).filter(ins => {
      // Skip archived records
      if (ins.status === 'archived') return false;
      // Check database status first
      if (ins.status === 'current') return true;
      if (ins.status === 'expired' || ins.status === 'renewal_due') return false;
      // Fall back to date calculation if no status
      const expiryDate = new Date(ins.expiryDate);
      return expiryDate > thirtyDaysFromNow;
    })
  ];
  
  // Determine overall status and collect issues
  let statusIcon = <ShieldCheck className="h-5 w-5 text-green-500" />;
  let statusText = "All compliant";
  let statusClass = "text-green-700";
  let statusBadgeClass = "bg-green-100 text-green-800";
  
  const issues = [];
  
  if (expired.length > 0) {
    statusIcon = <ShieldAlert className="h-5 w-5 text-red-500" />;
    statusText = "Compliance issues";
    statusClass = "text-red-700";
    statusBadgeClass = "bg-red-100 text-red-800";
    
    expired.forEach(item => {
      const itemType = 'type' in item ? 'certification' : 'insurance';
      issues.push(`${item.type} expired`);
    });
  } else if (expiringSoon.length > 0) {
    statusIcon = <Shield className="h-5 w-5 text-amber-500" />;
    statusText = "Attention needed";
    statusClass = "text-amber-700";
    statusBadgeClass = "bg-amber-100 text-amber-800";
    
    expiringSoon.forEach(item => {
      const itemType = 'type' in item ? 'certification' : 'insurance';
      const daysUntilExpiry = Math.ceil((new Date(item.expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      issues.push(`${item.type} expires in ${daysUntilExpiry} days`);
    });
  }
  
  const totalItems = (certifications?.length || 0) + (insurances?.length || 0);
  
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            {statusIcon}
            Compliance Status
          </CardTitle>
          <Badge className={statusBadgeClass}>
            {expired.length > 0 ? "RED" : expiringSoon.length > 0 ? "AMBER" : "GREEN"}
          </Badge>
        </div>
        <CardDescription className={statusClass}>
          {statusText}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {issues.length > 0 ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground mb-2">Issues requiring attention:</p>
            {issues.slice(0, 3).map((issue, index) => (
              <div key={index} className="text-sm text-red-600">
                • {issue}
              </div>
            ))}
            {issues.length > 3 && (
              <div className="text-sm text-muted-foreground">
                + {issues.length - 3} more issues
              </div>
            )}
          </div>
        ) : (
          <div className="text-sm text-green-600">
            All compliance documents are up to date
          </div>
        )}
      </CardContent>
    </Card>
  );
}