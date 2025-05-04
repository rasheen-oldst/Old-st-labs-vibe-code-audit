import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import StatsCard from "@/components/dashboard/stats-card";
import ActionItems from "@/components/dashboard/action-items";
import RecentActivity from "@/components/dashboard/recent-activity";
import VendorRequests from "@/components/dashboard/vendor-requests";
import { Skeleton } from "@/components/ui/skeleton";
import InviteVendorModal from "@/components/modals/invite-vendor-modal";
import UploadDocumentModal from "@/components/modals/upload-document-modal";
import BusinessDocumentModal from "@/components/modals/business-document-modal";
import AiUsageCard from "@/components/dashboard/ai-usage-card";
import ComplianceSummaryCard from "@/components/dashboard/compliance-summary-card";
import RecentDocumentsCard from "@/components/dashboard/recent-documents-card";
import { ProfileCompletionAlert } from "@/components/dashboard/profile-completion-alert";
import { useCompanyImagesCount } from "@/hooks/use-company-images-count";
import { 
  Document, 
  Vendor, 
  Activity, 
  Insurance, 
  Certification, 
  Contract,
  BusinessDocument,
  CustomerConnection,
  Company
} from "@shared/schema";

export default function Dashboard() {
  const { user } = useAuth();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isBusinessDocModalOpen, setIsBusinessDocModalOpen] = useState(false);
  
  // Fetch documents
  const { 
    data: documents, 
    isLoading: documentsLoading 
  } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });
  
  // Fetch vendors/suppliers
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
  
  // Fetch certifications
  const { 
    data: certifications, 
    isLoading: certificationsLoading 
  } = useQuery<Certification[]>({
    queryKey: ["/api/certifications"],
  });
  
  // Fetch contracts
  const { 
    data: contracts, 
    isLoading: contractsLoading 
  } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
  });
  
  // Fetch business documents
  const { 
    data: businessDocuments, 
    isLoading: businessDocsLoading 
  } = useQuery<BusinessDocument[]>({
    queryKey: ["/api/business-documents"],
  });
  
  // Fetch customer connections as supplier (we are supplier, they are customers)
  const { 
    data: customerConnections, 
    isLoading: connectionsLoading 
  } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-supplier"],
  });
  
  // Fetch customer connections as customer (we are customer, they are suppliers)
  const { 
    data: supplierConnections, 
    isLoading: supplierConnectionsLoading 
  } = useQuery<CustomerConnection[]>({
    queryKey: ["/api/customer-connections/as-customer"],
  });
  
  // Filter data for dashboard stats
  const pendingVendors = vendors?.filter(vendor => vendor.status === "pending") || [];
  const approvedVendors = vendors?.filter(vendor => vendor.status === "approved") || [];
  const approvedCustomers = customerConnections?.filter(conn => conn.status === "approved") || [];
  
  // Get approved suppliers (where we are the customer)
  const approvedSuppliers = supplierConnections?.filter(conn => conn.status === "approved") || [];
  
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
  
  // Total documents count (all types)
  const totalDocumentsCount = (documents?.length || 0) + 
                             (contracts?.length || 0) + 
                             (businessDocuments?.length || 0);
                             
  // Fetch company data for profile completion alert
  const { data: company } = useQuery<Company>({
    queryKey: [`/api/companies/${user?.companyId}`],
    enabled: !!user?.companyId,
  });
  
  // Get image count for profile completion
  const imageCount = useCompanyImagesCount(company?.id);

  return (
    <div className="w-full max-w-full">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Welcome back, {user?.firstName}</h2>
        <p className="text-neutral-500">Here's what's happening with your business operations today.</p>
      </div>
      
      {/* Profile Completion Alert */}
      {company && <ProfileCompletionAlert company={company} imageCount={imageCount} />}

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {documentsLoading || vendorsLoading || connectionsLoading || supplierConnectionsLoading ? (
          <>
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </>
        ) : (
          <>
            <StatsCard
              title="Suppliers"
              value={approvedSuppliers.length}
              icon="team"
              color="primary"
            />
            <StatsCard
              title="Customers"
              value={approvedCustomers.length}
              icon="building"
              color="blue"
            />
            <StatsCard
              title="Expiring Items"
              value={allExpiringItems.length}
              icon="file-warning"
              label="Within 30 days"
              color="red"
            />
            <StatsCard
              title="Total Documents"
              value={totalDocumentsCount}
              icon="file-list"
              color="blue"
            />
          </>
        )}
      </div>

      {/* AI Usage and Compliance Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <AiUsageCard />
        <ComplianceSummaryCard 
          certifications={certifications}
          insurances={insurances}
          isLoading={certificationsLoading || insurancesLoading}
        />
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

      {/* Recent Documents */}
      <div className="mb-8 grid grid-cols-1">
        <RecentDocumentsCard 
          businessDocuments={businessDocuments}
          contracts={contracts}
          isLoading={businessDocsLoading || contractsLoading}
          onCreateDocument={() => setIsBusinessDocModalOpen(true)}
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
      
      <BusinessDocumentModal
        isOpen={isBusinessDocModalOpen}
        onClose={() => setIsBusinessDocModalOpen(false)}
      />
    </div>
  );
}
