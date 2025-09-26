import { createContext, useContext, useState, ReactNode } from 'react';

interface BusinessDocumentModalState {
  isOpen: boolean;
  isGenerating: boolean;
  isEditing: boolean;
  hasGeneratedContent: boolean;
  content: string;
  formData: {
    documentType: string;
    topic: string;
    standards: string;
    title: string;
    creatorName: string;
    companyName: string;
    currentDate: string;
    reviewDate: string;
  } | null;
}

interface ModalContextType {
  businessDocModal: BusinessDocumentModalState;
  openBusinessDocModal: () => void;
  closeBusinessDocModal: () => void;
  setBusinessDocModalGenerating: (generating: boolean) => void;
  setBusinessDocModalEditing: (editing: boolean) => void;
  setBusinessDocModalContent: (content: string, hasContent: boolean) => void;
  setBusinessDocModalFormData: (formData: BusinessDocumentModalState['formData']) => void;
  resetBusinessDocModal: () => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

const initialBusinessDocModalState: BusinessDocumentModalState = {
  isOpen: false,
  isGenerating: false,
  isEditing: false,
  hasGeneratedContent: false,
  content: '',
  formData: null,
};

export function ModalProvider({ children }: { children: ReactNode }) {
  const [businessDocModal, setBusinessDocModal] = useState<BusinessDocumentModalState>(initialBusinessDocModalState);

  const openBusinessDocModal = () => {
    setBusinessDocModal(prev => ({ ...prev, isOpen: true }));
  };

  const closeBusinessDocModal = () => {
    setBusinessDocModal(prev => ({ ...prev, isOpen: false }));
  };

  const setBusinessDocModalGenerating = (generating: boolean) => {
    setBusinessDocModal(prev => ({ ...prev, isGenerating: generating }));
  };

  const setBusinessDocModalEditing = (editing: boolean) => {
    setBusinessDocModal(prev => ({ ...prev, isEditing: editing }));
  };

  const setBusinessDocModalContent = (content: string, hasContent: boolean) => {
    setBusinessDocModal(prev => ({ 
      ...prev, 
      content, 
      hasGeneratedContent: hasContent 
    }));
  };

  const setBusinessDocModalFormData = (formData: BusinessDocumentModalState['formData']) => {
    setBusinessDocModal(prev => ({ ...prev, formData }));
  };

  const resetBusinessDocModal = () => {
    setBusinessDocModal(initialBusinessDocModalState);
  };

  return (
    <ModalContext.Provider value={{
      businessDocModal,
      openBusinessDocModal,
      closeBusinessDocModal,
      setBusinessDocModalGenerating,
      setBusinessDocModalEditing,
      setBusinessDocModalContent,
      setBusinessDocModalFormData,
      resetBusinessDocModal,
    }}>
      {children}
    </ModalContext.Provider>
  );
}

export function useModal() {
  const context = useContext(ModalContext);
  if (context === undefined) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
}