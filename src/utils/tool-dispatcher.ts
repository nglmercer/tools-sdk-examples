import { z } from 'zod';
import { Tool, ToolRegistry, DispatchInput, DispatchResult, VariableRecord } from '../types/index.ts';
import { conversationalTool } from '../tools/conversational.ts';
import { selectionTool } from '../tools/selection.ts';
import { classificationTool } from '../tools/classification.ts';
import { languageDetectionTool } from '../tools/language-detection.ts';
import { SelfReferenceTool } from '../tools/self-reference.ts';
import { queueTool } from '../tools/queue.ts';
import { groupManagerTool } from '../tools/group-manager.ts';
import { aiOrchestratorTool, setGlobalToolRegistry } from '../tools/ai-orchestrator.ts';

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
    this.toolRegistry['conversational'] = conversationalTool as Tool;
    this.toolRegistry['selection'] = selectionTool as Tool;
    this.toolRegistry['classification'] = classificationTool as Tool;
    this.toolRegistry['language-detection'] = languageDetectionTool as Tool;
    this.toolRegistry['queue'] = queueTool as Tool;
    this.toolRegistry['group-manager'] = groupManagerTool as Tool;
    this.toolRegistry['ai-orchestrator'] = aiOrchestratorTool as Tool;
    
    // Set global tool registry for AI orchestrator self-calling
    setGlobalToolRegistry(this.toolRegistry);
  }
  
  // Register a new tool
  registerTool<TParams = unknown, TResult = unknown>(name: string, tool: Tool<TParams, TResult>): void {
    this.toolRegistry[name] = tool as Tool<unknown, unknown>;
    // Update self-reference tool registry
    if (this.selfReferenceTool) {
      this.selfReferenceTool.registerTool(name, tool as Tool<unknown, unknown>);
    }
    // Update global registry for AI orchestrator
    setGlobalToolRegistry(this.toolRegistry);
  }
  
  // Get list of available tools
  getAvailableTools(): string[] {
    return Object.keys(this.toolRegistry);
  }
  
  // Get tool information
  getToolInfo<T extends Tool<unknown, unknown>>(name: string): T | null {
    const tool = this.toolRegistry[name];
    if (!tool) {
      return null;
    }
    
    return {
      name: tool.name,
      description: tool.description,
      schema: tool.schema
    } as T;
  }
  
  // Main dispatch method
  async dispatch<TParams = unknown, TResult = unknown>(input: DispatchInput<TParams>): Promise<DispatchResult<TResult>> {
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
    const tool = this.toolRegistry[toolName] as Tool<TParams, TResult> | undefined;
    
    if (!tool) {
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
      } as DispatchResult<TResult>;
    }
    
    let validatedParams: TParams = parameters;
    let schemaValidated = false;
    
    // Validate schema if requested
    if (validateSchema) {
      try {
        validatedParams = tool.schema.parse(parameters) as TParams;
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
        } as DispatchResult<TResult>;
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
    } as DispatchResult<TResult>;
  }
  
  // Batch dispatch multiple tools
  async dispatchBatch<TParams = unknown, TResult = unknown>(inputs: DispatchInput<TParams>[]): Promise<DispatchResult<TResult>[]> {
    const results: DispatchResult<TResult>[] = [];
    
    for (const input of inputs) {
      const result = await this.dispatch<TParams, TResult>(input);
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