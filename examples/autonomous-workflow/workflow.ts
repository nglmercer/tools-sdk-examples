/**
 * Main workflow orchestration
 * 
 * This module contains the main workflow execution logic
 * Supports both tool-based and LLM-powered (LongCat) analysis
 */
import type { ToolDispatcher } from '../../src/index.ts';
import type { WorkflowState, CommentAnalysis, LongCatWorkflowConfig } from './types.ts';
import { generateComments, randomDelay } from './data.ts';
import { analyzeComment, analyzeCommentWithLLM } from './analysis.ts';
import { processComment, processBatch, checkPendingComments } from './processing.ts';

/**
 * Create initial workflow state
 */
export function createInitialState(): WorkflowState {
  return {
    comments: generateComments(),
    analyzedComments: [],
    pendingQueue: [],
    processedQueue: [],
    context: {
      messages: [],
      maxHistory: 20,
      batchThreshold: 3
    },
    decisions: [],
    batchStartTime: Date.now()
  };
}

/**
 * Print workflow summary
 */
export function printSummary(state: WorkflowState): void {
  console.log('\n📊 Analysis Summary:');
  const typeCount: Record<string, number> = {};
  const priorityCount: Record<string, number> = {};

  for (const analyzed of state.analyzedComments) {
    const type = analyzed.analysis.type;
    const priority = analyzed.analysis.priority;
    typeCount[type] = (typeCount[type] || 0) + 1;
    priorityCount[`P${priority}`] = (priorityCount[`P${priority}`] || 0) + 1;
  }

  console.log('   Types:', Object.entries(typeCount).map(([type, count]) => `${type}: ${count}`).join(', '));
  console.log('   Priorities:', Object.entries(priorityCount).map(([p, count]) => `${count} ${p}`).join(', '));

  console.log('\n🏁 Workflow completed!');
  console.log(`   Total comments: ${state.comments.length}`);
  console.log(`   Processed: ${state.processedQueue.length}`);
  console.log(`   Pending: ${state.pendingQueue.length}`);
  console.log(`   Decisions: ${state.decisions.length}`);
}

/**
 * Main workflow execution
 * @param dispatcher - Tool dispatcher for rule-based tools
 * @param config - Optional LongCat configuration for LLM-powered analysis
 */
export async function runAutonomousWorkflow(
  dispatcher: ToolDispatcher, 
  config?: LongCatWorkflowConfig
): Promise<WorkflowState> {
  const useLLM = config?.useLLM && !!config?.apiKey;
  
  console.log('🚀 Starting Autonomous Comment Workflow');
  console.log('='.repeat(60));
  console.log(`📋 Workflow: Receive 20 comments, analyze with ${useLLM ? 'LongCat LLM' : 'tools'}, decide response`);
  if (useLLM && config?.model) {
    console.log(`🤖 Using model: ${config.model}`);
  }
  console.log('='.repeat(60));

  // Initialize state
  const state = createInitialState();

  console.log('\n📨 Generated 20 comments for processing\n');

  // Analyze all comments
  if (useLLM) {
    console.log('🔍 Analyzing all comments with LongCat LLM...');
    console.log(`   Model: ${config.model || 'LongCat-Flash-Chat'}\n`);
  } else {
    console.log('🔍 Analyzing all comments with tools...');
    console.log('   Using: classification, language-detection, selection, sentiment-analysis, priority-scorer\n');
  }

  const startTime = Date.now();
  
  // Analyze all comments
  for (const comment of state.comments) {
    await randomDelay(50, 300);
    const analyzed = await analyzeComment(dispatcher, comment, config);
    state.analyzedComments.push(analyzed);
    
    const analysisMethod = useLLM ? '🤖' : '🔧';
    console.log(`   ${analysisMethod} Analyzed: "${comment.content.substring(0, 40)}..." [${analyzed.analysis.type}, P${analyzed.analysis.priority}]`);
  }

  const analysisTime = Date.now() - startTime;
  console.log(`\n✅ Analyzed ${state.comments.length} comments in ${analysisTime}ms\n`);

  // Process each comment
  for (const analyzedComment of state.analyzedComments) {
    await randomDelay(100, 500);
    await processComment(dispatcher, analyzedComment, state);

    // Process batch if threshold reached
    if (state.pendingQueue.length >= state.context.batchThreshold) {
      await processBatch(dispatcher, state);
    }
  }

  // Check for remaining comments
  const hasMore = await checkPendingComments(dispatcher, state);
  
  if (hasMore) {
    console.log('\n🔄 Processing remaining batched comments...');
    await processBatch(dispatcher, state);
  }

  // Print summary
  printSummary(state);

  return state;
}
