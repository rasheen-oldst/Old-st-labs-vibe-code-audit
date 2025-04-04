import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Vendor } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Building } from "lucide-react";

interface VendorRequestsProps {
  vendorRequests?: Vendor[];
  isLoading: boolean;
  onInviteVendor: () => void;
}

export default function VendorRequests({
  vendorRequests,
  isLoading,
  onInviteVendor,
}: VendorRequestsProps) {
  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-neutral-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-neutral-800">Vendor Approval Requests</h3>
        <Link href="/vendors">
          <Button variant="link" className="h-auto p-0 text-primary text-sm font-medium">
            View All Vendors
          </Button>
        </Link>
      </div>

      {!vendorRequests || vendorRequests.length === 0 ? (
        <div className="text-center py-8">
          <Building className="mx-auto h-12 w-12 text-neutral-300" />
          <h3 className="mt-4 text-lg font-medium text-neutral-700">No vendor requests</h3>
          <p className="mt-1 text-neutral-500">
            Invite vendors to join your supply chain
          </p>
          <Button onClick={onInviteVendor} className="mt-4">
            Invite Vendor
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendorRequests.slice(0, 3).map((vendor) => (
            <div key={vendor.id} className="border border-neutral-200 rounded-lg p-4 hover:shadow-md transition-all">
              <div className="flex justify-between items-start mb-3">
                <h4 className="font-medium text-neutral-800">{vendor.name}</h4>
                <Badge className="bg-yellow-100 text-yellow-800">
                  Pending
                </Badge>
              </div>
              <p className="text-sm text-neutral-600 mb-3">
                {vendor.description || `${vendor.type.charAt(0).toUpperCase() + vendor.type.slice(1)} based company`}
              </p>
              <div className="text-xs text-neutral-500 mb-4">
                <p><span className="font-medium">Contact:</span> {vendor.contactName}</p>
                <p><span className="font-medium">Email:</span> {vendor.contactEmail}</p>
                <p><span className="font-medium">Requested:</span> {format(new Date(vendor.invitedAt!), "MMM dd, yyyy")}</p>
              </div>
              <div className="flex space-x-2">
                <Link href="/vendors">
                  <Button className="flex-1">
                    Approve
                  </Button>
                </Link>
                <Link href="/vendors">
                  <Button variant="outline" className="flex-1">
                    Reject
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
