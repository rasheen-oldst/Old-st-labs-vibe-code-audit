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

interface ContractPdfOptions extends PdfOptions {
  contractName?: string;
  contractType?: string;
}

interface ContractDocxOptions {
  contractName?: string;
  contractType?: string;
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
 * Generate a PDF document from contract text content
 */
export async function generateContractPdf(
  contractContent: string, 
  contractName: string,
  options: ContractPdfOptions = {}
): Promise<string> {
  
  // Generate unique filename
  const timestamp = Date.now();
  const sanitizedName = contractName.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${sanitizedName}-rewritten-${timestamp}.pdf`;
  const outputPath = path.join(docsDir, filename);
  
  // Format date for footer
  const currentDate = new Date().toLocaleDateString();
  
  // Base CSS styles for contract documents
  const css = `
    body {
      font-family: 'Times New Roman', serif;
      margin: 0;
      padding: 20px;
      color: #000;
      font-size: 12px;
      line-height: 1.4;
    }
    .contract-header {
      text-align: center;
      margin-bottom: 30px;
      padding-bottom: 15px;
      border-bottom: 2px solid #000;
    }
    .contract-title {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 10px;
      text-transform: uppercase;
    }
    .contract-subtitle {
      font-size: 14px;
      color: #333;
      margin-bottom: 5px;
    }
    .contract-content {
      text-align: justify;
      line-height: 1.6;
    }
    .contract-content p {
      margin-bottom: 12px;
    }
    .contract-content h1, .contract-content h2, .contract-content h3 {
      margin-top: 20px;
      margin-bottom: 10px;
      color: #000;
    }
    .contract-content h1 {
      font-size: 16px;
      font-weight: bold;
      text-transform: uppercase;
    }
    .contract-content h2 {
      font-size: 14px;
      font-weight: bold;
    }
    .contract-content h3 {
      font-size: 12px;
      font-weight: bold;
    }
    .contract-footer {
      margin-top: 40px;
      padding-top: 15px;
      border-top: 1px solid #ccc;
      font-size: 10px;
      color: #666;
      text-align: center;
    }
    .signature-section {
      margin-top: 50px;
      border-top: 1px solid #000;
      padding-top: 20px;
    }
    .signature-line {
      margin-top: 30px;
      border-bottom: 1px solid #000;
      width: 200px;
      height: 20px;
      display: inline-block;
    }
  `;
  
  // Sanitize contract content to prevent HTML injection and SSRF attacks
  const sanitizeHTML = (content: string): string => {
    // Escape HTML characters and convert newlines to proper HTML
    return content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br>');
  };

  // Prepare contract content with safe HTML formatting
  const formattedContent = sanitizeHTML(contractContent);
  
  // HTML template for contract
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${contractName}</title>
        <style>${css}</style>
      </head>
      <body>
        <div class="contract-header">
          <div class="contract-title">${contractName}</div>
          <div class="contract-subtitle">Rewritten Contract Document</div>
          <div class="contract-subtitle">Generated on ${currentDate}</div>
        </div>
        <div class="contract-content">
          ${formattedContent}
        </div>
        <div class="contract-footer">
          This document was generated automatically from rewritten contract content.<br>
          Please review carefully before execution.
        </div>
      </body>
    </html>
  `;
  
  // PDF generation options
  const pdfOptions: htmlPdf.CreateOptions = {
    format: options.format || 'A4',
    orientation: options.orientation || 'portrait',
    border: {
      top: '25mm',
      right: '20mm',
      bottom: '25mm',
      left: '20mm'
    },
    footer: {
      height: '15mm',
      contents: {
        default: '<div style="text-align: center; font-size: 10px; color: #666;">Page {{page}} of {{pages}}</div>'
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
 * Generate a Word document from contract text content
 */
export async function generateContractDocx(
  contractContent: string, 
  contractName: string,
  options: ContractDocxOptions = {}
): Promise<string> {
  
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = await import('docx');
  
  // Generate unique filename
  const timestamp = Date.now();
  const sanitizedName = contractName.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${sanitizedName}-rewritten-${timestamp}.docx`;
  const outputPath = path.join(docsDir, filename);
  
  // Format date for footer
  const currentDate = new Date().toLocaleDateString();
  
  // Split contract content into paragraphs
  const paragraphs = contractContent.split('\n\n');
  
  // Create document with professional formatting
  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        // Title section
        new Paragraph({
          children: [
            new TextRun({
              text: contractName.toUpperCase(),
              bold: true,
              size: 32,
            }),
          ],
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: {
            after: 600,
          },
        }),
        
        new Paragraph({
          children: [
            new TextRun({
              text: "REWRITTEN CONTRACT DOCUMENT",
              bold: true,
              size: 24,
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: {
            after: 400,
          },
        }),
        
        new Paragraph({
          children: [
            new TextRun({
              text: `Generated on ${currentDate}`,
              size: 20,
              italics: true,
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: {
            after: 600,
          },
        }),
        
        // Contract content paragraphs
        ...paragraphs.map(paragraph => {
          const trimmed = paragraph.trim();
          if (!trimmed) return new Paragraph({ text: '' });
          
          return new Paragraph({
            children: [
              new TextRun({
                text: trimmed,
                size: 24,
              }),
            ],
            spacing: {
              after: 200,
              line: 360, // 1.5 line spacing
            },
            alignment: AlignmentType.JUSTIFIED,
          });
        }),
        
        // Footer section
        new Paragraph({
          children: [
            new TextRun({
              text: "_______________________________________________",
              size: 20,
            }),
          ],
          spacing: {
            before: 800,
            after: 400,
          },
          alignment: AlignmentType.CENTER,
        }),
        
        new Paragraph({
          children: [
            new TextRun({
              text: "This document was generated automatically from rewritten contract content.",
              size: 18,
              italics: true,
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: {
            after: 200,
          },
        }),
        
        new Paragraph({
          children: [
            new TextRun({
              text: "Please review carefully before execution.",
              size: 18,
              italics: true,
              bold: true,
            }),
          ],
          alignment: AlignmentType.CENTER,
        }),
      ],
    }],
  });
  
  // Generate and save the document
  const buffer = await Packer.toBuffer(doc);
  
  return new Promise((resolve, reject) => {
    fs.writeFile(outputPath, buffer, (err) => {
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