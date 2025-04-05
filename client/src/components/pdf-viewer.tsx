import { useState, useEffect } from 'react';
import { Loader2, FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PDFViewerProps {
  pdfData: string;
  width?: string | number;
  height?: string | number;
}

export function PDFViewer({ pdfData, width = '100%', height = '70vh' }: PDFViewerProps) {
  // Instead of trying to render the PDF directly, which has browser compatibility issues,
  // we'll use a simple UI with a download button for better compatibility
  const [loading, setLoading] = useState(true);

  // Set up a simple loading state with useEffect
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  const handleDownload = () => {
    // Create a temporary anchor and trigger a download
    const link = document.createElement('a');
    link.href = pdfData;
    link.download = 'certificate.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col items-center w-full" style={{ width, height }}>
      {loading ? (
        <div className="flex items-center justify-center h-full w-full">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <span className="ml-2">Preparing document...</span>
        </div>
      ) : (
        <div className="w-full flex flex-col items-center justify-center p-4 min-h-[40vh]">
          <FileText className="h-16 w-16 text-primary mb-4" />
          <h3 className="text-lg font-medium mb-2">PDF Document</h3>
          <p className="text-center text-neutral-500 mb-4">
            Due to browser security restrictions, PDFs cannot be displayed directly in the viewer.
          </p>
          <p className="text-center text-neutral-600 mb-6">
            Click the download button below to view the certificate.
          </p>
          <Button
            onClick={handleDownload}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Download Certificate
          </Button>
        </div>
      )}
    </div>
  );
}