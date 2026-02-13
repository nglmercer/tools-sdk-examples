import { z } from 'zod';
import { Tool, VariableRecord, DispatchInput, DispatchResult, DispatchOptions, ExecutionMetadata } from '../types/index.js';

/**
 * ToolBuilder - A fluent API for creating and configuring tools
 * Provides a cleaner way to define tools with type safety and validation
 */
export class ToolBuilder<TParams = unknown, TResult = unknown> {
  private _name: string = '';
  private _description: string = '';
  private _schema: z.ZodSchema<TParams> | null = null;
  private _handler: ((params: TParams) => Promise<TResult>) | null = null;
  private _middleware: Array<(params: TParams, next: () => Promise<TResult>) => Promise<TResult>> = [];
  private _metadata: Record<string, unknown> = {};

  /**
   * Set the tool name
   */
  name(name: string): this {
    this._name = name;
    return this;
  }

  /**
   * Set the tool description
   */
  description(description: string): this {
    this._description = description;
    return this;
  }

  /**
   * Set the parameter schema using a Zod schema
   */
  schema(schema: z.ZodSchema<TParams>): this {
    this._schema = schema;
    return this;
  }

  /**
   * Set the parameter schema from a type definition
   */
  parameters(params: z.ZodType<TParams>): this {
    this._schema = params;
    return this;
  }

  /**
   * Set the handler function
   */
  handler(handler: (params: TParams) => Promise<TResult>): this {
    this._handler = handler;
    return this;
  }

  /**
   * Add middleware to the tool
   */
  use(middleware: (params: TParams, next: () => Promise<TResult>) => Promise<TResult>): this {
    this._middleware.push(middleware);
    return this;
  }

  /**
   * Add metadata to the tool
   */
  metadata(data: Record<string, unknown>): this {
    this._metadata = { ...this._metadata, ...data };
    return this;
  }

  /**
   * Set metadata value
   */
  setMeta(key: string, value: unknown): this {
    this._metadata[key] = value;
    return this;
  }

  /**
   * Build the tool object
   */
  build(): Tool<TParams, TResult> {
    if (!this._name) {
      throw new Error('Tool name is required');
    }
    if (!this._description) {
      throw new Error('Tool description is required');
    }
    if (!this._handler) {
      throw new Error('Tool handler is required');
    }

    // If no schema provided, create a loose schema
    const schema = this._schema || z.any() as z.ZodSchema<TParams>;

    // Wrap handler with middleware
    const baseHandler = this._handler;
    const middleware = this._middleware;

    const wrappedHandler: (params: TParams) => Promise<TResult> = async (params: TParams) => {
      let index = 0;
      const next = async (): Promise<TResult> => {
        if (index >= middleware.length) {
          return baseHandler(params);
        }
        const current = middleware[index++];
        return current(params, next);
      };
      return next();
    };

    return {
      name: this._name,
      description: this._description,
      schema,
      handler: wrappedHandler,
      metadata: this._metadata
    };
  }

  /**
   * Create a tool from a simple handler function (returns builder for chaining)
   */
  static create<TParams = unknown, TResult = unknown>(
    name: string,
    description: string,
    handler: (params: TParams) => Promise<TResult>
  ): ToolBuilder<TParams, TResult> {
    return new ToolBuilder<TParams, TResult>()
      .name(name)
      .description(description)
      .handler(handler);
  }

  /**
   * Create a tool with schema (returns builder for chaining)
   */
  static withSchema<TParams = unknown, TResult = unknown>(
    name: string,
    description: string,
    schema: z.ZodSchema<TParams>,
    handler: (params: TParams) => Promise<TResult>
  ): ToolBuilder<TParams, TResult> {
    return new ToolBuilder<TParams, TResult>()
      .name(name)
      .description(description)
      .schema(schema)
      .handler(handler);
  }
}

/**
 * Decorator utilities for tools
 */
export const ToolDecorators = {
  /**
   * Add logging to a tool
   */
  withLogging<TParams = unknown, TResult = unknown>(tool: Tool<TParams, TResult>): Tool<TParams, TResult> {
    const originalHandler = tool.handler;
    
    tool.handler = async (params: TParams) => {
      console.log(`[Tool: ${tool.name}] Input:`, JSON.stringify(params, null, 2));
      const startTime = Date.now();
      const result = await originalHandler(params);
      const duration = Date.now() - startTime;
      console.log(`[Tool: ${tool.name}] Output:`, JSON.stringify(result, null, 2));
      console.log(`[Tool: ${tool.name}] Duration: ${duration}ms`);
      return result;
    };
    
    return tool;
  },

  /**
   * Add timeout to a tool
   */
  withTimeout<TParams = unknown, TResult = unknown>(
    tool: Tool<TParams, TResult>,
    timeoutMs: number
  ): Tool<TParams, TResult> {
    const originalHandler = tool.handler;
    
    tool.handler = async (params: TParams) => {
      return Promise.race([
        originalHandler(params),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Tool '${tool.name}' timed out after ${timeoutMs}ms`)), timeoutMs)
        )
      ]);
    };
    
    return tool;
  },

  /**
   * Add retry logic to a tool
   */
  withRetry<TParams = unknown, TResult = unknown>(
    tool: Tool<TParams, TResult>,
    maxRetries: number = 3,
    delayMs: number = 1000
  ): Tool<TParams, TResult> {
    const originalHandler = tool.handler;
    
    tool.handler = async (params: TParams) => {
      let lastError: Error | null = null;
      
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          return await originalHandler(params);
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
          
          if (attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, delayMs * Math.pow(2, attempt)));
          }
        }
      }
      
      throw lastError;
    };
    
    return tool;
  },

  /**
   * Add validation to a tool
   */
  withValidation<TParams = unknown, TResult = unknown>(
    tool: Tool<TParams, TResult>,
    validator: (params: TParams) => boolean | { valid: boolean; message: string }
  ): Tool<TParams, TResult> {
    const originalHandler = tool.handler;
    
    tool.handler = async (params: TParams) => {
      const validation = validator(params);
      const isValid = typeof validation === 'boolean' ? validation : validation.valid;
      
      if (!isValid) {
        const message = typeof validation === 'boolean' ? 'Validation failed' : validation.message;
        throw new Error(`[${tool.name}] Validation error: ${message}`);
      }
      
      return originalHandler(params);
    };
    
    return tool;
  },

  /**
   * Add caching to a tool
   */
  withCache<TParams = unknown, TResult = unknown>(
    tool: Tool<TParams, TResult>,
    ttlMs: number = 60000
  ): Tool<TParams, TResult> {
    const originalHandler = tool.handler;
    const cache = new Map<string, { result: unknown; timestamp: number }>();
    
    tool.handler = async (params: TParams) => {
      const cacheKey = JSON.stringify(params);
      
      const cached = cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < ttlMs) {
        return cached.result as TResult;
      }
      
      const result = await originalHandler(params);
      cache.set(cacheKey, { result, timestamp: Date.now() });
      
      return result;
    };
    
    return tool;
  }
};

/**
 * Tool factory for common patterns
 */
export const ToolFactory = {
  /**
   * Create a simple passthrough tool
   */
  passthrough<T = unknown>(name: string, description: string): Tool<T, T> {
    const builder = ToolBuilder.create<T, T>(name, description, async (params: T) => params);
    return builder.build();
  },

  /**
   * Create a constant value tool
   */
  constant<T = unknown>(name: string, description: string, value: T): Tool<unknown, T> {
    const builder = ToolBuilder.create<unknown, T>(name, description, async () => value);
    return builder.build();
  },

  /**
   * Create a transformation tool
   */
  transform<TInput = unknown, TOutput = unknown>(
    name: string,
    description: string,
    transformFn: (input: TInput) => TOutput | Promise<TOutput>
  ): Tool<TInput, TOutput> {
    const builder = ToolBuilder.create<TInput, TOutput>(name, description, async (params) => transformFn(params));
    return builder.build();
  },

  /**
   * Create a conditional tool
   */
  conditional<TParams = unknown, TResult = unknown>(
    name: string,
    description: string,
    condition: (params: TParams) => boolean,
    onTrue: (params: TParams) => TResult | Promise<TResult>,
    onFalse: (params: TParams) => TResult | Promise<TResult>
  ): Tool<TParams, TResult> {
    const builder = ToolBuilder.create<TParams, TResult>(name, description, async (params) => {
      return condition(params) ? onTrue(params) : onFalse(params);
    });
    return builder.build();
  },

  /**
   * Create a batch processing tool
   */
  batch<TInput = unknown, TOutput = unknown>(
    name: string,
    description: string,
    processor: (items: TInput[]) => Promise<TOutput[]>
  ): Tool<{ items: TInput[] }, TOutput[]> {
    const builder = ToolBuilder.create<{ items: TInput[] }, TOutput[]>(name, description, async (params) => processor(params.items));
    return builder.build();
  }
};
