import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BusinessDocumentModal({ isOpen, onClose }: BusinessDocumentModalProps) {
  const [currentTab, setCurrentTab] = useState("ai");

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
              Step 1: Testing Tabs component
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
                  AI tab content placeholder - no complex logic yet
                </p>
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