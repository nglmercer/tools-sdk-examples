import { z } from 'zod';
import { Tool, DispatchInput, DispatchResult, VariableRecord, DispatchOptions, ExecutionMetadata, ToolRegistry as IToolRegistry } from '../types/index.ts';
import { ToolRegistry } from './tool-registry.ts';
import { ToolBuilder, ToolDecorators, ToolFactory } from './tool-builder.ts';

// Import all tools synchronously for default registration
import { conversationalTool } from '../tools/conversational.ts';
import { selectionTool } from '../tools/selection.ts';
import { classificationTool } from '../tools/classification.ts';
import { languageDetectionTool } from '../tools/language-detection.ts';
import { SelfReferenceTool, createSelfReferenceTool } from '../tools/self-reference.ts';
import { queueTool } from '../tools/queue.ts';
import { groupManagerTool } from '../tools/group-manager.ts';
import { aiOrchestratorTool, setGlobalToolRegistry } from '../tools/ai-orchestrator.ts';
import { ttsTextEnhancerTool } from '../tools/tts-enhancer.ts';
import { ttsClassifierTool } from '../tools/tts-classifier.ts';
import { textCleanerTool } from '../tools/text-cleaner.ts';

/**
 * Enhanced ToolDispatcher - Uses ToolRegistry for better tool management
 */
export class ToolDispatcher {
  private registry: ToolRegistry;
  private logs: string[] = [];
  private eventHandlers: Map<string, Set<(data: unknown) => void>> = new Map();
  private toolsLoaded: boolean = false;

  /**
   * Create a new ToolDispatcher with optional custom registry
   */
  constructor(registry?: ToolRegistry) {
    this.registry = registry || new ToolRegistry();
    
    // Auto-load tools if using default registry
    if (!registry) {
      this.registerDefaultToolsSync();
    }
  }

  /**
   * Register default tools synchronously
   */
  private registerDefaultToolsSync(): void {
    if (this.toolsLoaded) return;
    
    // Register all default tools
    this.registry.register('conversational', conversationalTool as Tool);
    this.registry.register('selection', selectionTool as Tool);
    this.registry.register('classification', classificationTool as Tool);
    this.registry.register('language-detection', languageDetectionTool as Tool);
    
    // Create self-reference tool with current registry
    const selfRefTool = createSelfReferenceTool(this.registry.toToolRegistry());
    this.registry.register('self-reference', selfRefTool.createToolDefinition());
    
    this.registry.register('queue', queueTool as Tool);
    this.registry.register('group-manager', groupManagerTool as Tool);
    this.registry.register('ai-orchestrator', aiOrchestratorTool as Tool);
    this.registry.register('tts-enhancer', ttsTextEnhancerTool as Tool);
    this.registry.register('tts-classifier', ttsClassifierTool as Tool);
    this.registry.register('text-cleaner', textCleanerTool as Tool);
    
    // Set global tool registry for AI orchestrator self-calling
    setGlobalToolRegistry(this.registry.toToolRegistry());
    
    // Categorize tools
    this.registry.categorize('core', 'conversational', 'selection', 'classification', 'language-detection');
    this.registry.categorize('advanced', 'self-reference', 'ai-orchestrator');
    this.registry.categorize('processing', 'queue', 'group-manager');
    this.registry.categorize('tts', 'tts-enhancer', 'tts-classifier', 'text-cleaner');
    
    this.toolsLoaded = true;
  }

  /**
   * Load default tools from the SDK
   */
  async loadDefaultTools(): Promise<void> {
    const toolModules = await Promise.all([
      import('../tools/conversational.ts'),
      import('../tools/selection.ts'),
      import('../tools/classification.ts'),
      import('../tools/language-detection.ts'),
      import('../tools/self-reference.ts'),
      import('../tools/queue.ts'),
      import('../tools/group-manager.ts'),
      import('../tools/ai-orchestrator.ts'),
      import('../tools/tts-enhancer.ts'),
      import('../tools/tts-classifier.ts'),
      import('../tools/text-cleaner.ts')
    ]);

    for (const module of toolModules) {
      // Look for tool export
      const tool = (module as Record<string, unknown>).tool ||
        (module as Record<string, unknown>).default ||
        (module as Record<string, unknown>).defaultTool;

      if (tool && typeof tool === 'object' && 'name' in tool && 'handler' in tool) {
        this.registry.register((tool as Tool).name, tool as Tool);
      }
    }

    // Categorize tools
    this.registry.categorize('core', 'conversational', 'selection', 'classification', 'language-detection');
    this.registry.categorize('advanced', 'self-reference', 'ai-orchestrator');
    this.registry.categorize('processing', 'queue', 'group-manager');
    this.registry.categorize('tts', 'tts-enhancer', 'tts-classifier', 'text-cleaner');
  }

  /**
   * Get the registry instance
   */
  getRegistry(): ToolRegistry {
    return this.registry;
  }

  /**
   * Set a custom registry
   */
  setRegistry(registry: ToolRegistry): void {
    this.registry = registry;
  }

  /**
   * Register a new tool
   */
  registerTool<TParams = unknown, TResult = unknown>(name: string, tool: Tool<TParams, TResult>): void {
    this.registry.register(name, tool);
  }

  /**
   * Create and register a tool using ToolBuilder
   */
  createTool<TParams = unknown, TResult = unknown>(
    name: string,
    builder: (builder: ToolBuilder<TParams, TResult>) => Tool<TParams, TResult>
  ): void {
    this.registry.create(name, builder);
  }

  /**
   * Get list of available tools
   */
  getAvailableTools(): string[] {
    return this.registry.keys();
  }

  /**
   * Get tool information
   */
  getToolInfo<T extends Tool>(name: string): T | null {
    return this.registry.get<T>(name) as T | null;
  }

  /**
   * Get all tool information
   */
  getAllToolInfo(): Array<{ name: string; description: string }> {
    return this.registry.getAllInfo();
  }

  /**
   * Get tools by category
   */
  getToolsByCategory(category: string): Tool[] {
    return this.registry.getByCategory(category);
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    return this.registry.getCategories();
  }

  /**
   * Main dispatch method
   */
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
    const tool = this.registry.get<TParams, TResult>(toolName);
    
    if (!tool) {
      const error = `Tool '${toolName}' not found. Available tools: ${this.getAvailableTools().join(', ')}`;
      if (logExecution) {
        logs.push(`Error: ${error}`);
      }
      
      this.emit('toolNotFound', { toolName, error });
      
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
        
        this.emit('validationError', { toolName, error: validationError });
        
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
        
        // Emit beforeExecute event
        this.emit('beforeExecute', { toolName, parameters: validatedParams, attempt: attempts });
        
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
        
        // Emit afterExecute event
        this.emit('afterExecute', { toolName, result, executionTime });
        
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
        
        // Emit executionError event
        this.emit('executionError', { toolName, error: lastError, attempt: attempts });
        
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
    
    // Emit allAttemptsFailed event
    this.emit('allAttemptsFailed', { toolName, error: lastError, totalAttempts: attempts });
    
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
  
  /**
   * Batch dispatch multiple tools (alias for dispatchBatch)
   */
  async dispatchBatch<TParams = unknown, TResult = unknown>(inputs: DispatchInput<TParams>[]): Promise<DispatchResult<TResult>[]> {
    return this.dispatchSequential(inputs);
  }
  
  /**
   * Dispatch tools sequentially
   */
  async dispatchSequential<TParams = unknown, TResult = unknown>(inputs: DispatchInput<TParams>[]): Promise<DispatchResult<TResult>[]> {
    const results: DispatchResult<TResult>[] = [];
    for (const input of inputs) {
      const result = await this.dispatch<TParams, TResult>(input);
      results.push(result);
    }
    return results;
  }

  /**
   * Dispatch tools in parallel
   */
  async dispatchParallel<TParams = unknown, TResult = unknown>(inputs: DispatchInput<TParams>[]): Promise<DispatchResult<TResult>[]> {
    return Promise.all(inputs.map(input => this.dispatch<TParams, TResult>(input)));
  }

  /**
   * Dispatch with dependencies (one tool's output as input to another)
   */
  async dispatchChain<TParams = unknown, TResult = unknown>(
    chain: Array<{ toolName: string; parameters: TParams }>
  ): Promise<DispatchResult<TResult>[]> {
    const results: DispatchResult<TResult>[] = [];
    let lastResult: unknown = null;
    
    for (const step of chain) {
      // Merge previous result if the tool accepts it
      const parameters = step.parameters as Record<string, unknown>;
      
      if (parameters.$previousResult !== undefined) {
        parameters.$previousResult = lastResult;
      }
      
      const result = await this.dispatch({ toolName: step.toolName, parameters: step.parameters as TParams });
      results.push(result as DispatchResult<TResult>);
      
      if (result.success && result.result !== undefined) {
        lastResult = result.result;
      }
    }
    
    return results;
  }

  /**
   * Event emitter methods
   */
  on(event: string, handler: (data: unknown) => void): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
    
    // Return unsubscribe function
    return () => {
      this.eventHandlers.get(event)?.delete(handler);
    };
  }

  /**
   * Emit an event
   */
  private emit(event: string, data: unknown): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(data);
        } catch (error) {
          console.error(`[ToolDispatcher] Error in event handler for '${event}':`, error);
        }
      }
    }
  }

  /**
   * Clear logs
   */
  clearLogs(): void {
    this.logs = [];
  }
  
  /**
   * Get logs
   */
  getLogs(): string[] {
    return [...this.logs];
  }

  /**
   * Search tools
   */
  searchTools(query: string): Tool[] {
    return this.registry.search(query);
  }

  /**
   * Get tool metadata
   */
  getToolMetadata(name: string): Record<string, unknown> | null {
    return this.registry.getMetadata(name);
  }

  /**
   * Set tool metadata
   */
  setToolMetadata(name: string, meta: Record<string, unknown>): void {
    this.registry.setMetadata(name, meta);
  }

  /**
   * Remove a tool
   */
  removeTool(name: string): boolean {
    return this.registry.remove(name);
  }

  /**
   * Clear all tools
   */
  clearTools(): void {
    this.registry.clear();
  }

  /**
   * Get registry size
   */
  size(): number {
    return this.registry.size();
  }

  /**
   * Check if tool exists
   */
  hasTool(name: string): boolean {
    return this.registry.has(name);
  }
}

// Export helpers and utilities
export { ToolBuilder, ToolDecorators, ToolFactory };

// Create default dispatcher instance
export const defaultDispatcher = new ToolDispatcher();
