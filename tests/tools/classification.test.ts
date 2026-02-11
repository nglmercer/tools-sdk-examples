import { describe, it, expect, beforeEach } from 'vitest';
import { 
  classificationTool, 
  simulateClassification, 
  calculateCategoryScores 
} from '../../src/tools/classification.ts';
import { ClassificationInputSchemaExtended } from '../../src/tools/classification.ts';

describe('Classification Tool', () => {
  beforeEach(() => {
    // Reset any state if needed
  });

  describe('Schema Validation', () => {
    it('should validate correct input', () => {
      const validInput = {
        text: 'This is urgent help needed',
        categories: ['urgent', 'question', 'bug'],
        confidenceThreshold: 0.5,
        model: 'gpt-4',
        temperature: 0.7,
        maxAlternatives: 3
      };

      const result = ClassificationInputSchemaExtended.parse(validInput);
      expect(result).toEqual(validInput);
    });

    it('should accept minimal input', () => {
      const minimalInput = {
        text: 'Help needed',
        categories: ['urgent', 'normal']
      };

      const result = ClassificationInputSchemaExtended.parse(minimalInput);
      expect(result.text).toBe('Help needed');
      expect(result.categories).toEqual(['urgent', 'normal']);
    });

    it('should reject invalid input', () => {
      const invalidInput = {
        text: 123, // Should be string
        categories: ['urgent', 'normal']
      };

      expect(() => ClassificationInputSchemaExtended.parse(invalidInput)).toThrow();
    });

    it('should reject empty categories array', () => {
      const invalidInput = {
        text: 'Help needed',
        categories: []
      };

      expect(() => ClassificationInputSchemaExtended.parse(invalidInput)).toThrow();
    });
  });

  describe('calculateCategoryScores', () => {
    it('should calculate scores for basic text', () => {
      const text = 'Hello world';
      const categories = ['greeting', 'question', 'statement'];
      
      const scores = calculateCategoryScores(text, categories);
      
      expect(scores).toHaveLength(3);
      expect(scores[0][0]).toBe('greeting');
      expect(scores[0][1]).toBeGreaterThan(0);
    });

    it('should detect urgent keywords', () => {
      const text = 'This is urgent and important';
      const categories = ['urgent', 'normal', 'low-priority'];
      
      const scores = calculateCategoryScores(text, categories);
      const urgentScore = scores.find(([cat]) => cat === 'urgent')?.[1] || 0;
      const normalScore = scores.find(([cat]) => cat === 'normal')?.[1] || 0;
      
      expect(urgentScore).toBeGreaterThan(normalScore);
    });

    it('should detect question keywords', () => {
      const text = 'What is this? How does it work?';
      const categories = ['question', 'statement', 'command'];
      
      const scores = calculateCategoryScores(text, categories);
      const questionScore = scores.find(([cat]) => cat === 'question')?.[1] || 0;
      const statementScore = scores.find(([cat]) => cat === 'statement')?.[1] || 0;
      
      expect(questionScore).toBeGreaterThan(statementScore);
    });

    it('should detect error/bug keywords', () => {
      const text = 'There is an error in the system, this is a bug';
      const categories = ['bug', 'feature', 'question'];
      
      const scores = calculateCategoryScores(text, categories);
      const bugScore = scores.find(([cat]) => cat === 'bug')?.[1] || 0;
      const featureScore = scores.find(([cat]) => cat === 'feature')?.[1] || 0;
      
      expect(bugScore).toBeGreaterThan(featureScore);
    });

    it('should handle case insensitive matching', () => {
      const text = 'URGENT HELP NEEDED';
      const categories = ['urgent', 'normal'];
      
      const scores = calculateCategoryScores(text, categories);
      const urgentScore = scores.find(([cat]) => cat === 'urgent')?.[1] || 0;
      
      expect(urgentScore).toBeGreaterThan(0.3);
    });

    it('should assign base score to all categories', () => {
      const text = 'random text';
      const categories = ['cat1', 'cat2', 'cat3'];
      
      const scores = calculateCategoryScores(text, categories);
      
      scores.forEach(([category, score]) => {
        expect(score).toBeGreaterThanOrEqual(0.1); // Base score
      });
    });

    it('should cap scores at 1.0', () => {
      const text = 'urgent urgent urgent urgent urgent urgent urgent urgent urgent urgent';
      const categories = ['urgent', 'normal'];
      
      const scores = calculateCategoryScores(text, categories);
      const urgentScore = scores.find(([cat]) => cat === 'urgent')?.[1] || 0;
      
      expect(urgentScore).toBeLessThanOrEqual(1.0);
    });
  });

  describe('simulateClassification', () => {
    it('should return best category above threshold', async () => {
      const result = await simulateClassification(
        'This is urgent help needed',
        ['urgent', 'normal', 'low-priority'],
        0.3
      );
      
      expect(result.category).toBe('urgent');
      expect(result.confidence).toBeGreaterThan(0.3);
    });

    it('should return best category even below threshold', async () => {
      const result = await simulateClassification(
        'random text',
        ['urgent', 'normal', 'low-priority'],
        0.9 // High threshold
      );
      
      expect(result.category).toBeDefined();
      expect(result.confidence).toBeLessThan(0.9);
    });

    it('should include alternatives', async () => {
      const result = await simulateClassification(
        'This is urgent help needed',
        ['urgent', 'normal', 'low-priority', 'question'],
        0.3,
        'test-model',
        0.7,
        2
      );
      
      expect(result.alternatives).toBeDefined();
      expect(result.alternatives!.length).toBeLessThanOrEqual(2);
    });

    it('should respect maxAlternatives limit', async () => {
      const result = await simulateClassification(
        'This is urgent help needed',
        ['urgent', 'normal', 'low-priority', 'question', 'bug'],
        0.3,
        'test-model',
        0.7,
        1
      );
      
      expect(result.alternatives).toBeDefined();
      expect(result.alternatives!.length).toBeLessThanOrEqual(1);
    });
  });

  describe('Tool Handler', () => {
    it('should process valid input successfully', async () => {
      const input = {
        text: 'This is urgent help needed',
        categories: ['urgent', 'normal', 'low-priority'],
        confidenceThreshold: 0.3
      };

      const result = await classificationTool.handler(input);
      
      expect(result.category).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.processingTime).toBeGreaterThan(0);
      expect(result.modelUsed).toBe('default-classifier');
    });

    it('should handle empty text', async () => {
      const input = {
        text: '',
        categories: ['urgent', 'normal']
      };

      const result = await classificationTool.handler(input);
      
      expect(result.category).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should include processing metadata', async () => {
      const input = {
        text: 'Test message',
        categories: ['urgent', 'normal'],
        model: 'custom-model'
      };

      const result = await classificationTool.handler(input);
      
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
      expect(result.modelUsed).toBe('custom-model');
    });

    it('should handle single category', async () => {
      const input = {
        text: 'This is urgent',
        categories: ['urgent']
      };

      const result = await classificationTool.handler(input);
      
      expect(result.category).toBe('urgent');
      expect(result.confidence).toBeGreaterThan(0);
    });
  });

  describe('Integration with AI SDK patterns', () => {
    it('should simulate tool call execution', async () => {
      // Simulate how this tool would be called by an AI SDK
      const toolCall = {
        name: 'classification',
        arguments: {
          text: 'This is urgent help needed',
          categories: ['urgent', 'normal', 'question'],
          confidenceThreshold: 0.5
        }
      };

      const result = await classificationTool.handler(toolCall.arguments);
      
      expect(result.category).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should handle complex text classification', async () => {
      const input = {
        text: 'I have a critical bug in production that needs immediate attention. The system is down and users cannot access their accounts.',
        categories: ['critical-bug', 'feature-request', 'question', 'documentation'],
        confidenceThreshold: 0.4,
        maxAlternatives: 3
      };

      const result = await classificationTool.handler(input);
      
      expect(result.category).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0.4);
      expect(result.alternatives).toBeDefined();
      expect(result.alternatives!.length).toBeLessThanOrEqual(3);
    });
  });
});