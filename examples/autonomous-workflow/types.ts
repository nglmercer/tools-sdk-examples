/**
 * Types and interfaces for the autonomous workflow
 */

import type { LongCatModel } from '../../src/providers/longcat.ts';

/**
 * Configuration for LongCat provider in workflow
 */
export interface LongCatWorkflowConfig {
  /** LongCat API key */
  apiKey?: string;
  /** LongCat base URL */
  baseURL?: string;
  /** Model to use */
  model?: LongCatModel;
  /** Whether to use LLM for analysis (requires API key) */
  useLLM?: boolean;
}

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
  type: 'question' | 'statement' | 'request' | 'greeting' | 'complaint' | 'feedback';
  priority: number; // 1-5 scale
  language: string;
  confidence: number;
  sentiment?: 'positive' | 'negative' | 'neutral';
  /** Optional AI reasoning from LongCat LLM analysis */
  aiReasoning?: {
    sentiment?: string;
    priority?: string;
  };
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
  commentId?: string;
  decision: 'respond_now' | 'wait' | 'batch' | 'ignore';
  reason: string;
  timestamp?: number;
  confidence?: number;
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
