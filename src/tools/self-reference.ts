import { z } from 'zod';
import { ToolCallSchema, SelfReferenceResultSchema } from '../types/index.ts';

// Self-reference tool schemas
export const SelfReferenceInputSchema = z.object({
  toolName: z.string(),
  parameters: z.record(z.any()),
  context: z.any().optional(),
  timeout: z.number().optional(),
  retryCount: z.number().optional()
});

export const SelfReferenceResultSchemaExtended = SelfReferenceResultSchema.extend({
  toolCall: ToolCallSchema.optional(),
  executionTime: z.number().optional(),
  retryAttempts: z.number().optional()
});

export type SelfReferenceInput = z.infer<typeof SelfReferenceInputSchema>;
export type SelfReferenceResult = z.infer<typeof SelfReferenceResultSchemaExtended>;

// Tool registry interface
export interface ToolRegistry {
  [key: string]: {
    name: string;
    description: string;
    schema: z.ZodSchema;
    handler: (params: any) => Promise<any>;
  };
}

// Self-reference tool implementation
export class SelfReferenceTool {
  private toolRegistry: ToolRegistry = {};
  
  constructor(initialTools: ToolRegistry = {}) {
    this.toolRegistry = initialTools;
  }
  
  // Register a tool
  registerTool(name: string, tool: any): void {
    this.toolRegistry[name] = tool;
  }
  
  // Get all registered tools
  getRegisteredTools(): string[] {
    return Object.keys(this.toolRegistry);
  }
  
  // Main handler for self-reference tool
  async handle(input: SelfReferenceInput): Promise<SelfReferenceResult> {
    const startTime = Date.now();
    const { toolName, parameters, context, timeout = 30000, retryCount = 0 } = input;
    
    // Validate tool exists
    if (!this.toolRegistry[toolName]) {
      return {
        success: false,
        error: `Tool '${toolName}' not found in registry. Available tools: ${this.getRegisteredTools().join(', ')}`
      };
    }
    
    const tool = this.toolRegistry[toolName];
    let lastError: string | null = null;
    let attempts = 0;
    
    // Retry logic
    while (attempts <= retryCount) {
      attempts++;
      
      try {
        // Validate parameters against tool schema
        const validatedParams = tool.schema.parse(parameters);
        
        // Execute with timeout
        const result = await Promise.race([
          tool.handler(validatedParams),
          new Promise<never>((_, reject) => 
            setTimeout(() => reject(new Error(`Tool execution timeout after ${timeout}ms`)), timeout)
          )
        ]);
        
        const executionTime = Date.now() - startTime;
        
        return {
          success: true,
          result,
          toolCall: {
            toolName,
            parameters: validatedParams,
            context
          },
          executionTime,
          retryAttempts: attempts - 1
        };
        
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        
        // Don't retry for validation errors
        if (error instanceof z.ZodError) {
          break;
        }
        
        // Wait before retry (exponential backoff)
        if (attempts <= retryCount) {
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempts) * 100));
        }
      }
    }
    
    const executionTime = Date.now() - startTime;
    
    return {
      success: false,
      error: lastError || 'Unknown error occurred',
      toolCall: {
        toolName,
        parameters,
        context
      },
      executionTime,
      retryAttempts: attempts - 1
    };
  }
  
  // Create the tool definition for registration
  createToolDefinition() {
    return {
      name: 'self-reference',
      description: 'Calls other registered tools with parameter validation and error handling',
      schema: SelfReferenceInputSchema,
      handler: this.handle.bind(this)
    };
  }
}

// Helper function to create a self-reference tool with pre-registered tools
export function createSelfReferenceTool(tools: ToolRegistry = {}): SelfReferenceTool {
  const selfReferenceTool = new SelfReferenceTool(tools);
  
  // Register itself for recursive calls
  selfReferenceTool.registerTool('self-reference', selfReferenceTool.createToolDefinition());
  
  return selfReferenceTool;
}

// Export for testing
export { SelfReferenceTool };