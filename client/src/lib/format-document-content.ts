/**
 * Format AI-generated document content by converting it to HTML with proper formatting
 * Similar to formatAIResponse but with document-specific formatting rules
 * 
 * @param text The raw text from the AI response
 * @returns Formatted HTML string
 */
export function formatDocumentContent(text: string): string {
  if (!text) return '';
  
  // Check if content is already in markdown format
  const containsMarkdown = 
    text.includes('# ') || 
    text.includes('## ') || 
    text.includes('### ') ||
    text.includes('**');
  
  if (containsMarkdown) {
    // Step 1: Process markdown headings (# Heading)
    let formattedText = text.replace(
      /^(#{1,6})\s+(.+)$/gm, 
      (_, level, title) => {
        const headingLevel = level.length;
        const fontSize = 6 - headingLevel + 0.5; // h1 = 2rem, h2 = 1.5rem, etc.
        return `<h${headingLevel} class="text-${fontSize}xl font-bold mt-6 mb-2">${title}</h${headingLevel}>`;
      }
    );
    
    // Step 2: Replace bold text (**text**)
    formattedText = formattedText.replace(
      /\*\*([^*]+)\*\*/g,
      (_, content) => `<strong>${content}</strong>`
    );
    
    // Step 3: Replace italic text (*text*)
    formattedText = formattedText.replace(
      /([^*]|^)\*([^*]+)\*([^*]|$)/g,
      (match, before, content, after) => `${before}<em>${content}</em>${after}`
    );
    
    // Step 4: Handle numbered lists
    formattedText = formattedText.replace(
      /^(\d+)\.\s+([^\n]+)$/gm,
      (_, number, content) => `<div class="ml-4 mb-1"><span class="font-medium mr-2">${number}.</span> ${content}</div>`
    );
    
    // Step 5: Handle bullet points
    formattedText = formattedText.replace(
      /^[-*]\s+([^\n]+)$/gm,
      (_, content) => `<div class="ml-4 mb-1">• ${content}</div>`
    );
    
    // Step 6: Add paragraphs for text blocks
    const paragraphs = formattedText.split(/\n\n+/);
    formattedText = paragraphs
      .map(paragraph => {
        paragraph = paragraph.trim();
        // Skip adding <p> tags if the paragraph already has HTML tags
        if (
          paragraph.startsWith('<h') || 
          paragraph.startsWith('<div') ||
          paragraph.startsWith('<ul') ||
          paragraph.startsWith('<ol') ||
          paragraph.startsWith('<p')
        ) {
          return paragraph;
        }
        return `<p class="mb-4">${paragraph}</p>`;
      })
      .join('\n');
    
    // Step 7: Replace single newlines with breaks inside paragraphs
    formattedText = formattedText.replace(/<p class="mb-4">([^<]+)\n([^<]+)<\/p>/g, (match, p1, p2) => {
      return `<p class="mb-4">${p1}<br />${p2}</p>`;
    });
    
    return formattedText;
  } else {
    // For non-markdown text, use simpler formatting

    // Step 1: Replace numbered headers (e.g., "1. Title:" or "1. **Title**:")
    let formattedText = text.replace(
      /^(\d+)\.\s+(?:\*\*([^*]+)\*\*:|([^:]+):)/gm, 
      (_, number, title1, title2) => {
        const title = title1 || title2;
        return `<h2 class="text-xl font-semibold mt-4 mb-2">${number}. ${title}</h2>`;
      }
    );
    
    // Step 2: Replace section titles that don't have numbers
    formattedText = formattedText.replace(
      /^([A-Z][A-Za-z\s]+):\s*$/gm,
      (_, title) => `<h3 class="text-lg font-medium mt-3 mb-1">${title}</h3>`
    );
    
    // Step 3: Replace bold text (**text**)
    formattedText = formattedText.replace(
      /\*\*([^*]+)\*\*/g,
      (_, content) => `<strong>${content}</strong>`
    );
    
    // Step 4: Handle bullet points and numbered items
    formattedText = formattedText.replace(
      /^[-•*]\s+([^\n]+)$/gm,
      (_, content) => `<div class="ml-4 mb-1">• ${content}</div>`
    );
    
    formattedText = formattedText.replace(
      /^(\d+)\.\s+([^\n]+)$/gm,
      (_, number, content) => {
        // Skip if this was already converted to a header
        if (content.includes('<h2')) return content;
        return `<div class="ml-4 mb-1"><span class="font-medium mr-2">${number}.</span> ${content}</div>`;
      }
    );
    
    // Step 5: Add paragraphs for text blocks
    const paragraphs = formattedText.split(/\n\n+/);
    formattedText = paragraphs
      .map(paragraph => {
        paragraph = paragraph.trim();
        // Skip adding <p> tags if the paragraph already has HTML tags
        if (
          paragraph.startsWith('<h') || 
          paragraph.startsWith('<div') ||
          paragraph.startsWith('<ul') ||
          paragraph.startsWith('<ol') ||
          paragraph.startsWith('<p')
        ) {
          return paragraph;
        }
        return `<p class="mb-4">${paragraph}</p>`;
      })
      .join('\n');
    
    // Step 6: Replace single newlines with breaks
    formattedText = formattedText.replace(/<p class="mb-4">([^<]+)\n([^<]+)<\/p>/g, (match, p1, p2) => {
      return `<p class="mb-4">${p1}<br />${p2}</p>`;
    });
    
    return formattedText;
  }
}