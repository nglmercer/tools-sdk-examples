import { z } from 'zod';
import { MessageSchema, ConversationContextSchema } from '../types/index.ts';
import { createLongCat } from '../providers/longcat.ts';
import { envConfig } from '../utils/env-loader.ts';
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
        const response = await callLongCatAPI(input.message, input.context, input.language);
        
        // Update conversation context
        const updatedContext = updateConversationContext(input.message, response, input.context);
        
        const processingTime = Date.now() - startTime;
        
        return {
          response,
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
    const response = await simulateAIResponse(input.message, input.context, input.language);
    
    // Update conversation context
    const updatedContext = updateConversationContext(input.message, response, input.context);
    
    const processingTime = Date.now() - startTime;
    
    return {
      response,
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
  context?: any,
  language?: string
): Promise<string> {
  if (!longcat) {
    throw new Error('LongCat client not initialized');
  }

  // Build conversation history
  const systemPrompt = `You are a helpful assistant. ${language ? `Respond in ${language} language.` : ''}`;
  
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  
  if (context?.messages) {
    for (const msg of context.messages.slice(-10)) { // Last 10 messages
      messages.push({
        role: msg.role as 'user' | 'assistant',
        content: msg.content
      });
    }
  }
  
  // Add current message
  messages.push({ role: 'user', content: message });

  // Call LongCat API using generateText
  const result = await generateText({
    model: longcat.model(longcat.defaultModel),
    system: systemPrompt,
    messages: messages as any,
    maxTokens: 500,
    temperature: 0.7,
  });

  // Extract response text
  return result.text;
}

// Helper function to simulate AI response
async function simulateAIResponse(
  message: string, 
  context?: any, 
  language?: string
): Promise<string> {
  // In a real implementation, this would call an AI provider
  // For now, we'll simulate a response based on the message
  
  const responses = {
    'hello': 'Hello! How can I help you today?',
    'help': 'I can assist you with various tasks. What would you like to know?',
    'bye': 'Goodbye! Have a great day!',
    'default': `I understand you said: "${message}". How can I help you with this?`
  };
  
  const lowerMessage = message.toLowerCase();
  for (const [key, response] of Object.entries(responses)) {
    if (lowerMessage.includes(key)) {
      return response;
    }
  }
  
  return responses.default;
}

// Helper function to update conversation context
function updateConversationContext(
  userMessage: string,
  assistantResponse: string,
  context?: any
): any {
  const messages = context?.messages || [];
  const maxHistory = context?.maxHistory || 10;
  
  const newMessages = [
    ...messages,
    {
      id: `msg_${Date.now()}`,
      role: 'user' as const,
      content: userMessage,
      timestamp: Date.now()
    },
    {
      id: `msg_${Date.now() + 1}`,
      role: 'assistant' as const,
      content: assistantResponse,
      timestamp: Date.now() + 1
    }
  ];
  
  // Keep only the most recent messages up to maxHistory
  if (newMessages.length > maxHistory) {
    newMessages.splice(0, newMessages.length - maxHistory);
  }
  
  return {
    messages: newMessages,
    maxHistory,
    language: context?.language || 'en'
  };
}

// Export for testing and reuse
export { simulateAIResponse, updateConversationContext };
