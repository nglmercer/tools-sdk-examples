/**
 * Autonomous Comment Workflow Example
 *
 * This is the main entry point that re-exports from the modular structure.
 * The implementation has been refactored into separate modules for better maintainability:
 * 
 * - types.ts: All TypeScript interfaces and types
 * - tools.ts: Custom tool definitions (sentiment, priority scorer)
 * - data.ts: Sample data generation
 * - analysis.ts: Comment analysis functions
 * - decision.ts: Decision engine for workflow routing
 * - processing.ts: Comment processing functions
 * - workflow.ts: Main workflow orchestration
 * - index.ts: Main entry point with all exports
 * 
 * @example
 * ```ts
 * // Run the workflow
 * import { run } from './autonomous-workflow.ts';
 * await run();
 * 
 * // Or use individual components
 * import { analyzeComment, makeDecision } from './autonomous-workflow.ts';
 * ```
 */

// Re-export everything from the modular structure
export * from './autonomous-workflow/index.ts';

// Import for running the example
import { run, createWorkflowDispatcher, runAutonomousWorkflow, runWithLongCat, runWithModel, LongCatModels } from './autonomous-workflow/index.ts';

// Run if executed directly
if (import.meta.main) {
  // Check if LongCat API key is available for LLM-powered workflow
  if (process.env.api_key) {
    console.log('Running with LongCat LLM-powered analysis...\n');
    runWithLongCat({
      apiKey: process.env.api_key,
      model: LongCatModels.FLASH_CHAT,
      useLLM: true
    }).catch(console.error);
  } else {
    console.log('Running with tool-based analysis...\n');
    run().catch(console.error);
  }
}
