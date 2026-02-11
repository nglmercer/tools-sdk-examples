import { ToolDispatcher } from './utils/tool-dispatcher.ts';
import type { DispatchInput, DispatchResult } from './utils/tool-dispatcher.ts';
import { SelfReferenceTool } from './tools/self-reference.ts';
import type { ToolRegistry } from './tools/self-reference.ts';
import { conversationalTool } from './tools/conversational.ts';
import { selectionTool } from './tools/selection.ts';
import { classificationTool } from './tools/classification.ts';
import { languageDetectionTool } from './tools/language-detection.ts';
import { queueTool } from './tools/queue.ts';
import { groupManagerTool } from './tools/group-manager.ts';
import { aiOrchestratorTool } from './tools/ai-orchestrator.ts';

// Export all tools
export {
  conversationalTool,
  selectionTool,
  classificationTool,
  languageDetectionTool,
  SelfReferenceTool,
  queueTool,
  groupManagerTool,
  aiOrchestratorTool
};

// Export dispatcher
export { ToolDispatcher };

// Export types
export type { DispatchInput, DispatchResult };
export type { ToolRegistry };

// Export individual tool types
export type {
  ConversationalInput,
  ConversationalResponse
} from './tools/conversational.ts';

export type {
  SelectionInput,
  SelectionResult
} from './tools/selection.ts';

export type {
  ClassificationInput,
  ClassificationResult
} from './tools/classification.ts';

export type {
  LanguageDetectionInput,
  LanguageDetectionResult
} from './tools/language-detection.ts';

export type {
  SelfReferenceInput,
  SelfReferenceResult
} from './tools/self-reference.ts';

// Create and export default instances
export const toolDispatcher = new ToolDispatcher();
export const selfReferenceTool = new SelfReferenceTool({
  conversational: conversationalTool,
  selection: selectionTool,
  classification: classificationTool,
  'language-detection': languageDetectionTool
});

// Example usage and demo
async function demo() {
  console.log('🤖 AI SDK Tools Demo');
  console.log('====================\n');
  
  // Demo conversational tool
  console.log('1. Testing conversational tool:');
  const convResult = await toolDispatcher.dispatch({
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
  
  // Demo language detection tool
  console.log('2. Testing language detection tool:');
  const langResult = await toolDispatcher.dispatch({
    toolName: 'language-detection',
    parameters: {
      text: 'Hola, ¿cómo estás?',
      supportedLanguages: ['en', 'es', 'fr']
    }
  });
  console.log('Result:', langResult);
  console.log('');
  
  // Demo classification tool
  console.log('3. Testing classification tool:');
  const classResult = await toolDispatcher.dispatch({
    toolName: 'classification',
    parameters: {
      text: 'I need urgent help with this error',
      categories: ['urgent', 'question', 'bug', 'feature'],
      confidenceThreshold: 0.3
    }
  });
  console.log('Result:', classResult);
  console.log('');
  
  // Demo selection tool
  console.log('4. Testing selection tool:');
  const selResult = await toolDispatcher.dispatch({
    toolName: 'selection',
    parameters: {
      type: 'map',
      data: {
        user1: { name: 'John', age: 30 },
        user2: { name: 'Jane', age: 25 },
        user3: { name: 'Bob', age: 35 }
      },
      filters: { age: 25 }
    }
  });
  console.log('Result:', selResult);
  console.log('');
  
  // Demo self-reference tool
  console.log('5. Testing self-reference tool:');
  const selfRefResult = await toolDispatcher.dispatch({
    toolName: 'self-reference',
    parameters: {
      toolName: 'conversational',
      parameters: {
        message: 'This is a nested tool call!',
        language: 'en'
      }
    }
  });
  console.log('Result:', selfRefResult);
  console.log('');
  
  // Demo batch processing
  console.log('6. Testing batch dispatch:');
  const batchResults = await toolDispatcher.dispatchBatch([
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
  
  console.log('✅ Demo completed successfully!');
}

// Run demo if this file is executed directly
if (import.meta.main) {
  demo().catch(console.error);
}

// Export demo function for testing
export { demo };