import { Route } from "lucide-react";

export default function SupplyChain() {
  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-neutral-800 mb-1">Supply Chain</h2>
        <p className="text-neutral-500">This page is currently under development.</p>
      </div>
      
      <div className="text-center py-12 border border-dashed border-neutral-200 rounded-lg">
        <Route className="h-12 w-12 mx-auto text-neutral-300 mb-4" />
        <p className="text-lg text-neutral-500">Supply Chain content will be available soon.</p>
      </div>
    </div>
  );
}