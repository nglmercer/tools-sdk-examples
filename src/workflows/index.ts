/**
 * Workflows Module
 * 
 * Production-ready workflow implementations for AI-powered message processing.
 */

export {
  // Main class
  CommentResponder,
  
  // Factory functions
  createCommentResponder,
  createSimpleResponder,
  
  // Types
  type CommentMessage,
  type CommentAnalysis,
  type CommentDecision,
  type CommentResponse,
  type CommentResponderConfig,
  type CommentMessageListener,
  type CommentResponseCallback
} from './comment-responder.js';
