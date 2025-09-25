import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BusinessDocumentModal({ isOpen, onClose }: BusinessDocumentModalProps) {
  const [currentTab, setCurrentTab] = useState("ai");
  const [modalData, setModalData] = useState<any>(null);

  // ALTERNATIVE APPROACH: Manual fetch without useQuery
  useEffect(() => {
    if (isOpen && !modalData) {
      const fetchData = async () => {
        try {
          // Use fetch directly instead of useQuery
          const [companyRes, userRes, directorsRes] = await Promise.all([
            fetch('/api/companies/current'),
            fetch('/api/user'),
            fetch('/api/company-directors')
          ]);

          const company = await companyRes.json();
          const userData = await userRes.json();
          const companyDirectors = await directorsRes.json();

          setModalData({ company, userData, companyDirectors });
        } catch (error) {
          console.error('Error fetching modal data:', error);
          setModalData({ error: 'Failed to load data' });
        }
      };

      fetchData();
    }
  }, [isOpen, modalData]);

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
              ALTERNATIVE: Manual fetch without useQuery hooks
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
                  ALTERNATIVE: Manual fetch without useQuery hooks
                </p>
                
                {!modalData ? (
                  <div className="mt-2 text-xs text-gray-500">
                    ⏳ Loading data with manual fetch...
                  </div>
                ) : modalData.error ? (
                  <div className="mt-2 text-xs text-red-600">
                    ⚠ Error: {modalData.error}
                  </div>
                ) : (
                  <>
                    {modalData.company && (
                      <div className="mt-2 text-xs text-green-600">
                        ✓ Company data loaded: {modalData.company.name}
                      </div>
                    )}
                    {modalData.userData && (
                      <div className="mt-1 text-xs text-green-600">
                        ✓ User data loaded: {modalData.userData.firstName} {modalData.userData.lastName}
                      </div>
                    )}
                    {modalData.companyDirectors && modalData.companyDirectors.length > 0 && (
                      <div className="mt-1 text-xs text-green-600">
                        ✓ Directors loaded: {modalData.companyDirectors.length} directors
                      </div>
                    )}
                    <div className="mt-3 text-xs text-blue-600 font-semibold">
                      🎉 Ready for document creation! (No useQuery, no crashes!)
                    </div>
                  </>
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