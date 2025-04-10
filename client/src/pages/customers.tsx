import { ConnectedCustomersList } from "@/components/customers/connected-customers-list";

export default function CustomersPage() {
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Customer Connections</h2>
        <p className="text-neutral-500">Manage relationships with your customer organizations</p>
      </div>

      {/* Customer connections list */}
      <ConnectedCustomersList />
    </div>
  );
}