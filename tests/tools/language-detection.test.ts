import { describe, it, expect, beforeEach } from 'vitest';
import { 
  languageDetectionTool, 
  simulateLanguageDetection, 
  detectLanguageFromText,
  calculateLanguageConfidence 
} from '../../src/tools/language-detection.ts';
import { LanguageDetectionInputSchemaExtended } from '../../src/tools/language-detection.ts';

describe('Language Detection Tool', () => {
  beforeEach(() => {
    // Reset any state if needed
  });

  describe('Schema Validation', () => {
    it('should validate correct input', () => {
      const validInput = {
        text: 'Hola, ¿cómo estás?',
        supportedLanguages: ['en', 'es', 'fr'],
        model: 'gpt-4',
        confidenceThreshold: 0.7,
        fallbackLanguage: 'en'
      };

      const result = LanguageDetectionInputSchemaExtended.parse(validInput);
      expect(result).toEqual(validInput);
    });

    it('should accept minimal input', () => {
      const minimalInput = {
        text: 'Hello world'
      };

      const result = LanguageDetectionInputSchemaExtended.parse(minimalInput);
      expect(result.text).toBe('Hello world');
      expect(result.supportedLanguages).toBeUndefined();
    });

    it('should reject invalid input', () => {
      const invalidInput = {
        text: 123, // Should be string
        supportedLanguages: ['en', 'es']
      };

      expect(() => LanguageDetectionInputSchemaExtended.parse(invalidInput)).toThrow();
    });
  });

  describe('detectLanguageFromText', () => {
    it('should detect Spanish', () => {
      const text = 'Hola, gracias por tu ayuda';
      const language = detectLanguageFromText(text);
      expect(language).toBe('es');
    });

    it('should detect French', () => {
      const text = 'Bonjour, merci beaucoup';
      const language = detectLanguageFromText(text);
      expect(language).toBe('fr');
    });

    it('should detect German', () => {
      const text = 'Hallo, danke schön';
      const language = detectLanguageFromText(text);
      expect(language).toBe('de');
    });

    it('should detect Italian', () => {
      const text = 'Ciao, grazie mille';
      const language = detectLanguageFromText(text);
      expect(language).toBe('it');
    });

    it('should detect Portuguese', () => {
      const text = 'Olá, obrigado';
      const language = detectLanguageFromText(text);
      expect(language).toBe('pt');
    });

    it('should detect Russian', () => {
      const text = 'Привет, спасибо';
      const language = detectLanguageFromText(text);
      expect(language).toBe('ru');
    });

    it('should detect Chinese', () => {
      const text = '你好，谢谢';
      const language = detectLanguageFromText(text);
      expect(language).toBe('zh');
    });

    it('should detect Japanese', () => {
      const text = 'こんにちは、ありがとう';
      const language = detectLanguageFromText(text);
      expect(language).toBe('ja');
    });

    it('should detect Korean', () => {
      const text = '안녕하세요, 감사합니다';
      const language = detectLanguageFromText(text);
      expect(language).toBe('ko');
    });

    it('should default to English for unknown text', () => {
      const text = 'xyz abc def';
      const language = detectLanguageFromText(text);
      expect(language).toBe('en');
    });

    it('should be case insensitive', () => {
      const text = 'HOLA GRACIAS';
      const language = detectLanguageFromText(text);
      expect(language).toBe('es');
    });
  });

  describe('calculateLanguageConfidence', () => {
    it('should calculate higher confidence for longer text', () => {
      const shortText = 'Hi';
      const longText = 'Hello, how are you doing today? I hope everything is going well.';
      
      const shortConfidence = calculateLanguageConfidence(shortText, 'en');
      const longConfidence = calculateLanguageConfidence(longText, 'en');
      
      expect(longConfidence).toBeGreaterThan(shortConfidence);
    });

    it('should calculate higher confidence for more words', () => {
      const fewWords = 'Hello world';
      const manyWords = 'Hello world how are you doing today I am fine thank you';
      
      const fewConfidence = calculateLanguageConfidence(fewWords, 'en');
      const manyConfidence = calculateLanguageConfidence(manyWords, 'en');
      
      expect(manyConfidence).toBeGreaterThan(fewConfidence);
    });

    it('should increase confidence for language-specific indicators', () => {
      const textWithIndicators = 'Hello the and or but in on at to';
      const textWithoutIndicators = 'xyz abc def ghi jkl';
      
      const withIndicatorsConfidence = calculateLanguageConfidence(textWithIndicators, 'en');
      const withoutIndicatorsConfidence = calculateLanguageConfidence(textWithoutIndicators, 'en');
      
      expect(withIndicatorsConfidence).toBeGreaterThan(withoutIndicatorsConfidence);
    });

    it('should cap confidence at 1.0', () => {
      const veryLongText = 'Hello world '.repeat(100) + 'the and or but in on at to';
      const confidence = calculateLanguageConfidence(veryLongText, 'en');
      
      expect(confidence).toBeLessThanOrEqual(1.0);
    });
  });

  describe('simulateLanguageDetection', () => {
    it('should detect supported language with high confidence', async () => {
      const result = await simulateLanguageDetection(
        'Hola, ¿cómo estás?',
        ['en', 'es', 'fr'],
        0.7,
        'en'
      );
      
      expect(result.language).toBe('es');
      expect(result.confidence).toBeGreaterThanOrEqual(0.7);
      expect(result.isSupported).toBe(true);
    });

    it('should use fallback for unsupported language', async () => {
      const result = await simulateLanguageDetection(
        'Hola, ¿cómo estás?',
        ['en', 'fr'], // Spanish not supported
        0.7,
        'en'
      );
      
      expect(result.language).toBe('en'); // Fallback
      expect(result.isSupported).toBe(true);
    });

    it('should use fallback for low confidence', async () => {
      const result = await simulateLanguageDetection(
        'xyz', // Unknown text
        ['en', 'es', 'fr'],
        0.9, // High threshold
        'en'
      );
      
      expect(result.language).toBe('en'); // Fallback
      expect(result.isSupported).toBe(true);
    });

    it('should handle empty text', async () => {
      const result = await simulateLanguageDetection(
        '',
        ['en', 'es', 'fr'],
        0.7,
        'en'
      );
      
      expect(result.language).toBe('en'); // Fallback
      expect(result.confidence).toBeGreaterThan(0);
    });
  });

  describe('Tool Handler', () => {
    it('should process valid input successfully', async () => {
      const input = {
        text: 'Hola, ¿cómo estás?',
        supportedLanguages: ['en', 'es', 'fr'],
        confidenceThreshold: 0.7
      };

      const result = await languageDetectionTool.handler(input);
      
      expect(result.language).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.isSupported).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
      expect(result.modelUsed).toBe('default-detector');
    });

    it('should handle empty text', async () => {
      const input = {
        text: ''
      };

      const result = await languageDetectionTool.handler(input);
      
      expect(result.language).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should include processing metadata', async () => {
      const input = {
        text: 'Hello world',
        model: 'custom-detector'
      };

      const result = await languageDetectionTool.handler(input);
      
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
      expect(result.modelUsed).toBe('custom-detector');
    });

    it('should use default values when not provided', async () => {
      const input = {
        text: 'Hello world'
      };

      const result = await languageDetectionTool.handler(input);
      
      expect(result.language).toBeDefined();
      expect(result.isSupported).toBeDefined();
      expect(result.modelUsed).toBe('default-detector');
    });
  });

  describe('Integration with AI SDK patterns', () => {
    it('should simulate tool call execution', async () => {
      // Simulate how this tool would be called by an AI SDK
      const toolCall = {
        name: 'language-detection',
        arguments: {
          text: 'Hola, ¿cómo estás?',
          supportedLanguages: ['en', 'es', 'fr'],
          confidenceThreshold: 0.7
        }
      };

      const result = await languageDetectionTool.handler(toolCall.arguments);
      
      expect(result.language).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.isSupported).toBeDefined();
    });

    it('should handle multilingual text detection', async () => {
      const input = {
        text: 'Hello world! Hola mundo! Bonjour monde!',
        supportedLanguages: ['en', 'es', 'fr', 'de'],
        confidenceThreshold: 0.5
      };

      const result = await languageDetectionTool.handler(input);
      
      expect(result.language).toBeDefined();
      expect(['en', 'es', 'fr']).toContain(result.language);
      expect(result.isSupported).toBe(true);
    });
  });
});