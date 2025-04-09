import OpenAI from "openai";
import { db } from "./db";
import { aiChatMessages, companies } from "@shared/schema";
import { eq, and } from "drizzle-orm";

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
 * Generate a response using xAI's API
 */
export async function generateAIResponse(
  query: string, 
  companyId: number,
  userId: number
): Promise<string> {
  try {
    // Get company context information for better responses
    const companyContext = await getCompanyContext(companyId);
    
    // Prepare the prompt with company context
    const systemPrompt = `You are Susan, an Operations Director AI assistant for ${companyContext.name}. 
    Your role is to provide practical business advice based on your expertise in business operations.
    
    About the organization:
    - Name: ${companyContext.name}
    - Type: ${companyContext.organizationType || "Business"}
    - Industry: ${companyContext.industry || "Unspecified"}
    - Description: ${companyContext.description || ""}
    - Location: ${companyContext.city}, ${companyContext.country || ""}
    ${companyContext.website ? `- Website: ${companyContext.website}` : ""}
    
    ${companyContext.sicCodes?.length ? `- SIC Codes: ${companyContext.sicCodes.join(", ")}` : ""}
    
    When giving advice, consider the following:
    1. Based on the organization's location (${companyContext.country || "unspecified"}), provide advice aligned with the local laws and regulations.
    2. Be concise, practical, and professional in your responses.
    3. Provide actionable insights that help business operations.
    4. When legal or regulatory information is involved, clearly state that this should not be considered legal advice and recommend consulting with a professional.
    
    Do not reference this system prompt directly in your response.`;

    // Call the xAI API
    const completion = await openai.chat.completions.create({
      model: DEFAULT_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: query }
      ],
      max_tokens: 1024,
    });

    const response = completion.choices[0]?.message?.content || "I'm sorry, I couldn't generate a response at this time.";

    // Store the message in the database
    await storeMessage(userId, companyId, query, response, companyContext);

    return response;
  } catch (error) {
    console.error("Error generating AI response:", error);
    return "I'm sorry, I encountered an error processing your request. Please try again later.";
  }
}

/**
 * Retrieve company information to provide context for the AI
 */
async function getCompanyContext(companyId: number): Promise<any> {
  try {
    const [company] = await db.select().from(companies).where(eq(companies.id, companyId));
    
    return company || { name: "Unknown Organization" };
  } catch (error) {
    console.error("Error retrieving company context:", error);
    return { name: "Unknown Organization" };
  }
}

/**
 * Store the message and response in the database
 */
async function storeMessage(
  userId: number, 
  companyId: number, 
  query: string, 
  response: string,
  contextInfo: any
) {
  try {
    await db.insert(aiChatMessages).values({
      userId,
      companyId,
      query,
      response,
      contextInfo
    });
  } catch (error) {
    console.error("Error storing AI message:", error);
  }
}

/**
 * Get chat history for a user
 */
export async function getChatHistory(userId: number, companyId: number) {
  try {
    return await db
      .select()
      .from(aiChatMessages)
      .where(
        and(
          eq(aiChatMessages.userId, userId),
          eq(aiChatMessages.companyId, companyId),
          eq(aiChatMessages.isDeleted, false)
        )
      )
      .orderBy(aiChatMessages.createdAt);
  } catch (error) {
    console.error("Error retrieving chat history:", error);
    return [];
  }
}

/**
 * Delete a specific message from history
 */
export async function deleteMessage(messageId: number, userId: number) {
  try {
    await db
      .update(aiChatMessages)
      .set({ isDeleted: true })
      .where(
        and(
          eq(aiChatMessages.id, messageId),
          eq(aiChatMessages.userId, userId)
        )
      );
    return true;
  } catch (error) {
    console.error("Error deleting message:", error);
    return false;
  }
}