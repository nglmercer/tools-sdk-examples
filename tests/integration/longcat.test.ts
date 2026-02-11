import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createLongCat, LongCatModels } from '../../src/providers/longcat.ts';
import { defaultDispatcher } from '../../src/utils/tool-dispatcher.ts';
import { generateText, tool } from 'ai';
import { z } from 'zod';

/**
 * LongCat Integration Tests
 * Tests all AI SDK tools with the LongCat provider
 * 
 * Note: These tests require a valid API key in the .env file
 */

describe('LongCat Integration Tests', () => {
  let longcat: ReturnType<typeof createLongCat>;
  let apiKeyAvailable = false;

  beforeAll(() => {
    // Initialize LongCat provider
    longcat = createLongCat();
    apiKeyAvailable = !!process.env.api_key;
    
    console.log(`LongCat initialized with model: ${longcat.defaultModel}`);
    console.log(`API Key available: ${apiKeyAvailable}`);
  });

  describe('Provider Configuration', () => {
    it('should create LongCat provider with default config', () => {
      expect(longcat).toBeDefined();
      expect(longcat.client).toBeDefined();
      expect(longcat.defaultModel).toBe(LongCatModels.FLASH_CHAT);
    });

    it('should have all expected models available', () => {
      expect(LongCatModels.FLASH_CHAT).toBe('LongCat-Flash-Chat');
      expect(LongCatModels.FLASH_THINKING).toBe('LongCat-Flash-Thinking');
      expect(LongCatModels.FLASH_THINKING_2601).toBe('LongCat-Flash-Thinking-2601');
      expect(LongCatModels.FLASH_LITE).toBe('LongCat-Flash-Lite');
    });

    it('should create model instance', () => {
      const model = longcat.model();
      expect(model).toBeDefined();
    });
  });

  describe('Tool Dispatcher', () => {
    it('should have all tools registered', () => {
      const tools = defaultDispatcher.getAvailableTools();
      expect(tools).toContain('language-detection');
      expect(tools).toContain('classification');
      expect(tools).toContain('selection');
      expect(tools).toContain('conversational');
    });

    it('should get tool info for each tool', () => {
      const tools = ['language-detection', 'classification', 'selection', 'conversational'];
      
      for (const toolName of tools) {
        const info = defaultDispatcher.getToolInfo(toolName);
        expect(info).toBeDefined();
        expect(info?.name).toBe(toolName);
        expect(info?.schema).toBeDefined();
      }
    });
  });

  describe('Direct Tool Dispatch (No LLM)', () => {
    it('should dispatch language-detection tool', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'language-detection',
        parameters: {
          text: 'Hola, ¿cómo estás?',
          supportedLanguages: ['en', 'es', 'fr']
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).language).toBe('es');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).isSupported).toBe(true);
    });

    it('should dispatch classification tool', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {
          text: 'The stock market reached new highs today',
          categories: ['technology', 'sports', 'finance', 'politics'],
          confidenceThreshold: 0.3
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).category).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).confidence).toBeGreaterThanOrEqual(0);
    });

    it('should dispatch selection tool with history', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'selection',
        parameters: {
          type: 'history',
          data: [
            { id: 1, name: 'Item 1', timestamp: 1000 },
            { id: 2, name: 'Item 2', timestamp: 2000 },
            { id: 3, name: 'Item 3', timestamp: 3000 }
          ]
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).selectedItem).toBeDefined();
    });

    it('should dispatch selection tool with map', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'selection',
        parameters: {
          type: 'map',
          data: {
            option1: { value: 'A', score: 10 },
            option2: { value: 'B', score: 20 }
          }
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
    });

    it('should dispatch selection tool with function output', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'selection',
        parameters: {
          type: 'function',
          data: { result: 'success', value: 42 }
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
    });

    it('should dispatch conversational tool', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'conversational',
        parameters: {
          message: 'Hello, how are you?',
          context: {
            messages: [],
            maxHistory: 10
          }
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).response).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).updatedContext).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).updatedContext.messages).toHaveLength(2);
    });
  });

  describe('Batch Tool Dispatch', () => {
    it('should dispatch multiple tools in batch', async () => {
      const results = await defaultDispatcher.dispatchBatch([
        {
          toolName: 'language-detection',
          parameters: {
            text: 'Bonjour le monde',
            supportedLanguages: ['en', 'es', 'fr']
          }
        },
        {
          toolName: 'classification',
          parameters: {
            text: 'The team won the championship',
            categories: ['technology', 'sports', 'finance']
          }
        },
        {
          toolName: 'selection',
          parameters: {
            type: 'map',
            data: {
              option1: { value: 'A' },
              option2: { value: 'B' }
            }
          }
        }
      ]);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((results[0].result as any).language).toBe('fr');
      expect(results[1].success).toBe(true);
      expect(results[2].success).toBe(true);
    });
  });

  // LLM-powered tests - only run if API key is available
  (apiKeyAvailable ? describe : describe.skip)('LLM-Powered Tool Usage', () => {
    // Convert tool to AI SDK format
    function convertToAISDKTool(toolName: string) {
      const toolInfo = defaultDispatcher.getToolInfo(toolName);
      
      if (!toolInfo) {
        throw new Error(`Tool ${toolName} not found`);
      }

      return tool({
        description: toolInfo.description,
        parameters: toolInfo.schema,
        execute: async (params: any) => {
          const result = await defaultDispatcher.dispatch({
            toolName,
            parameters: params,
            options: {
              logExecution: true,
              validateSchema: true,
            }
          });

          if (!result.success) {
            throw new Error(result.error || 'Tool execution failed');
          }

          return result.result;
        },
      });
    }

    it('should use language-detection tool with LLM', async () => {
      const result = await generateText({
        model: longcat.model(LongCatModels.FLASH_CHAT),
        prompt: 'Detect the language of this text: "Bonjour, comment allez-vous?"',
        tools: {
          'language-detection': convertToAISDKTool('language-detection'),
        },
        maxSteps: 3,
      });

      expect(result.text).toBeDefined();
      console.log('Language Detection Result:', result.text);
    }, 30000);

    it('should use classification tool with LLM', async () => {
      const result = await generateText({
        model: longcat.model(LongCatModels.FLASH_CHAT),
        prompt: 'Classify this text into one of these categories [technology, sports, politics]: "The new iPhone features an amazing camera system"',
        tools: {
          'classification': convertToAISDKTool('classification'),
        },
        maxSteps: 3,
      });

      expect(result.text).toBeDefined();
      console.log('Classification Result:', result.text);
    }, 30000);

    it('should use selection tool with LLM', async () => {
      const result = await generateText({
        model: longcat.model(LongCatModels.FLASH_CHAT),
        prompt: 'Select the most recent item from this history: [{"id": 1, "action": "login", "timestamp": 1000}, {"id": 2, "action": "logout", "timestamp": 2000}]',
        tools: {
          'selection': convertToAISDKTool('selection'),
        },
        maxSteps: 3,
      });

      expect(result.text).toBeDefined();
      console.log('Selection Result:', result.text);
    }, 30000);

    it('should use conversational tool with LLM', async () => {
      const result = await generateText({
        model: longcat.model(LongCatModels.FLASH_CHAT),
        prompt: 'Process this conversation and respond to: "Hello, I need help with my account"',
        tools: {
          'conversational': convertToAISDKTool('conversational'),
        },
        maxSteps: 3,
      });

      expect(result.text).toBeDefined();
      console.log('Conversational Result:', result.text);
    }, 30000);

    it('should use multiple tools in a single request', async () => {
      const result = await generateText({
        model: longcat.model(LongCatModels.FLASH_CHAT),
        prompt: 'Analyze this text: "Hola, tengo un problema técnico con mi cuenta". First detect the language, then classify it into [support, sales, technical, other].',
        tools: {
          'language-detection': convertToAISDKTool('language-detection'),
          'classification': convertToAISDKTool('classification'),
        },
        maxSteps: 5,
      });

      expect(result.text).toBeDefined();
      console.log('Multi-tool Result:', result.text);
    }, 60000);
  });

  describe('Error Handling', () => {
    it('should handle invalid tool name', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'invalid-tool',
        parameters: {},
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle invalid parameters', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {
          // Missing required 'text' and 'categories'
        },
        options: {
          validateSchema: true,
        }
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle empty categories array', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {
          text: 'Some text',
          categories: [] // Empty array should fail validation
        },
        options: {
          validateSchema: true,
        }
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Tool Performance', () => {
    it('should complete tool dispatch within reasonable time', async () => {
      const startTime = Date.now();
      
      await defaultDispatcher.dispatch({
        toolName: 'language-detection',
        parameters: {
          text: 'Hello world',
        },
      });

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle concurrent tool dispatches', async () => {
      const promises = Array(5).fill(null).map((_, i) => 
        defaultDispatcher.dispatch({
          toolName: 'language-detection',
          parameters: {
            text: `Test message ${i}`,
          },
        })
      );

      const results = await Promise.all(promises);
      
      for (const result of results) {
        expect(result.success).toBe(true);
      }
    });
  });
});
