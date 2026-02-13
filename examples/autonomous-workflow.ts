import { generateText, tool } from 'ai';
import { createLongCat, LongCatModels } from '../src/providers/longcat.ts';
import { 
  ToolDispatcher, 
  ToolBuilder, 
  ToolRegistry, 
  ToolDecorators
} from '../src/index.ts';
import { z } from 'zod';

/**
 * Autonomous Comment Workflow Example (Enhanced with ToolBuilder & ToolRegistry)
 *
 * This example demonstrates:
 * - Using ToolBuilder to create custom tools with fluent API
 * - Using ToolRegistry for better tool management
 * - Using ToolDispatcher for dispatching tools
 * - Event handling for tool execution
 */

// ============================================
// SECTION 1: Define Custom Tools with ToolBuilder
// ============================================

// Input schema for our custom sentiment analysis tool
const SentimentInputSchema = z.object({
  text: z.string().describe('The text to analyze'),
  threshold: z.number().optional().default(0.5).describe('Confidence threshold')
});

// Create a custom sentiment analysis tool using ToolBuilder
const sentimentTool = ToolBuilder.withSchema(
  'sentiment-analysis',
  'Analyzes the sentiment of text and extracts keywords',
  SentimentInputSchema,
  async (params) => {
    const text = params.text.toLowerCase();
    const positiveWords = ['great', 'amazing', 'awesome', 'love', 'nice', 'good', 'excellent', 'best', 'fantastic'];
    const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'worst', 'poor', 'broken', 'bug', 'issue', 'problem'];
    
    let positiveCount = 0;
    let negativeCount = 0;
    const keywords: string[] = [];
    
    for (const word of positiveWords) {
      if (text.includes(word)) {
        positiveCount++;
        if (!keywords.includes(word)) keywords.push(word);
      }
    }
    
    for (const word of negativeWords) {
      if (text.includes(word)) {
        negativeCount++;
        if (!keywords.includes(word)) keywords.push(word);
      }
    }
    
    const total = positiveCount + negativeCount;
    const score = total === 0 ? 0 : (positiveCount - negativeCount) / total;
    
    let sentiment: 'positive' | 'negative' | 'neutral';
    if (score > (params.threshold || 0.5)) sentiment = 'positive';
    else if (score < -(params.threshold || 0.5)) sentiment = 'negative';
    else sentiment = 'neutral';
    
    return {
      sentiment,
      score,
      keywords
    };
  }
).metadata({
  version: '1.0.0',
  category: 'nlp',
  author: 'autonomous-workflow'
}).build();

// Create a priority scorer tool using ToolBuilder
const priorityScorerTool = ToolBuilder.create(
  'priority-scorer',
  'Scores the priority of a comment based on keywords and patterns',
  async (params: { content: string; author: string }) => {
    const { content, author } = params;
    const lowerContent = content.toLowerCase();
    
    // Priority scoring logic
    const urgentKeywords = ['urgent', 'critical', 'asap', 'immediately', 'emergency', 'down', 'broken'];
    const highKeywords = ['bug', 'issue', 'problem', 'error', 'help', 'need', 'important'];
    const mediumKeywords = ['question', 'how', 'what', 'when', 'where', 'explain', 'can you'];
    const lowKeywords = ['thanks', 'great', 'nice', 'good', 'love', 'amazing', 'awesome'];
    
    let score = 3; // Default medium priority
    let matchedKeywords: string[] = [];
    
    if (urgentKeywords.some(kw => lowerContent.includes(kw))) {
      score = 5;
      matchedKeywords = urgentKeywords.filter(kw => lowerContent.includes(kw));
    } else if (highKeywords.some(kw => lowerContent.includes(kw))) {
      score = 4;
      matchedKeywords = highKeywords.filter(kw => lowerContent.includes(kw));
    } else if (mediumKeywords.some(kw => lowerContent.includes(kw))) {
      score = 3;
      matchedKeywords = mediumKeywords.filter(kw => lowerContent.includes(kw));
    } else if (lowKeywords.some(kw => lowerContent.includes(kw))) {
      score = 1;
      matchedKeywords = lowKeywords.filter(kw => lowerContent.includes(kw));
    }
    
    return {
      priority: Math.min(5, Math.max(1, score)),
      matchedKeywords,
      reasoning: score >= 4 ? 'High priority detected' : score === 1 ? 'Low priority content' : 'Standard priority'
    };
  }
).metadata({ version: '1.0.0' }).build();

// ============================================
// SECTION 2: Create Custom Registry
// ============================================

// Create a custom registry with our tools
const customRegistry = new ToolRegistry()
  .register('sentiment-analysis', sentimentTool)
  .register('priority-scorer', priorityScorerTool)
  .categorize('analysis', 'sentiment-analysis', 'priority-scorer');

// ============================================
// SECTION 3: Create Dispatcher with Custom Registry
// ============================================

const dispatcher = new ToolDispatcher(customRegistry);

// Add event handlers for debugging
dispatcher.on('beforeExecute', (data) => {
  const { toolName } = data as { toolName: string };
  console.log(`[Event] Executing: ${toolName}`);
});

dispatcher.on('afterExecute', (data) => {
  const { toolName, executionTime } = data as { toolName: string; executionTime: number };
  console.log(`[Event] Completed: ${toolName} in ${executionTime}ms`);
});

/**
 * Only basic Comment interface - all other properties derived from tools
 */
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

// Analyze a comment using our custom sentiment tool
async function analyzeCommentSentiment(content: string) {
  const result = await dispatcher.dispatch({
    toolName: 'sentiment-analysis',
    parameters: {
      text: content,
      threshold: 0.3
    }
  });
  return result;
}

// Tool: Determine priority using our custom priority scorer
async function analyzeCommentPriority(content: string, author: string) {
  const result = await dispatcher.dispatch({
    toolName: 'priority-scorer',
    parameters: { content, author }
  });
  return result;
}

// Tool: Analyze comment to derive type (using classification)
async function analyzeCommentType(content: string) {
  const result = await dispatcher.dispatch({
    toolName: 'classification',
    parameters: {
      text: content,
      categories: ['question', 'request', 'statement', 'greeting'],
      confidenceThreshold: 0.3
    }
  });
  return (result.result as { category?: string })?.category || 'statement';
}

// Tool: Detect language (using language-detection)
async function analyzeLanguage(content: string) {
  const result = await dispatcher.dispatch({
    toolName: 'language-detection',
    parameters: {
      text: content,
      supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ko']
    }
  });
  return (result.result as { language?: string })?.language || 'en';
}

// Analyze a comment using all tools
async function analyzeComment(comment: Comment) {
  const [type, language, sentimentResult, priorityResult] = await Promise.all([
    analyzeCommentType(comment.content),
    analyzeLanguage(comment.content),
    analyzeCommentSentiment(comment.content),
    analyzeCommentPriority(comment.content, comment.author)
  ]);

  const sentimentScore = (sentimentResult.result as { score?: number })?.score || 0;
  const priority = ((priorityResult.result as { priority?: number })?.priority) || 3;

  return {
    ...comment,
    analysis: {
      type: type as CommentAnalysis['type'],
      language,
      priority,
      confidence: sentimentScore
    }
  };
}

// Convert tools to AI SDK format
function convertToAISDKTool(toolName: string) {
  const toolInfo = dispatcher.getToolInfo(toolName);
  
  if (!toolInfo) {
    throw new Error(`Tool ${toolName} not found`);
  }

  return tool({
    description: toolInfo.description,
    parameters: toolInfo.schema,
    execute: async (params: Record<string, unknown>) => {
      const result = await dispatcher.dispatch({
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
    if (pendingCount >= context.batchThreshold) {
      return {
        commentId: analyzedComment.id,
        decision: 'batch',
        reason: `Low priority ${type} from ${analyzedComment.author} - batching with ${pendingCount} others`,
        timestamp: Date.now()
      };
    }
    return {
      commentId: analyzedComment.id,
      decision: 'wait',
      reason: `Low priority ${type} from ${analyzedComment.author} - waiting for more comments`,
      timestamp: Date.now()
    };
  }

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
      const conversationResult = await dispatcher.dispatch({
        toolName: 'conversational',
        parameters: {
          message: `[${analyzedComment.analysis.type.toUpperCase()}] ${analyzedComment.content}`,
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

      if (state.context.messages.length > state.context.maxHistory * 2) {
        state.context.messages = state.context.messages.slice(-state.context.maxHistory * 2);
      }

      state.processedQueue.push(analyzedComment);

      return { response, updatedState: state };

    case 'wait':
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

    case 'batch':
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

  return { response: 'No action taken', updatedState: state };
}

// Process pending comments in batch
async function processBatch(state: WorkflowState): Promise<WorkflowState> {
  if (state.pendingQueue.length === 0) {
    return state;
  }

  const batchTime = Date.now() - state.batchStartTime;
  console.log(`\n🔄 Processing batch of ${state.pendingQueue.length} comments (batch duration: ${batchTime}ms)...`);

  const groupResult = await dispatcher.dispatch({
    toolName: 'group-manager',
    parameters: {
      action: 'classify',
      items: state.pendingQueue,
      options: {
        classifyBy: 'type'
      }
    }
  });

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

// Check if there are more comments to process
async function checkPendingComments(state: WorkflowState): Promise<boolean> {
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

  console.log('\n📨 Generated 20 comments for processing\n');

  // Analyze all comments using tools (parallel execution)
  console.log('🔍 Analyzing all comments with tools...');
  console.log('   Using: classification, language-detection, selection, sentiment-analysis, priority-scorer\n');

  const startTime = Date.now();
  
  // Analyze all comments
  for (const comment of state.comments) {
    await randomDelay(50, 300);
    const analyzed = await analyzeComment(comment);
    state.analyzedComments.push(analyzed);
    console.log(`   📝 Analyzed: "${comment.content.substring(0, 40)}..."`);
  }

  const analysisTime = Date.now() - startTime;
  console.log(`\n✅ Analyzed ${state.comments.length} comments in ${analysisTime}ms\n`);

  // Process each comment
  for (const analyzedComment of state.analyzedComments) {
    await randomDelay(100, 500);
    await processComment(analyzedComment, state);

    // Process batch if threshold reached
    if (state.pendingQueue.length >= state.context.batchThreshold) {
      await processBatch(state);
    }
  }

  // Check for remaining comments
  const hasMore = await checkPendingComments(state);
  
  if (hasMore) {
    console.log('\n🔄 Processing remaining batched comments...');
    await processBatch(state);
  }

  // Print summary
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

  return state;
}

// Export functions for testing
export {
  runAutonomousWorkflow,
  generateComments,
  analyzeComment,
  makeDecision,
  type Comment,
  type CommentAnalysis,
  type WorkflowState,
  type WorkflowDecision
};

// Run if executed directly
runAutonomousWorkflow().catch(console.error);
