import { useState, useEffect } from "react";

interface BusinessDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function BusinessDocumentModal({ isOpen, onClose }: BusinessDocumentModalProps) {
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
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4">
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-lg font-semibold">Create Document</h2>
            <p className="text-sm text-gray-600 mt-1">
              SIMPLIFIED VERSION - Testing what causes the crash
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
          <p>This is a simplified test of the BusinessDocumentModal component.</p>
          <p>If this stays open, we can gradually add components back to find the issue.</p>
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