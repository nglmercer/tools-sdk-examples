/**
 * Comment analysis functions
 * 
 * This module provides functions to analyze comments using various tools
 */
import type { ToolDispatcher } from '../../src/index.ts';
import type { Comment, CommentAnalysis, SentimentResult, PriorityResult } from './types.ts';

/**
 * Analyze a comment's sentiment using the sentiment-analysis tool
 */
export async function analyzeCommentSentiment(
  dispatcher: ToolDispatcher,
  content: string
): Promise<SentimentResult> {
  const result = await dispatcher.dispatch({
    toolName: 'sentiment-analysis',
    parameters: {
      text: content,
      threshold: 0.3
    }
  });
  
  return result.result as SentimentResult;
}

/**
 * Analyze a comment's priority using the priority-scorer tool
 */
export async function analyzeCommentPriority(
  dispatcher: ToolDispatcher,
  content: string,
  author: string
): Promise<PriorityResult> {
  const result = await dispatcher.dispatch({
    toolName: 'priority-scorer',
    parameters: { content, author }
  });
  
  return result.result as PriorityResult;
}

/**
 * Analyze a comment's type using the classification tool
 */
export async function analyzeCommentType(
  dispatcher: ToolDispatcher,
  content: string
): Promise<string> {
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

/**
 * Detect language using the language-detection tool
 */
export async function analyzeLanguage(
  dispatcher: ToolDispatcher,
  content: string
): Promise<string> {
  const result = await dispatcher.dispatch({
    toolName: 'language-detection',
    parameters: {
      text: content,
      supportedLanguages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh', 'ja', 'ko']
    }
  });
  
  return (result.result as { language?: string })?.language || 'en';
}

/**
 * Analyze a comment using all available tools
 * Runs analysis in parallel for efficiency
 */
export async function analyzeComment(
  dispatcher: ToolDispatcher,
  comment: Comment
): Promise<Comment & { analysis: CommentAnalysis }> {
  const [type, language, sentimentResult, priorityResult] = await Promise.all([
    analyzeCommentType(dispatcher, comment.content),
    analyzeLanguage(dispatcher, comment.content),
    analyzeCommentSentiment(dispatcher, comment.content),
    analyzeCommentPriority(dispatcher, comment.content, comment.author)
  ]);

  const sentimentScore = sentimentResult?.score || 0;
  const priority = priorityResult?.priority || 3;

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

/**
 * Analyze multiple comments in parallel
 */
export async function analyzeComments(
  dispatcher: ToolDispatcher,
  comments: Comment[]
): Promise<Array<Comment & { analysis: CommentAnalysis }>> {
  return Promise.all(
    comments.map(comment => analyzeComment(dispatcher, comment))
  );
}
