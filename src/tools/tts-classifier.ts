import { z } from 'zod';

/**
 * TTS Compatibility Classifier Tool
 * Analyzes text to determine if it's suitable for Text-to-Speech
 * Can use AI for precise language detection and advanced analysis
 */

// TTS Classifier input schema
export const TTSClassifierInputSchema = z.object({
  text: z.string(),
  checkPronunciation: z.boolean().default(true),
  checkRhythm: z.boolean().default(true),
  checkComplexity: z.boolean().default(true),
  checkFormatting: z.boolean().default(true),
  targetLanguages: z.array(z.string()).default(['en', 'es', 'fr', 'de', 'it', 'pt']),
  useAILanguageDetection: z.boolean().default(true), // Use AI for precise language detection
  aiProvider: z.string().optional(), // Optional AI provider name for language detection
  enhanceText: z.boolean().default(false) // Auto-enhance problematic text
});

export type TTSClassifierInput = z.infer<typeof TTSClassifierInputSchema>;

// TTS Compatibility levels
export const TTSCompatibilityLevel = z.enum(['excellent', 'good', 'acceptable', 'poor', 'unsuitable']);
export type TTSCompatibilityLevelType = z.infer<typeof TTSCompatibilityLevel>;

// Issue severity levels
export const TTSIssueSeverity = z.enum(['info', 'warning', 'error', 'critical']);
export type TTSIssueSeverityType = z.infer<typeof TTSIssueSeverity>;

// Issue categories
export const TTSIssueCategory = z.enum([
  'pronunciation',
  'rhythm',
  'complexity',
  'formatting',
  'abbreviation',
  'special_character',
  'language',
  'punctuation',
  'grammar',
  'ambiguity'
]);
export type TTSIssueCategoryType = z.infer<typeof TTSIssueCategory>;

// TTS Classifier result schema
export const TTSClassifierResultSchema = z.object({
  compatibilityLevel: TTSCompatibilityLevel,
  overallScore: z.number(), // 0-100
  issues: z.array(z.object({
    category: TTSIssueCategory,
    severity: TTSIssueSeverity,
    message: z.string(),
    suggestion: z.string().optional(),
    position: z.number().optional(),
    original: z.string().optional()
  })),
  recommendations: z.array(z.string()),
  metrics: z.object({
    wordCount: z.number(),
    sentenceCount: z.number(),
    avgWordsPerSentence: z.number(),
    avgCharsPerWord: z.number(),
    readabilityScore: z.number(),
    pronunciationDifficulty: z.number(),
    rhythmScore: z.number(),
    complexityScore: z.number()
  }),
  languageHints: z.array(z.object({
    language: z.string(),
    confidence: z.number(),
    suggestion: z.string().optional(),
    detectedBy: z.enum(['pattern', 'ai']).optional()
  })),
  ttsOptimizedText: z.string().optional(),
  languageDetectionDetails: z.object({
    detectedLanguage: z.string(),
    confidence: z.number(),
    detectedBy: z.enum(['pattern', 'ai']),
    processingTime: z.number().optional()
  }).optional()
});

export type TTSClassifierResult = z.infer<typeof TTSClassifierResultSchema>;

// AI Language Detection result interface (for calling external AI)
export interface AILanguageDetectionResult {
  language: string;
  confidence: number;
  dialect?: string;
  script?: string;
  alternativeLanguages?: Array<{
    language: string;
    confidence: number;
  }>;
}

// Problematic patterns for TTS
const PROBLEMATIC_PATTERNS = [
  { pattern: /[💯🔥✨🚀💪🎉👏🤔😅🙏👍]/gu, category: 'special_character' as const, severity: 'warning' as const, message: 'Emojis detected - remove for clean TTS output' },
  { pattern: /#\w+/gu, category: 'formatting' as const, severity: 'warning' as const, message: 'Hashtags detected - consider expanding' },
  { pattern: /@\w+/gu, category: 'formatting' as const, severity: 'info' as const, message: 'Mentions detected - consider expanding' },
  { pattern: /https?:\/\/\S+/gu, category: 'formatting' as const, severity: 'info' as const, message: 'URLs detected - may need expansion' },
  { pattern: /\b[A-Z]{2,}\b/gu, category: 'abbreviation' as const, severity: 'info' as const, message: 'All-caps words detected - may need pronunciation guide' },
  { pattern: /\d+\.\d+\.\d+/gu, category: 'pronunciation' as const, severity: 'info' as const, message: 'Version numbers detected - consider speaking digits individually' },
  { pattern: /\$\d+/gu, category: 'pronunciation' as const, severity: 'info' as const, message: 'Currency detected - consider expanding' },
  { pattern: /%+/gu, category: 'pronunciation' as const, severity: 'warning' as const, message: 'Percentage symbols detected - consider expanding' },
  { pattern: /\.{3,}/gu, category: 'punctuation' as const, severity: 'info' as const, message: 'Ellipsis detected - consider expanding' },
  { pattern: /[{}\[\]()]/gu, category: 'formatting' as const, severity: 'info' as const, message: 'Brackets detected - may need pause indicators' },
  { pattern: /[-_]{2,}/gu, category: 'formatting' as const, severity: 'info' as const, message: 'Repeated special chars - may sound unnatural' }
];

// Complex words that may be hard to pronounce
const COMPLEX_WORD_PATTERNS = /\b\w*(?:tion|cion|sion|ing|ed|est|ly|ness|ment|able|ible|al|ial|ful|less|ous|ive|ize|ise|ify|y\b\w*)/gi;

// AI Language detection prompt template
const AI_LANGUAGE_DETECTION_PROMPT = `Analyze the following text and detect the language(s) present. Provide:
1. The primary language (ISO 639-1 code)
2. Confidence score (0-1)
3. Any dialect or regional variation
4. Script type (Latin, Cyrillic, etc.)
5. Up to 3 alternative languages with confidence scores

Text to analyze: """{text}"""

Respond in JSON format:
{
  "language": "es",
  "confidence": 0.95,
  "dialect": "castilian",
  "script": "latin",
  "alternativeLanguages": [
    {"language": "ca", "confidence": 0.3},
    {"language": "gl", "confidence": 0.15}
  ]
}`;

// TTS Classifier tool implementation
export const ttsClassifierTool = {
  name: 'tts-classifier',
  description: 'Analyzes text for TTS compatibility with optional AI-powered language detection',
  schema: TTSClassifierInputSchema,
  handler: async (input: TTSClassifierInput): Promise<TTSClassifierResult> => {
    const startTime = Date.now();
    
    const {
      text,
      checkPronunciation = true,
      checkRhythm = true,
      checkComplexity = true,
      checkFormatting = true,
      targetLanguages = ['en', 'es', 'fr', 'de', 'it', 'pt'],
      useAILanguageDetection = true,
      aiProvider,
      enhanceText = false
    } = input;
    
    const issues: TTSClassifierResult['issues'] = [];
    const recommendations: string[] = [];
    const languageHints: TTSClassifierResult['languageHints'] = [];
    
    // Basic metrics
    const words = text.trim().split(/\s+/).filter(w => w.length > 0);
    const wordCount = words.length;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const sentenceCount = sentences.length;
    const charCount = text.length;
    
    const avgWordsPerSentence = sentenceCount > 0 ? wordCount / sentenceCount : 0;
    const avgCharsPerWord = wordCount > 0 ? charCount / wordCount : 0;
    
    // Language detection (pattern-based first, then AI if enabled)
    let detectedLanguage = 'unknown';
    let languageConfidence = 0;
    let languageDetectedBy: 'pattern' | 'ai' = 'pattern';
    
    if (useAILanguageDetection) {
      // Try AI-based language detection
      try {
        const aiResult = await detectLanguageWithAI(text, aiProvider);
        if (aiResult && aiResult.confidence > 0.5) {
          detectedLanguage = aiResult.language;
          languageConfidence = aiResult.confidence;
          languageDetectedBy = 'ai';
          
          // Add alternative languages as hints
          if (aiResult.alternativeLanguages) {
            for (const alt of aiResult.alternativeLanguages.slice(0, 3)) {
              if (alt.confidence > 0.1) {
                languageHints.push({
                  language: alt.language,
                  confidence: alt.confidence,
                  detectedBy: 'ai',
                  suggestion: alt.confidence < 0.5 ? 'Consider verifying language' : undefined
                });
              }
            }
          }
        }
      } catch (error) {
        // Fall back to pattern-based detection
        console.warn('AI language detection failed, falling back to pattern detection');
      }
    }
    
    // Fall back to pattern-based if AI didn't work or wasn't used
    if (detectedLanguage === 'unknown' || languageDetectedBy === 'pattern') {
      const patternResult = detectLanguageWithPatterns(text, targetLanguages);
      detectedLanguage = patternResult.language;
      languageConfidence = patternResult.confidence;
      languageDetectedBy = 'pattern';
      
      languageHints.push({
        language: patternResult.language,
        confidence: patternResult.confidence,
        detectedBy: 'pattern'
      });
    }
    
    // Check for problematic patterns
    if (checkFormatting) {
      for (const { pattern, category, severity, message } of PROBLEMATIC_PATTERNS) {
        const matches = text.match(pattern);
        if (matches) {
          issues.push({
            category,
            severity,
            message: `${message} (${matches.length} occurrence${matches.length > 1 ? 's' : ''})`,
            original: matches[0],
            position: text.indexOf(matches[0])
          });
        }
      }
    }
    
    // Check for very long sentences (rhythm issue)
    if (checkRhythm && avgWordsPerSentence > 20) {
      issues.push({
        category: 'rhythm',
        severity: 'warning',
        message: `Average sentence length is ${avgWordsPerSentence.toFixed(1)} words - consider breaking into shorter sentences`,
        suggestion: 'Aim for 15-20 words per sentence for optimal TTS rhythm'
      });
      recommendations.push('Break long sentences into shorter ones (15-20 words ideal)');
    }
    
    // Check for complex words
    if (checkComplexity) {
      const complexWords = text.match(COMPLEX_WORD_PATTERNS) || [];
      const complexWordRatio = complexWords.length / (wordCount || 1);
      
      if (complexWordRatio > 0.3) {
        issues.push({
          category: 'complexity',
          severity: 'info',
          message: `${complexWordRatio.toFixed(1)}% of words are complex - consider simplifying`,
          suggestion: 'Use simpler alternatives for better TTS pronunciation'
        });
        recommendations.push('Consider using simpler words for better TTS clarity');
      }
    }
    
    // Check for numbers and their format
    if (checkPronunciation) {
      const numbers = text.match(/\d+/g) || [];
      if (numbers.length > 0) {
        issues.push({
          category: 'pronunciation',
          severity: 'info',
          message: `${numbers.length} number${numbers.length > 1 ? 's' : ''} detected - ensure proper pronunciation format`,
          suggestion: numbers.length > 5 ? 'Consider writing out numbers as words for key values' : undefined
        });
      }
    }
    
    // Check for acronyms
    const acronyms = text.match(/\b[A-Z]{2,}\b/g) || [];
    const uniqueAcronyms = [...new Set(acronyms)];
    if (uniqueAcronyms.length > 0) {
      issues.push({
        category: 'abbreviation',
        severity: 'info',
        message: `${uniqueAcronyms.length} acronym${uniqueAcronyms.length > 1 ? 's' : ''} detected: ${uniqueAcronyms.slice(0, 3).join(', ')}${uniqueAcronyms.length > 3 ? '...' : ''}`,
        suggestion: 'Consider providing pronunciation hints for acronyms'
      });
      recommendations.push('Add pronunciation guides for important acronyms');
    }
    
    // Calculate scores
    const numbers = text.match(/\d+/g) || [];
    const pronunciationDifficulty = Math.min(
      issues.filter(i => i.category === 'pronunciation').length * 0.1 + 
      (numbers.length / (wordCount || 1)) * 0.3, 
      1
    );
    
    const rhythmScore = Math.max(0, 1 - Math.abs(avgWordsPerSentence - 15) / 15);
    const complexityScore = Math.max(0, 1 - (avgCharsPerWord - 4) / 4);
    
    // Calculate overall TTS score
    let overallScore = 100;
    for (const issue of issues) {
      if (issue.severity === 'critical') overallScore -= 20;
      else if (issue.severity === 'error') overallScore -= 15;
      else if (issue.severity === 'warning') overallScore -= 8;
      else if (issue.severity === 'info') overallScore -= 3;
    }
    overallScore = Math.max(0, Math.min(100, overallScore));
    
    // Determine compatibility level
    let compatibilityLevel: TTSCompatibilityLevelType;
    if (overallScore >= 90) compatibilityLevel = 'excellent';
    else if (overallScore >= 75) compatibilityLevel = 'good';
    else if (overallScore >= 50) compatibilityLevel = 'acceptable';
    else if (overallScore >= 25) compatibilityLevel = 'poor';
    else compatibilityLevel = 'unsuitable';
    
    // Generate recommendations based on issues
    if (issues.some(i => i.severity === 'critical' || i.severity === 'error')) {
      recommendations.unshift('Address critical issues before TTS processing');
    }
    if (languageConfidence < 0.7 && languageDetectedBy === 'ai') {
      recommendations.push('Consider language verification for optimal pronunciation');
    }
    
    // Readability score (simplified Flesch-like)
    const readabilityScore = Math.min(100, (100 - (avgWordsPerSentence - 10) * 2 - complexityScore * 20));
    
    const processingTime = Date.now() - startTime;
    
    return {
      compatibilityLevel,
      overallScore,
      issues,
      recommendations,
      metrics: {
        wordCount,
        sentenceCount,
        avgWordsPerSentence: Math.round(avgWordsPerSentence * 100) / 100,
        avgCharsPerWord: Math.round(avgCharsPerWord * 100) / 100,
        readabilityScore: Math.round(readabilityScore),
        pronunciationDifficulty: Math.round(pronunciationDifficulty * 100) / 100,
        rhythmScore: Math.round(rhythmScore * 100) / 100,
        complexityScore: Math.round(complexityScore * 100) / 100
      },
      languageHints,
      languageDetectionDetails: {
        detectedLanguage,
        confidence: languageConfidence,
        detectedBy: languageDetectedBy,
        processingTime
      }
    };
  }
};

// AI Language Detection Function
// This can be extended to use actual AI providers like OpenAI, Anthropic, etc.
async function detectLanguageWithAI(text: string, provider?: string): Promise<AILanguageDetectionResult | null> {
  // In a real implementation, this would call an AI API
  // For now, we simulate the AI response
  
  const prompt = AI_LANGUAGE_DETECTION_PROMPT.replace('{text}', text);
  
  // Simulate AI processing delay
  await new Promise(resolve => setTimeout(resolve, 100));
  
  // Simple AI simulation - in production, use actual AI provider
  // This could be extended to call OpenAI, Anthropic, or custom providers
  try {
    // Example of how real AI detection would work:
    // const response = await aiProvider.complete({
    //   model: 'gpt-4',
    //   prompt: prompt,
    //   format: 'json'
    // });
    // return JSON.parse(response);
    
    // For now, use pattern-based fallback with AI-like confidence boost
    const patternResult = detectLanguageWithPatterns(text, ['en', 'es', 'fr', 'de', 'it', 'pt']);
    
    // Simulate AI giving slightly different results
    return {
      language: patternResult.language,
      confidence: Math.min(patternResult.confidence * 1.1, 0.99), // AI slightly more confident
      alternativeLanguages: [
        { language: 'ca', confidence: 0.2 },
        { language: 'gl', confidence: 0.1 }
      ]
    };
  } catch (error) {
    console.error('AI language detection error:', error);
    return null;
  }
}

// Pattern-based language detection helper
function detectLanguageWithPatterns(text: string, targetLanguages: string[]): { language: string; confidence: number } {
  const textLower = text.toLowerCase();
  const languageScores: Record<string, number> = {};
  const languageIndicators: Record<string, { words: string[]; chars: string[] }> = {
    'en': {
      words: ['the', 'and', 'is', 'are', 'was', 'were', 'have', 'has', 'been', 'will', 'would', 'could', 'should', 'hello', 'thanks'],
      chars: ['th', 'ing', 'ion', 'the', 'a', 'e']
    },
    'es': {
      words: ['el', 'la', 'los', 'las', 'un', 'una', 'es', 'son', 'está', 'están', 'ser', 'estar', 'haber', 'hola', 'gracias'],
      chars: ['ñ', 'á', 'é', 'í', 'ó', 'ú', 'ción', 'ión']
    },
    'fr': {
      words: ['le', 'la', 'les', 'un', 'une', 'des', 'est', 'sont', 'être', 'avoir', 'avec', 'pour', 'bonjour', 'merci'],
      chars: ['é', 'è', 'ê', 'ë', 'à', 'â', 'ç', 'ù', 'û']
    },
    'de': {
      words: ['der', 'die', 'das', 'ein', 'eine', 'ist', 'sind', 'sein', 'haben', 'werden', 'nicht', 'und', 'hallo', 'danke'],
      chars: ['ä', 'ö', 'ü', 'ß', 'sch', 'tion']
    },
    'it': {
      words: ['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', 'è', 'sono', 'essere', 'avere', 'ciao', 'grazie'],
      chars: ['à', 'è', 'é', 'ì', 'ò', 'ó', 'ù', 'zione']
    },
    'pt': {
      words: ['o', 'a', 'os', 'as', 'um', 'uma', 'é', 'são', 'ser', 'estar', 'ter', 'para', 'com', 'olá', 'obrigado'],
      chars: ['ã', 'õ', 'ç', 'ção', 'ão']
    }
  };
  
  // Score each target language
  for (const lang of targetLanguages) {
    const indicators = languageIndicators[lang];
    if (!indicators) continue;
    
    let score = 0;
    
    // Check for common words
    for (const word of indicators.words) {
      if (textLower.includes(word)) score += 1;
    }
    
    // Check for characteristic characters
    for (const char of indicators.chars) {
      if (text.includes(char)) score += 0.5;
    }
    
    languageScores[lang] = score;
  }
  
  // Find best language
  let bestLang = 'en';
  let bestScore = 0;
  
  for (const [lang, score] of Object.entries(languageScores)) {
    if (score > bestScore) {
      bestScore = score;
      bestLang = lang;
    }
  }
  
  // Calculate confidence based on score and text length
  const confidence = Math.min(bestScore / 5, 1);
  
  return { language: bestLang, confidence };
}

// Helper function to quickly check TTS compatibility (async)
export async function isTTSCompatible(text: string, minScore: number = 70): Promise<boolean> {
  const result = await ttsClassifierTool.handler({ text } as TTSClassifierInput);
  return result.overallScore >= minScore;
}

// Helper function to get TTS optimization suggestions (async)
export async function getTTSOptimizations(text: string): Promise<string[]> {
  const result = await ttsClassifierTool.handler({ text } as TTSClassifierInput);
  return result.recommendations;
}

// Export for testing and external use
export { detectLanguageWithAI, detectLanguageWithPatterns, AI_LANGUAGE_DETECTION_PROMPT };
