import { z } from 'zod';

/**
 * TTS Text Enhancer Tool
 * Makes text more readable and natural for Text-to-Speech
 * Adds pauses, converts special characters, and optimizes pronunciation
 */

// TTS Enhancer input schema
export const TTSTextEnhancerInputSchema = z.object({
  text: z.string(),
  addPauses: z.boolean().default(true),
  pauseDuration: z.number().default(0.5), // seconds
  convertSpecialChars: z.boolean().default(true),
  emphasisLevel: z.enum(['none', 'subtle', 'moderate', 'strong']).default('moderate'),
  personality: z.enum(['neutral', 'friendly', 'professional', 'enthusiastic']).default('neutral'),
  optimizePronunciation: z.boolean().default(true),
  addIntonation: z.boolean().default(false)
});

export type TTSTextEnhancerInput = z.infer<typeof TTSTextEnhancerInputSchema>;

// TTS Enhancer output schema
export const TTSTextEnhancerResultSchema = z.object({
  enhancedText: z.string(),
  modifications: z.array(z.object({
    type: z.enum(['pause', 'conversion', 'emphasis', 'intonation', 'formatting']),
    original: z.string().optional(),
    replacement: z.string().optional(),
    position: z.number()
  })),
  stats: z.object({
    originalLength: z.number(),
    enhancedLength: z.number(),
    pausesAdded: z.number(),
    charsConverted: z.number(),
    emphasisAdded: z.number()
  })
});

export type TTSTextEnhancerResult = z.infer<typeof TTSTextEnhancerResultSchema>;

// Special character to spoken word mappings
const SPECIAL_CHAR_CONVERSIONS: Record<string, string> = {
  '&': ' and ',
  '@': ' at ',
  '#': ' hash ',
  '$': ' dollar ',
  '%': ' percent ',
  '^': ' caret ',
  '*': ' star ',
  '+': ' plus ',
  '=': ' equals ',
  '<': ' less than ',
  '>': ' greater than ',
  '|': ' pipe ',
  '\\': ' backslash ',
  '/': ' slash ',
  '~': ' tilde ',
  '`': ' backtick ',
  '"': ' quote ',
  "'": ' apostrophe ',
  '…': ' ellipsis ',
  '—': ' dash ',
  '–': ' dash ',
  '®': ' registered ',
  '™': ' trademark ',
  '©': ' copyright ',
  '°': ' degrees ',
  '€': ' euros ',
  '£': ' pounds ',
  '¥': ' yen ',
  '₹': ' rupees ',
  '№': ' number ',
  '•': ' bullet '
};

// Abbreviations that should be spoken as full words
const ABBREVIATION_EXPANSIONS: Record<string, string> = {
  'dr.': 'doctor',
  'mr.': 'mister',
  'mrs.': 'missus',
  'ms.': 'miss',
  'prof.': 'professor',
  'rev.': 'reverend',
  'hon.': 'honorable',
  'gov.': 'governor',
  'sen.': 'senator',
  'rep.': 'representative',
  'gen.': 'general',
  'lt.': 'lieutenant',
  'col.': 'colonel',
  'maj.': 'major',
  'capt.': 'captain',
  'sgt.': 'sergeant',
  'corp.': 'corporal',
  'pvt.': 'private',
  'vs.': 'versus',
  'etc.': 'et cetera',
  'e.g.': 'for example',
  'i.e.': 'that is',
  'etc...': 'et cetera',
  '...': 'dot dot dot'
};

// Personality-based prefixes/suffixes
const PERSONALITY_MARKERS: Record<string, { prefix: string; suffix: string; emphasis: string }> = {
  neutral: { prefix: '', suffix: '', emphasis: '' },
  friendly: { prefix: 'Hey there! ', suffix: ' Hope that helps!', emphasis: ' 😊' },
  professional: { prefix: '', suffix: ' Please let me know if you need further assistance.', emphasis: '.' },
  enthusiastic: { prefix: 'Amazing! ', suffix: ' How exciting is that!', emphasis: '!' }
};

// TTS Enhancer tool implementation
export const ttsTextEnhancerTool = {
  name: 'tts-text-enhancer',
  description: 'Enhances text for better TTS readability by adding pauses, converting special characters, and optimizing pronunciation',
  schema: TTSTextEnhancerInputSchema,
  handler: async (input: TTSTextEnhancerInput): Promise<TTSTextEnhancerResult> => {
    const startTime = Date.now();
    
    const {
      text,
      addPauses = true,
      pauseDuration = 0.5,
      convertSpecialChars = true,
      emphasisLevel = 'moderate',
      personality = 'neutral',
      optimizePronunciation = true,
      addIntonation = false
    } = input;
    
    let enhancedText = text;
    const modifications: TTSTextEnhancerResult['modifications'] = [];
    let pausesAdded = 0;
    let charsConverted = 0;
    let emphasisAdded = 0;
    
    const pauseMarker = `[pause:${pauseDuration}s]`;
    
    // Step 1: Convert special characters to spoken words
    if (convertSpecialChars) {
      for (const [char, spoken] of Object.entries(SPECIAL_CHAR_CONVERSIONS)) {
        if (enhancedText.includes(char)) {
          const count = (enhancedText.match(new RegExp(char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
          enhancedText = enhancedText.split(char).join(spoken);
          charsConverted += count;
          modifications.push({
            type: 'conversion',
            original: char,
            replacement: spoken.trim(),
            position: enhancedText.indexOf(spoken)
          });
        }
      }
    }
    
    // Step 2: Expand common abbreviations
    if (optimizePronunciation) {
      for (const [abbrev, expansion] of Object.entries(ABBREVIATION_EXPANSIONS)) {
        if (enhancedText.toLowerCase().includes(abbrev.toLowerCase())) {
          const regex = new RegExp(abbrev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          enhancedText = enhancedText.replace(regex, expansion);
          modifications.push({
            type: 'conversion',
            original: abbrev,
            replacement: expansion,
            position: enhancedText.indexOf(expansion)
          });
        }
      }
    }
    
    // Step 3: Add pauses between sentences and clauses
    if (addPauses) {
      // Add pause after sentences
      enhancedText = enhancedText.replace(/([.!?])\s+/g, `$1 ${pauseMarker} `);
      pausesAdded += (enhancedText.match(/\[pause:/g) || []).length;
      
      // Add pause after commas (shorter pause)
      const shortPauseMarker = `[pause:${pauseDuration * 0.5}s]`;
      enhancedText = enhancedText.replace(/,\s+/g, `, ${shortPauseMarker} `);
      
      // Add pause before important conjunctions
      enhancedText = enhancedText.replace(/\s+(and|but|or|however|therefore|so|because|although)\s+/gi, ` ${pauseMarker} $1 ${pauseMarker} `);
    }
    
    // Step 4: Add emphasis markers
    if (emphasisLevel !== 'none') {
      const emphasisMultiplier = emphasisLevel === 'strong' ? 3 : emphasisLevel === 'moderate' ? 2 : 1;
      
      // Add slight emphasis on important words
      const importantPatterns = [
        /\b(important|crucial|essential|vital|significant|critical|urgent)\b/gi,
        /\b(please|thank you|thanks|welcome|sorry|apologize)\b/gi,
        /\b(remember|note|notice|observe|consider|think)\b/gi,
        /\b(always|never|definitely|absolutely|certainly)\b/gi
      ];
      
      for (const pattern of importantPatterns) {
        enhancedText = enhancedText.replace(pattern, (match) => {
          emphasisAdded++;
          return `[emphasis:${emphasisMultiplier}]${match}[/emphasis]`;
        });
      }
    }
    
    // Step 5: Add intonation markers for questions and exclamations
    if (addIntonation) {
      // Question intonation
      enhancedText = enhancedText.replace(/\?/g, '?[intonation:rising]');
      // Exclamation intonation
      enhancedText = enhancedText.replace(/!/g, '![intonation:falling]');
      // Statement intonation
      enhancedText = enhancedText.replace(/\./g, '.[intonation:neutral]');
    }
    
    // Step 6: Add personality markers
    const personalityMarkers = PERSONALITY_MARKERS[personality];
    if (personality !== 'neutral') {
      enhancedText = personalityMarkers.prefix + enhancedText + personalityMarkers.suffix;
      modifications.push({
        type: 'formatting',
        original: '',
        replacement: personality,
        position: 0
      });
    }
    
    // Clean up excessive whitespace
    enhancedText = enhancedText.replace(/\s+/g, ' ').trim();
    
    const processingTime = Date.now() - startTime;
    
    return {
      enhancedText,
      modifications,
      stats: {
        originalLength: text.length,
        enhancedLength: enhancedText.length,
        pausesAdded,
        charsConverted,
        emphasisAdded
      }
    };
  }
};

// Helper function to create TTS-friendly text directly
export function enhanceForTTS(
  text: string,
  options: Partial<TTSTextEnhancerInput> = {}
): string {
  const defaultOptions: TTSTextEnhancerInput = {
    text,
    addPauses: true,
    pauseDuration: 0.3,
    convertSpecialChars: true,
    emphasisLevel: 'moderate',
    personality: 'neutral',
    optimizePronunciation: true,
    addIntonation: false
  };
  
  const mergedOptions = { ...defaultOptions, ...options };
  const result = ttsTextEnhancerTool.handler(mergedOptions as TTSTextEnhancerInput);
  
  // For synchronous use, we'd need to handle this differently
  // This is a placeholder for the actual implementation
  return text;
}

// Export for testing
export { SPECIAL_CHAR_CONVERSIONS, ABBREVIATION_EXPANSIONS, PERSONALITY_MARKERS };
