/**
 * Autonomous Comment Workflow Example (Modular Version)
 *
 * This example demonstrates:
 * - Using ToolBuilder to create custom tools with fluent API
 * - Using ToolRegistry for better tool management
 * - Using ToolDispatcher for dispatching tools
 * - Event handling for tool execution
 * - Modular architecture for maintainability
 * 
 * @example
 * ```ts
 * // Run the workflow
 * import { run } from './autonomous-workflow/index.ts';
 * await run();
 * ```
 */

import { 
  ToolDispatcher, 
  ToolRegistry,
  conversationalTool,
  Tool
} from '../../src/index.ts';
import { sentimentTool, priorityScorerTool } from './tools.ts';
import { runAutonomousWorkflow, createInitialState, printSummary } from './workflow.ts';
import { analyzeComment, analyzeComments, analyzeCommentWithLLM } from './analysis.ts';
import { makeDecision, getDecisionStats } from './decision.ts';
import { processComment, processBatch, checkPendingComments } from './processing.ts';
import { generateComments, randomDelay } from './data.ts';
import { LongCatWorkflowConfig } from './types.ts';
import { LongCatModels } from '../../src/providers/longcat.ts';

// ============================================
// SECTION: Registry and Dispatcher Setup
// ============================================

/**
 * Create a custom registry with workflow-specific tools
 */
export function createWorkflowRegistry(): ToolRegistry {
  return new ToolRegistry()
    .register('sentiment-analysis', sentimentTool)
    .register('priority-scorer', priorityScorerTool)
    .register('conversational', conversationalTool as Tool)
    .categorize('analysis', 'sentiment-analysis', 'priority-scorer')
    .categorize('core', 'conversational');
}

/**
 * Create a configured dispatcher for the workflow
 */
export function createWorkflowDispatcher(): ToolDispatcher {
  // Create a new ToolDispatcher which auto-loads default tools
  const dispatcher = new ToolDispatcher();
  
  // Also register custom workflow tools
  dispatcher.registerTool('sentiment-analysis', sentimentTool);
  dispatcher.registerTool('priority-scorer', priorityScorerTool);

  // Add event handlers for debugging
  dispatcher.on('beforeExecute', (data) => {
    const { toolName } = data as { toolName: string };
    console.log(`[Event] Executing: ${toolName}`);
  });

  dispatcher.on('afterExecute', (data) => {
    const { toolName, executionTime } = data as { toolName: string; executionTime: number };
    console.log(`[Event] Completed: ${toolName} in ${executionTime}ms`);
  });

  return dispatcher;
}

// ============================================
// SECTION: Main Entry Point
// ============================================

/**
 * Run the autonomous workflow (tool-based analysis)
 */
export async function run(): Promise<void> {
  const dispatcher = createWorkflowDispatcher();
  await runAutonomousWorkflow(dispatcher);
}

/**
 * Run with custom dispatcher
 */
export async function runWithDispatcher(dispatcher: ToolDispatcher): Promise<void> {
  await runAutonomousWorkflow(dispatcher);
}

/**
 * Run the autonomous workflow with LongCat LLM-powered analysis
 * 
 * @param config - LongCat configuration (apiKey, model, etc.)
 * 
 * @example
 * ```ts
 * import { runWithLongCat, LongCatModels } from './autonomous-workflow/index.ts';
 * 
 * await runWithLongCat({
 *   apiKey: process.env.LONGCAT_API_KEY,
 *   model: LongCatModels.FLASH_CHAT,
 *   useLLM: true
 * });
 * ```
 */
export async function runWithLongCat(config: LongCatWorkflowConfig): Promise<void> {
  const dispatcher = createWorkflowDispatcher();
  await runAutonomousWorkflow(dispatcher, {
    ...config,
    useLLM: true
  });
}

/**
 * Run the workflow with a specific LongCat model
 * 
 * @param model - The LongCat model to use
 * @param apiKey - Optional API key (falls back to env)
 */
export async function runWithModel(
  model: typeof LongCatModels[keyof typeof LongCatModels],
  apiKey?: string
): Promise<void> {
  const dispatcher = createWorkflowDispatcher();
  await runAutonomousWorkflow(dispatcher, {
    apiKey: apiKey || process.env.api_key,
    model,
    useLLM: true
  });
}

// ============================================
// SECTION: Exports
// ============================================

// Re-export all modules for external use
export {
  // Types
  type Comment,
  type CommentAnalysis,
  type WorkflowState,
  type WorkflowDecision,
  type SentimentResult,
  type PriorityResult,
  type LongCatWorkflowConfig
} from './types.ts';

// Re-export LongCat models
export { LongCatModels } from '../../src/providers/longcat.ts';

// Tools
export {
  sentimentTool,
  priorityScorerTool,
  createSentimentTool,
  createPriorityScorerTool,
  SentimentInputSchema,
  PriorityInputSchema
} from './tools.ts';

// Analysis functions
export {
  analyzeComment,
  analyzeComments,
  analyzeCommentSentiment,
  analyzeCommentPriority,
  analyzeCommentType,
  analyzeLanguage,
  analyzeCommentWithLLM
} from './analysis.ts';

// Decision functions
export {
  makeDecision,
  getDecisionStats
} from './decision.ts';

// Processing functions
export {
  processComment,
  processBatch,
  checkPendingComments
} from './processing.ts';

// Data utilities
export {
  generateComments,
  randomDelay
} from './data.ts';

// Workflow functions
export {
  createInitialState,
  printSummary,
  runAutonomousWorkflow
} from './workflow.ts';

// LongCat AI-powered workflow
export {
  LongCatWorkflow,
  createLongCatWorkflow,
  runLongCatWorkflow,
  createAISentimentTool,
  createAIPriorityScorer,
  createAIClassificationTool,
  type LongCatWorkflowConfig as AIWorkflowConfig
} from './longcat-workflow.ts';

// Run if executed directly
if (import.meta.main) {
  run().catch(console.error);
}
