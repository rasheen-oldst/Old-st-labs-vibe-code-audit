import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HelpTip, helpTipContent } from "@/components/sustainability/sustainability-help-tips";
import { useAuth } from "@/hooks/use-auth";
import StatsCard from "@/components/dashboard/stats-card";
import ActionItems from "@/components/dashboard/action-items";
import RecentActivity from "@/components/dashboard/recent-activity";
import VendorRequests from "@/components/dashboard/vendor-requests";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import InviteVendorModal from "@/components/modals/invite-vendor-modal";
import UploadDocumentModal from "@/components/modals/upload-document-modal";
import BusinessDocumentModal from "@/components/modals/business-document-modal";
import AiUsageCard from "@/components/dashboard/ai-usage-card";
import ComplianceSummaryCard from "@/components/dashboard/compliance-summary-card";
import RecentDocumentsCard from "@/components/dashboard/recent-documents-card";
import CarbonEmissionsPanel from "@/components/dashboard/carbon-emissions-panel";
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
  Company,
  Risk
} from "@shared/schema";
import { FileText, Loader2, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

export default function Dashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isBusinessDocModalOpen, setIsBusinessDocModalOpen] = useState(false);
  
  // ISO 14001 Context generation state
  const [organizationalContext, setOrganizationalContext] = useState("");
  const [isGeneratingContext, setIsGeneratingContext] = useState(false);
  const [isEditingContext, setIsEditingContext] = useState(false);
  const [isSavingContext, setIsSavingContext] = useState(false);

  // Quill editor configuration for rich text editing
  const editorModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{'header': [1, 2, 3, 4, 5, 6, false]}],
      [{'size': ['small', false, 'large', 'huge']}],
      [{'list': 'ordered'}, {'list': 'bullet'}],
      [{'align': ['', 'center', 'right', 'justify']}],
      [{'color': []}, {'background': []}],
      ['clean']
    ]
  };

  const editorFormats = [
    'header', 'font', 'size',
    'bold', 'italic', 'underline', 'strike', 'blockquote',
    'list', 'bullet', 'indent',
    'link', 'image',
    'align', 'color', 'background'
  ];
  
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
  
  // Find expiring insurances (non-archived ones)
  const expiringInsurances = insurances?.filter(insurance => 
    (insurance.status === "renewal_due" || insurance.status === "expired")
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

  // Initialize organizational context from company description when company data loads
  React.useEffect(() => {
    if (company?.description && !organizationalContext) {
      setOrganizationalContext(company.description);
    }
  }, [company?.description, organizationalContext]);
  
  // Get image count for profile completion
  const imageCount = useCompanyImagesCount(company?.id);
  
  // Fetch risks data for sustainability dashboard
  const { 
    data: risks,
    isLoading: risksLoading 
  } = useQuery<Risk[]>({
    queryKey: ["/api/risks"],
  });

  // ISO 14001 Context generation functions
  const handleGenerateISOContext = async () => {
    if (!company) {
      toast({
        title: "Error",
        description: "Company information not available",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingContext(true);
    try {
      const response = await apiRequest("POST", "/api/generate-iso-context", {
        companyData: company,
        certifications: certifications,
        insurances: insurances,
        contracts: contracts
      });
      
      const data = await response.json();
      
      // Clean up the generated content by removing markdown code blocks if present
      let cleanedContent = data.context;
      if (cleanedContent.startsWith('```html\n')) {
        cleanedContent = cleanedContent.replace(/^```html\n/, '').replace(/\n```$/, '');
      }
      if (cleanedContent.startsWith('<!DOCTYPE html>')) {
        // Extract just the body content if it's a full HTML document
        const bodyMatch = cleanedContent.match(/<body[^>]*>([\s\S]*?)<\/body>/);
        if (bodyMatch) {
          cleanedContent = bodyMatch[1];
        }
      }
      
      setOrganizationalContext(cleanedContent);
      
      toast({
        title: "ISO 14001 Context Generated",
        description: "Your organizational context has been generated according to ISO 14001:2015 requirements",
      });
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: "Failed to generate ISO 14001 context. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingContext(false);
    }
  };

  const handleSaveContext = async () => {
    if (!company) return;

    setIsSavingContext(true);
    try {
      await apiRequest("POST", "/api/save-iso-context", {
        companyId: company.id,
        context: organizationalContext
      });
      
      // Invalidate the company query to refresh the data
      queryClient.invalidateQueries({
        queryKey: [`/api/companies/${company.id}`]
      });
      
      setIsEditingContext(false);
      toast({
        title: "Context Saved",
        description: "Your organizational context has been saved successfully",
      });
    } catch (error) {
      toast({
        title: "Save Failed",
        description: "Failed to save context. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingContext(false);
    }
  };

  return (
    <div className="w-full max-w-full">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Welcome back, {user?.firstName}</h2>
        <p className="text-neutral-500">Here's what's happening with your business operations today.</p>
      </div>
      
      {/* Profile Completion Alert */}
      {company && <ProfileCompletionAlert company={company} imageCount={imageCount} />}

      {/* Tabbed Interface */}
      <Tabs defaultValue="general" className="w-full mb-6">
        <TabsList className="mb-4 bg-gray-100 p-1">
          <TabsTrigger 
            value="general" 
            className="data-[state=active]:!bg-emerald-50 data-[state=active]:!text-emerald-800 data-[state=active]:!border-emerald-200 data-[state=active]:shadow-sm"
          >
            General Operations
          </TabsTrigger>
          <TabsTrigger 
            value="sustainability"
            className="data-[state=active]:!bg-emerald-50 data-[state=active]:!text-emerald-800 data-[state=active]:!border-emerald-200 data-[state=active]:shadow-sm"
          >
            Sustainability
          </TabsTrigger>
        </TabsList>

        {/* General Operations Tab */}
        <TabsContent value="general" className="mt-0">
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
        </TabsContent>

        {/* Sustainability Tab */}
        <TabsContent value="sustainability" className="mt-0">
          {/* We'll create the component directly here for now */}
          <div className="space-y-6">
            {risksLoading || certificationsLoading || !company ? (
              <div className="space-y-4">
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : (
              <>
                {/* Organization Context Section */}
                <div className="bg-white rounded-lg border border-neutral-200 shadow-sm p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold flex items-center">
                      Organizational Context
                      <HelpTip content={helpTipContent.organizationalContext} />
                    </h3>
                    <Button
                      onClick={() => handleGenerateISOContext()}
                      disabled={isGeneratingContext}
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-2"
                    >
                      {isGeneratingContext ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                      Generate ISO 14001 Context
                    </Button>
                  </div>
                  
                  {isEditingContext ? (
                    <div className="space-y-4">
                      <ReactQuill
                        value={organizationalContext}
                        onChange={setOrganizationalContext}
                        modules={editorModules}
                        formats={editorFormats}
                        theme="snow"
                        placeholder="Edit your ISO 14001 organizational context..."
                        style={{ 
                          minHeight: '300px',
                          backgroundColor: 'white'
                        }}
                      />
                      <div className="flex gap-2 mt-4">
                        <Button
                          onClick={handleSaveContext}
                          disabled={isSavingContext}
                          size="sm"
                        >
                          {isSavingContext ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : (
                            <Save className="h-4 w-4 mr-2" />
                          )}
                          Save Changes
                        </Button>
                        <Button
                          onClick={() => setIsEditingContext(false)}
                          variant="outline"
                          size="sm"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div 
                      className="text-neutral-700 cursor-pointer hover:bg-gray-50 p-4 rounded transition-colors min-h-[100px] border border-transparent hover:border-gray-200"
                      onClick={() => setIsEditingContext(true)}
                      title="Click to edit"
                    >
                      {organizationalContext ? (
                        <div 
                          dangerouslySetInnerHTML={{ __html: organizationalContext }}
                          className="prose prose-sm max-w-none [&>h3]:text-lg [&>h3]:font-semibold [&>h3]:mb-3 [&>h4]:text-base [&>h4]:font-medium [&>h4]:mb-2 [&>ul]:ml-4 [&>li]:mb-1 [&>p]:mb-2"
                        />
                      ) : (
                        <div className="text-gray-500 italic p-4 border border-dashed border-gray-300 rounded-lg">
                          {company?.description ? (
                            <div 
                              dangerouslySetInnerHTML={{ __html: company.description }}
                              className="prose prose-sm max-w-none"
                            />
                          ) : (
                            "No organizational context available. Click 'Generate ISO 14001 Context' to create compliant content."
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Environmental Policy */}
                <div className="bg-white rounded-lg border border-neutral-200 shadow-sm p-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center">
                    Environmental Policy
                    <HelpTip content={helpTipContent.environmentalPolicy} />
                  </h3>
                  <p className="text-neutral-700 mb-4">
                    Your environmental sustainability policy outlines your commitment to environmental protection and resource efficiency.
                  </p>
                  {businessDocuments?.some(doc => 
                    doc.title?.toLowerCase().includes('environmental policy') || 
                    doc.title?.toLowerCase().includes('sustainability policy')
                  ) ? (
                    <Button 
                      variant="outline" 
                      className="border-green-600 text-green-600 hover:bg-green-50"
                      onClick={() => {
                        // Find the policy document
                        const policyDoc = businessDocuments.find(doc => 
                          doc.title?.toLowerCase().includes('environmental policy') || 
                          doc.title?.toLowerCase().includes('sustainability policy')
                        );
                        // Logic to view the policy document
                        window.open(`/business-documents/${policyDoc?.id}`, '_blank');
                      }}
                    >
                      View Environmental Policy
                    </Button>
                  ) : (
                    <Button 
                      variant="outline" 
                      className="border-green-600 text-green-600 hover:bg-green-50"
                      onClick={() => setIsBusinessDocModalOpen(true)}
                    >
                      Create Environmental Policy
                    </Button>
                  )}
                </div>

                {/* Environmental Aspects & Impacts Section */}
                <div className="bg-white rounded-lg border border-neutral-200 shadow-sm p-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center">
                    Environmental Aspects & Impacts
                    <HelpTip content={helpTipContent.environmentalAspectsAndImpacts} />
                  </h3>
                  <div className="mb-4">
                    <p className="text-neutral-700 mb-4">
                      Manage your environmental aspects and impacts through the risk register. Identify, assess, and control environmental aspects of your operations.
                    </p>

                    {/* Environmental Risks Table */}
                    <div className="border rounded-md overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Risk ID</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead>Risk Score</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {risks?.filter(risk => risk.category === "environmental").length ? (
                            risks.filter(risk => risk.category === "environmental").map(risk => (
                              <TableRow key={risk.riskId}>
                                <TableCell className="font-medium">{risk.formattedId || '-'}</TableCell>
                                <TableCell>{risk.title}</TableCell>
                                <TableCell>
                                  {risk.likelihood * risk.impact}
                                </TableCell>
                                <TableCell>
                                  <Badge variant={risk.status === "open" ? "destructive" : 
                                    risk.status === "mitigating" ? "warning" : 
                                    risk.status === "accepted" ? "outline" : "default"}>
                                    {risk.status}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center py-4 text-neutral-500">
                                No environmental risks found. Add risks to track your environmental impacts.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>

                {/* Carbon Emissions Tracking Section */}
                <CarbonEmissionsPanel />

                {/* Sustainability Analytics */}
                <div className="bg-white rounded-lg border border-neutral-200 shadow-sm p-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center">
                    Sustainability Analytics
                    <HelpTip content={helpTipContent.sustainabilityAnalytics} />
                  </h3>
                  <p className="text-neutral-700 mb-4">
                    Analyze the sustainability performance of your organisation.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="text-md font-medium mb-2">Carbon Neutral Suppliers</h4>
                      <div className="border rounded-lg p-4 flex items-center justify-center" style={{ height: "200px", padding: "20px" }}>
                        {approvedSuppliers.length > 0 ? (
                          <div className="w-full h-full flex flex-col items-center justify-center">
                            <div className="relative flex justify-center mb-4">
                              {/* Donut chart background circle (100%) */}
                              <div className="absolute w-36 h-36 rounded-full border-12 border-gray-100"></div>
                              {/* Donut chart fill (50%) */}
                              <div className="w-36 h-36 rounded-full" style={{ 
                                backgroundImage: "conic-gradient(#10b981 0% 50%, transparent 50% 100%)",
                                mask: "radial-gradient(transparent 40%, white 41%)",
                                WebkitMask: "radial-gradient(transparent 40%, white 41%)"
                              }}></div>
                              {/* Center data display */}
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-2xl font-bold text-green-600">50%</span>
                                <span className="text-sm text-gray-500">1 of 2</span>
                              </div>
                            </div>
                            <p className="text-center text-sm text-neutral-500 mt-3">
                              1 out of {approvedSuppliers.length} suppliers
                            </p>
                          </div>
                        ) : (
                          <p className="text-center text-neutral-500">No supplier data available</p>
                        )}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-md font-medium mb-2">ISO 14001 Certified Suppliers</h4>
                      <div className="border rounded-lg p-4 flex items-center justify-center" style={{ height: "200px", padding: "20px" }}>
                        {approvedSuppliers.length > 0 ? (
                          <div className="w-full h-full flex flex-col items-center justify-center">
                            <div className="relative flex justify-center mb-4">
                              {/* Donut chart background circle (100%) */}
                              <div className="absolute w-36 h-36 rounded-full border-12 border-gray-100"></div>
                              {/* Donut chart fill (50%) */}
                              <div className="w-36 h-36 rounded-full" style={{ 
                                backgroundImage: "conic-gradient(#3b82f6 0% 50%, transparent 50% 100%)",
                                mask: "radial-gradient(transparent 40%, white 41%)",
                                WebkitMask: "radial-gradient(transparent 40%, white 41%)"
                              }}></div>
                              {/* Center data display */}
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-2xl font-bold text-blue-600">50%</span>
                                <span className="text-sm text-gray-500">1 of 2</span>
                              </div>
                            </div>
                            <p className="text-center text-sm text-neutral-500 mt-3">
                              1 out of {approvedSuppliers.length} suppliers
                            </p>
                          </div>
                        ) : (
                          <p className="text-center text-neutral-500">No supplier data available</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </TabsContent>
      </Tabs>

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
