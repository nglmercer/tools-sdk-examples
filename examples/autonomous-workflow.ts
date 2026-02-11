import { generateText, tool } from 'ai';
import { createLongCat, LongCatModels } from '../src/providers/longcat.ts';
import { defaultDispatcher } from '../src/utils/tool-dispatcher.ts';
import { z } from 'zod';

/**
 * Autonomous Comment Workflow Example
 * 
 * This example demonstrates an autonomous agent that:
 * 1. Receives 20 comments with only id, author, and content
 * 2. Uses tools to derive all other properties (type, priority, timestamp)
 * 3. Decides whether to respond immediately or wait for more messages
 * 4. Maintains conversation context
 * 5. Auto-verifies if there are more messages to handle
 * 6. Can batch responses or respond individually
 */

// Only basic Comment interface - all other properties derived from tools
interface Comment {
  id: string;
  author: string;
  content: string;
}

// Derived properties from tools
interface CommentAnalysis {
  type: 'question' | 'statement' | 'request' | 'greeting';
  priority: number; // 1-5 scale
  language: string;
  confidence: number;
}

interface WorkflowState {
  comments: Comment[];
  analyzedComments: Array<Comment & { analysis: CommentAnalysis }>;
  pendingQueue: Array<Comment & { analysis: CommentAnalysis }>;
  processedQueue: Array<Comment & { analysis: CommentAnalysis }>;
  context: {
    messages: Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      timestamp: number;
    }>;
    maxHistory: number;
    batchThreshold: number;
  };
  decisions: WorkflowDecision[];
  batchStartTime: number;
}

interface WorkflowDecision {
  commentId: string;
  decision: 'respond_now' | 'wait' | 'batch';
  reason: string;
  timestamp: number;
}

// Generate 20 sample comments (only id, author, content)
const generateComments = (): Comment[] => {
  const comments: Comment[] = [
    { id: 'c1', author: 'Alice', content: 'Hello! How are you doing?' },
    { id: 'c2', author: 'Bob', content: 'Can you help me with the API documentation?' },
    { id: 'c3', author: 'Charlie', content: 'The new feature is amazing!' },
    { id: 'c4', author: 'Diana', content: 'I need to schedule a meeting for tomorrow' },
    { id: 'c5', author: 'Eve', content: 'What are the system requirements?' },
    { id: 'c6', author: 'Frank', content: 'Thanks for the quick response!' },
    { id: 'c7', author: 'Grace', content: 'Can you explain the pricing model?' },
    { id: 'c8', author: 'Henry', content: 'I found a bug in the login flow' },
    { id: 'c9', author: 'Ivy', content: 'Nice work on the latest update!' },
    { id: 'c10', author: 'Jack', content: 'How do I integrate with Slack?' },
    { id: 'c11', author: 'Karen', content: 'Can you add me to the beta program?' },
    { id: 'c12', author: 'Leo', content: 'The documentation needs updating' },
    { id: 'c13', author: 'Mia', content: 'Is there a mobile app available?' },
    { id: 'c14', author: 'Nick', content: 'Great job team!' },
    { id: 'c15', author: 'Olivia', content: 'I need assistance with billing' },
    { id: 'c16', author: 'Peter', content: 'What languages are supported?' },
    { id: 'c17', author: 'Quinn', content: 'The performance is much better now' },
    { id: 'c18', author: 'Rachel', content: 'Can you create a tutorial video?' },
    { id: 'c19', author: 'Sam', content: 'Good morning! Ready to start the day!' },
    { id: 'c20', author: 'Tina', content: 'How do I export my data?' },
  ];
  
  return comments;
};

// Random delay helper
const randomDelay = (minMs: number = 100, maxMs: number = 2000): Promise<void> => {
  const delay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise(resolve => setTimeout(resolve, delay));
};

// Tool: Analyze comment to derive type (using classification)
async function analyzeCommentType(content: string): Promise<CommentAnalysis['type']> {
  const result = await defaultDispatcher.dispatch({
    toolName: 'classification',
    parameters: {
      text: content,
      categories: ['question', 'request', 'statement', 'greeting'],
      confidenceThreshold: 0.3
    }
  });

  return ((result.result as { category?: CommentAnalysis['type'] })?.category) || 'statement';
}

// Tool: Detect language (using language-detection)
async function analyzeLanguage(content: string): Promise<string> {
  const result = await defaultDispatcher.dispatch({
    toolName: 'language-detection',
    parameters: {
      text: content,
      supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ko']
    }
  });

  return ((result.result as { language?: string })?.language) || 'en';
}

// Tool: Determine priority (using selection based on keywords)
async function analyzePriority(content: string): Promise<number> {
  const keywords = {
    urgent: ['urgent', 'critical', 'asap', 'immediately', 'emergency', 'down', 'broken'],
    high: ['bug', 'issue', 'problem', 'error', 'help', 'need'],
    medium: ['question', 'how', 'what', 'when', 'where', 'explain'],
    low: ['thanks', 'great', 'nice', 'good', 'love', 'amazing']
  };

  const lowerContent = content.toLowerCase();

  // Count keyword matches
  let urgentCount = 0, highCount = 0, mediumCount = 0, lowCount = 0;

  for (const word of keywords.urgent) if (lowerContent.includes(word)) urgentCount++;
  for (const word of keywords.high) if (lowerContent.includes(word)) highCount++;
  for (const word of keywords.medium) if (lowerContent.includes(word)) mediumCount++;
  for (const word of keywords.low) if (lowerContent.includes(word)) lowCount++;

  // Select based on counts using selection tool
  const options = [
    { id: 'urgent', score: urgentCount * 5 },
    { id: 'high', score: highCount * 3 },
    { id: 'medium', score: mediumCount * 2 },
    { id: 'low', score: lowCount }
  ];

  const result = await defaultDispatcher.dispatch({
    toolName: 'selection',
    parameters: {
      type: 'map',
      data: options
    }
  });

  const selected = ((result.result as { selectedItem?: { id?: string } })?.selectedItem?.id) || 'medium';

  // Map to priority 1-5
  const priorityMap: Record<string, number> = {
    urgent: 5,
    high: 4,
    medium: 3,
    low: 1
  };

  return priorityMap[selected] || 3;
}

// Analyze a comment using all tools
async function analyzeComment(comment: Comment): Promise<Comment & { analysis: CommentAnalysis }> {
  const [type, language, priority] = await Promise.all([
    analyzeCommentType(comment.content),
    analyzeLanguage(comment.content),
    analyzePriority(comment.content)
  ]);

  return {
    ...comment,
    analysis: {
      type,
      language,
      priority,
      confidence: 0.7 // Could be calculated from tool results
    }
  };
}

// Convert tools to AI SDK format
function convertToAISDKTool(toolName: string) {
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
          logExecution: false,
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

// Decision engine: decide whether to respond now, wait, or batch
async function makeDecision(
  analyzedComment: Comment & { analysis: CommentAnalysis },
  pendingCount: number,
  context: WorkflowState['context']
): Promise<WorkflowDecision> {
  const { type, priority } = analyzedComment.analysis;
  const content = analyzedComment.content;

  // High priority items should be responded immediately
  if (priority >= 4) {
    return {
      commentId: analyzedComment.id,
      decision: 'respond_now',
      reason: `High priority (${priority}/5) ${type} from ${analyzedComment.author} requires immediate attention`,
      timestamp: Date.now()
    };
  }

  // Questions and requests should be answered individually
  if (type === 'question' || type === 'request') {
    return {
      commentId: analyzedComment.id,
      decision: 'respond_now',
      reason: `${type} from ${analyzedComment.author} requires individual response`,
      timestamp: Date.now()
    };
  }

  // Greetings and simple statements can be batched
  if (type === 'greeting' || type === 'statement') {
    // If we've accumulated enough, batch them
    if (pendingCount >= context.batchThreshold) {
      return {
        commentId: analyzedComment.id,
        decision: 'batch',
        reason: `Low priority ${type} from ${analyzedComment.author} - batching with ${pendingCount} others`,
        timestamp: Date.now()
      };
    }
    // Otherwise wait for more
    return {
      commentId: analyzedComment.id,
      decision: 'wait',
      reason: `Low priority ${type} from ${analyzedComment.author} - waiting for more comments`,
      timestamp: Date.now()
    };
  }

  // Default: wait
  return {
    commentId: analyzedComment.id,
    decision: 'wait',
    reason: `Default decision for ${type} from ${analyzedComment.author} - waiting for more context`,
    timestamp: Date.now()
  };
}

// Process a single comment
async function processComment(
  analyzedComment: Comment & { analysis: CommentAnalysis },
  state: WorkflowState
): Promise<{ response: string; updatedState: WorkflowState }> {
  console.log(`\n📝 Processing from ${analyzedComment.author}: "${analyzedComment.content}"`);
  console.log(`   🔍 Analysis: type=${analyzedComment.analysis.type}, priority=${analyzedComment.analysis.priority}/5, lang=${analyzedComment.analysis.language}`);
  
  // Get queue stats
  const queueStats = await defaultDispatcher.dispatch({
    toolName: 'queue',
    parameters: { action: 'stats' }
  });

  const pendingCount = state.pendingQueue.length + (((queueStats.result as { stats?: { pending?: number } })?.stats?.pending) || 0);
  console.log(`   📊 Pending queue: ${pendingCount} items`);

  // Make decision
  const decision = await makeDecision(
    analyzedComment,
    pendingCount,
    state.context
  );

  state.decisions.push(decision);
  console.log(`   🎯 Decision: ${decision.decision.toUpperCase()}`);
  console.log(`   💭 Reason: ${decision.reason}`);

  // Process based on decision
  switch (decision.decision) {
    case 'respond_now':
      // Use conversational tool for response
      const conversationResult = await defaultDispatcher.dispatch({
        toolName: 'conversational',
        parameters: {
          message: `[${analyzedComment.analysis.type.toUpperCase()}] ${analyzedComment.content}`,
          context: {
            messages: state.context.messages,
            maxHistory: state.context.maxHistory
          }
        }
      });

      // Extract response and structured data
      const structuredData = (conversationResult.result as { structured?: { cleanText?: string; lang?: string } })?.structured;
      const response = structuredData?.cleanText || 
        ((conversationResult.result as { response?: string })?.response) ||
        `I understand you're asking about: "${analyzedComment.content}". How can I help you with this?`;
      
      const detectedLang = structuredData?.lang || 'unknown';
      
      // Log structured response for TTS
      console.log(`   🔊 TTS Data: lang="${detectedLang}", cleanText="${response.substring(0, 60)}..."`);
      
      // Update context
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

      // Keep only recent messages
      if (state.context.messages.length > state.context.maxHistory * 2) {
        state.context.messages = state.context.messages.slice(-state.context.maxHistory * 2);
      }

      // Add to processed
      state.processedQueue.push(analyzedComment);

      return { response, updatedState: state };

    case 'wait':
      // Add to pending queue
      state.pendingQueue.push(analyzedComment);
      
      await defaultDispatcher.dispatch({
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

    case 'batch':
      // Add to pending for batch processing
      state.pendingQueue.push(analyzedComment);
      
      await defaultDispatcher.dispatch({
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

  return { response: 'No action taken', updatedState: state };
}

// Process pending comments in batch
async function processBatch(state: WorkflowState): Promise<WorkflowState> {
  if (state.pendingQueue.length === 0) {
    return state;
  }

  const batchTime = Date.now() - state.batchStartTime;
  console.log(`\n🔄 Processing batch of ${state.pendingQueue.length} comments (batch duration: ${batchTime}ms)...`);

  // Use group manager to organize batch by type
  const groupResult = await defaultDispatcher.dispatch({
    toolName: 'group-manager',
    parameters: {
      action: 'classify',
      items: state.pendingQueue,
      options: {
        classifyBy: 'type'
      }
    }
  });

  // Process each pending comment
  for (const analyzedComment of state.pendingQueue) {
    // Generate batch response
    const batchResponse = await defaultDispatcher.dispatch({
      toolName: 'conversational',
      parameters: {
        message: `[BATCH] Response to: "${analyzedComment.content}"`,
        context: {
          messages: state.context.messages,
          maxHistory: state.context.maxHistory
        }
      }
    });

    // Update context
    state.context.messages.push({
      id: analyzedComment.id,
      role: 'user',
      content: analyzedComment.content,
      timestamp: Date.now()
    });

    state.processedQueue.push(analyzedComment);
  }

  // Clear pending
  const processedCount = state.pendingQueue.length;
  state.pendingQueue = [];

  await defaultDispatcher.dispatch({
    toolName: 'queue',
    parameters: {
      action: 'clear',
      options: {
        filter: { group: 'batch' }
      }
    }
  });

  console.log(`✅ Batch processed: ${processedCount} comments`);

  // Reset batch timer
  state.batchStartTime = Date.now();

  return state;
}

// Check if there are more comments to process (auto-verification)
async function checkPendingComments(state: WorkflowState): Promise<boolean> {
  // Check in-memory queue
  if (state.pendingQueue.length > 0) {
    return true;
  }

  // Check dispatcher's internal queue
  const queueStats = await defaultDispatcher.dispatch({
    toolName: 'queue',
    parameters: { action: 'stats' }
  });

  const pendingInQueue = (((queueStats.result as { stats?: { pending?: number } })?.stats?.pending) || 0);
  return pendingInQueue > 0;
}

// Main workflow execution
async function runAutonomousWorkflow() {
  console.log('🚀 Starting Autonomous Comment Workflow');
  console.log('='.repeat(60));
  console.log('📋 Workflow: Receive 20 comments, analyze with tools, decide response');
  console.log('='.repeat(60));

  // Initialize state
  const state: WorkflowState = {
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

  console.log(`\n📨 Generated ${state.comments.length} comments for processing`);

  // Analyze all comments first (using tools)
  console.log('\n🔍 Analyzing all comments with tools...');
  console.log('   Using: classification (type), language-detection, selection (priority)');
  
  for (const comment of state.comments) {
    const analyzed = await analyzeComment(comment);
    state.analyzedComments.push(analyzed);
  }

  // Show analysis summary
  console.log('\n📊 Analysis Summary:');
  const typeCounts = state.analyzedComments.reduce((acc, c) => {
    acc[c.analysis.type] = (acc[c.analysis.type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const priorityCounts = state.analyzedComments.reduce((acc, c) => {
    const p = c.analysis.priority;
    acc[p] = (acc[p] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);

  console.log('   Types:', Object.entries(typeCounts).map(([k, v]) => `${k}: ${v}`).join(', '));
  console.log('   Priorities:', Object.entries(priorityCounts).map(([k, v]) => `P${k}: ${v}`).join(', '));

  // Process comments with random delays
  let commentIndex = 0;
  
  console.log('\n' + '='.repeat(60));
  console.log('📨 Processing comments (with random delays)...');
  console.log('='.repeat(60));

  while (commentIndex < state.analyzedComments.length) {
    // Random delay between comments
    await randomDelay(300, 1200);

    // Get next comment
    const analyzedComment = state.analyzedComments[commentIndex];
    commentIndex++;

    console.log(`\n${'-'.repeat(60)}`);
    console.log(`📨 Comment ${commentIndex}/20 from ${analyzedComment.author}`);

    // Process comment
    const { response, updatedState } = await processComment(analyzedComment, state);
    Object.assign(state, updatedState);
    
    console.log(`   💬 ${response}`);

    // Auto-process batch if threshold reached
    if (state.pendingQueue.length >= state.context.batchThreshold) {
      console.log(`\n⚡ Batch threshold reached (${state.pendingQueue.length}/${state.context.batchThreshold})`);
      const updatedState = await processBatch(state);
      Object.assign(state, updatedState);
    }
  }

  // Process any remaining pending comments
  const hasMore = await checkPendingComments(state);
  
  if (hasMore || state.pendingQueue.length > 0) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🔄 Processing ${state.pendingQueue.length} remaining comments...`);
    const updatedState = await processBatch(state);
    Object.assign(state, updatedState);
  }

  // Final verification
  console.log(`\n${'='.repeat(60)}`);
  console.log('✅ Verification:');
  
  const allProcessed = state.processedQueue.length === state.analyzedComments.length;
  const noPending = state.pendingQueue.length === 0;
  const allDecisionsMade = state.decisions.length === state.analyzedComments.length;

  console.log(`   ✓ All comments processed: ${allProcessed ? 'YES' : 'NO'} (${state.processedQueue.length}/${state.analyzedComments.length})`);
  console.log(`   ✓ No pending comments: ${noPending ? 'YES' : 'NO'}`);
  console.log(`   ✓ All decisions made: ${allDecisionsMade ? 'YES' : 'NO'} (${state.decisions.length}/20)`);
  console.log(`   ✓ Context maintained: ${state.context.messages.length > 0 ? 'YES' : 'NO'}`);

  // Summary
  console.log(`\n${'='.repeat(60)}`);
  console.log('📊 Workflow Summary');
  console.log('='.repeat(60));
  console.log(`Total comments received: ${state.comments.length}`);
  console.log(`Comments analyzed: ${state.analyzedComments.length}`);
  console.log(`Comments processed: ${state.processedQueue.length}`);
  console.log(`Comments pending: ${state.pendingQueue.length}`);

  // Decision breakdown
  const decisionBreakdown = state.decisions.reduce((acc, d) => {
    acc[d.decision] = (acc[d.decision] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  console.log('\n🎯 Decision Breakdown:');
  console.log(`  - Respond Now: ${decisionBreakdown['respond_now'] || 0}`);
  console.log(`  - Wait: ${decisionBreakdown['wait'] || 0}`);
  console.log(`  - Batch: ${decisionBreakdown['batch'] || 0}`);

  // Sample decisions
  console.log('\n📝 Sample Decisions:');
  const sampleDecisions = state.decisions.slice(0, 5);
  for (const d of sampleDecisions) {
    const comment = state.analyzedComments.find(c => c.id === d.commentId);
    console.log(`  - ${comment?.author || d.commentId}: ${d.decision.toUpperCase()}`);
    console.log(`    "${comment?.content.substring(0, 40)}..."`);
  }

  console.log('\n🎉 Autonomous workflow completed successfully!');
  console.log('='.repeat(60));

  return state;
}

// Export for testing
export {
  generateComments,
  runAutonomousWorkflow,
  analyzeComment,
  makeDecision,
  type Comment,
  type CommentAnalysis,
  type WorkflowState,
  type WorkflowDecision
};

// Run if executed directly
runAutonomousWorkflow().catch(console.error);
