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
  ToolRegistry
} from '../../src/index.ts';
import { sentimentTool, priorityScorerTool } from './tools.ts';
import { runAutonomousWorkflow, createInitialState, printSummary } from './workflow.ts';
import { analyzeComment, analyzeComments } from './analysis.ts';
import { makeDecision, getDecisionStats } from './decision.ts';
import { processComment, processBatch, checkPendingComments } from './processing.ts';
import { generateComments, randomDelay } from './data.ts';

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
    .categorize('analysis', 'sentiment-analysis', 'priority-scorer');
}

/**
 * Create a configured dispatcher for the workflow
 */
export function createWorkflowDispatcher(): ToolDispatcher {
  const registry = createWorkflowRegistry();
  const dispatcher = new ToolDispatcher(registry);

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
 * Run the autonomous workflow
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
  type PriorityResult
} from './types.ts';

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
  analyzeLanguage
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

// Run if executed directly
if (import.meta.main) {
  run().catch(console.error);
}
