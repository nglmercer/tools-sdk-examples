/**
 * Comment processing functions
 * 
 * This module handles the actual processing of comments based on decisions
 */
import type { ToolDispatcher } from '../../src/index.ts';
import type { CommentAnalysis, WorkflowState, WorkflowDecision } from './types.ts';
import { makeDecision } from './decision.ts';

type AnalyzedComment = {
  id: string;
  author: string;
  content: string;
  analysis: CommentAnalysis;
};

/**
 * Process a single comment based on its analysis
 */
export async function processComment(
  dispatcher: ToolDispatcher,
  analyzedComment: AnalyzedComment,
  state: WorkflowState
): Promise<{ response: string; updatedState: WorkflowState }> {
  console.log(`\n📝 Processing from ${analyzedComment.author}: "${analyzedComment.content}"`);
  console.log(`   🔍 Analysis: type=${analyzedComment.analysis.type}, priority=${analyzedComment.analysis.priority}/5, lang=${analyzedComment.analysis.language}`);
  
  const queueStats = await dispatcher.dispatch({
    toolName: 'queue',
    parameters: { action: 'stats' }
  });

  const pendingCount = state.pendingQueue.length + (((queueStats.result as { stats?: { pending?: number } })?.stats?.pending) || 0);
  console.log(`   📊 Pending queue: ${pendingCount} items`);

  const decision = await makeDecision(
    analyzedComment,
    pendingCount,
    state.context
  );

  state.decisions.push(decision);
  console.log(`   🎯 Decision: ${decision.decision.toUpperCase()}`);
  console.log(`   💭 Reason: ${decision.reason}`);

  switch (decision.decision) {
    case 'respond_now':
      return handleRespondNow(dispatcher, analyzedComment, state);
    case 'wait':
      return handleWait(dispatcher, analyzedComment, state);
    case 'batch':
      return handleBatch(dispatcher, analyzedComment, state);
  }

  return { response: 'No action taken', updatedState: state };
}

/**
 * Handle immediate response
 */
async function handleRespondNow(
  dispatcher: ToolDispatcher,
  analyzedComment: AnalyzedComment,
  state: WorkflowState
): Promise<{ response: string; updatedState: WorkflowState }> {
  const conversationResult = await dispatcher.dispatch({
    toolName: 'conversational',
    parameters: {
      message: `[${analyzedComment.analysis.type.toUpperCase()}] ${analyzedComment.content}`,
      language: analyzedComment.analysis.language,
      context: {
        messages: state.context.messages,
        maxHistory: state.context.maxHistory
      }
    }
  });

  const structuredData = (conversationResult.result as { structured?: { cleanText?: string; lang?: string } })?.structured;
  const response = structuredData?.cleanText || 
    ((conversationResult.result as { response?: string })?.response) ||
    `I understand you're asking about: "${analyzedComment.content}". How can I help you with this?`;
  
  const detectedLang = structuredData?.lang || 'unknown';
  
  console.log(`   🔊 TTS Data: lang="${detectedLang}", cleanText="${response.substring(0, 60)}..."`);
  
  // Update context messages
  state.context.messages.push({
    id: analyzedComment.id,
    role: 'user',
    content: analyzedComment.content,
    timestamp: Date.now()
  });
  
  state.context.messages.push({
    id: `resp_${analyzedComment.id}`,
    role: 'assistant',
    content: response,
    timestamp: Date.now()
  });

  // Trim message history if needed
  if (state.context.messages.length > state.context.maxHistory * 2) {
    state.context.messages = state.context.messages.slice(-state.context.maxHistory * 2);
  }

  state.processedQueue.push(analyzedComment);

  return { response, updatedState: state };
}

/**
 * Handle wait decision - add to pending queue
 */
async function handleWait(
  dispatcher: ToolDispatcher,
  analyzedComment: AnalyzedComment,
  state: WorkflowState
): Promise<{ response: string; updatedState: WorkflowState }> {
  state.pendingQueue.push(analyzedComment);
  
  await dispatcher.dispatch({
    toolName: 'queue',
    parameters: {
      action: 'enqueue',
      items: [analyzedComment],
      options: {
        priority: analyzedComment.analysis.priority,
        metadata: { author: analyzedComment.author, type: analyzedComment.analysis.type }
      }
    }
  });

  return { response: `[QUEUED] Will respond later: "${analyzedComment.content}"`, updatedState: state };
}

/**
 * Handle batch decision - add to batch queue
 */
async function handleBatch(
  dispatcher: ToolDispatcher,
  analyzedComment: AnalyzedComment,
  state: WorkflowState
): Promise<{ response: string; updatedState: WorkflowState }> {
  state.pendingQueue.push(analyzedComment);
  
  await dispatcher.dispatch({
    toolName: 'queue',
    parameters: {
      action: 'enqueue',
      items: [analyzedComment],
      options: {
        priority: analyzedComment.analysis.priority,
        group: 'batch',
        metadata: { author: analyzedComment.author, type: analyzedComment.analysis.type }
      }
    }
  });

  return { response: `[BATCHED] Added to batch: "${analyzedComment.content}"`, updatedState: state };
}

/**
 * Process pending comments in batch
 */
export async function processBatch(
  dispatcher: ToolDispatcher,
  state: WorkflowState
): Promise<WorkflowState> {
  if (state.pendingQueue.length === 0) {
    return state;
  }

  const batchTime = Date.now() - state.batchStartTime;
  console.log(`\n🔄 Processing batch of ${state.pendingQueue.length} comments (batch duration: ${batchTime}ms)...`);

  // Map items to include type at top level for grouping (items have type in analysis.type)
  const itemsForGrouping = state.pendingQueue.map(item => ({
    ...item,
    type: item.analysis.type
  }));

  // Use 'batch' action with 'by-property' strategy to create groups dynamically
  const groupResult = await dispatcher.dispatch({
    toolName: 'group-manager',
    parameters: {
      action: 'batch',
      items: itemsForGrouping,
      options: {
        strategy: 'by-property',
        property: 'type'
      }
    }
  });

  // Get groups created count
  const groupsCreated = groupResult.success 
    ? ((groupResult.result as { groups?: unknown[] })?.groups?.length || 
       (groupResult.result as { data?: { groupsCreated?: number } })?.data?.groupsCreated || 0)
    : 0;
  
  if (!groupResult.success) {
    console.log(`   ⚠️ Group manager error:`, groupResult.error);
  }
  console.log(`   📁 Groups: ${groupsCreated} created`);

  for (const analyzedComment of state.pendingQueue) {
    const batchResponse = await dispatcher.dispatch({
      toolName: 'conversational',
      parameters: {
        message: `[BATCH] Response to: "${analyzedComment.content}"`,
        context: {
          messages: state.context.messages,
          maxHistory: state.context.maxHistory
        }
      }
    });

    state.context.messages.push({
      id: analyzedComment.id,
      role: 'user',
      content: analyzedComment.content,
      timestamp: Date.now()
    });

    state.processedQueue.push(analyzedComment);
  }

  const processedCount = state.pendingQueue.length;
  state.pendingQueue = [];

  await dispatcher.dispatch({
    toolName: 'queue',
    parameters: {
      action: 'clear',
      options: {
        filter: { group: 'batch' }
      }
    }
  });

  console.log(`✅ Batch processed: ${processedCount} comments`);

  state.batchStartTime = Date.now();

  return state;
}

/**
 * Check if there are more comments to process
 */
export async function checkPendingComments(
  dispatcher: ToolDispatcher,
  state: WorkflowState
): Promise<boolean> {
  if (state.pendingQueue.length > 0) {
    return true;
  }

  const queueStats = await dispatcher.dispatch({
    toolName: 'queue',
    parameters: { action: 'stats' }
  });

  const pendingInQueue = (((queueStats.result as { stats?: { pending?: number } })?.stats?.pending) || 0);
  return pendingInQueue > 0;
}
