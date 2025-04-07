import * as htmlPdf from 'html-pdf';
import { BusinessDocument } from '@shared/schema';
import path from 'path';
import fs from 'fs';

// Ensure uploads directory exists
const uploadsDir = path.join(process.cwd(), 'uploads');
const docsDir = path.join(uploadsDir, 'business-documents');

// Create directories if they don't exist
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}
if (!fs.existsSync(docsDir)) {
  fs.mkdirSync(docsDir);
}

interface PdfOptions {
  format?: 'A4' | 'Letter';
  orientation?: 'portrait' | 'landscape';
}

/**
 * Generate a PDF document from a business document
 */
export async function generateDocumentPdf(document: BusinessDocument, options: PdfOptions = {}): Promise<string> {
  const { documentId, title, content, type, version, isoStandard, companyId } = document;
  
  // Generate unique filename based on document properties
  const timestamp = Date.now();
  const filename = `${documentId}-v${version.replace('.', '_')}-${timestamp}.pdf`;
  const outputPath = path.join(docsDir, filename);
  
  // Format date for footer
  const currentDate = new Date().toLocaleDateString();
  
  // Base CSS styles
  const css = `
    body {
      font-family: Arial, sans-serif;
      margin: 0;
      padding: 20px;
      color: #333;
    }
    .document-header {
      text-align: center;
      margin-bottom: 30px;
      padding-bottom: 10px;
      border-bottom: 1px solid #ccc;
    }
    .document-title {
      font-size: 24px;
      font-weight: bold;
      margin-bottom: 5px;
    }
    .document-meta {
      font-size: 12px;
      color: #666;
      margin-bottom: 5px;
    }
    .document-content {
      font-size: 12px;
      line-height: 1.5;
      text-align: justify;
    }
    .document-footer {
      margin-top: 30px;
      padding-top: 10px;
      border-top: 1px solid #ccc;
      font-size: 10px;
      color: #666;
      text-align: center;
    }
    .page-number:before {
      content: counter(page);
    }
  `;
  
  // HTML template
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${title}</title>
        <style>${css}</style>
      </head>
      <body>
        <div class="document-header">
          <div class="document-title">${title}</div>
          <div class="document-meta">
            Document ID: ${documentId} | Version: ${version} | Type: ${type}
            ${isoStandard && isoStandard !== 'None' ? `| ISO Standard: ${isoStandard}` : ''}
          </div>
        </div>
        <div class="document-content">
          ${content}
        </div>
        <div class="document-footer">
          Document generated on ${currentDate} | ${documentId} | Version ${version}
        </div>
      </body>
    </html>
  `;
  
  // PDF generation options
  const pdfOptions: htmlPdf.CreateOptions = {
    format: options.format || 'A4',
    orientation: options.orientation || 'portrait',
    border: {
      top: '20mm',
      right: '20mm',
      bottom: '20mm',
      left: '20mm'
    },
    footer: {
      height: '10mm',
      contents: {
        default: '<div style="text-align: center; font-size: 10px;">Page {{page}} of {{pages}}</div>'
      }
    }
  };
  
  // Generate PDF
  return new Promise((resolve, reject) => {
    htmlPdf.create(html, pdfOptions).toFile(outputPath, (err, result) => {
      if (err) {
        reject(err);
      } else {
        resolve(outputPath);
      }
    });
  });
}

/**
 * Archive an existing PDF document
 */
export function archiveDocument(filePath: string): Promise<boolean> {
  const archiveDir = path.join(docsDir, 'archive');
  
  // Create archive directory if it doesn't exist
  if (!fs.existsSync(archiveDir)) {
    fs.mkdirSync(archiveDir);
  }
  
  const filename = path.basename(filePath);
  const archivePath = path.join(archiveDir, filename);
  
  return new Promise((resolve, reject) => {
    fs.copyFile(filePath, archivePath, (err) => {
      if (err) {
        reject(err);
        return;
      }
      
      // Optionally, we can delete the original file after archiving
      // fs.unlink(filePath, (unlinkErr) => {
      //   if (unlinkErr) {
      //     reject(unlinkErr);
      //     return;
      //   }
      //   resolve(true);
      // });
      
      resolve(true);
    });
  });
}