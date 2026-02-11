import { z } from 'zod';

// Base tool schemas
export const ToolSchema = z.object({
  name: z.string(),
  description: z.string(),
  parameters: z.record(z.any()),
  handler: z.function()
});

// Conversational tool schemas
export const MessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  timestamp: z.number().optional()
});

export const ConversationContextSchema = z.object({
  messages: z.array(MessageSchema),
  maxHistory: z.number().optional(),
  language: z.string().optional()
});

// Selection tool schemas
export const SelectionInputSchema = z.object({
  type: z.enum(['map', 'history', 'function']),
  data: z.any(),
  filters: z.record(z.any()).optional()
});

// Classification tool schemas
export const ClassificationInputSchema = z.object({
  text: z.string(),
  categories: z.array(z.string()),
  confidenceThreshold: z.number().optional()
});

export const ClassificationResultSchema = z.object({
  category: z.string(),
  confidence: z.number(),
  alternatives: z.array(z.object({
    category: z.string(),
    confidence: z.number()
  })).optional()
});

// Language detection schemas
export const LanguageDetectionInputSchema = z.object({
  text: z.string(),
  supportedLanguages: z.array(z.string()).optional()
});

export const LanguageDetectionResultSchema = z.object({
  language: z.string(),
  confidence: z.number(),
  isSupported: z.boolean()
});

// Self-reference tool schemas
export const ToolCallSchema = z.object({
  toolName: z.string(),
  parameters: z.record(z.any()),
  context: z.any().optional()
});

export const SelfReferenceResultSchema = z.object({
  success: z.boolean(),
  result: z.any().optional(),
  error: z.string().optional()
});

// Tool registry types
export interface Tool {
  name: string;
  description: string;
  schema: z.ZodSchema;
  handler: (params: any) => Promise<any>;
}

export interface ToolRegistry {
  [key: string]: Tool;
}

// AI SDK integration types
export interface AIProvider {
  generateText: (params: any) => Promise<any>;
  generateObject: (params: any) => Promise<any>;
  streamText: (params: any) => Promise<any>;
}