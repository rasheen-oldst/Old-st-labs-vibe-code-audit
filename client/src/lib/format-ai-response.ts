/**
 * Format the AI response text by converting it to HTML with proper formatting
 * @param text The raw text from the AI response
 * @returns Formatted HTML string
 */
export function formatAIResponse(text: string): string {
  if (!text) return '';
  
  // Step 1: Replace numbered headers (e.g., "1. **Title**:" or "1. Title:")
  let formattedText = text.replace(
    /(\d+)\.\s+(?:\*\*([^*]+)\*\*:|([^:]+):)/g, 
    (_, number, title1, title2) => {
      const title = title1 || title2;
      return `<h2 class="text-lg font-semibold mt-4 mb-2">${number}. ${title}</h2>`;
    }
  );

  // Step 2: Replace bold text (**text**)
  formattedText = formattedText.replace(
    /\*\*([^*]+)\*\*/g,
    (_, content) => `<strong>${content}</strong>`
  );
  
  // Step 3: Handle numbered lists
  formattedText = formattedText.replace(
    /(\d+)\.\s+([^\n]+)/g,
    (match, number, content) => {
      // Skip if this was already converted to a header
      if (match.includes('<h2')) return match;
      return `<div class="ml-4 mb-1"><span class="font-medium mr-2">${number}.</span> ${content}</div>`;
    }
  );
  
  // Step 4: Handle bullet points
  formattedText = formattedText.replace(
    /[-•*]\s+([^\n]+)/g,
    (_, content) => `<div class="ml-4 mb-1">• ${content}</div>`
  );
  
  // Step 5: Add paragraphs for text blocks
  const paragraphs = formattedText.split('\n\n');
  formattedText = paragraphs
    .map(paragraph => {
      // Skip adding <p> tags if the paragraph already has HTML tags
      if (
        paragraph.trim().startsWith('<h') || 
        paragraph.trim().startsWith('<div') ||
        paragraph.trim().startsWith('<ul') ||
        paragraph.trim().startsWith('<ol')
      ) {
        return paragraph;
      }
      return `<p class="mb-2">${paragraph}</p>`;
    })
    .join('\n');
  
  // Step 6: Replace single newlines with breaks
  formattedText = formattedText.replace(/\n(?![<\s])/g, '<br />');
  
  return formattedText;
}