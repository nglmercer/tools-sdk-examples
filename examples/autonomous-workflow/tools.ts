/**
 * Custom tools for the autonomous workflow
 * 
 * This module contains tool definitions using ToolBuilder pattern
 */
import { z } from 'zod';
import { ToolBuilder } from '../../src/index.ts';
import type { SentimentResult, PriorityResult } from './types.ts';

// ============================================
// SCHEMAS
// ============================================

export const SentimentInputSchema = z.object({
  text: z.string().describe('The text to analyze'),
  threshold: z.number().optional().default(0.5).describe('Confidence threshold')
});

export const PriorityInputSchema = z.object({
  content: z.string().describe('The comment content'),
  author: z.string().describe('The comment author')
});

// ============================================
// KEYWORD LISTS
// ============================================

const POSITIVE_WORDS = ['great', 'amazing', 'awesome', 'love', 'nice', 'good', 'excellent', 'best', 'fantastic'];
const NEGATIVE_WORDS = ['bad', 'terrible', 'awful', 'hate', 'worst', 'poor', 'broken', 'bug', 'issue', 'problem'];

const URGE_KEYWORDS = ['urgent', 'critical', 'asap', 'immediately', 'emergency', 'down', 'broken'];
const HIGH_KEYWORDS = ['bug', 'issue', 'problem', 'error', 'help', 'need', 'important'];
const MEDIUM_KEYWORDS = ['question', 'how', 'what', 'when', 'where', 'explain', 'can you'];
const LOW_KEYWORDS = ['thanks', 'great', 'nice', 'good', 'love', 'amazing', 'awesome'];

// ============================================
// TOOL FACTORIES
// ============================================

/**
 * Create a sentiment analysis tool
 */
export function createSentimentTool() {
  return ToolBuilder.withSchema(
    'sentiment-analysis',
    'Analyzes the sentiment of text and extracts keywords',
    SentimentInputSchema,
    async (params): Promise<SentimentResult> => {
      const text = params.text.toLowerCase();
      const keywords: string[] = [];
      
      let positiveCount = 0;
      let negativeCount = 0;
      
      for (const word of POSITIVE_WORDS) {
        if (text.includes(word)) {
          positiveCount++;
          if (!keywords.includes(word)) keywords.push(word);
        }
      }
      
      for (const word of NEGATIVE_WORDS) {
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
      
      return { sentiment, score, keywords };
    }
  ).metadata({
    version: '1.0.0',
    category: 'nlp',
    author: 'autonomous-workflow'
  }).build();
}

// Type for priority input
type PriorityInput = z.infer<typeof PriorityInputSchema>;

/**
 * Create a priority scorer tool
 */
export function createPriorityScorerTool() {
  return ToolBuilder.create<PriorityInput, PriorityResult>(
    'priority-scorer',
    'Scores the priority of a comment based on keywords and patterns',
    async (params) => {
      const { content } = params;
      const lowerContent = content.toLowerCase();
      
      let score = 3; // Default medium priority
      let matchedKeywords: string[] = [];
      
      if (URGE_KEYWORDS.some(kw => lowerContent.includes(kw))) {
        score = 5;
        matchedKeywords = URGE_KEYWORDS.filter(kw => lowerContent.includes(kw));
      } else if (HIGH_KEYWORDS.some(kw => lowerContent.includes(kw))) {
        score = 4;
        matchedKeywords = HIGH_KEYWORDS.filter(kw => lowerContent.includes(kw));
      } else if (MEDIUM_KEYWORDS.some(kw => lowerContent.includes(kw))) {
        score = 3;
        matchedKeywords = MEDIUM_KEYWORDS.filter(kw => lowerContent.includes(kw));
      } else if (LOW_KEYWORDS.some(kw => lowerContent.includes(kw))) {
        score = 1;
        matchedKeywords = LOW_KEYWORDS.filter(kw => lowerContent.includes(kw));
      }
      
      return {
        priority: Math.min(5, Math.max(1, score)),
        matchedKeywords,
        reasoning: score >= 4 ? 'High priority detected' : score === 1 ? 'Low priority content' : 'Standard priority'
      };
    }
  ).metadata({ version: '1.0.0' }).build();
}

// ============================================
// PRE-BUILT INSTANCES
// ============================================

export const sentimentTool = createSentimentTool();
export const priorityScorerTool = createPriorityScorerTool();
