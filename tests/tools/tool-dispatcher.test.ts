import { describe, it, expect, beforeEach, vi } from 'vitest';
import { defaultDispatcher } from '../../src/utils/tool-dispatcher.ts';

/**
 * Tool Dispatcher Tests
 * Tests the central dispatcher for all AI SDK tools
 */
describe('Tool Dispatcher', () => {
  describe('Tool Registration', () => {
    it('should have all expected tools registered', () => {
      const tools = defaultDispatcher.getAvailableTools();
      
      expect(tools).toContain('language-detection');
      expect(tools).toContain('classification');
      expect(tools).toContain('selection');
      expect(tools).toContain('conversational');
      expect(tools).toContain('queue');
      expect(tools).toContain('group-manager');
      expect(tools).toContain('ai-orchestrator');
      expect(tools).toContain('self-reference');
    });

    it('should return tool info for registered tools', () => {
      const toolNames = defaultDispatcher.getAvailableTools();
      
      for (const toolName of toolNames) {
        const info = defaultDispatcher.getToolInfo(toolName);
        expect(info).toBeDefined();
        expect(info?.name).toBe(toolName);
        expect(info?.description).toBeDefined();
        expect(info?.schema).toBeDefined();
      }
    });

    it('should return null for unregistered tools', () => {
      const info = defaultDispatcher.getToolInfo('non-existent-tool');
      expect(info).toBeNull();
    });
  });

  describe('Direct Tool Dispatch', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    describe('language-detection', () => {
      it('should detect Spanish correctly', async () => {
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).language).toBe('es');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).isSupported).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).confidence).toBeGreaterThan(0);
        expect(result.toolName).toBe('language-detection');
        expect(result.executionTime).toBeGreaterThan(0);
      });

      it('should detect French correctly', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'language-detection',
          parameters: {
            text: 'Bonjour, comment allez-vous?',
            supportedLanguages: ['en', 'es', 'fr']
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).language).toBe('fr');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).isSupported).toBe(true);
      });

      it('should detect English correctly', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'language-detection',
          parameters: {
            text: 'Hello, how are you?',
            supportedLanguages: ['en', 'es', 'fr']
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).language).toBe('en');
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).isSupported).toBe(true);
      });

      it('should handle unsupported languages', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'language-detection',
          parameters: {
            text: 'Hola, ¿cómo estás?',
            supportedLanguages: ['en', 'fr'] // Spanish not supported
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).isSupported).toBe(true); // Falls back to default
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    describe('classification', () => {
      it('should classify finance text correctly', async () => {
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).category).toBeDefined();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).confidence).toBeGreaterThanOrEqual(0);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).processingTime).toBeGreaterThan(0);
      });

      it('should classify technology text', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'classification',
          parameters: {
            text: 'The new iPhone features an amazing camera system',
            categories: ['technology', 'sports', 'politics'],
            confidenceThreshold: 0.3
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).category).toBeDefined();
      });

      it('should include alternatives when requested', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'classification',
          parameters: {
            text: 'Urgent help needed with production bug',
            categories: ['urgent', 'normal', 'low-priority'],
            confidenceThreshold: 0.3,
            maxAlternatives: 2
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).alternatives).toBeDefined();
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    describe('selection', () => {
      it('should select from history data', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'selection',
          parameters: {
            type: 'history',
            data: [
              { id: 1, name: 'Item 1', timestamp: 1000 },
              { id: 2, name: 'Item 2', timestamp: 2000 },
              { id: 3, name: 'Item 3', timestamp: 3000 }
            ],
            filters: {}
          },
          options: {
            logExecution: true,
            validateSchema: true,
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).selectedItem).toBeDefined();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).confidence).toBeGreaterThan(0);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).reasoning).toBeDefined();
      });

      it('should select from map data', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'selection',
          parameters: {
            type: 'map',
            data: {
              option1: { value: 'A', score: 10 },
              option2: { value: 'B', score: 20 }
            }
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).selectedItem).toBeDefined();
      });

      it('should select from function output', async () => {
        const result = await defaultDispatcher.dispatch({
          toolName: 'selection',
          parameters: {
            type: 'function',
            data: { result: 'success', value: 42 }
          }
        });

        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).selectedItem).toBeDefined();
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    describe('conversational', () => {
      it('should process conversational message', async () => {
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).response).toBeDefined();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).updatedContext).toBeDefined();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((result.result as any).updatedContext.messages).toHaveLength(2);
      });
    });
  });

  describe('Batch Tool Dispatch', () => {
    it('should dispatch multiple tools in batch', async () => {
      const results = await defaultDispatcher.dispatchBatch([
        {
          toolName: 'language-detection',
          parameters: {
            text: 'Hello world',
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
              option1: { value: 'A', score: 10 },
              option2: { value: 'B', score: 20 }
            }
          }
        }
      ]);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((results[0].result as any).language).toBe('en');
      expect(results[1].success).toBe(true);
      expect(results[2].success).toBe(true);
    });

    it('should handle batch with mixed success/failure', async () => {
      const results = await defaultDispatcher.dispatchBatch([
        {
          toolName: 'language-detection',
          parameters: {
            text: 'Hello world'
          }
        },
        {
          toolName: 'invalid-tool',
          parameters: {}
        }
      ]);

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
    });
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

    it('should handle missing required parameters', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {}, // Missing required 'text' and 'categories'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle invalid parameter types', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'language-detection',
        parameters: {
          text: 12345 // Should be string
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

  describe('Performance', () => {
    it('should complete dispatch within reasonable time', async () => {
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

    it('should handle concurrent dispatches', async () => {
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

    it('should include execution metadata', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'language-detection',
        parameters: {
          text: 'Hello world',
        },
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      expect(result.metadata).toBeDefined();
      expect(result.metadata!.schemaValidated).toBe(true);
      expect(result.metadata!.retryAttempts).toBe(0);
    });
  });
});
