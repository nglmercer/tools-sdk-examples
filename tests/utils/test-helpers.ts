/**
 * Test Utilities and Helpers
 * Common utilities for testing AI SDK tools
 */

import { generateText, tool } from 'ai';
import { defaultDispatcher } from '../../src/utils/tool-dispatcher.ts';
import type { DispatchResult } from '../../src/types/index.ts';

/**
 * Convert a dispatcher tool to AI SDK format
 */
export function convertToAISDKTool(toolName: string) {
  const toolInfo = defaultDispatcher.getToolInfo(toolName);
  
  if (!toolInfo) {
    throw new Error(`Tool ${toolName} not found`);
  }

  return tool({
    description: toolInfo.description,
    parameters: toolInfo.schema,
    execute: async (params: Record<string, unknown>) => {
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

/**
 * Create a mock tool for testing without actual dispatcher
 */
export function createMockTool<T = Record<string, unknown>>(
  name: string,
  execute: (params: T) => Promise<Record<string, unknown>>
) {
  return tool({
    description: `Mock tool: ${name}`,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    parameters: {} as any,
    execute: async (params: T) => execute(params),
  });
}

/**
 * Wait for a specified duration
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Measure execution time of an async function
 */
export async function measureTime<T>(fn: () => Promise<T>): Promise<{ result: T; time: number }> {
  const start = Date.now();
  const result = await fn();
  const time = Date.now() - start;
  return { result, time };
}

/**
 * Retry a function until it succeeds or times out
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 5,
  delay: number = 100
): Promise<T> {
  let lastError: Error | undefined;
  
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (i < maxAttempts - 1) {
        await wait(delay);
      }
    }
  }
  
  throw lastError;
}

/**
 * Create a test fixture for tool dispatch
 */
export interface DispatchFixture {
  toolName: string;
  parameters: Record<string, unknown>;
  options?: {
    logExecution?: boolean;
    validateSchema?: boolean;
  };
}

export function createDispatchFixture(fixture: DispatchFixture) {
  return {
    ...fixture,
    options: {
      logExecution: true,
      validateSchema: true,
      ...fixture.options,
    },
  };
}

/**
 * Assert tool dispatch result
 */
export function assertDispatchSuccess(result: DispatchResult): void {
  expect(result.success).toBe(true);
  expect(result.result).toBeDefined();
  expect(result.error).toBeUndefined();
}

/**
 * Assert tool dispatch failure
 */
export function assertDispatchFailure(result: DispatchResult): void {
  expect(result.success).toBe(false);
  expect(result.error).toBeDefined();
}

/**
 * Cast dispatch result to a specific type
 */
export function castDispatchResult<T>(result: DispatchResult): T {
  if (!result.success) {
    throw new Error(`Dispatch failed: ${result.error}`);
  }
  return result.result as T;
}

/**
 * Generate test data for language detection
 */
export const languageDetectionTestCases = [
  { text: 'Hola, ¿cómo estás?', expected: 'es', description: 'Spanish' },
  { text: 'Bonjour, comment allez-vous?', expected: 'fr', description: 'French' },
  { text: 'Hello, how are you?', expected: 'en', description: 'English' },
  { text: 'Hallo, wie geht es Ihnen?', expected: 'de', description: 'German' },
  { text: 'Ciao, come stai?', expected: 'it', description: 'Italian' },
  { text: 'Olá, como você está?', expected: 'pt', description: 'Portuguese' },
];

/**
 * Generate test data for classification
 */
export const classificationTestCases = [
  { 
    text: 'The new iPhone features an amazing camera system',
    categories: ['technology', 'sports', 'finance', 'politics'],
    description: 'Technology classification'
  },
  { 
    text: 'The team won the championship in overtime',
    categories: ['technology', 'sports', 'finance', 'politics'],
    description: 'Sports classification'
  },
  { 
    text: 'The stock market reached new highs today amid economic recovery',
    categories: ['technology', 'sports', 'finance', 'politics'],
    description: 'Finance classification'
  },
];

/**
 * Generate test data for selection
 */
export const selectionTestCases = [
  {
    type: 'history' as const,
    data: [
      { id: 1, name: 'Item 1', timestamp: 1000 },
      { id: 2, name: 'Item 2', timestamp: 2000 },
      { id: 3, name: 'Item 3', timestamp: 3000 },
    ],
    description: 'History selection'
  },
  {
    type: 'map' as const,
    data: {
      option1: { value: 'A', score: 10 },
      option2: { value: 'B', score: 20 },
      option3: { value: 'C', score: 15 },
    },
    description: 'Map selection'
  },
  {
    type: 'function' as const,
    data: { result: 'success', value: 42 },
    description: 'Function output selection'
  },
];
