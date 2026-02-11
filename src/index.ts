// AI SDK - Main entry point
// Enhanced with ToolBuilder, ToolRegistry, and ToolDispatcher

// Re-export all utilities
import { z } from 'zod';
import { ToolBuilder, ToolDecorators, ToolFactory } from './utils/tool-builder.ts';
import { ToolRegistry, getGlobalRegistry, setGlobalRegistry, createRegistry } from './utils/tool-registry.ts';
import { ToolImporter, loadTools, importTools, registerTools, createSDKRegistry, preloadTools } from './utils/tool-importer.ts';
import { ToolDispatcher } from './utils/tool-dispatcher.ts';

// Re-export utilities
export {
  ToolBuilder,
  ToolDecorators,
  ToolFactory,
  ToolRegistry,
  getGlobalRegistry,
  setGlobalRegistry,
  createRegistry,
  ToolImporter,
  loadTools,
  importTools,
  registerTools,
  createSDKRegistry,
  preloadTools,
  ToolDispatcher
};

// Re-export types
export * from './types/index.ts';

// Re-export tools (for backwards compatibility and easy access)
export { conversationalTool } from './tools/conversational.ts';
export { selectionTool } from './tools/selection.ts';
export { classificationTool } from './tools/classification.ts';
export { languageDetectionTool } from './tools/language-detection.ts';
export { SelfReferenceTool } from './tools/self-reference.ts';
export { queueTool } from './tools/queue.ts';
export { groupManagerTool } from './tools/group-manager.ts';
export { aiOrchestratorTool } from './tools/ai-orchestrator.ts';
export { ttsTextEnhancerTool } from './tools/tts-enhancer.ts';
export { ttsClassifierTool } from './tools/tts-classifier.ts';
export { textCleanerTool } from './tools/text-cleaner.ts';

/**
 * Create a new ToolDispatcher with all default tools pre-loaded
 */
export async function createDispatcher(): Promise<ToolDispatcher> {
  const dispatcher = new ToolDispatcher();
  await dispatcher.loadDefaultTools();
  return dispatcher;
}

/**
 * Create a new ToolRegistry with all default tools
 */
export async function createRegistryWithDefaults(): Promise<ToolRegistry> {
  return createSDKRegistry();
}

/**
 * Default dispatcher instance (lazy loaded)
 */
let defaultDispatcher: ToolDispatcher | null = null;

export function getDispatcher(): ToolDispatcher {
  if (!defaultDispatcher) {
    defaultDispatcher = new ToolDispatcher();
  }
  return defaultDispatcher;
}

/**
 * Get or create the default dispatcher with all tools loaded
 */
export async function getLoadedDispatcher(): Promise<ToolDispatcher> {
  if (!defaultDispatcher) {
    defaultDispatcher = await createDispatcher();
  }
  return defaultDispatcher;
}

// Example usage
async function demo() {
  console.log('🤖 AI SDK - Enhanced Tool System Demo');
  console.log('======================================\n');

  // Create a dispatcher with all default tools
  const dispatcher = await createDispatcher();

  // List available tools
  console.log('📋 Available Tools:');
  console.log(dispatcher.getAvailableTools());
  console.log('');

  // List tools by category
  console.log('📁 Tool Categories:');
  for (const category of dispatcher.getCategories()) {
    const tools = dispatcher.getToolsByCategory(category);
    console.log(`  ${category}: ${tools.map(t => t.name).join(', ')}`);
  }
  console.log('');

  // Search tools
  console.log('🔍 Search for "conversation":');
  const searchResults = dispatcher.searchTools('conversation');
  console.log(searchResults.map(t => t.name));
  console.log('');

  // Dispatch a tool
  console.log('🚀 Testing conversational tool:');
  const convResult = await dispatcher.dispatch({
    toolName: 'conversational',
    parameters: {
      message: 'Hello, how are you?',
      language: 'en'
    },
    options: {
      logExecution: true
    }
  });
  console.log('Result:', convResult);
  console.log('');

  // Batch dispatch
  console.log('📦 Batch dispatch:');
  const batchResults = await dispatcher.dispatchBatch([
    {
      toolName: 'language-detection',
      parameters: { text: 'Hello world' }
    },
    {
      toolName: 'classification',
      parameters: {
        text: 'This is a question?',
        categories: ['question', 'statement']
      }
    }
  ]);
  console.log('Batch results:', batchResults);
  console.log('');

  // Using ToolBuilder to create a custom tool
  console.log('🛠️ Creating custom tool with ToolBuilder:');
  dispatcher.createTool<{ name?: string; language?: string }, string>('greeting', (builder) =>
    builder
      .name('greeting')
      .description('Returns a personalized greeting')
      .schema(
        z.object({
          name: z.string().optional(),
          language: z.string().optional()
        })
      )
      .handler(async (params) => {
        const name = params.name || 'World';
        const language = params.language || 'en';
        const greetings: Record<string, string> = {
          en: `Hello, ${name}!`,
          es: `¡Hola, ${name}!`,
          fr: `Bonjour, ${name}!`,
          de: `Hallo, ${name}!`
        };
        return greetings[language] || greetings.en;
      })
      .metadata({ version: '1.0.0', author: 'demo' })
      .build()
  );

  const greetingResult = await dispatcher.dispatch({
    toolName: 'greeting',
    parameters: { name: 'AI', language: 'es' }
  });
  console.log('Greeting result:', greetingResult);
  console.log('');

  // Event handling
  console.log('📣 Event handling:');
  const unsubscribe = dispatcher.on('beforeExecute', (data) => {
    const { toolName } = data as { toolName: string };
    console.log(`  → Executing: ${toolName}`);
  });

  await dispatcher.dispatch({
    toolName: 'selection',
    parameters: {
      type: 'map',
      data: { a: 1, b: 2 },
      filters: {}
    }
  });

  unsubscribe();
  console.log('');

  console.log('✅ Demo completed successfully!');
}

// Run demo if this file is executed directly
if (import.meta.main) {
  demo().catch(console.error);
}

// Export demo function for testing
export { demo };
