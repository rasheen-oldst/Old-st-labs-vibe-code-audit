import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import StatsCard from "@/components/dashboard/stats-card";
import ActionItems from "@/components/dashboard/action-items";
import RecentActivity from "@/components/dashboard/recent-activity";
import DocumentStatus from "@/components/dashboard/document-status";
import VendorRequests from "@/components/dashboard/vendor-requests";
import { Skeleton } from "@/components/ui/skeleton";
import InviteVendorModal from "@/components/modals/invite-vendor-modal";
import UploadDocumentModal from "@/components/modals/upload-document-modal";
import { Document, Vendor, Activity, Insurance } from "@shared/schema";

export default function Dashboard() {
  const { user } = useAuth();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  
  // Fetch documents
  const { 
    data: documents, 
    isLoading: documentsLoading 
  } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });
  
  // Fetch vendors
  const { 
    data: vendors, 
    isLoading: vendorsLoading 
  } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
  });
  
  // Fetch activities
  const { 
    data: activities, 
    isLoading: activitiesLoading 
  } = useQuery<Activity[]>({
    queryKey: ["/api/activities"],
  });
  
  // Fetch insurances
  const { 
    data: insurances, 
    isLoading: insurancesLoading 
  } = useQuery<Insurance[]>({
    queryKey: ["/api/insurances"],
  });
  
  // Filter data for dashboard stats
  const pendingVendors = vendors?.filter(vendor => vendor.status === "pending") || [];
  
  // Find expiring documents
  const expiringDocuments = documents?.filter(doc => {
    if (!doc.expirationDate) return false;
    const expiryDate = new Date(doc.expirationDate);
    const today = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(today.getDate() + 30);
    return expiryDate <= thirtyDaysFromNow && expiryDate >= today;
  }) || [];
  
  // Find expiring insurances (not archived)
  const expiringInsurances = insurances?.filter(insurance => 
    (insurance.status === "renewal_due" || insurance.status === "expired") && 
    insurance.status !== "archived"
  ) || [];
  
  // Combine expiring documents and insurances for the expiring documents card
  const allExpiringItems = [
    ...expiringDocuments,
    ...expiringInsurances.map(insurance => ({
      id: `ins-${insurance.id}`,
      name: `${insurance.type} Insurance`,
      type: "insurance",
      expirationDate: insurance.expiryDate,
      status: insurance.status,
      url: `/insurance?id=${insurance.id}`,
      insurance
    }))
  ];

  return (
    <div className="w-full max-w-full">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Welcome back, {user?.firstName}</h2>
        <p className="text-neutral-500">Here's what's happening with your business operations today.</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {documentsLoading || vendorsLoading ? (
          <>
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </>
        ) : (
          <>
            <StatsCard
              title="Active Vendors"
              value={vendors?.filter(v => v.status === "approved").length || 0}
              icon="team"
              change={{ value: 12, label: "from last month" }}
              color="primary"
            />
            <StatsCard
              title="Pending Approvals"
              value={pendingVendors.length}
              icon="time"
              label="Needs attention"
              color="yellow"
            />
            <StatsCard
              title="Expiring Documents"
              value={allExpiringItems.length}
              icon="file-warning"
              label="Within 30 days"
              color="red"
            />
            <StatsCard
              title="Total Documents"
              value={documents?.length || 0}
              icon="file-list"
              change={{ value: 5, label: "from last month" }}
              color="blue"
            />
          </>
        )}
      </div>

      {/* Action Items and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Action Items */}
        <div className="lg:col-span-2">
          <ActionItems 
            expiringDocuments={expiringDocuments}
            pendingVendors={pendingVendors}
            expiringInsurances={expiringInsurances}
            isLoading={documentsLoading || vendorsLoading || insurancesLoading}
            onOpenUploadModal={() => setIsUploadModalOpen(true)}
            onOpenInviteModal={() => setIsInviteModalOpen(true)}
          />
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-1">
          <RecentActivity 
            activities={activities?.slice(0, 5)} 
            isLoading={activitiesLoading}
          />
        </div>
      </div>

      {/* Document Status */}
      <div className="mb-8">
        <DocumentStatus 
          documents={documents} 
          insurances={insurances}
          isLoading={documentsLoading} 
          insurancesLoading={insurancesLoading}
          onUploadDocument={() => setIsUploadModalOpen(true)}
        />
      </div>

      {/* Vendor Approval Requests */}
      <div className="mb-8">
        <VendorRequests 
          vendorRequests={pendingVendors} 
          isLoading={vendorsLoading}
          onInviteVendor={() => setIsInviteModalOpen(true)}
        />
      </div>

      {/* Modals */}
      <InviteVendorModal 
        isOpen={isInviteModalOpen} 
        onClose={() => setIsInviteModalOpen(false)} 
      />
      
      <UploadDocumentModal 
        isOpen={isUploadModalOpen} 
        onClose={() => setIsUploadModalOpen(false)} 
      />
    </div>
  );
}
