import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Document, Vendor } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { FileWarning, Users, UserPlus } from "lucide-react";
import { format } from "date-fns";

interface ActionItemsProps {
  expiringDocuments: Document[];
  pendingVendors: Vendor[];
  expiringInsurances?: any[]; // Include expiring insurances
  isLoading: boolean;
  onOpenUploadModal: () => void;
  onOpenInviteModal: () => void;
}

export default function ActionItems({
  expiringDocuments,
  pendingVendors,
  expiringInsurances = [],
  isLoading,
  onOpenUploadModal,
  onOpenInviteModal,
}: ActionItemsProps) {
  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    );
  }

  // Combine and sort action items
  const actionItems = [
    ...expiringDocuments.map((doc) => ({
      type: "document",
      item: doc,
    })),
    ...pendingVendors.map((vendor) => ({
      type: "vendor",
      item: vendor,
    })),
    ...expiringInsurances.map((insurance) => ({
      type: "insurance",
      item: insurance,
    })),
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-neutral-800">Action Items</h3>
        <Link href="/documents">
          <Button variant="link" className="h-auto p-0 text-primary text-sm font-medium">
            View All
          </Button>
        </Link>
      </div>

      <div className="space-y-3">
        {actionItems.length > 0 ? (
          actionItems.map((actionItem, index) => {
            if (actionItem.type === "document") {
              const doc = actionItem.item as Document;
              return (
                <div
                  key={`doc-${doc.id}`}
                  className="flex items-center p-3 rounded-md hover:bg-neutral-50 border border-neutral-200"
                >
                  <div className="h-9 w-9 rounded-full bg-orange-100 flex items-center justify-center text-orange-500 mr-3">
                    <FileWarning className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-neutral-800">
                      {doc.name} expiring
                    </h4>
                    <p className="text-xs text-neutral-500">
                      {doc.type.charAt(0).toUpperCase() + doc.type.slice(1)} - Expires on{" "}
                      {doc.expirationDate && format(new Date(doc.expirationDate), "MMM dd, yyyy")}
                    </p>
                  </div>
                  <Button
                    variant="link"
                    className="text-sm text-primary"
                    onClick={onOpenUploadModal}
                  >
                    Renew
                  </Button>
                </div>
              );
            } else if (actionItem.type === "insurance") {
              const insurance = actionItem.item as any;
              return (
                <div
                  key={`insurance-${insurance.id}`}
                  className="flex items-center p-3 rounded-md hover:bg-neutral-50 border border-neutral-200"
                >
                  <div className="h-9 w-9 rounded-full bg-red-100 flex items-center justify-center text-red-500 mr-3">
                    <FileWarning className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-neutral-800">
                      {insurance.type} Insurance {insurance.status === "expired" ? "expired" : "expiring"}
                    </h4>
                    <p className="text-xs text-neutral-500">
                      {insurance.issuer} - {insurance.status === "expired" ? "Expired on" : "Expires on"}{" "}
                      {insurance.expiryDate && format(new Date(insurance.expiryDate), "MMM dd, yyyy")}
                    </p>
                  </div>
                  <Link href={`/insurance?id=${insurance.id}`}>
                    <Button variant="link" className="text-sm text-primary">
                      Review
                    </Button>
                  </Link>
                </div>
              );
            } else {
              const vendor = actionItem.item as Vendor;
              return (
                <div
                  key={`vendor-${vendor.id}`}
                  className="flex items-center p-3 rounded-md hover:bg-neutral-50 border border-neutral-200"
                >
                  <div className="h-9 w-9 rounded-full bg-purple-100 flex items-center justify-center text-purple-500 mr-3">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-neutral-800">
                      Vendor approval request
                    </h4>
                    <p className="text-xs text-neutral-500">
                      {vendor.name} requesting approval
                    </p>
                  </div>
                  <Link href="/vendors">
                    <Button variant="link" className="text-sm text-primary">
                      Review
                    </Button>
                  </Link>
                </div>
              );
            }
          })
        ) : (
          <div className="flex items-center p-3 rounded-md border border-neutral-200 justify-center">
            <div className="text-center py-3">
              <p className="text-neutral-600 mb-2">No action items at the moment</p>
              <div className="flex gap-2 justify-center mt-3">
                <Button variant="outline" size="sm" onClick={onOpenUploadModal}>
                  Upload Document
                </Button>
                <Button variant="outline" size="sm" onClick={onOpenInviteModal}>
                  Invite Vendor
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Add team member action item - always show */}
        <div className="flex items-center p-3 rounded-md hover:bg-neutral-50 border border-neutral-200">
          <div className="h-9 w-9 rounded-full bg-green-100 flex items-center justify-center text-green-500 mr-3">
            <UserPlus className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-medium text-neutral-800">
              Invite team members
            </h4>
            <p className="text-xs text-neutral-500">
              Add team members to collaborate
            </p>
          </div>
          <Button variant="link" className="text-sm text-primary">
            Invite
          </Button>
        </div>
      </div>
    </div>
  );
}
