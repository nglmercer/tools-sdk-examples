/**
 * Decision engine for workflow routing
 * 
 * This module determines how each comment should be handled
 */
import type { CommentAnalysis, WorkflowDecision, WorkflowState } from './types.ts';

type AnalyzedComment = {
  id: string;
  author: string;
  content: string;
  analysis: CommentAnalysis;
};

/**
 * Decision engine: decide whether to respond now, wait, or batch
 */
export async function makeDecision(
  analyzedComment: AnalyzedComment,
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

/**
 * Get decision statistics
 */
export function getDecisionStats(decisions: WorkflowDecision[]): {
  respondNow: number;
  wait: number;
  batch: number;
} {
  return {
    respondNow: decisions.filter(d => d.decision === 'respond_now').length,
    wait: decisions.filter(d => d.decision === 'wait').length,
    batch: decisions.filter(d => d.decision === 'batch').length
  };
}
