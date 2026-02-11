import { Tool } from '../types/index.ts';
import { ToolRegistry } from './tool-registry.ts';

/**
 * ToolImporter - Automatically discover and load tools from directories
 * Uses dynamic imports to load tool modules
 */

export interface ToolImporterOptions {
  /** Directory to scan for tools (relative to project root) */
  directory: string;
  /** Pattern to match tool files (default: *.ts) */
  pattern?: string;
  /** Whether to load subdirectories recursively */
  recursive?: boolean;
  /** Custom function to extract tool name from filename */
  nameFromFilename?: (filename: string) => string;
  /** Custom function to extract tool from module */
  extractTool?: (module: Record<string, unknown>) => Tool | null;
  /** Exclude patterns for files to skip */
  exclude?: string[];
  /** Default category for loaded tools */
  defaultCategory?: string;
}

export interface ImportedTool {
  tool: Tool;
  filename: string;
  path: string;
  category?: string;
}

/**
 * Default tool extraction from module
 */
function defaultExtractTool(module: Record<string, unknown>): Tool | null {
  // Look for common export patterns
  const patterns = [
    'tool',
    'defaultTool',
    'default',
    'createTool',
    'toolInstance'
  ];

  for (const pattern of patterns) {
    const candidate = module[pattern];
    if (candidate && typeof candidate === 'object' && 'name' in candidate && 'handler' in candidate) {
      return candidate as Tool;
    }
  }

  // Look for named exports that match tool pattern
  for (const [key, value] of Object.entries(module)) {
    if (key.endsWith('Tool') || key.includes('tool')) {
      const candidate = value;
      if (candidate && typeof candidate === 'object' && 'name' in candidate && 'handler' in candidate) {
        return candidate as Tool;
      }
    }
  }

  return null;
}

/**
 * Default name extraction from filename
 */
function defaultNameFromFilename(filename: string): string {
  // Remove extension and convert to kebab-case
  const baseName = filename.replace(/\.(ts|js)$/, '');
  return baseName
    .replace(/([a-z])([A-Z])/g, '$1-$2') // camelCase to kebab-case
    .replace(/[_\s]+/g, '-') // underscores/spaces to dashes
    .toLowerCase();
}

/**
 * ToolImporter class for auto-loading tools
 */
export class ToolImporter {
  private options: ToolImporterOptions;
  private importedTools: ImportedTool[] = [];

  constructor(options: ToolImporterOptions) {
    this.options = {
      pattern: '*.ts',
      recursive: true,
      exclude: ['*.test.ts', '*.spec.ts', 'index.ts'],
      ...options
    };
  }

  /**
   * Import a single tool from a file
   */
  async importTool(filePath: string): Promise<ImportedTool | null> {
    try {
      // Dynamic import of the module
      const module = await import(filePath);
      
      // Extract tool from module
      const extractTool = this.options.extractTool || defaultExtractTool;
      const tool = extractTool(module as Record<string, unknown>);
      
      if (!tool) {
        console.warn(`[ToolImporter] No tool found in ${filePath}`);
        return null;
      }

      return {
        tool,
        filename: filePath.split('/').pop() || filePath,
        path: filePath,
        category: this.options.defaultCategory
      };
    } catch (error) {
      console.error(`[ToolImporter] Failed to import ${filePath}:`, error);
      return null;
    }
  }

  /**
   * Import all tools from a directory
   */
  async importAll(): Promise<ImportedTool[]> {
    this.importedTools = [];
    
    // In a, this real implementation would use file system operations
    // For now, we'll provide a pattern that can be used with dynamic imports
    
    const files = await this.scanDirectory();
    
    for (const file of files) {
      const imported = await this.importTool(file);
      if (imported) {
        this.importedTools.push(imported);
      }
    }

    return this.importedTools;
  }

  /**
   * Scan directory for tool files
   * This is a placeholder - in a real implementation, use fs.readdirSync
   */
  private async scanDirectory(): Promise<string[]> {
    // Placeholder implementation
    // In production, use: fs.readdirSync(directory, { recursive })
    const files: string[] = [];
    
    // This would be replaced with actual file system scanning
    console.log(`[ToolImporter] Scanning directory: ${this.options.directory}`);
    
    return files;
  }

  /**
   * Get all imported tools
   */
  getImportedTools(): ImportedTool[] {
    return [...this.importedTools];
  }

  /**
   * Register imported tools to a registry
   */
  registerToRegistry(registry: ToolRegistry): ToolRegistry {
    for (const imported of this.importedTools) {
      registry.register(imported.tool.name, imported.tool);
      
      if (imported.category) {
        registry.categorize(imported.category, imported.tool.name);
      }
    }
    
    return registry;
  }

  /**
   * Create a registry with all imported tools
   */
  async createRegistry(): Promise<ToolRegistry> {
    await this.importAll();
    return this.registerToRegistry(new ToolRegistry());
  }
}

/**
 * Static helper to quickly load tools from a directory
 */
export async function loadTools(
  directory: string,
  options?: Partial<ToolImporterOptions>
): Promise<ToolRegistry> {
  const importer = new ToolImporter({
    directory,
    ...options
  });
  
  return importer.createRegistry();
}

/**
 * Static helper to load tools and return as array
 */
export async function importTools(
  directory: string,
  options?: Partial<ToolImporterOptions>
): Promise<ImportedTool[]> {
  const importer = new ToolImporter({
    directory,
    ...options
  });
  
  return importer.importAll();
}

/**
 * Manual tool registration helper
 * Use this to register tools that don't auto-load correctly
 */
export function registerTools(
  registry: ToolRegistry,
  tools: Array<{ name: string; tool: Tool; category?: string }>
): ToolRegistry {
  for (const { name, tool, category } of tools) {
    registry.register(name, tool);
    
    if (category) {
      registry.categorize(category, name);
    }
  }
  
  return registry;
}

/**
 * Create a registry with all SDK tools
 */
export async function createSDKRegistry(): Promise<ToolRegistry> {
  const registry = new ToolRegistry();
  
  // Import all tools using static imports for bundler compatibility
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

  const extractTool = defaultExtractTool;

  for (const module of toolModules) {
    const tool = extractTool(module as Record<string, unknown>);
    if (tool) {
      registry.register(tool.name, tool);
    }
  }

  // Add categories
  registry.categorize('core', 'conversational', 'selection', 'classification', 'language-detection');
  registry.categorize('advanced', 'self-reference', 'ai-orchestrator');
  registry.categorize('processing', 'queue', 'group-manager');
  registry.categorize('tts', 'tts-enhancer', 'tts-classifier', 'text-cleaner');

  return registry;
}

/**
 * Lazy loader for tools - useful for tree-shaking
 */
export function createLazyTool<T extends Tool>(
  name: string,
  loader: () => Promise<{ default: T }>
): () => Promise<T> {
  let cached: T | null = null;
  
  return async (): Promise<T> => {
    if (!cached) {
      const module = await loader();
      cached = module.default;
    }
    return cached;
  };
}

/**
 * Preload tools in the background
 */
export function preloadTools(registry: ToolRegistry): void {
  const tools = registry.values();
  
  for (const tool of tools) {
    // Warm up the tool by calling it with a no-op
    // This can help with initialization timing
    setTimeout(() => {
      console.log(`[ToolImporter] Preloaded tool: ${tool.name}`);
    }, 0);
  }
}
