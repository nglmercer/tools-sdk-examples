/**
 * Comment analysis functions
 * 
 * This module provides functions to analyze comments using various tools
 * and optionally using LLM (LongCat) for enhanced analysis
 */
import type { ToolDispatcher } from '../../src/index.ts';
import type { Comment, CommentAnalysis, SentimentResult, PriorityResult, LongCatWorkflowConfig } from './types.ts';
import { createLongCat, LongCatModels, type LongCatModel } from '../../src/providers/longcat.ts';
import { generateText, type CoreMessage } from 'ai';

// LongCat client instance (lazy loaded)
let longcatClient: ReturnType<typeof createLongCat> | null = null;

/**
 * Initialize LongCat client if not already initialized
 */
function getLongCatClient(config?: LongCatWorkflowConfig): ReturnType<typeof createLongCat> | null {
  if (!config?.apiKey) {
    // Try environment variables
    const apiKey = process.env.api_key;
    if (!apiKey) {
      return null;
    }
    longcatClient = createLongCat({
      apiKey,
      baseURL: config?.baseURL || process.env.api_base || 'https://api.longcat.chat/openai',
      model: config?.model || LongCatModels.FLASH_CHAT,
    });
  } else {
    longcatClient = createLongCat({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      model: config.model,
    });
  }
  return longcatClient;
}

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
 * Analyze a comment using LLM (LongCat)
 * This provides more sophisticated analysis than rule-based tools
 */
export async function analyzeCommentWithLLM(
  content: string,
  config?: LongCatWorkflowConfig
): Promise<CommentAnalysis> {
  const client = getLongCatClient(config);
  
  if (!client) {
    throw new Error('LongCat API key not configured. Set api_key in environment or pass it in config.');
  }

  const prompt = `Analyze this comment and provide a JSON response with:
- type: one of "question", "request", "statement", "greeting"
- priority: a number from 1-5 (5 is highest)
- language: the 2-letter language code
- confidence: a number from 0-1

Comment: "${content}"

Respond ONLY with valid JSON, no other text.`;

  const messages: CoreMessage[] = [
    { role: 'user', content: prompt }
  ];

  try {
    const result = await generateText({
      model: client.model(config?.model || LongCatModels.FLASH_CHAT),
      messages,
      temperature: 0.3,
      maxTokens: 200,
    });

    // Parse the JSON response
    const text = result.text.trim();
    const parsed = JSON.parse(text);
    
    return {
      type: parsed.type || 'statement',
      priority: Math.min(5, Math.max(1, parsed.priority || 3)),
      language: parsed.language || 'en',
      confidence: Math.min(1, Math.max(0, parsed.confidence || 0.5))
    };
  } catch (error) {
    // Fall back to default analysis if LLM fails
    console.warn('LLM analysis failed, using default:', error);
    return {
      type: 'statement',
      priority: 3,
      language: 'en',
      confidence: 0.5
    };
  }
}

/**
 * Analyze a comment using all available tools
 * Runs analysis in parallel for efficiency
 */
export async function analyzeComment(
  dispatcher: ToolDispatcher,
  comment: Comment,
  config?: LongCatWorkflowConfig
): Promise<Comment & { analysis: CommentAnalysis }> {
  // If LLM is enabled and available, use it for comprehensive analysis
  if (config?.useLLM) {
    try {
      const analysis = await analyzeCommentWithLLM(comment.content, config);
      return {
        ...comment,
        analysis
      };
    } catch (error) {
      console.warn('LLM analysis failed, falling back to tool-based analysis:', error);
      // Fall through to tool-based analysis
    }
  }

  // Tool-based analysis (parallel execution)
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
  comments: Comment[],
  config?: LongCatWorkflowConfig
): Promise<Array<Comment & { analysis: CommentAnalysis }>> {
  return Promise.all(
    comments.map(comment => analyzeComment(dispatcher, comment, config))
  );
}
