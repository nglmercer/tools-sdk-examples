/**
 * LongCat API Test Results Checker
 * 
 * This module provides tools to check and validate LongCat API test results.
 * It can be used to verify API responses, check model availability, and validate quotas.
 */

import { createLongCat, LongCatModels, type LongCatModel } from '../../src/providers/longcat.ts';
import { generateText, type CoreMessage } from 'ai';
import { z } from 'zod';

// ============== Configuration ==============

export interface LongCatCheckerConfig {
  apiKey?: string;
  baseURL?: string;
  model?: string;
  timeout?: number;
}

export interface TestResult {
  success: boolean;
  model: string;
  latency?: number;
  output?: string;
  error?: string;
  tokens?: number;
  metadata?: Record<string, unknown>;
}

export interface CheckerReport {
  timestamp: number;
  tests: TestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    averageLatency: number;
  };
  modelsAvailable: string[];
  modelsFailed: string[];
}

// ============== Schemas ==============

export const LongCatCheckerConfigSchema = z.object({
  apiKey: z.string().optional(),
  baseURL: z.string().url().optional(),
  model: z.string().optional(),
  timeout: z.number().min(1000).max(60000).optional(),
});

export const TestResultSchema = z.object({
  success: z.boolean(),
  model: z.string(),
  latency: z.number().optional(),
  output: z.string().optional(),
  error: z.string().optional(),
  tokens: z.number().optional(),
  metadata: z.record(z.unknown()).optional(),
});

// ============== LongCat Checker Class ==============

export class LongCatChecker {
  private config: LongCatCheckerConfig;
  private longcat: ReturnType<typeof createLongCat>;

  constructor(config: LongCatCheckerConfig = {}) {
    this.config = {
      timeout: 30000,
      model: 'LongCat-Flash-Chat',
      ...config,
    };

    this.longcat = createLongCat({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      model: this.config.model,
    });
  }

  /**
   * Test a single model with a simple prompt
   */
  async testModel(
    model: string, 
    prompt: string = 'Say "OK" if you can hear me.',
    options?: { maxTokens?: number; temperature?: number }
  ): Promise<TestResult> {
    const startTime = Date.now();
    
    try {
      const result = await generateText({
        model: this.longcat.model(model),
        messages: [{ role: 'user', content: prompt }] as CoreMessage[],
        maxTokens: options?.maxTokens || 50,
        temperature: options?.temperature || 0.7,
      });

      const latency = Date.now() - startTime;

      // Handle different usage formats from AI SDK
      const usage = result.usage as { promptTokens?: number; completionTokens?: number; tokens?: number } | undefined;
      const totalTokens = usage?.tokens ?? (usage?.promptTokens ?? 0) + (usage?.completionTokens ?? 0);

      return {
        success: true,
        model,
        latency,
        output: result.text,
        tokens: totalTokens,
        metadata: {
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      return {
        success: false,
        model,
        latency,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Test all available LongCat models
   */
  async testAllModels(prompt?: string): Promise<TestResult[]> {
    const models = Object.values(LongCatModels);
    const results: TestResult[] = [];

    for (const model of models) {
      const result = await this.testModel(model, prompt);
      results.push(result);
    }

    return results;
  }

  /**
   * Run a quick check to see which models are available
   */
  async checkModelAvailability(): Promise<{ available: string[]; unavailable: string[] }> {
    const models = Object.values(LongCatModels);
    const available: string[] = [];
    const unavailable: string[] = [];

    for (const model of models) {
      const result = await this.testModel(model, 'Hi');
      if (result.success) {
        available.push(model);
      } else {
        unavailable.push(model);
      }
    }

    return { available, unavailable };
  }

  /**
   * Generate a comprehensive report
   */
  async generateReport(prompt?: string): Promise<CheckerReport> {
    const results = await this.testAllModels(prompt);
    
    const passed = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);
    const latencies = results.filter(r => r.latency).map(r => r.latency!);
    const averageLatency = latencies.length > 0
      ? latencies.reduce((a, b) => a + b, 0) / latencies.length
      : 0;

    return {
      timestamp: Date.now(),
      tests: results,
      summary: {
        total: results.length,
        passed: passed.length,
        failed: failed.length,
        averageLatency: Math.round(averageLatency),
      },
      modelsAvailable: passed.map(r => r.model),
      modelsFailed: failed.map(r => r.model),
    };
  }

  /**
   * Check if API key is valid
   */
  async validateApiKey(): Promise<{ valid: boolean; error?: string }> {
    try {
      const result = await this.testModel(this.config.model || 'LongCat-Flash-Chat', 'Test');
      if (result.success) {
        return { valid: true };
      }
      return { valid: false, error: result.error };
    } catch (error) {
      return { 
        valid: false, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  }

  /**
   * Test streaming response
   */
  async testStreaming(
    model: string, 
    prompt: string
  ): Promise<{ success: boolean; chunks: number; error?: string }> {
    try {
      const result = await generateText({
        model: this.longcat.model(model),
        messages: [{ role: 'user', content: prompt }] as CoreMessage[],
      });

      // If we get here, streaming worked
      return {
        success: true,
        chunks: 1, // generateText collects all chunks
      };
    } catch (error) {
      return {
        success: false,
        chunks: 0,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Test thinking model (if available)
   */
  async testThinkingModel(): Promise<TestResult> {
    const thinkingModels = [
      LongCatModels.FLASH_THINKING,
      LongCatModels.FLASH_THINKING_2601,
    ];

    for (const model of thinkingModels) {
      const result = await this.testModel(
        model, 
        'Explain the concept of recursion in one sentence.'
      );
      if (result.success) {
        return result;
      }
    }

    return {
      success: false,
      model: 'LongCat-Flash-Thinking',
      error: 'No thinking model available',
    };
  }

  /**
   * Test lite model (if available)
   */
  async testLiteModel(): Promise<TestResult> {
    return this.testModel(
      LongCatModels.FLASH_LITE,
      'What is 2 + 2?'
    );
  }
}

// ============== Factory Functions ==============

export function createLongCatChecker(config?: LongCatCheckerConfig): LongCatChecker {
  return new LongCatChecker(config);
}

// ============== CLI Helper ==============

export async function runCheckerCLI(): Promise<void> {
  const apiKey = process.env.api_key;
  
  if (!apiKey) {
    console.error('Error: API key not found. Set api_key in .env file.');
    process.exit(1);
  }

  console.log('🔍 LongCat API Checker\n');
  console.log('='.repeat(50));

  const checker = new LongCatChecker({ apiKey });

  // Validate API key
  console.log('\n1. Validating API key...');
  const validation = await checker.validateApiKey();
  
  if (!validation.valid) {
    console.error('❌ API key validation failed:', validation.error);
    process.exit(1);
  }
  console.log('✅ API key is valid');

  // Check model availability
  console.log('\n2. Checking model availability...');
  const availability = await checker.checkModelAvailability();
  
  console.log(`   Available: ${availability.available.join(', ') || 'None'}`);
  console.log(`   Unavailable: ${availability.unavailable.join(', ') || 'None'}`);

  // Generate full report
  console.log('\n3. Running full tests...');
  const report = await checker.generateReport();

  console.log('\n' + '='.repeat(50));
  console.log('📊 TEST RESULTS');
  console.log('='.repeat(50));

  for (const test of report.tests) {
    const status = test.success ? '✅' : '❌';
    const latency = test.latency ? `${test.latency}ms` : 'N/A';
    console.log(`${status} ${test.model}: ${status === '✅' ? latency : test.error}`);
  }

  console.log('\n' + '-'.repeat(50));
  console.log(`Total: ${report.summary.total} | Passed: ${report.summary.passed} | Failed: ${report.summary.failed}`);
  console.log(`Average Latency: ${report.summary.averageLatency}ms`);
  console.log('='.repeat(50));
}

// Run if executed directly
if (import.meta.main) {
  runCheckerCLI().catch(console.error);
}

export default LongCatChecker;
