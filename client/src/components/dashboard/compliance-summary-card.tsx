import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Certification, Insurance } from "@shared/schema";

interface ComplianceSummaryCardProps {
  certifications: Certification[] | undefined;
  insurances: Insurance[] | undefined;
  isLoading: boolean;
}

export default function ComplianceSummaryCard({ certifications, insurances, isLoading }: ComplianceSummaryCardProps) {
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
  
  // Count items with various statuses
  const expired = [
    ...(certifications || []).filter(cert => new Date(cert.expiryDate) < currentDate),
    ...(insurances || []).filter(ins => new Date(ins.expiryDate) < currentDate)
  ];
  
  const expiringSoon = [
    ...(certifications || []).filter(cert => {
      const expiryDate = new Date(cert.expiryDate);
      return expiryDate >= currentDate && expiryDate <= ninetyDaysFromNow;
    }),
    ...(insurances || []).filter(ins => {
      const expiryDate = new Date(ins.expiryDate);
      return expiryDate >= currentDate && expiryDate <= thirtyDaysFromNow;
    })
  ];
  
  const valid = [
    ...(certifications || []).filter(cert => {
      const expiryDate = new Date(cert.expiryDate);
      return expiryDate > ninetyDaysFromNow;
    }),
    ...(insurances || []).filter(ins => {
      const expiryDate = new Date(ins.expiryDate);
      return expiryDate > thirtyDaysFromNow;
    })
  ];
  
  // Determine overall status
  let statusIcon = <ShieldCheck className="h-5 w-5 text-green-500" />;
  let statusText = "All compliant";
  let statusClass = "text-green-700";
  
  if (expired.length > 0) {
    statusIcon = <ShieldAlert className="h-5 w-5 text-destructive" />;
    statusText = "Compliance issues";
    statusClass = "text-destructive";
  } else if (expiringSoon.length > 0) {
    statusIcon = <Shield className="h-5 w-5 text-amber-500" />;
    statusText = "Attention needed";
    statusClass = "text-amber-700";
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
        </div>
        <CardDescription className={statusClass}>
          {statusText}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Valid</span>
            <span className="text-sm font-medium text-green-700">{valid.length} of {totalItems}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Expiring Soon</span>
            <span className="text-sm font-medium text-amber-700">{expiringSoon.length} of {totalItems}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Expired</span>
            <span className="text-sm font-medium text-destructive">{expired.length} of {totalItems}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}