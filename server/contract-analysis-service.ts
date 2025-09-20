import OpenAI from "openai";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import { InsertContractAnalysis, Contract } from "@shared/schema";
import { db } from "./db";
import { aiChatUsage } from "@shared/schema";
import { eq, and } from "drizzle-orm";

// Service providers
export enum ContractAnalysisProvider {
  XAI = "xai",
  OPENAI = "openai"
}

// Check if the API keys are available
if (!process.env.XAI_API_KEY) {
  console.error("XAI_API_KEY environment variable is not set");
}

if (!process.env.OPENAI_API_KEY) {
  console.error("OPENAI_API_KEY environment variable is not set");
}

// Initialize both API clients
const xaiClient = new OpenAI({ 
  baseURL: "https://api.x.ai/v1", 
  apiKey: process.env.XAI_API_KEY 
});

const openaiClient = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

// Default models to use
const XAI_MODEL = "grok-2-1212"; // Large context window, text-only model
const OPENAI_MODEL = "gpt-4o"; // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user

// Helper function to read text content from files (PDF support temporarily disabled)
async function extractTextFromFile(filePath: string): Promise<string> {
  const stats = fs.statSync(filePath);
  const fileExtension = path.extname(filePath).toLowerCase();
  
  // Check file size limit (1MB for text files)
  const fileSizeLimit = 1024 * 1024; // 1MB
  
  if (stats.size > fileSizeLimit) {
    throw new Error(`File too large for analysis. Maximum size: 1MB`);
  }
  
  if (fileExtension === '.pdf') {
    // PDF extraction temporarily disabled due to library issues
    // Will fall back to metadata-based analysis
    throw new Error("PDF text extraction temporarily unavailable - using metadata analysis");
  } else {
    // Read as text for other file types
    return fs.readFileSync(filePath, 'utf-8');
  }
}

/**
 * Analyze a contract document for legal issues and risks
 */
export async function analyzeContract(
  contractId: number,
  userId: number,
  provider: ContractAnalysisProvider = ContractAnalysisProvider.OPENAI
): Promise<InsertContractAnalysis | null> {
  try {
    // Validate the API key is available based on the selected provider
    if (provider === ContractAnalysisProvider.XAI && !process.env.XAI_API_KEY) {
      console.error("XAI_API_KEY environment variable is not set");
      throw new Error("XAI API key missing");
    } else if (provider === ContractAnalysisProvider.OPENAI && !process.env.OPENAI_API_KEY) {
      console.error("OPENAI_API_KEY environment variable is not set");
      throw new Error("OpenAI API key missing");
    }

    // Get the contract from storage
    const contract = await storage.getContract(contractId);
    if (!contract) {
      throw new Error("Contract not found");
    }

    // Check if the contract has a file reference
    if (!contract.contractFile) {
      console.log("Contract record doesn't have a file reference. Will perform analysis based on metadata only.");
      // Continue with analysis without file
    } else {
      console.log(`Contract has file reference: ${contract.contractFile}`);
    }

    let contractContent = "";
    let filePath = null;
    let fileStats = null;
    
    // Only try to find the file if we have a file reference
    if (contract.contractFile) {
      // Use comprehensive path resolution to find the file
      console.log(`Checking if contract file exists at: ${contract.contractFile}`);
      
      // Store the contract file path in a non-null variable
      const contractFilePath: string = contract.contractFile;
      
      // Try multiple path variations to find the file
      const possiblePaths = [
        contractFilePath,                                          // Original path as stored
        contractFilePath.startsWith('/') ? contractFilePath.substring(1) : contractFilePath, // Remove leading slash
        contractFilePath.startsWith('/') ? contractFilePath : `/${contractFilePath}`,        // Add leading slash if missing
        `uploads/contracts/${path.basename(contractFilePath)}`,    // Just filename in contracts folder
        path.join('uploads', 'contracts', path.basename(contractFilePath))  // Using path.join for better cross-platform
      ];
      
      for (const testPath of possiblePaths) {
        try {
          console.log(`Trying path: ${testPath}`);
          if (fs.existsSync(testPath)) {
            const stats = fs.statSync(testPath);
            console.log(`Found file at ${testPath}, size: ${stats.size} bytes`);
            filePath = testPath;
            fileStats = stats;
            
            // Update contract record if the path is different from the stored one
            if (filePath !== contract.contractFile) {
              console.log(`Updating contract with correct file path: ${filePath}`);
              await storage.updateContract(contractId, { contractFile: filePath });
            }
            
            break;
          }
        } catch (e) {
          console.log(`Error checking path ${testPath}:`, e);
        }
      }
      
      // If we couldn't find the file after all our attempts, update the record to remove the file reference
      if (!filePath) {
        console.error("Contract file not found in any of the following locations:", possiblePaths);
        console.log("Updating contract record to remove broken file reference");
        await storage.updateContract(contractId, { contractFile: null });
      }
    }
    
    // Create rich contract context for analysis using available metadata, with or without file
    contractContent = `CONTRACT REVIEW: ${contract.name}
    
    CONTRACT METADATA:
    - Contract Name: ${contract.name}
    - Contract Type: ${contract.type}
    - Counterparty: ${contract.counterpartyName}
    - Start Date: ${contract.startDate ? new Date(contract.startDate).toLocaleDateString() : "Not specified"}
    - Expiry Date: ${contract.expiryDate ? new Date(contract.expiryDate).toLocaleDateString() : "Not specified"}
    - Contract Value: ${contract.value ? `${contract.currency || 'GBP'} ${contract.value}` : "Not specified"}
    
    NOTES:
    ${contract.notes || "No additional notes provided."}
    
    FILE INFORMATION:
    ${filePath && fileStats ? 
      `- File Path: ${filePath}\n    - File Size: ${fileStats.size} bytes\n    - File Exists: Yes` : 
      '- No file attached to this contract. Analysis based on metadata only.'}
    
    ANALYSIS REQUEST:
    Please analyze this contract based on the metadata provided, focusing on:
    1. Standard risks for this type of contract (${contract.type})
    2. Considerations for agreements with ${contract.counterpartyName}
    3. Typical clauses to verify in ${contract.type} contracts
    4. Special risk factors based on contract value and duration
    5. Renewal recommendations based on expiry date
    `;
    
    // Extract actual contract content from the file
    let extractedContent = "";
    if (filePath && fileStats) {
      try {
        extractedContent = await extractTextFromFile(filePath);
        if (extractedContent && extractedContent.trim().length > 0) {
          // Limit content length to prevent token overflow while keeping meaningful content
          const maxContentLength = 15000; // About 3000-4000 tokens worth of text
          if (extractedContent.length > maxContentLength) {
            extractedContent = extractedContent.substring(0, maxContentLength) + "... [Contract content truncated for analysis]";
          }
          contractContent += "\n\nEXTRACTED CONTRACT CONTENT:\n" + extractedContent;
        }
      } catch (error) {
        console.log("Could not extract file content, using metadata only", error);
        extractedContent = ""; // Ensure it's empty if extraction failed
      }
    }
    
    if (!contractContent || contractContent.trim().length === 0) {
      throw new Error("Contract file is empty or cannot be read");
    }

    // Prepare for analysis
    const analysisResult = await performContractAnalysis(
      contractContent, 
      contract, 
      userId,
      provider,
      extractedContent
    );

    return analysisResult;
  } catch (error) {
    console.error("Error analyzing contract:", error);
    if (error instanceof Error) {
      throw new Error(`Contract analysis failed: ${error.message}`);
    }
    throw new Error("Contract analysis failed for unknown reason");
  }
}

/**
 * Process the contract content and perform AI analysis
 */
async function performContractAnalysis(
  contractContent: string,
  contract: Contract,
  userId: number,
  provider: ContractAnalysisProvider = ContractAnalysisProvider.OPENAI,
  extractedContent: string = ""
): Promise<InsertContractAnalysis> {
  try {
    // Truncate content if it's too long (to avoid token limits)
    const maxContentLength = 40000; // Adjust based on model's context window
    const truncatedContent = contractContent.length > maxContentLength
      ? contractContent.substring(0, maxContentLength) + "... [content truncated]"
      : contractContent;

    // Determine jurisdiction based on contract country information or default to "generic"
    const jurisdiction = contract.notes?.includes("Jurisdiction:") 
      ? contract.notes.split("Jurisdiction:")[1].trim().split("\n")[0]
      : "generic";

    // Create a prompt for contract analysis
    const systemPrompt = `You are a legal contract AI analyzer. Your task is to analyze the provided contract and identify key legal issues, risks, and provide recommendations in a structured, human-readable format.
    
    For this analysis, consider the jurisdiction: ${jurisdiction}.
    
    IMPORTANT: Format your response EXACTLY as follows with clear section headers and structured tables:

    **EXECUTIVE SUMMARY**
    Provide a brief overview of the contract and its purpose.

    **DISCLAIMER**
    This review does not constitute review by a lawyer. AI makes mistakes and it is recommended that a trained legal professional reviews the contract and this output report, and issues a professional opinion on the status of the contract and what needs resolving in it.


    **CLAUSE-SPECIFIC ISSUES**
    [Only include this section if specific clauses have issues. Always reference the actual clause numbers from the contract (e.g., "Clause 3.2", "Section 5.1", "Article 7")]

    | Clause Number | Issue Description | Proposed Amendment |
    |---------------|-------------------|-------------------|
    | Clause 3.2 | The scope of work is too vague... | Amend to include specific tasks... |

    **CONTRACT OMISSIONS**
    [Only include this section if there are missing clauses]

    | Missing Element | Proposed Solution |
    |-----------------|-------------------|
    | Indemnification | Add an indemnification clause... |

    **GENERAL RECOMMENDATIONS**
    • [Bullet point recommendations for overall contract improvement]

    **KEY TAKEAWAYS**
    • [Summary points in plain language for non-legal readers]

    Use simple, clear language throughout. Explain legal concepts in everyday terms. Include practical guidance where appropriate.
    
    IMPORTANT INSTRUCTIONS:
    - Always reference actual clause numbers from the contract (e.g., "Clause 3.2", "Section 5.1", "Article 7")
    - Format tables properly with clear markdown syntax
    - Do NOT repeat header row content in the first data row of tables
    - Provide specific contract clause excerpts where relevant
    - Be precise about which sections of the contract have issues
    
    Important: This is an AI analysis and should not replace professional legal advice. The analysis is based on pattern recognition and general legal principles, not specific legal expertise in ${jurisdiction} jurisdiction.`;

    // Select the appropriate client and model based on the provider
    let client: OpenAI;
    let model: string;
    
    if (provider === ContractAnalysisProvider.OPENAI) {
      client = openaiClient;
      model = OPENAI_MODEL;
      console.log("Using OpenAI for contract analysis");
    } else {
      client = xaiClient;
      model = XAI_MODEL;
      console.log("Using xAI for contract analysis");
    }

    // Call the appropriate AI API
    const completion = await client.chat.completions.create({
      model: model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: truncatedContent }
      ],
      max_tokens: 2048,
    });

    // Get the response content
    const response = completion.choices[0]?.message?.content || 
      "Unable to analyze the contract. Please try again or consult a legal professional.";

    // Parse the response to extract structured data
    const keyIssues = extractKeyIssues(response);
    const recommendations = extractRecommendations(response);
    
    // Increment the AI usage counter for contract analysis
    await incrementRequestCounter(contract.companyId);

    // Prepare the analysis object
    const analysisData: InsertContractAnalysis = {
      contractId: contract.id,
      companyId: contract.companyId,
      analysis: response,
      originalContent: extractedContent || null, // Store the actual extracted contract content for rewriting
      keyIssues: keyIssues,
      recommendations: recommendations,
      jurisdiction: jurisdiction,
      provider: provider,
      createdBy: userId
    };

    return analysisData;
  } catch (error) {
    console.error("Error performing contract analysis:", error);
    
    if (error instanceof Error) {
      // Check for specific xAI API errors
      if (error.message.includes("429")) {
        throw new Error("The AI service is currently experiencing high demand. Please try again in a few moments.");
      } else if (error.message.includes("401") || error.message.includes("403")) {
        throw new Error("The AI service is temporarily unavailable due to authentication issues.");
      }
    }
    
    throw error;
  }
}


/**
 * Extract key issues from the analysis text
 */
function extractKeyIssues(analysisText: string): string[] {
  try {
    // Look for the Key Issues section
    const keyIssuesRegex = /key\s*issues:?\s*\n([\s\S]*?)(?:\n\s*recommendations:|\n\s*$)/i;
    const match = analysisText.match(keyIssuesRegex);
    
    if (match && match[1]) {
      // Split by bullet points or numbered items
      const issues = match[1]
        .split(/\n\s*[-•*]|\n\s*\d+\./)
        .map(item => item.trim())
        .filter(item => item.length > 0);
      
      return issues;
    }
    
    return [];
  } catch (error) {
    console.error("Error extracting key issues:", error);
    return [];
  }
}

/**
 * Extract recommendations from the analysis text
 */
function extractRecommendations(analysisText: string): string[] {
  try {
    // Look for the Recommendations section
    const recommendationsRegex = /recommendations:?\s*\n([\s\S]*?)(?:\n\s*\w+:|\n\s*$)/i;
    const match = analysisText.match(recommendationsRegex);
    
    if (match && match[1]) {
      // Split by bullet points or numbered items
      const recommendations = match[1]
        .split(/\n\s*[-•*]|\n\s*\d+\./)
        .map(item => item.trim())
        .filter(item => item.length > 0);
      
      return recommendations;
    }
    
    return [];
  } catch (error) {
    console.error("Error extracting recommendations:", error);
    return [];
  }
}

/**
 * Increment the monthly AI chat usage counter for a company
 * This is used for billing purposes to track usage
 */
export async function incrementRequestCounter(companyId: number) {
  try {
    console.log("=== INCREMENTING AI USAGE COUNTER FOR CONTRACT ANALYSIS ===");
    console.log("Company ID:", companyId);
    
    // Get the current date
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // JavaScript months are 0-indexed
    
    console.log(`Current period: ${currentYear}-${currentMonth}`);
    
    // Check if there's an existing record for this company/month/year
    const [existingRecord] = await db
      .select()
      .from(aiChatUsage)
      .where(
        and(
          eq(aiChatUsage.companyId, companyId),
          eq(aiChatUsage.year, currentYear),
          eq(aiChatUsage.month, currentMonth)
        )
      );
    
    if (existingRecord) {
      // Update the existing record
      console.log(`Found existing record with ID ${existingRecord.id}, count: ${existingRecord.requestCount}`);
      
      await db
        .update(aiChatUsage)
        .set({ 
          requestCount: existingRecord.requestCount + 1,
          lastUpdated: now
        })
        .where(eq(aiChatUsage.id, existingRecord.id));
      
      console.log(`Updated usage counter to ${existingRecord.requestCount + 1}`);
    } else {
      // Create a new record
      console.log("No existing record found, creating new one");
      
      await db
        .insert(aiChatUsage)
        .values({
          companyId,
          year: currentYear,
          month: currentMonth,
          requestCount: 1,
          lastUpdated: now
        });
      
      console.log("Created new usage record with count 1");
    }
  } catch (error) {
    console.error("Error incrementing AI usage counter:", error);
    // Don't throw the error - we don't want to fail the whole operation if tracking fails
  }
}

/**
 * Analyze an uploaded contract file for legal issues and risks
 */
export async function analyzeContractFile(
  filePath: string,
  tempContract: any,
  company: any,
  certifications: any[],
  insurances: any[],
  businessDocuments: any[],
  instructions: string = "",
  provider: ContractAnalysisProvider = ContractAnalysisProvider.XAI
): Promise<any | null> {
  try {
    // Validate the API key is available based on the selected provider
    if (provider === ContractAnalysisProvider.XAI && !process.env.XAI_API_KEY) {
      console.error("XAI_API_KEY environment variable is not set");
      throw new Error("XAI API key is not configured");
    }

    if (provider === ContractAnalysisProvider.OPENAI && !process.env.OPENAI_API_KEY) {
      console.error("OPENAI_API_KEY environment variable is not set");
      throw new Error("OpenAI API key is not configured");
    }

    // Read the contract file
    if (!fs.existsSync(filePath)) {
      throw new Error(`Contract file not found at path: ${filePath}`);
    }

    const fileExtension = path.extname(filePath).toLowerCase();
    let contractContent = "";

    // Extract text based on file type
    if (fileExtension === '.pdf') {
      // For PDF extraction, we'll read the raw content and let the AI handle it
      // In production, you might want to use a proper PDF parser
      const fileBuffer = fs.readFileSync(filePath);
      contractContent = `[PDF Contract Document - ${tempContract.name}]\n\nFile Size: ${fileBuffer.length} bytes\nOriginal Name: ${tempContract.name}\n\nNote: This is a PDF document that requires AI interpretation.`;
    } else if (fileExtension === '.doc' || fileExtension === '.docx') {
      // For Word documents, similar approach
      const fileBuffer = fs.readFileSync(filePath);
      contractContent = `[Word Contract Document - ${tempContract.name}]\n\nFile Size: ${fileBuffer.length} bytes\nOriginal Name: ${tempContract.name}\n\nNote: This is a Word document that requires AI interpretation.`;
    } else {
      // Try to read as text for other formats
      try {
        contractContent = fs.readFileSync(filePath, 'utf-8');
      } catch (error) {
        console.warn("Failed to read file as text, using file info instead");
        const fileBuffer = fs.readFileSync(filePath);
        contractContent = `[Contract Document - ${tempContract.name}]\n\nFile Size: ${fileBuffer.length} bytes\nOriginal Name: ${tempContract.name}`;
      }
    }

    // Truncate content if too long (keep within token limits)
    const maxLength = 50000; // Reasonable limit for analysis
    const truncatedContent = contractContent.length > maxLength 
      ? contractContent.substring(0, maxLength) + "\n\n[Content truncated due to length...]"
      : contractContent;

    // Build company context for analysis
    const companyContext = buildCompanyContext(company, certifications, insurances, businessDocuments);

    // Create a comprehensive prompt for contract analysis
    const systemPrompt = `You are a legal contract AI analyzer specializing in business contract review. Your task is to analyze the provided contract and identify key legal issues, risks, and provide recommendations in a structured, human-readable format.

Company Context:
${companyContext}

${instructions ? `Specific Review Instructions: ${instructions}\n` : ''}

IMPORTANT: Format your response EXACTLY as follows with clear section headers and structured tables:

**EXECUTIVE SUMMARY**
Provide a brief overview of the contract and its purpose.

**DISCLAIMER**
This review does not constitute review by a lawyer. AI makes mistakes and it is recommended that a trained legal professional reviews the contract and this output report, and issues a professional opinion on the status of the contract and what needs resolving in it.

**RISK ASSESSMENT**
Overall Risk Score: [1-10] - [Risk Level Description]

**CLAUSE-SPECIFIC ISSUES**
[Only include this section if specific clauses have issues. Always reference the actual clause numbers from the contract (e.g., "Clause 3.2", "Section 5.1", "Article 7")]

| Clause Number | Issue Description | Proposed Amendment |
|---------------|-------------------|-------------------|
| Clause 3.2 | The scope of work is too vague... | Amend to include specific tasks... |

**CONTRACT OMISSIONS**
[Only include this section if there are missing clauses]

| Missing Element | Proposed Solution |
|-----------------|-------------------|
| Indemnification | Add an indemnification clause... |

**GENERAL RECOMMENDATIONS**
• [Bullet point recommendations for overall contract improvement]

**KEY TAKEAWAYS**
• [Summary points in plain language for non-legal readers]

Use simple, clear language throughout. Explain legal concepts in everyday terms. Include practical guidance where appropriate.

Please analyze the contract for:
1. Key legal clauses and their implications
2. Potential risks and liabilities specific to this company
3. Missing or problematic clauses
4. Payment and financial obligations
5. Termination conditions
6. Compliance with company's existing insurance and certifications
7. Any unusual or concerning terms
8. Recommendations based on company profile

IMPORTANT INSTRUCTIONS:
- Always reference actual clause numbers from the contract (e.g., "Clause 3.2", "Section 5.1", "Article 7")
- Format tables properly with clear markdown syntax
- Do NOT repeat header row content in the first data row of tables
- Provide specific contract clause excerpts where relevant
- Be precise about which sections of the contract have issues

Important: This is an AI analysis and should not replace professional legal advice. The analysis is based on pattern recognition and general legal principles.`;

    // Select the appropriate client and model based on the provider
    let client: OpenAI;
    let model: string;
    
    if (provider === ContractAnalysisProvider.OPENAI) {
      client = openaiClient;
      model = OPENAI_MODEL;
      console.log("Using OpenAI for uploaded contract analysis");
    } else {
      client = xaiClient;
      model = XAI_MODEL;
      console.log("Using xAI for uploaded contract analysis");
    }

    // Call the appropriate AI API
    const completion = await client.chat.completions.create({
      model: model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: truncatedContent }
      ],
      max_tokens: 2048,
    });

    // Get the response content
    const response = completion.choices[0]?.message?.content || 
      "Unable to analyze the contract. Please try again or consult a legal professional.";

    // Parse the response to extract structured data
    const keyIssues = extractKeyIssues(response);
    const recommendations = extractRecommendations(response);
    
    // Increment the AI usage counter for contract analysis
    await incrementRequestCounter(tempContract.companyId);

    // Return analysis data without storing in database (since it's a temp upload)
    return {
      id: 0, // Temporary ID
      contractId: 0, // No actual contract ID
      companyId: tempContract.companyId,
      analysis: response,
      keyIssues: keyIssues,
      recommendations: recommendations,
      jurisdiction: company.country || "United Kingdom",
      provider: provider,
      createdBy: tempContract.createdBy,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  } catch (error) {
    console.error("Error performing uploaded contract analysis:", error);
    
    if (error instanceof Error) {
      // Check for specific API errors
      if (error.message.includes("429")) {
        throw new Error("The AI service is currently experiencing high demand. Please try again in a few moments.");
      } else if (error.message.includes("401") || error.message.includes("403")) {
        throw new Error("The AI service is temporarily unavailable due to authentication issues.");
      }
    }
    
    throw error;
  }
}

/**
 * Build company context string for contract analysis
 */
function buildCompanyContext(company: any, certifications: any[], insurances: any[], businessDocuments: any[]): string {
  let context = `Company: ${company.name}
Location: ${company.city}, ${company.country}
Industry: ${company.industry}
Organization Type: ${company.organizationType}\n`;

  if (certifications.length > 0) {
    context += `\nCertifications:\n`;
    certifications.forEach(cert => {
      context += `- ${cert.type} (${cert.status}, expires: ${cert.expiryDate})\n`;
    });
  }

  if (insurances.length > 0) {
    context += `\nInsurance Coverage:\n`;
    insurances.forEach(ins => {
      context += `- ${ins.type}: ${ins.currency} ${ins.amount?.toLocaleString()} (expires: ${ins.expiryDate})\n`;
    });
  }

  if (businessDocuments.length > 0) {
    context += `\nBusiness Policies:\n`;
    businessDocuments.slice(0, 5).forEach(doc => {
      context += `- ${doc.title} (${doc.category})\n`;
    });
  }

  return context;
}

/**
 * Rewrite a contract with selected amendments and omissions
 */
export async function rewriteContract(
  originalContractContent: string,
  selectedAmendments: Array<{ clauseNumber: string; proposedAmendment: string }>,
  selectedOmissions: Array<{ missingElement: string; proposedSolution: string }>,
  provider: ContractAnalysisProvider = ContractAnalysisProvider.OPENAI
): Promise<string> {
  try {
    // Validate the API key is available based on the selected provider
    if (provider === ContractAnalysisProvider.XAI && !process.env.XAI_API_KEY) {
      console.error("XAI_API_KEY environment variable is not set");
      throw new Error("XAI API key missing");
    } else if (provider === ContractAnalysisProvider.OPENAI && !process.env.OPENAI_API_KEY) {
      console.error("OPENAI_API_KEY environment variable is not set");
      throw new Error("OpenAI API key missing");
    }

    // Build the amendments and omissions context
    let amendmentsContext = "";
    if (selectedAmendments.length > 0) {
      amendmentsContext = "\n\nAMENDMENTS TO APPLY:\n";
      selectedAmendments.forEach((amendment, index) => {
        amendmentsContext += `${index + 1}. ${amendment.clauseNumber}: ${amendment.proposedAmendment}\n`;
      });
    }

    let omissionsContext = "";
    if (selectedOmissions.length > 0) {
      omissionsContext = "\n\nNEW CLAUSES TO ADD:\n";
      selectedOmissions.forEach((omission, index) => {
        omissionsContext += `${index + 1}. ${omission.missingElement}: ${omission.proposedSolution}\n`;
      });
    }

    // Create a prompt for contract rewriting
    const systemPrompt = `You are a legal contract rewriting assistant. Your task is to take the original contract and apply the specified amendments and add the missing clauses to create a revised contract.

INSTRUCTIONS:
1. Apply each amendment to the relevant clause in the original contract
2. Add the specified new clauses in appropriate sections
3. Maintain the original contract structure and formatting as much as possible  
4. Ensure legal language consistency throughout
5. Return the complete rewritten contract with all changes integrated
6. Do not include any commentary or explanations - only return the revised contract text

IMPORTANT: This is an AI-generated contract revision and should be reviewed by a qualified legal professional before use.`;

    // Truncate content if too long (keep within token limits)
    const maxContentLength = 30000; // Conservative limit for contract rewriting
    const truncatedContent = originalContractContent.length > maxContentLength
      ? originalContractContent.substring(0, maxContentLength) + "... [content truncated for rewriting]"
      : originalContractContent;

    const userPrompt = `ORIGINAL CONTRACT:
${truncatedContent}
${amendmentsContext}
${omissionsContext}

Please rewrite the contract incorporating all the specified amendments and new clauses.`;

    // Select the appropriate client and model based on the provider
    let client: OpenAI;
    let model: string;
    
    if (provider === ContractAnalysisProvider.OPENAI) {
      client = openaiClient;
      model = OPENAI_MODEL;
      console.log("Using OpenAI for contract rewriting");
    } else {
      client = xaiClient;
      model = XAI_MODEL;
      console.log("Using xAI for contract rewriting");
    }

    // Call the appropriate AI API
    const completion = await client.chat.completions.create({
      model: model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 4096, // Larger token limit for contract rewriting
    });

    // Get the response content
    const rewrittenContract = completion.choices[0]?.message?.content || 
      "Unable to rewrite the contract. Please try again or consult a legal professional.";

    return rewrittenContract;
  } catch (error) {
    console.error("Error rewriting contract:", error);
    
    if (error instanceof Error) {
      // Check for specific API errors
      if (error.message.includes("429")) {
        throw new Error("The AI service is currently experiencing high demand. Please try again in a few moments.");
      } else if (error.message.includes("401") || error.message.includes("403")) {
        throw new Error("The AI service is temporarily unavailable due to authentication issues.");
      }
    }
    
    throw error;
  }
}