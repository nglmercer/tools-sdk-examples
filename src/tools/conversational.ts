import { z } from 'zod';
import { Message, ConversationContext, StructuredResponse, ConversationContextSchema, MessageSchema } from '../types/index.js';
import { createLongCat } from '../providers/longcat.js';
import { envConfig } from '../utils/env-loader.js';
import { generateText } from 'ai';

// Conversational tool schemas
export const ConversationalInputSchema = z.object({
  message: z.string(),
  context: ConversationContextSchema.optional(),
  language: z.string().optional(),
  maxTokens: z.number().optional()
});

export const ConversationalResponseSchema = z.object({
  response: z.string(),
  structured: z.object({
    lang: z.string(),
    cleanText: z.string()
  }),
  updatedContext: z.object({
    messages: z.array(MessageSchema),
    maxHistory: z.number().optional(),
    language: z.string().optional()
  }),
  metadata: z.object({
    tokensUsed: z.number().optional(),
    processingTime: z.number().optional()
  }).optional()
});

export type ConversationalInput = z.infer<typeof ConversationalInputSchema>;
export type ConversationalResponse = z.infer<typeof ConversationalResponseSchema>;

// Initialize LongCat client if API key is available
const longcat = envConfig.api_key ? createLongCat({
  apiKey: envConfig.api_key,
  baseURL: envConfig.api_base,
  model: envConfig.model
}) : null;

console.log(`Conversational tool: LongCat initialized = ${!!longcat}`);

// Cache the system prompt to avoid recreation
const SYSTEM_PROMPT = `You are a friendly, helpful assistant with a warm personality. 

Your response will be processed for text-to-speech (TTS), so:
- Use plain paragraphs, minimal bullet points
- Keep it conversational and natural
- Be concise but complete, under 250 words
- Avoid excessive emojis or special formatting`;

// Pre-compiled regex for structured response parsing
const STRUCTURED_RESPONSE_REGEX = /\{["']lang["']:\s*["']?([^"'\}]+)["']?\s*,\s*["']cleanText["']:\s*["']([^"']+)["']\}/;
const ALT_STRUCTURED_RESPONSE_REGEX = /\{"lang":\s*"([^"]+)",\s*"cleanText":\s*"([^"]+)"\}/;

// Conversational tool implementation
export const conversationalTool = {
  name: 'conversational',
  description: 'Handles conversational interactions with context management and language detection',
  schema: ConversationalInputSchema,
  handler: async (input: ConversationalInput): Promise<ConversationalResponse> => {
    const startTime = Date.now();
    
    // Use LongCat API if available
    if (longcat) {
      try {
        const structured = await callLongCatAPI(input.message, input.context, input.language);
        
        // Update conversation context
        const updatedContext = updateConversationContext(input.message, structured.cleanText, input.context);
        
        const processingTime = Date.now() - startTime;
        
        return {
          response: structured.cleanText,
          structured,
          updatedContext,
          metadata: {
            processingTime
          }
        };
      } catch (error) {
        console.error('LongCat API error, falling back to simulation:', error);
        // Fall back to simulation on error
      }
    }
    
    // Fallback: Simulate AI processing
    const structured = await simulateAIResponse(input.message, input.context, input.language);
    
    // Update conversation context
    const updatedContext = updateConversationContext(input.message, structured.cleanText, input.context);
    
    const processingTime = Date.now() - startTime;
    
    return {
      response: structured.cleanText,
      structured,
      updatedContext,
      metadata: {
        processingTime
      }
    };
  }
};

// Call LongCat API for conversational response
async function callLongCatAPI(
  message: string,
  context?: ConversationContext,
  language?: string
): Promise<StructuredResponse> {
  if (!longcat) {
    throw new Error('LongCat client not initialized');
  }

  // Build conversation history - use constant system prompt
  const messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }> = [];
  
  if (context?.messages) {
    // Use slice with negative index for better performance
    const recentMessages = context.messages.slice(-6);
    for (let i = 0; i < recentMessages.length; i++) {
      const msg = recentMessages[i];
      messages.push({
        role: msg.role,
        content: msg.content
      });
    }
  }
  
  // Add current message
  messages.push({ role: 'user', content: message });

  // Call LongCat API using generateText
  const result = await generateText({
    model: longcat.model(longcat.defaultModel),
    system: SYSTEM_PROMPT,
    messages,
    maxOutputTokens: 400,
    temperature: 0.8,
  });

  // Parse the structured response
  const parsed = parseStructuredResponse(result.text);
  
  if (parsed) {
    // Use passed language if available, otherwise use parsed language
    return {
      lang: language || parsed.lang,
      cleanText: parsed.cleanText
    };
  }
  
  // Fallback: return the text as-is with passed language or default
  return {
    lang: language || 'en',
    cleanText: result.text
  };
}

// Parse the structured response from AI
function parseStructuredResponse(text: string): StructuredResponse | null {
  // Try to find JSON at the end using pre-compiled regex
  const jsonMatch = text.match(STRUCTURED_RESPONSE_REGEX);
  
  if (jsonMatch) {
    return {
      lang: jsonMatch[1].trim(),
      cleanText: jsonMatch[2].trim()
    };
  }
  
  // Try alternative formats using pre-compiled regex
  const altMatch = text.match(ALT_STRUCTURED_RESPONSE_REGEX);
  if (altMatch) {
    return {
      lang: altMatch[1].trim(),
      cleanText: altMatch[2].trim()
    };
  }
  
  return null;
}

// Helper function to simulate AI response
async function simulateAIResponse(
  message: string, 
  context?: ConversationContext, 
  language?: string
): Promise<StructuredResponse> {
  const lowerMessage = message.toLowerCase();
  
  let cleanText: string;
  
  if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hey')) {
    cleanText = "Hey there! How can I help you today?";
  } else if (lowerMessage.includes('help') || lowerMessage.includes('support')) {
    cleanText = "I'm here to help! What do you need assistance with?";
  } else if (lowerMessage.includes('thank') || lowerMessage.includes('thanks')) {
    cleanText = "You're welcome! Happy to help. Is there anything else I can do for you?";
  } else {
    cleanText = `I understand you're saying: "${message}". How can I assist you with this?`;
  }
  
  return {
    lang: language || 'en',
    cleanText
  };
}

// Helper function to update conversation context
function updateConversationContext(
  userMessage: string,
  assistantResponse: string,
  context?: ConversationContext
): ConversationContext {
  const messages = context?.messages || [];
  const maxHistory = context?.maxHistory || 10;
  const now = Date.now();
  
  // Pre-calculate new length to avoid unnecessary operations
  const newLength = messages.length + 2;
  
  // Only create new array if we need to trim, otherwise push to existing
  let newMessages: Message[];
  
  if (newLength > maxHistory) {
    // Slice to keep only the messages we need, then add new ones
    const startIndex = newLength - maxHistory;
    newMessages = messages.slice(startIndex);
  } else {
    // Copy existing messages
    newMessages = [...messages];
  }
  
  // Add new messages
  newMessages.push(
    {
      id: `msg_${now}`,
      role: 'user',
      content: userMessage,
      timestamp: now
    },
    {
      id: `msg_${now + 1}`,
      role: 'assistant',
      content: assistantResponse,
      timestamp: now + 1
    }
  );
  
  return {
    messages: newMessages,
    maxHistory,
    language: context?.language || 'en'
  };
}

// Export for testing and reuse
export { simulateAIResponse, updateConversationContext };