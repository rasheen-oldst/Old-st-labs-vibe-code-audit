import OpenAI from "openai";
import fs from "fs";
import path from "path";
import { storage } from "./storage";
import { InsertContractAnalysis, Contract } from "@shared/schema";

// Check if the API key is available
if (!process.env.XAI_API_KEY) {
  console.error("XAI_API_KEY environment variable is not set");
}

// Initialize the OpenAI client with xAI's API
const openai = new OpenAI({ 
  baseURL: "https://api.x.ai/v1", 
  apiKey: process.env.XAI_API_KEY 
});

// Default model to use
const DEFAULT_MODEL = "grok-2-1212"; // Large context window, text-only model

/**
 * Analyze a contract document for legal issues and risks
 */
export async function analyzeContract(
  contractId: number,
  userId: number
): Promise<InsertContractAnalysis | null> {
  try {
    // Validate the API key is available
    if (!process.env.XAI_API_KEY) {
      console.error("XAI_API_KEY environment variable is not set");
      throw new Error("API key missing");
    }

    // Get the contract from storage
    const contract = await storage.getContract(contractId);
    if (!contract) {
      throw new Error("Contract not found");
    }

    // Ensure the contract has a file
    if (!contract.contractFile) {
      throw new Error("Contract file not found");
    }

    // Get the file path
    const filePath = contract.contractFile;
    if (!fs.existsSync(filePath)) {
      throw new Error("Contract file does not exist on disk");
    }

    // For PDF files, we need a different approach since we can't directly read them as text
    // For now, we'll use a placeholder text to demonstrate the functionality
    // In a production environment, you would use a PDF parsing library
    let contractContent = "";
    
    if (filePath.toLowerCase().endsWith('.pdf')) {
      // Placeholder for PDF content
      contractContent = `This is a contract document for ${contract.name} with ${contract.counterpartyName}. 
      Contract type: ${contract.type}. 
      Start date: ${contract.startDate}. 
      Expiry date: ${contract.expiryDate}.
      Notes: ${contract.notes || "No additional notes provided."}`;
    } else {
      // For text files, read directly
      contractContent = fs.readFileSync(filePath, 'utf8');
    }
    
    if (!contractContent || contractContent.trim().length === 0) {
      throw new Error("Contract file is empty or cannot be read");
    }

    // Prepare for analysis
    const analysisResult = await performContractAnalysis(
      contractContent, 
      contract, 
      userId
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
  userId: number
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
    const systemPrompt = `You are a legal contract AI analyzer. Your task is to analyze the provided contract and identify key legal issues, risks, and provide recommendations. 
    
    For this analysis, consider the jurisdiction: ${jurisdiction}.
    
    Please analyze the contract for:
    1. Key legal clauses and their implications
    2. Potential risks and liabilities
    3. Missing or problematic clauses
    4. Payment and financial obligations
    5. Termination conditions
    6. Any unusual or concerning terms
    
    Format your response with these sections:
    - Summary: A brief overview of the contract
    - Risk Score: A number from 1-10 (1 being lowest risk, 10 being highest)
    - Key Issues: A bullet list of the main legal concerns
    - Recommendations: Specific advice to address the issues
    
    Important: This is an AI analysis and should not replace professional legal advice. The analysis is based on pattern recognition and general legal principles, not specific legal expertise in ${jurisdiction} jurisdiction.`;

    // Call the xAI API
    const completion = await openai.chat.completions.create({
      model: DEFAULT_MODEL,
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
    const riskScore = extractRiskScore(response);
    const keyIssues = extractKeyIssues(response);
    const recommendations = extractRecommendations(response);

    // Prepare the analysis object
    const analysisData: InsertContractAnalysis = {
      contractId: contract.id,
      companyId: contract.companyId,
      analysis: response,
      riskScore: riskScore,
      keyIssues: keyIssues,
      recommendations: recommendations,
      jurisdiction: jurisdiction,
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
 * Extract risk score from the analysis text
 */
function extractRiskScore(analysisText: string): number | null {
  try {
    // Look for risk score patterns like "Risk Score: 7/10" or "Risk Score: 7" 
    const riskScoreRegex = /risk\s*score:?\s*([0-9]{1,2})(?:\/10)?/i;
    const match = analysisText.match(riskScoreRegex);
    
    if (match && match[1]) {
      const score = parseInt(match[1], 10);
      // Validate the score is between 1-10
      if (score >= 1 && score <= 10) {
        return score;
      }
    }
    
    return null;
  } catch (error) {
    console.error("Error extracting risk score:", error);
    return null;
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