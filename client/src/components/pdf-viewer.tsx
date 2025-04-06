import { useState, useEffect } from 'react';
import { Loader2, FileText, Download, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PDFViewerProps {
  pdfUrl: string; // Updated to accept a URL instead of raw data
  width?: string | number;
  height?: string | number;
  fileName?: string;
}

export function PDFViewer({ pdfUrl, width = '100%', height = '70vh', fileName = 'certificate.pdf' }: PDFViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Set up a loading state with useEffect
  useEffect(() => {
    setLoading(true);
    setError(null);
    
    // Check if the URL is valid
    if (!pdfUrl) {
      setError('No document URL provided');
      setLoading(false);
      return;
    }
    
    // Simulate loading for better UX
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [pdfUrl]);

  const handleDownload = () => {
    // Open the PDF in a new tab for viewing or downloading
    window.open(pdfUrl, '_blank');
  };
  
  const getFileNameFromUrl = () => {
    if (fileName) return fileName;
    
    // Try to extract a filename from the URL
    try {
      const url = new URL(pdfUrl);
      const pathSegments = url.pathname.split('/');
      const lastSegment = pathSegments[pathSegments.length - 1];
      return lastSegment || 'certificate.pdf';
    } catch (e) {
      return 'certificate.pdf';
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center w-full bg-neutral-50 rounded-md p-6" style={{ width, height: 'auto', minHeight: '200px' }}>
        <FileText className="h-12 w-12 text-neutral-300 mb-3" />
        <h3 className="text-lg font-medium mb-2">Document Unavailable</h3>
        <p className="text-center text-neutral-500">
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center w-full" style={{ width, height }}>
      {loading ? (
        <div className="flex items-center justify-center h-full w-full">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <span className="ml-2">Preparing document...</span>
        </div>
      ) : (
        <div className="w-full flex flex-col items-center justify-center p-4 min-h-[40vh] bg-neutral-50 rounded-lg">
          <FileText className="h-16 w-16 text-primary mb-4" />
          <h3 className="text-lg font-medium mb-2">PDF Document</h3>
          <p className="text-center text-neutral-500 mb-4">
            {getFileNameFromUrl()}
          </p>
          <div className="flex gap-3 mt-4">
            <Button
              onClick={handleDownload}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Download
            </Button>
            <Button
              variant="outline"
              onClick={() => window.open(pdfUrl, '_blank')}
              className="flex items-center gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              Open in Browser
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}