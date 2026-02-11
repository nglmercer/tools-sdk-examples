import { z } from 'zod';
import { ToolRegistry } from '../tools/self-reference.ts';
import { conversationalTool } from '../tools/conversational.ts';
import { selectionTool } from '../tools/selection.ts';
import { classificationTool } from '../tools/classification.ts';
import { languageDetectionTool } from '../tools/language-detection.ts';
import { SelfReferenceTool } from '../tools/self-reference.ts';
import { queueTool } from '../tools/queue.ts';
import { groupManagerTool } from '../tools/group-manager.ts';
import { aiOrchestratorTool, setGlobalToolRegistry } from '../tools/ai-orchestrator.ts';

// Tool dispatcher schemas
export const DispatchInputSchema = z.object({
  toolName: z.string(),
  parameters: z.record(z.any()),
  context: z.any().optional(),
  options: z.object({
    timeout: z.number().optional(),
    retryCount: z.number().optional(),
    validateSchema: z.boolean().optional(),
    logExecution: z.boolean().optional()
  }).optional()
});

export const DispatchResultSchema = z.object({
  success: z.boolean(),
  result: z.any().optional(),
  error: z.string().optional(),
  toolName: z.string(),
  executionTime: z.number(),
  metadata: z.object({
    schemaValidated: z.boolean().optional(),
    retryAttempts: z.number().optional(),
    logs: z.array(z.string()).optional()
  }).optional()
});

export type DispatchInput = z.infer<typeof DispatchInputSchema>;
export type DispatchResult = z.infer<typeof DispatchResultSchema>;

// Tool dispatcher implementation
export class ToolDispatcher {
  private toolRegistry: ToolRegistry = {};
  private selfReferenceTool: SelfReferenceTool;
  private logs: string[] = [];
  
  constructor() {
    // Initialize with default tools
    this.registerDefaultTools();
    
    // Create self-reference tool with current registry
    this.selfReferenceTool = new SelfReferenceTool(this.toolRegistry);
    this.selfReferenceTool.registerTool('self-reference', this.selfReferenceTool.createToolDefinition());
  }
  
  private registerDefaultTools(): void {
    // Register all available tools
    this.toolRegistry['conversational'] = conversationalTool;
    this.toolRegistry['selection'] = selectionTool;
    this.toolRegistry['classification'] = classificationTool;
    this.toolRegistry['language-detection'] = languageDetectionTool;
    this.toolRegistry['queue'] = queueTool;
    this.toolRegistry['group-manager'] = groupManagerTool;
    this.toolRegistry['ai-orchestrator'] = aiOrchestratorTool;
    
    // Set global tool registry for AI orchestrator self-calling
    setGlobalToolRegistry(this.toolRegistry);
  }
  
  // Register a new tool
  registerTool(name: string, tool: any): void {
    this.toolRegistry[name] = tool;
    // Update self-reference tool registry
    if (this.selfReferenceTool) {
      this.selfReferenceTool.registerTool(name, tool);
    }
    // Update global registry for AI orchestrator
    setGlobalToolRegistry(this.toolRegistry);
  }
  
  // Get list of available tools
  getAvailableTools(): string[] {
    return Object.keys(this.toolRegistry);
  }
  
  // Get tool information
  getToolInfo(name: string): any {
    const tool = this.toolRegistry[name];
    if (!tool) {
      return null;
    }
    
    return {
      name: tool.name,
      description: tool.description,
      schema: tool.schema
    };
  }
  
  // Main dispatch method
  async dispatch(input: DispatchInput): Promise<DispatchResult> {
    const startTime = Date.now();
    const logs: string[] = [];
    
    const { toolName, parameters, context, options = {} } = input;
    const { 
      timeout = 30000, 
      retryCount = 0, 
      validateSchema = true, 
      logExecution = false 
    } = options;
    
    if (logExecution) {
      logs.push(`Starting dispatch for tool: ${toolName}`);
      logs.push(`Parameters: ${JSON.stringify(parameters)}`);
    }
    
    // Check if tool exists
    if (!this.toolRegistry[toolName]) {
      const error = `Tool '${toolName}' not found. Available tools: ${this.getAvailableTools().join(', ')}`;
      if (logExecution) {
        logs.push(`Error: ${error}`);
      }
      
      return {
        success: false,
        error,
        toolName,
        executionTime: Date.now() - startTime,
        metadata: {
          schemaValidated: false,
          retryAttempts: 0,
          logs: logExecution ? logs : undefined
        }
      };
    }
    
    const tool = this.toolRegistry[toolName];
    let validatedParams = parameters;
    let schemaValidated = false;
    
    // Validate schema if requested
    if (validateSchema) {
      try {
        validatedParams = tool.schema.parse(parameters);
        schemaValidated = true;
        if (logExecution) {
          logs.push('Schema validation passed');
        }
      } catch (error) {
        const validationError = error instanceof z.ZodError 
          ? `Schema validation failed: ${error.errors.map(e => e.message).join(', ')}`
          : `Schema validation failed: ${String(error)}`;
        
        if (logExecution) {
          logs.push(`Schema validation error: ${validationError}`);
        }
        
        return {
          success: false,
          error: validationError,
          toolName,
          executionTime: Date.now() - startTime,
          metadata: {
            schemaValidated: false,
            retryAttempts: 0,
            logs: logExecution ? logs : undefined
          }
        };
      }
    }
    
    // Execute tool with retry logic
    let lastError: string | null = null;
    let attempts = 0;
    
    while (attempts <= retryCount) {
      attempts++;
      
      try {
        if (logExecution) {
          logs.push(`Execution attempt ${attempts}`);
        }
        
        // Execute with timeout
        const result = await Promise.race([
          tool.handler(validatedParams),
          new Promise<never>((_, reject) => 
            setTimeout(() => reject(new Error(`Tool execution timeout after ${timeout}ms`)), timeout)
          )
        ]);
        
        const executionTime = Date.now() - startTime;
        
        if (logExecution) {
          logs.push(`Execution successful in ${executionTime}ms`);
        }
        
        return {
          success: true,
          result,
          toolName,
          executionTime,
          metadata: {
            schemaValidated,
            retryAttempts: attempts - 1,
            logs: logExecution ? logs : undefined
          }
        };
        
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        
        if (logExecution) {
          logs.push(`Attempt ${attempts} failed: ${lastError}`);
        }
        
        // Wait before retry (exponential backoff)
        if (attempts <= retryCount) {
          const delay = Math.pow(2, attempts) * 100;
          if (logExecution) {
            logs.push(`Waiting ${delay}ms before retry`);
          }
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    const executionTime = Date.now() - startTime;
    
    if (logExecution) {
      logs.push(`All attempts failed. Total time: ${executionTime}ms`);
    }
    
    return {
      success: false,
      error: lastError || 'Unknown error occurred',
      toolName,
      executionTime,
      metadata: {
        schemaValidated,
        retryAttempts: attempts - 1,
        logs: logExecution ? logs : undefined
      }
    };
  }
  
  // Batch dispatch multiple tools
  async dispatchBatch(inputs: DispatchInput[]): Promise<DispatchResult[]> {
    const results: DispatchResult[] = [];
    
    for (const input of inputs) {
      const result = await this.dispatch(input);
      results.push(result);
    }
    
    return results;
  }
  
  // Clear logs
  clearLogs(): void {
    this.logs = [];
  }
  
  // Get logs
  getLogs(): string[] {
    return [...this.logs];
  }
}

// Create default dispatcher instance
export const defaultDispatcher = new ToolDispatcher();