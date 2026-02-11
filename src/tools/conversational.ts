import { z } from 'zod';
import { MessageSchema, ConversationContextSchema } from '../types/index.ts';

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

// Conversational tool implementation
export const conversationalTool = {
  name: 'conversational',
  description: 'Handles conversational interactions with context management and language detection',
  schema: ConversationalInputSchema,
  handler: async (input: ConversationalInput): Promise<ConversationalResponse> => {
    const startTime = Date.now();
    
    // Simulate AI processing (in real implementation, this would call an AI provider)
    const response = await simulateAIResponse(input.message, input.context, input.language);
    
    // Update conversation context
    const updatedContext = updateConversationContext(input.context, input.message, response);
    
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
  context?: any, 
  userMessage: string, 
  assistantResponse: string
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