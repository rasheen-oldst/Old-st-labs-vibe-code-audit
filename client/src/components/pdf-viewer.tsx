import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { Loader2 } from 'lucide-react';

// Set worker path for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface PDFViewerProps {
  pdfData: string;
  width?: string | number;
  height?: string | number;
}

export function PDFViewer({ pdfData, width = '100%', height = '70vh' }: PDFViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pdfDocument, setPdfDocument] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [scale, setScale] = useState(1.5);

  // Load the PDF document
  useEffect(() => {
    async function loadPDF() {
      try {
        setLoading(true);
        setError(null);
        
        // Clean the pdf data string if needed
        const cleanedData = pdfData.trim();
        
        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument(cleanedData);
        const pdf = await loadingTask.promise;
        
        setPdfDocument(pdf);
        setTotalPages(pdf.numPages);
        setLoading(false);
      } catch (err) {
        console.error('Error loading PDF:', err);
        setLoading(false);
        setError('Failed to load the PDF document. Please try downloading it instead.');
      }
    }
    
    if (pdfData) {
      loadPDF();
    }
    
    return () => {
      if (pdfDocument) {
        pdfDocument.destroy();
      }
    };
  }, [pdfData]);

  // Render the current page when it changes
  useEffect(() => {
    async function renderPage() {
      if (!pdfDocument || !canvasRef.current) return;
      
      try {
        const page = await pdfDocument.getPage(currentPage);
        const viewport = page.getViewport({ scale });
        
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (!context) return;
        
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        const renderContext = {
          canvasContext: context,
          viewport: viewport,
        };
        
        await page.render(renderContext).promise;
      } catch (err) {
        console.error('Error rendering PDF page:', err);
        setError('Failed to render the PDF page.');
      }
    }
    
    if (!loading && pdfDocument) {
      renderPage();
    }
  }, [pdfDocument, currentPage, loading, scale]);

  // Handle page navigation
  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  // Handle zoom
  const zoomIn = () => {
    setScale(prevScale => Math.min(prevScale + 0.2, 3));
  };

  const zoomOut = () => {
    setScale(prevScale => Math.max(prevScale - 0.2, 0.6));
  };

  return (
    <div className="flex flex-col items-center w-full" style={{ width, height }}>
      {loading ? (
        <div className="flex items-center justify-center h-full w-full">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <span className="ml-2">Loading PDF...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-full text-center p-4">
          <p className="text-red-500 mb-2">{error}</p>
          <p>Please use the download button to view the document instead.</p>
        </div>
      ) : (
        <>
          <div className="overflow-auto border rounded-md bg-white p-4 w-full flex-1">
            <div className="flex justify-center">
              <canvas ref={canvasRef} className="shadow-md" />
            </div>
          </div>
          
          {totalPages > 0 && (
            <div className="flex items-center justify-between w-full mt-4 px-2">
              <div className="flex items-center space-x-2">
                <button
                  onClick={zoomOut}
                  className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm"
                  disabled={scale <= 0.6}
                >
                  Zoom -
                </button>
                <span className="text-sm">{Math.round(scale * 100)}%</span>
                <button
                  onClick={zoomIn}
                  className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm"
                  disabled={scale >= 3}
                >
                  Zoom +
                </button>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={goToPreviousPage}
                  className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm"
                  disabled={currentPage <= 1}
                >
                  Previous
                </button>
                <span className="text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={goToNextPage}
                  className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm"
                  disabled={currentPage >= totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}