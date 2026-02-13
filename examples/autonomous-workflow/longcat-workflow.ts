/**
 * LongCat-powered Autonomous Workflow
 * 
 * This module provides an AI-enhanced version of the autonomous workflow
 * using the LongCat API for intelligent analysis and decision making.
 * 
 * @example
 * ```ts
 * import { runLongCatWorkflow } from './autonomous-workflow/longcat-workflow.ts';
 * await runLongCatWorkflow();
 * ```
 */

import { generateText, streamText, type CoreMessage } from 'ai';
import { z } from 'zod';
import { createLongCat, LongCatModels, type LongCatModel } from '../../src/providers/longcat.ts';
import { ToolDispatcher, ToolRegistry, ToolBuilder } from '../../src/index.ts';
import type { Comment, CommentAnalysis, SentimentResult, PriorityResult } from './types.ts';
import { generateComments, randomDelay } from './data.ts';

// ============================================
// Configuration
// ============================================

export interface LongCatWorkflowConfig {
  apiKey?: string;
  baseURL?: string;
  model?: LongCatModel;
  maxTokens?: number;
  temperature?: number;
}

// ============================================
// LongCat-powered Tools
// ============================================

/**
 * Create AI-powered sentiment analysis tool using LongCat
 */
export function createAISentimentTool(longcat: ReturnType<typeof createLongCat>) {
  return ToolBuilder.withSchema(
    'ai-sentiment-analysis',
    'Analyzes sentiment using LongCat AI for nuanced understanding',
    z.object({
      text: z.string().describe('The text to analyze'),
      context: z.string().optional().describe('Additional context for analysis')
    }),
    async (params): Promise<SentimentResult & { reasoning: string }> => {
      try {
        const result = await generateText({
          model: longcat.model(),
          prompt: `Analyze the sentiment of this text and respond with ONLY a JSON object:
Text: "${params.text}"
${params.context ? `Context: ${params.context}` : ''}

Respond with JSON format: { "sentiment": "positive|negative|neutral", "score": -1 to 1, "keywords": [], "reasoning": "brief explanation" }`,
          maxTokens: 200,
        });

        try {
          return JSON.parse(result.text);
        } catch {
          // Fallback parsing
          return {
            sentiment: 'neutral',
            score: 0,
            keywords: [],
            reasoning: 'Could not parse AI response'
          };
        }
      } catch (error) {
        return {
          sentiment: 'neutral',
          score: 0,
          keywords: [],
          reasoning: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
        };
      }
    }
  ).metadata({
    version: '1.0.0',
    category: 'ai-analysis',
    provider: 'longcat'
  }).build();
}

/**
 * Create AI-powered priority scorer tool using LongCat
 */
export function createAIPriorityScorer(longcat: ReturnType<typeof createLongCat>) {
  return ToolBuilder.withSchema(
    'ai-priority-scorer',
    'Scores priority using LongCat AI for intelligent assessment',
    z.object({
      content: z.string().describe('The comment content'),
      author: z.string().describe('The comment author'),
      context: z.string().optional().describe('Additional context')
    }),
    async (params): Promise<PriorityResult & { reasoning: string }> => {
      try {
        const result = await generateText({
          model: longcat.model(),
          prompt: `Analyze the priority of this comment and respond with ONLY a JSON object:
Content: "${params.content}"
Author: ${params.author}
${params.context ? `Context: ${params.context}` : ''}

Assign priority 1-5 where:
1 = Very Low (thank you, greetings)
2 = Low (general feedback)
3 = Medium (questions, requests)
4 = High (bugs, issues, problems)
5 = Urgent (critical issues, emergencies)

Respond with JSON format: { "priority": 1-5, "matchedKeywords": [], "reasoning": "brief explanation" }`,
          maxTokens: 200,
        });

        try {
          const parsed = JSON.parse(result.text);
          return {
            priority: Math.min(5, Math.max(1, parsed.priority || 3)),
            matchedKeywords: parsed.matchedKeywords || [],
            reasoning: parsed.reasoning || 'AI analysis'
          };
        } catch {
          return {
            priority: 3,
            matchedKeywords: [],
            reasoning: 'Could not parse AI response, using default priority'
          };
        }
      } catch (error) {
        return {
          priority: 3,
          matchedKeywords: [],
          reasoning: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
        };
      }
    }
  ).metadata({
    version: '1.0.0',
    category: 'ai-analysis',
    provider: 'longcat'
  }).build();
}

/**
 * Create AI-powered classification tool using LongCat
 */
export function createAIClassificationTool(longcat: ReturnType<typeof createLongCat>) {
  return ToolBuilder.withSchema(
    'ai-classification',
    'Classifies text using LongCat AI',
    z.object({
      text: z.string().describe('The text to classify'),
      categories: z.array(z.string()).describe('Possible categories')
    }),
    async (params): Promise<{ category: string; confidence: number; reasoning: string }> => {
      try {
        const result = await generateText({
          model: longcat.model(),
          prompt: `Classify this text into one of these categories: ${params.categories.join(', ')}

Text: "${params.text}"

Respond with ONLY JSON format: { "category": "chosen_category", "confidence": 0-1, "reasoning": "brief explanation" }`,
          maxTokens: 150,
        });

        try {
          return JSON.parse(result.text);
        } catch {
          return {
            category: params.categories[0] || 'unknown',
            confidence: 0.5,
            reasoning: 'Could not parse AI response'
          };
        }
      } catch (error) {
        return {
          category: params.categories[0] || 'unknown',
          confidence: 0,
          reasoning: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
        };
      }
    }
  ).metadata({
    version: '1.0.0',
    category: 'ai-analysis',
    provider: 'longcat'
  }).build();
}

// ============================================
// LongCat Workflow Class
// ============================================

export class LongCatWorkflow {
  private longcat: ReturnType<typeof createLongCat>;
  private dispatcher: ToolDispatcher;
  private config: LongCatWorkflowConfig;

  constructor(config: LongCatWorkflowConfig = {}) {
    this.config = {
      maxTokens: 500,
      temperature: 0.7,
      ...config
    };

    this.longcat = createLongCat({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      model: config.model
    });

    this.dispatcher = this.createDispatcher();
  }

  private createDispatcher(): ToolDispatcher {
    const registry = new ToolRegistry()
      .register('ai-sentiment-analysis', createAISentimentTool(this.longcat))
      .register('ai-priority-scorer', createAIPriorityScorer(this.longcat))
      .register('ai-classification', createAIClassificationTool(this.longcat))
      .categorize('ai-analysis', 'ai-sentiment-analysis', 'ai-priority-scorer', 'ai-classification');

    const dispatcher = new ToolDispatcher(registry);

    // Add event handlers
    dispatcher.on('beforeExecute', (data) => {
      const { toolName } = data as { toolName: string };
      console.log(`  🤖 [LongCat] Executing: ${toolName}`);
    });

    dispatcher.on('afterExecute', (data) => {
      const { toolName, executionTime } = data as { toolName: string; executionTime: number };
      console.log(`  ✅ [LongCat] Completed: ${toolName} in ${executionTime}ms`);
    });

    return dispatcher;
  }

  /**
   * Analyze a comment using LongCat AI
   */
  async analyzeComment(comment: Comment): Promise<Comment & { analysis: CommentAnalysis }> {
    const [sentimentResult, priorityResult, classificationResult] = await Promise.all([
      this.dispatcher.dispatch({
        toolName: 'ai-sentiment-analysis',
        parameters: { text: comment.content }
      }),
      this.dispatcher.dispatch({
        toolName: 'ai-priority-scorer',
        parameters: { content: comment.content, author: comment.author }
      }),
      this.dispatcher.dispatch({
        toolName: 'ai-classification',
        parameters: {
          text: comment.content,
          categories: ['question', 'request', 'statement', 'greeting', 'complaint', 'feedback']
        }
      })
    ]);

    const sentiment = sentimentResult.result as SentimentResult & { reasoning: string };
    const priority = priorityResult.result as PriorityResult & { reasoning: string };
    const classification = classificationResult.result as { category: string; confidence: number };

    return {
      ...comment,
      analysis: {
        type: classification.category as CommentAnalysis['type'],
        language: 'en', // Default, could add language detection
        priority: priority.priority,
        confidence: classification.confidence,
        aiReasoning: {
          sentiment: sentiment.reasoning,
          priority: priority.reasoning
        }
      }
    };
  }

  /**
   * Generate AI response for a comment
   */
  async generateResponse(comment: Comment, analysis: CommentAnalysis): Promise<string> {
    const result = await generateText({
      model: this.longcat.model(),
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant responding to user comments. Be concise and friendly.'
        },
        {
          role: 'user',
          content: `Comment from ${comment.author}: "${comment.content}"
          
Analysis: ${analysis.type}, Priority: ${analysis.priority}, Sentiment: ${analysis.confidence > 0.5 ? 'positive' : analysis.confidence < -0.5 ? 'negative' : 'neutral'}

Generate an appropriate response:`
        }
      ] as CoreMessage[],
      maxTokens: this.config.maxTokens,
    });

    return result.text;
  }

  /**
   * Run the full workflow
   */
  async run(comments?: Comment[]): Promise<{
    analyzedComments: Array<Comment & { analysis: CommentAnalysis } & { response?: string }>;
    summary: {
      total: number;
      byType: Record<string, number>;
      byPriority: Record<string, number>;
      averageConfidence: number;
    };
  }> {
    console.log('🚀 Starting LongCat AI-Powered Workflow');
    console.log('='.repeat(60));
    console.log(`📋 Model: ${this.longcat.defaultModel}`);
    console.log('='.repeat(60));

    const commentsToProcess = comments || generateComments();
    console.log(`\n📨 Processing ${commentsToProcess.length} comments with AI\n`);

    const analyzedComments: Array<Comment & { analysis: CommentAnalysis } & { response?: string }> = [];

    for (const comment of commentsToProcess) {
      await randomDelay(100, 300);
      
      console.log(`\n📝 Analyzing: "${comment.content.substring(0, 50)}..."`);
      
      const analyzed = await this.analyzeComment(comment);
      
      // Generate response for high priority items
      if (analyzed.analysis.priority >= 4) {
        console.log('  ⚡ High priority - generating AI response...');
        const response = await this.generateResponse(comment, analyzed.analysis);
        analyzedComments.push({ ...analyzed, response });
        console.log(`  💬 Response: ${response.substring(0, 100)}...`);
      } else {
        analyzedComments.push(analyzed);
      }
    }

    // Calculate summary
    const byType: Record<string, number> = {};
    const byPriority: Record<string, number> = {};
    let totalConfidence = 0;

    for (const item of analyzedComments) {
      byType[item.analysis.type] = (byType[item.analysis.type] || 0) + 1;
      byPriority[`P${item.analysis.priority}`] = (byPriority[`P${item.analysis.priority}`] || 0) + 1;
      totalConfidence += item.analysis.confidence;
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 AI Analysis Summary:');
    console.log('='.repeat(60));
    console.log(`   Total processed: ${analyzedComments.length}`);
    console.log(`   Types: ${Object.entries(byType).map(([k, v]) => `${k}: ${v}`).join(', ')}`);
    console.log(`   Priorities: ${Object.entries(byPriority).map(([k, v]) => `${v} ${k}`).join(', ')}`);
    console.log(`   Average confidence: ${(totalConfidence / analyzedComments.length).toFixed(2)}`);
    console.log('='.repeat(60));

    return {
      analyzedComments,
      summary: {
        total: analyzedComments.length,
        byType,
        byPriority,
        averageConfidence: totalConfidence / analyzedComments.length
      }
    };
  }
}

// ============================================
// Factory Functions
// ============================================

export function createLongCatWorkflow(config?: LongCatWorkflowConfig): LongCatWorkflow {
  return new LongCatWorkflow(config);
}

export async function runLongCatWorkflow(config?: LongCatWorkflowConfig): Promise<void> {
  const workflow = new LongCatWorkflow(config);
  await workflow.run();
}

// ============================================
// CLI Entry Point
// ============================================

if (import.meta.main) {
  const apiKey = process.env.api_key;
  
  if (!apiKey) {
    console.error('❌ Error: API key not found. Set api_key in environment.');
    process.exit(1);
  }

  runLongCatWorkflow({ apiKey }).catch(console.error);
}
