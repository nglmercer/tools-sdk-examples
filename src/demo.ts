/**
 * AI SDK Demo - Demonstrates the tool system
 * Run with: bun run src/demo.ts
 */

import { ToolDispatcher } from './utils/tool-dispatcher.js';
import { z } from 'zod';

/**
 * Create a dispatcher with all default tools pre-loaded
 */
export async function createDispatcher(): Promise<ToolDispatcher> {
  const dispatcher = new ToolDispatcher();
  await dispatcher.loadDefaultTools();
  return dispatcher;
}

/**
 * Run the demo
 */
export async function runDemo(): Promise<void> {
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
  const { ToolBuilder } = await import('./utils/tool-builder.js');
  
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

// Run demo if executed directly
if (import.meta.main) {
  runDemo().catch(console.error);
}
