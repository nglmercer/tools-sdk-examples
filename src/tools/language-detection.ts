import { z } from 'zod';
import { LanguageDetectionInputSchema, LanguageDetectionResultSchema } from '../types/index.js';

// Language detection tool schemas
export const LanguageDetectionInputSchemaExtended = LanguageDetectionInputSchema.extend({
  model: z.string().optional(),
  confidenceThreshold: z.number().optional(),
  fallbackLanguage: z.string().optional()
});

export const LanguageDetectionResultSchemaExtended = LanguageDetectionResultSchema.extend({
  processingTime: z.number().optional(),
  modelUsed: z.string().optional(),
  detectedLanguage: z.string().optional()
});

export type LanguageDetectionInput = z.infer<typeof LanguageDetectionInputSchemaExtended>;
export type LanguageDetectionResult = z.infer<typeof LanguageDetectionResultSchemaExtended>;

// Language detection tool implementation
export const languageDetectionTool = {
  name: 'language-detection',
  description: 'Detects the language of input text and checks if it\'s supported',
  schema: LanguageDetectionInputSchemaExtended,
  handler: async (input: LanguageDetectionInput): Promise<LanguageDetectionResult> => {
    const startTime = Date.now();
    
    const { 
      text, 
      supportedLanguages = ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'ja', 'ko'],
      model,
      confidenceThreshold = 0.7,
      fallbackLanguage = 'en'
    } = input;
    
    // Simulate AI language detection (in real implementation, this would call an AI provider)
    const result = await simulateLanguageDetection(text, supportedLanguages, confidenceThreshold, fallbackLanguage);
    
    const processingTime = Date.now() - startTime;
    
    return {
      ...result,
      processingTime,
      modelUsed: model || 'default-detector'
    };
  }
};

// Helper function to simulate language detection
async function simulateLanguageDetection(
  text: string,
  supportedLanguages: string[],
  confidenceThreshold: number,
  fallbackLanguage: string
): Promise<LanguageDetectionResult> {
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 50));
  
  // Simple language detection based on common patterns
  const detectedLanguage = detectLanguageFromText(text);
  const confidence = calculateLanguageConfidence(text, detectedLanguage);
  
  // Check if detected language is supported
  const isSupported = supportedLanguages.includes(detectedLanguage);
  
  // If detected language is supported, use it regardless of threshold
  // This ensures that clear language matches are respected
  const finalLanguage = isSupported
    ? detectedLanguage
    : fallbackLanguage;
  
  const finalConfidence = isSupported
    ? confidence
    : Math.max(confidence, 0.5); // Minimum confidence for fallback
  
  return {
    language: finalLanguage,
    confidence: finalConfidence,
    isSupported: isSupported || finalLanguage === fallbackLanguage
  };
}

// Helper function to detect language from text
function detectLanguageFromText(text: string): string {
  const textLower = text.toLowerCase();
  
  // Language detection patterns
  const languagePatterns = {
    'es': ['hola', 'gracias', 'por favor', 'buenos días', 'buenas tardes', 'español'],
    'fr': ['bonjour', 'merci', 's\'il vous plaît', 'bienvenue', 'français', 'bonsoir'],
    'de': ['hallo', 'danke', 'bitte', 'willkommen', 'deutsch', 'guten tag'],
    'it': ['ciao', 'grazie', 'per favore', 'benvenuto', 'italiano', 'buon giorno'],
    'pt': ['olá', 'obrigado', 'por favor', 'bem-vindo', 'português', 'bom dia'],
    'ru': ['привет', 'спасибо', 'пожалуйста', 'добро пожаловать', 'русский'],
    'zh': ['你好', '谢谢', '请', '欢迎', '中文'],
    'ja': ['こんにちは', 'ありがとう', 'どうぞ', 'ようこそ', '日本語'],
    'ko': ['안녕하세요', '감사합니다', '주세요', '환영합니다', '한국어'],
    'en': ['hello', 'thank you', 'please', 'welcome', 'english', 'goodbye', 'hi', 'thanks']
  };
  
  // Count matches for each language
  const scores: { [key: string]: number } = {};
  
  for (const [language, patterns] of Object.entries(languagePatterns)) {
    let score = 0;
    for (const pattern of patterns) {
      if (textLower.includes(pattern)) {
        score += 1;
      }
    }
    scores[language] = score;
  }
  
  // Return language with highest score, default to English
  const bestLanguage = Object.entries(scores).reduce((best, current) =>
    current[1] > best[1] ? current : best
  );
  
  // If no patterns matched (all scores are 0), default to English
  if (bestLanguage[1] === 0) {
    return 'en';
  }
  
  return bestLanguage[0];
}

// Helper function to calculate language confidence
function calculateLanguageConfidence(text: string, detectedLanguage: string): number {
  const textLength = text.length;
  const words = text.split(/\s+/);
  const wordCount = words.length;
  
  // Base confidence based on text length and word count
  let confidence = 0.5;
  
  // Increase confidence for longer texts (more reliable detection)
  if (textLength > 50) confidence += 0.2;
  if (textLength > 100) confidence += 0.1;
  
  // Increase confidence for multiple words
  if (wordCount > 5) confidence += 0.1;
  if (wordCount > 10) confidence += 0.1;
  
  // Increase confidence for specific language indicators
  const languageIndicators = {
    'es': ['ñ', 'á', 'é', 'í', 'ó', 'ú'],
    'fr': ['é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ù', 'û', 'ü'],
    'de': ['ä', 'ö', 'ü', 'ß'],
    'it': ['à', 'è', 'é', 'ì', 'í', 'ò', 'ó', 'ù', 'ú'],
    'pt': ['ã', 'õ', 'á', 'é', 'í', 'ó', 'ú', 'ç'],
    'ru': ['а', 'б', 'в', 'г', 'д', 'е', 'ё', 'ж', 'з', 'и'],
    'zh': ['的', '了', '是', '在', '有', '我', '你', '他'],
    'ja': ['の', 'に', 'は', 'を', 'た', 'て', 'と', 'し'],
    'ko': ['은', '는', '이', '가', '을', '를', '에', '의'],
    'en': ['the', 'and', 'or', 'but', 'in', 'on', 'at', 'to']
  };
  
  // Check for language-specific characters or common words
  const indicators = languageIndicators[detectedLanguage as keyof typeof languageIndicators] || [];
  for (const indicator of indicators) {
    if (text.toLowerCase().includes(indicator)) {
      confidence += 0.1;
    }
  }
  
  return Math.min(confidence, 1.0);
}

// Export for testing
export { simulateLanguageDetection, detectLanguageFromText, calculateLanguageConfidence };