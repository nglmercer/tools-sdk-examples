/**
 * Types and interfaces for the autonomous workflow
 */

/**
 * Basic Comment interface - all other properties derived from tools
 */
export interface Comment {
  id: string;
  author: string;
  content: string;
}

/**
 * Derived properties from analysis tools
 */
export interface CommentAnalysis {
  type: 'question' | 'statement' | 'request' | 'greeting';
  priority: number; // 1-5 scale
  language: string;
  confidence: number;
}

/**
 * Workflow state management
 */
export interface WorkflowState {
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

/**
 * Decision record for each comment
 */
export interface WorkflowDecision {
  commentId: string;
  decision: 'respond_now' | 'wait' | 'batch';
  reason: string;
  timestamp: number;
}

/**
 * Sentiment analysis result
 */
export interface SentimentResult {
  sentiment: 'positive' | 'negative' | 'neutral';
  score: number;
  keywords: string[];
}

/**
 * Priority scorer result
 */
export interface PriorityResult {
  priority: number;
  matchedKeywords: string[];
  reasoning: string;
}
