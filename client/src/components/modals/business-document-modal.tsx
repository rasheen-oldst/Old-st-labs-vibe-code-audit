import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  company?: any;
  userData?: any;
  companyDirectors?: any[];
}

export default function BusinessDocumentModal({ 
  isOpen, 
  onClose, 
  company, 
  userData, 
  companyDirectors 
}: BusinessDocumentModalProps) {
  const [currentTab, setCurrentTab] = useState("ai");
  const [dataLoaded, setDataLoaded] = useState(false);

  useEffect(() => {
    if (company && userData) {
      setDataLoaded(true);
    }
  }, [company, userData]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-lg font-semibold">Create Document</h2>
            <p className="text-sm text-gray-600 mt-1">
              FIXED: Using pre-fetched data from props (no useQuery hooks in modal)
            </p>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl font-bold"
          >
            ×
          </button>
        </div>
        <div className="p-6">
          <Tabs defaultValue="ai" onValueChange={setCurrentTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="ai">AI Document Generation</TabsTrigger>
              <TabsTrigger value="manual">Manual Creation</TabsTrigger>
            </TabsList>

            <TabsContent value="ai" className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium mb-3">AI Document Generation</h3>
                <p className="text-sm text-gray-600">
                  FIXED: Reading pre-fetched data from props (no useQuery crashes)
                </p>
                
                {company && (
                  <div className="mt-2 text-xs text-green-600">
                    ✓ Company data available: {company.name}
                  </div>
                )}
                {userData && (
                  <div className="mt-1 text-xs text-green-600">
                    ✓ User data available: {userData.firstName} {userData.lastName}
                  </div>
                )}
                {companyDirectors && companyDirectors.length > 0 && (
                  <div className="mt-1 text-xs text-green-600">
                    ✓ Directors available: {companyDirectors.length} directors
                  </div>
                )}
                
                {!company && (
                  <div className="mt-2 text-xs text-gray-500">
                    ⏳ Waiting for company data...
                  </div>
                )}
                
                {!userData && (
                  <div className="mt-1 text-xs text-gray-500">
                    ⏳ Waiting for user data...
                  </div>
                )}
                
                {dataLoaded && (
                  <div className="mt-3 text-xs text-blue-600 font-semibold">
                    🎉 Ready for document creation! (No React crashes!)
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="manual" className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium mb-3">Manual Document Creation</h3>
                <p className="text-sm text-gray-600">
                  Manual tab content placeholder - no complex logic yet
                </p>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 pt-4 border-t mt-4">
            <button 
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}