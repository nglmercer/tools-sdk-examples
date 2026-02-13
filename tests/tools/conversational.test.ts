import { describe, it, expect, beforeEach, vi } from 'vitest';
import { conversationalTool, simulateAIResponse, updateConversationContext } from '../../src/tools/conversational.ts';
import { ConversationalInputSchema } from '../../src/tools/conversational.ts';

describe('Conversational Tool', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Schema Validation', () => {
    it('should validate correct input', () => {
      const validInput = {
        message: 'Hello, how are you?',
        language: 'en',
        maxTokens: 100
      };

      const result = ConversationalInputSchema.parse(validInput);
      expect(result).toEqual(validInput);
    });

    it('should reject invalid input', () => {
      const invalidInput = {
        message: 123, // Should be string
        language: 'en'
      };

      expect(() => ConversationalInputSchema.parse(invalidInput)).toThrow();
    });

    it('should accept optional parameters', () => {
      const minimalInput = {
        message: 'Hello'
      };

      const result = ConversationalInputSchema.parse(minimalInput);
      expect(result.message).toBe('Hello');
      expect(result.language).toBeUndefined();
    });
  });

  describe('simulateAIResponse', () => {
    it('should return appropriate response for hello', async () => {
      const response = await simulateAIResponse('hello there', undefined, 'en');
      expect(response).toHaveProperty('cleanText');
      expect(response).toHaveProperty('lang', 'en');
      expect(response.cleanText).toContain('Hey there');
    });

    it('should return appropriate response for help', async () => {
      const response = await simulateAIResponse('I need help', undefined, 'en');
      expect(response).toHaveProperty('cleanText');
      expect(response).toHaveProperty('lang', 'en');
      expect(response.cleanText).toContain('help');
    });

    it('should return appropriate response for bye', async () => {
      const response = await simulateAIResponse('goodbye', undefined, 'en');
      expect(response).toHaveProperty('cleanText');
      expect(response).toHaveProperty('lang', 'en');
    });

    it('should return default response for unknown input', async () => {
      const response = await simulateAIResponse('random text', undefined, 'en');
      expect(response).toHaveProperty('cleanText');
      expect(response).toHaveProperty('lang', 'en');
      expect(response.cleanText).toContain('random text');
    });

    it('should be case insensitive', async () => {
      const response = await simulateAIResponse('HELLO', undefined, 'en');
      expect(response).toHaveProperty('cleanText');
      expect(response).toHaveProperty('lang', 'en');
    });
  });

  describe('updateConversationContext', () => {
    it('should create new context when none exists', () => {
      const result = updateConversationContext('Hello', 'Hi there!', undefined);
      
      expect(result.messages).toHaveLength(2);
      expect(result.messages[0].role).toBe('user');
      expect(result.messages[0].content).toBe('Hello');
      expect(result.messages[1].role).toBe('assistant');
      expect(result.messages[1].content).toBe('Hi there!');
      expect(result.maxHistory).toBe(10);
      expect(result.language).toBe('en');
    });

    it('should update existing context', () => {
      const existingContext = {
        messages: [
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          { id: '1', role: 'user' as const, content: 'Hi', timestamp: 1000 }
        ],
        maxHistory: 5,
        language: 'es'
      };

      const result = updateConversationContext('How are you?', 'I am fine', existingContext);
      
      expect(result.messages).toHaveLength(3);
      expect(result.messages[1].role).toBe('user');
      expect(result.messages[1].content).toBe('How are you?');
      expect(result.messages[2].role).toBe('assistant');
      expect(result.messages[2].content).toBe('I am fine');
      expect(result.maxHistory).toBe(5);
      expect(result.language).toBe('es');
    });

    it('should respect maxHistory limit', () => {
      const existingContext: { messages: Array<{ id: string; role: 'user' | 'assistant' | 'system'; content: string; timestamp: number }>; maxHistory: number; language: string } = {
        messages: Array.from({ length: 10 }, (_, i) => ({
          id: `${i}`,
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `Message ${i}`,
          timestamp: i * 1000
        })),
        maxHistory: 10,
        language: 'en'
      };

      const result = updateConversationContext('New message', 'New response', existingContext);
      
      expect(result.messages).toHaveLength(10);
      expect(result.messages[0].content).toBe('Message 2'); // Oldest message removed
      expect(result.messages[9].content).toBe('New response');
    });
  });

  describe('Tool Handler', () => {
    it('should process valid input successfully', async () => {
      const input = {
        message: 'Hello',
        language: 'en'
      };

      const result = await conversationalTool.handler(input);
      
      expect(result.response).toBeDefined();
      expect(result.updatedContext).toBeDefined();
      expect(result.updatedContext.messages).toHaveLength(2);
      expect(result.metadata!.processingTime).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty message', async () => {
      const input = {
        message: ''
      };

      const result = await conversationalTool.handler(input);
      
      expect(result.response).toBeDefined();
      expect(result.updatedContext).toBeDefined();
    });

    it('should include processing metadata', async () => {
      const input = {
        message: 'Hello'
      };

      const result = await conversationalTool.handler(input);
      
      expect(result.metadata).toBeDefined();
      expect(result.metadata!.processingTime).toBeGreaterThanOrEqual(0);
    });

    it('should maintain conversation state', async () => {
      const firstInput = {
        message: 'Hello'
      };

      const firstResult = await conversationalTool.handler(firstInput);
      
      const secondInput = {
        message: 'How are you?',
        context: firstResult.updatedContext
      };

      const secondResult = await conversationalTool.handler(secondInput);
      
      expect(secondResult.updatedContext.messages).toHaveLength(4);
      expect(secondResult.updatedContext.messages[0].content).toBe('Hello');
      expect(secondResult.updatedContext.messages[2].content).toBe('How are you?');
    });
  });

  describe('Integration with AI SDK patterns', () => {
    it('should mock LLM calls for testing', async () => {
      // Test that the handler returns a response for any input
      const input = {
        message: 'Test message'
      };

      const result = await conversationalTool.handler(input);
      
      expect(result.response).toBeDefined();
      expect(typeof result.response).toBe('string');
      expect(result.response.length).toBeGreaterThan(0);
    });

    it('should handle tool call simulation', async () => {
      // Test that the tool can be called as part of a tool call simulation
      const toolCall = {
        name: 'conversational',
        arguments: {
          message: 'Hello from tool call'
        }
      };

      const result = await conversationalTool.handler(toolCall.arguments);
      
      expect(result.response).toBeDefined();
      expect(result.updatedContext).toBeDefined();
    });
  });
});