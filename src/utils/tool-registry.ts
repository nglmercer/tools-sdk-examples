import { Tool, ToolRegistry as IToolRegistry, VariableRecord } from '../types/index.js';
import { ToolBuilder } from './tool-builder.js';

/**
 * ToolRegistry - Centralized tool registry with auto-discovery and management
 */
export class ToolRegistry {
  private registry: IToolRegistry = {};
  private categories: Map<string, Set<string>> = new Map();
  private aliases: Map<string, string> = new Map();
  private readOnlySet: Set<string> = new Set();
  private version: string = '1.0.0';
  private metadata: Map<string, Record<string, unknown>> = new Map();

  /**
   * Register a tool
   */
  register<TParams = unknown, TResult = unknown>(name: string, tool: Tool<TParams, TResult>): this {
    if (this.readOnlySet.has(name)) {
      throw new Error(`Tool '${name}' is read-only and cannot be modified`);
    }
    
    this.registry[name] = tool as Tool<unknown, unknown>;
    return this;
  }

  /**
   * Register a tool with metadata
   */
  registerWithMeta<TParams = unknown, TResult = unknown>(
    name: string,
    tool: Tool<TParams, TResult>,
    meta: Record<string, unknown>
  ): this {
    this.register(name, tool);
    this.metadata.set(name, meta);
    return this;
  }

  /**
   * Register a tool using the ToolBuilder
   */
  create<TParams = unknown, TResult = unknown>(
    name: string,
    builder: (builder: ToolBuilder<TParams, TResult>) => Tool<TParams, TResult>
  ): this {
    const tool = builder(new ToolBuilder<TParams, TResult>());
    return this.register(name, tool);
  }

  /**
   * Register multiple tools at once
   */
  registerAll(tools: Record<string, Tool>): this {
    for (const [name, tool] of Object.entries(tools)) {
      this.register(name, tool);
    }
    return this;
  }

  /**
   * Add an alias for a tool
   */
  alias(originalName: string, alias: string): this {
    if (!this.registry[originalName]) {
      throw new Error(`Cannot create alias: tool '${originalName}' not found`);
    }
    
    this.aliases.set(alias, originalName);
    this.registry[alias] = this.registry[originalName];
    return this;
  }

  /**
   * Categorize a tool
   */
  categorize(category: string, ...toolNames: string[]): this {
    if (!this.categories.has(category)) {
      this.categories.set(category, new Set());
    }
    
    for (const name of toolNames) {
      if (!this.registry[name]) {
        throw new Error(`Cannot categorize: tool '${name}' not found`);
      }
      this.categories.get(category)!.add(name);
    }
    
    return this;
  }

  /**
   * Get a tool by name
   */
  get<TParams = unknown, TResult = unknown>(name: string): Tool<TParams, TResult> | null {
    const resolvedName = this.aliases.get(name) || name;
    return (this.registry[resolvedName] as Tool<TParams, TResult>) || null;
  }

  /**
   * Check if a tool exists
   */
  has(name: string): boolean {
    return name in this.registry || this.aliases.has(name);
  }

  /**
   * Get all registered tool names
   */
  keys(): string[] {
    return Object.keys(this.registry);
  }

  /**
   * Get all registered tools
   */
  values(): Tool[] {
    return Object.values(this.registry);
  }

  /**
   * Get all entries
   */
  entries(): [string, Tool][] {
    return Object.entries(this.registry);
  }

  /**
   * Get tools by category
   */
  getByCategory(category: string): Tool[] {
    const toolsInCategory = this.categories.get(category);
    if (!toolsInCategory) return [];
    
    return Array.from(toolsInCategory).map(name => this.registry[name]).filter(Boolean);
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    return Array.from(this.categories.keys());
  }

  /**
   * Get tool metadata
   */
  getMetadata(name: string): Record<string, unknown> | null {
    return this.metadata.get(name) || null;
  }

  /**
   * Set tool metadata
   */
  setMetadata(name: string, meta: Record<string, unknown>): this {
    this.metadata.set(name, meta);
    return this;
  }

  /**
   * Remove a tool
   */
  remove(name: string): boolean {
    if (this.readOnlySet.has(name)) {
      throw new Error(`Cannot remove read-only tool '${name}'`);
    }
    
    // Remove from categories
    for (const [, tools] of this.categories) {
      tools.delete(name);
    }
    
    // Remove from aliases
    for (const [alias, original] of this.aliases) {
      if (original === name) {
        this.aliases.delete(alias);
        delete this.registry[alias];
      }
    }
    
    // Remove metadata
    this.metadata.delete(name);
    
    return delete this.registry[name];
  }

  /**
   * Make a tool read-only
   */
  readOnly(name: string): this {
    this.readOnlySet.add(name);
    return this;
  }

  /**
   * Mark multiple tools as read-only
   */
  readOnlyAll(...names: string[]): this {
    for (const name of names) {
      this.readOnlySet.add(name);
    }
    return this;
  }

  /**
   * Clear all tools
   */
  clear(): this {
    this.registry = {};
    this.categories.clear();
    this.aliases.clear();
    this.metadata.clear();
    return this;
  }

  /**
   * Get the registry size
   */
  size(): number {
    return Object.keys(this.registry).length;
  }

  /**
   * Check if registry is empty
   */
  isEmpty(): boolean {
    return this.size() === 0;
  }

  /**
   * Get a tool's information (without handler)
   */
  getInfo(name: string): { name: string; description: string; metadata?: Record<string, unknown> } | null {
    const tool = this.registry[name];
    if (!tool) return null;
    
    return {
      name: tool.name,
      description: tool.description,
      metadata: this.metadata.get(name) || undefined
    };
  }

  /**
   * Get all tool information
   */
  getAllInfo(): Array<{ name: string; description: string; metadata?: Record<string, unknown> }> {
    return this.values().map(tool => ({
      name: tool.name,
      description: tool.description,
      metadata: this.metadata.get(tool.name) || undefined
    }));
  }

  /**
   * Clone the registry
   */
  clone(): ToolRegistry {
    const cloned = new ToolRegistry();
    cloned.registry = { ...this.registry };
    cloned.categories = new Map(this.categories);
    cloned.aliases = new Map(this.aliases);
    cloned.metadata = new Map(this.metadata);
    return cloned;
  }

  /**
   * Merge another registry into this one
   */
  merge(other: ToolRegistry, overwrite: boolean = false): this {
    for (const [name, tool] of other.entries()) {
      if (!this.has(name) || overwrite) {
        this.register(name, tool);
        
        // Copy metadata
        const meta = other.getMetadata(name);
        if (meta) {
          this.setMetadata(name, { ...meta });
        }
      }
    }
    
    // Copy categories
    for (const category of other.getCategories()) {
      const tools = other.getByCategory(category).map(t => t.name);
      this.categorize(category, ...tools);
    }
    
    return this;
  }

  /**
   * Export registry as plain object
   */
  toJSON(): Record<string, Omit<Tool, 'handler'>> {
    const result: Record<string, Omit<Tool, 'handler'>> = {};
    
    for (const [name, tool] of this.entries()) {
      result[name] = {
        name: tool.name,
        description: tool.description,
        schema: tool.schema,
        metadata: tool.metadata
      };
    }
    
    return result;
  }

  /**
   * Get registry as ToolRegistry (compatible with IToolRegistry)
   */
  toToolRegistry(): IToolRegistry {
    return { ...this.registry };
  }

  /**
   * Set registry version
   */
  setVersion(version: string): this {
    this.version = version;
    return this;
  }

  /**
   * Get registry version
   */
  getVersion(): string {
    return this.version;
  }

  /**
   * Search tools by name or description
   */
  search(query: string): Tool[] {
    const lowerQuery = query.toLowerCase();
    
    return this.values().filter(tool =>
      tool.name.toLowerCase().includes(lowerQuery) ||
      tool.description.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * Filter tools by predicate
   */
  filter(predicate: (tool: Tool, name: string) => boolean): Tool[] {
    return this.entries()
      .filter(([name, tool]) => predicate(tool, name))
      .map(([, tool]) => tool);
  }

  /**
   * Iterate over tools
   */
  forEach(callback: (tool: Tool, name: string) => void): void {
    for (const [name, tool] of this.entries()) {
      callback(tool, name);
    }
  }

  /**
   * Create an iterator
   */
  [Symbol.iterator](): Iterator<[string, Tool]> {
    return this.entries()[Symbol.iterator]();
  }
}

/**
 * Singleton instance for global tool registry
 */
let globalRegistry: ToolRegistry | null = null;

export function getGlobalRegistry(): ToolRegistry {
  if (!globalRegistry) {
    globalRegistry = new ToolRegistry();
  }
  return globalRegistry;
}

export function setGlobalRegistry(registry: ToolRegistry): void {
  globalRegistry = registry;
}

export function createRegistry(...tools: Tool[]): ToolRegistry {
  const registry = new ToolRegistry();
  for (const tool of tools) {
    registry.register(tool.name, tool);
  }
  return registry;
}
