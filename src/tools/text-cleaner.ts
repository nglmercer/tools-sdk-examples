import { z } from 'zod';

/**
 * Text Cleaner Tool
 * Cleans text for TTS by removing formatting, emojis, and special characters
 * Also detects language
 */

// Text cleaner input schema
export const TextCleanerInputSchema = z.object({
  text: z.string(),
  removeEmojis: z.boolean().default(true),
  removeFormatting: z.boolean().default(true),
  normalizeWhitespace: z.boolean().default(true),
  preserveNewlines: z.boolean().default(false)
});

export type TextCleanerInput = z.infer<typeof TextCleanerInputSchema>;

// Structured output schema
export const StructuredOutputSchema = z.object({
  lang: z.string(),
  cleanText: z.string(),
  metadata: z.object({
    originalLength: z.number(),
    cleanedLength: z.number(),
    emojisRemoved: z.number().optional(),
    formattingRemoved: z.number().optional()
  })
});

export type StructuredOutput = z.infer<typeof StructuredOutputSchema>;

// Text cleaner tool
export const textCleanerTool = {
  name: 'text-cleaner',
  description: 'Cleans text for TTS by removing emojis, formatting, and normalizing text',
  schema: TextCleanerInputSchema,
  handler: async (input: TextCleanerInput): Promise<StructuredOutput> => {
    const startTime = Date.now();
    
    const {
      text,
      removeEmojis = true,
      removeFormatting = true,
      normalizeWhitespace = true,
      preserveNewlines = false
    } = input;
    
    let cleanText = text;
    let emojisRemoved = 0;
    let formattingRemoved = 0;
    
    // Remove emojis
    if (removeEmojis) {
      const emojiPattern = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
      const emojis = cleanText.match(emojiPattern);
      emojisRemoved = emojis ? emojis.length : 0;
      cleanText = cleanText.replace(emojiPattern, '');
    }
    
    // Remove formatting (markdown, asterisks, etc.)
    if (removeFormatting) {
      const originalLength = cleanText.length;
      cleanText = cleanText
        .replace(/\*\*(.*?)\*\*/g, '$1')  // Remove bold
        .replace(/\*(.*?)\*/g, '$1')        // Remove italic
        .replace(/`(.*?)`/g, '$1')          // Remove inline code
        .replace(/```[\s\S]*?```/g, '')     // Remove code blocks
        .replace(/\[(.*?)\]\(.*?\)/g, '$1') // Remove links, keep text
        .replace(/#+\s/g, '')              // Remove headings
        .replace(/>\s/g, '')               // Remove blockquotes
        .replace(/\|\|.*?\|\|/g, '')        // Remove spoilers
        .replace(/~.*?~/g, '');            // Remove strikethrough
      
      formattingRemoved = originalLength - cleanText.length;
    }
    
    // Normalize whitespace
    if (normalizeWhitespace) {
      cleanText = cleanText
        .replace(/\s+/g, ' ')           // Multiple spaces to single
        .replace(/\n\s*\n/g, '\n\n')   // Multiple newlines to double
        .trim();
    }
    
    // Preserve newlines as single line breaks if requested
    if (!preserveNewlines) {
      cleanText = cleanText.replace(/\n/g, ' ');
    }
    
    // Detect language (simple heuristic)
    const lang = detectLanguage(cleanText);
    
    const processingTime = Date.now() - startTime;
    
    return {
      lang,
      cleanText,
      metadata: {
        originalLength: text.length,
        cleanedLength: cleanText.length,
        emojisRemoved,
        formattingRemoved
      }
    };
  }
};

// Simple language detection based on common words
function detectLanguage(text: string): string {
  const lowerText = text.toLowerCase();
  
  // Common words for different languages
  const languagePatterns: Record<string, string[]> = {
    'es': ['hola', 'gracias', 'por favor', 'buenos', 'cómo', 'está', 'usted', 'sí', 'no', 'pero', 'este', 'esta'],
    'fr': ['bonjour', 'merci', 's\'il', 'vous', 'plait', 'bienvenue', 'comment', 'allez', 'vous', 'oui', 'non', 'mais'],
    'de': ['hallo', 'danke', 'bitte', 'willkommen', 'wie', 'geht', 'es', 'ihnen', 'ja', 'nein', 'aber', 'dieser'],
    'it': ['ciao', 'grazie', 'per favore', 'benvenuto', 'come', 'state', 'voi', 'si', 'no', 'ma', 'questo'],
    'pt': ['olá', 'obrigado', 'por favor', 'bem-vindo', 'como', 'está', 'você', 'sim', 'não', 'mas', 'este'],
    'en': ['hello', 'thanks', 'please', 'welcome', 'how', 'are', 'you', 'yes', 'no', 'but', 'this', 'can', 'would']
  };
  
  const scores: Record<string, number> = {};
  
  for (const [lang, words] of Object.entries(languagePatterns)) {
    scores[lang] = 0;
    for (const word of words) {
      if (lowerText.includes(word)) {
        scores[lang]++;
      }
    }
  }
  
  // Find the language with the highest score
  let bestLang = 'en';
  let bestScore = 0;
  
  for (const [lang, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestLang = lang;
    }
  }
  
  return bestLang;
}

// Export for testing
export { detectLanguage };
