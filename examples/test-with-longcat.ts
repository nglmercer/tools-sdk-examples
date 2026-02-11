import { generateText, tool } from 'ai';
import { createLongCat, LongCatModels } from '../src/providers/longcat.ts';
import { defaultDispatcher } from '../src/utils/tool-dispatcher.ts';
import { z } from 'zod';

/**
 * Example: Testing AI SDK tools with LongCat
 * This demonstrates how to use LongCat with the custom tools
 */

// Initialize LongCat provider
const longcat = createLongCat();

// Convert our tools to AI SDK format
function convertToAISDKTool(toolName: string) {
  const toolInfo = defaultDispatcher.getToolInfo(toolName);
  
  if (!toolInfo) {
    throw new Error(`Tool ${toolName} not found`);
  }

  return tool({
    description: toolInfo.description,
    parameters: toolInfo.schema,
    execute: async (params) => {
      const result = await defaultDispatcher.dispatch({
        toolName,
        parameters: params,
        options: {
          logExecution: true,
          validateSchema: true,
        }
      });

      if (!result.success) {
        throw new Error(result.error || 'Tool execution failed');
      }

      return result.result;
    },
  });
}

// Example 1: Language Detection
async function testLanguageDetection() {
  console.log('\n=== Test 1: Language Detection ===\n');

  const result = await generateText({
    model: longcat.model(LongCatModels.FLASH_CHAT),
    prompt: 'Detect the language of this text: "Bonjour, comment allez-vous?"',
    tools: {
      'language-detection': convertToAISDKTool('language-detection'),
    },
    maxSteps: 3,
  });

  console.log('Result:', result.text);
  console.log('Tool Calls:', result.steps.flatMap(s => s.toolCalls));
}

// Example 2: Classification
async function testClassification() {
  console.log('\n=== Test 2: Text Classification ===\n');

  const result = await generateText({
    model: longcat.model(LongCatModels.FLASH_CHAT),
    prompt: 'Classify this text into one of these categories [technology, sports, politics]: "The new iPhone features an amazing camera system"',
    tools: {
      'classification': convertToAISDKTool('classification'),
    },
    maxSteps: 3,
  });

  console.log('Result:', result.text);
  console.log('Tool Calls:', result.steps.flatMap(s => s.toolCalls));
}

// Example 3: Selection from History
async function testSelection() {
  console.log('\n=== Test 3: Selection from History ===\n');

  const result = await generateText({
    model: longcat.model(LongCatModels.FLASH_CHAT),
    prompt: 'Select the most recent item from this history: [{"id": 1, "action": "login", "timestamp": 1000}, {"id": 2, "action": "logout", "timestamp": 2000}]',
    tools: {
      'selection': convertToAISDKTool('selection'),
    },
    maxSteps: 3,
  });

  console.log('Result:', result.text);
  console.log('Tool Calls:', result.steps.flatMap(s => s.toolCalls));
}

// Example 4: Conversational with Context
async function testConversational() {
  console.log('\n=== Test 4: Conversational Tool ===\n');

  const result = await generateText({
    model: longcat.model(LongCatModels.FLASH_CHAT),
    prompt: 'Process this conversation and add a new message: {"messages": [{"id": "1", "role": "user", "content": "Hello"}], "maxHistory": 10}',
    tools: {
      'conversational': convertToAISDKTool('conversational'),
    },
    maxSteps: 3,
  });

  console.log('Result:', result.text);
  console.log('Tool Calls:', result.steps.flatMap(s => s.toolCalls));
}

// Example 5: Direct Tool Dispatch (without LLM)
async function testDirectDispatch() {
  console.log('\n=== Test 5: Direct Tool Dispatch ===\n');

  // Test language detection directly
  const langResult = await defaultDispatcher.dispatch({
    toolName: 'language-detection',
    parameters: {
      text: 'Hola, ¿cómo estás?',
      supportedLanguages: ['en', 'es', 'fr']
    },
    options: {
      logExecution: true,
      validateSchema: true,
    }
  });

  console.log('Language Detection Result:', langResult);

  // Test classification directly
  const classResult = await defaultDispatcher.dispatch({
    toolName: 'classification',
    parameters: {
      text: 'The stock market reached new highs today',
      categories: ['technology', 'sports', 'finance', 'politics'],
      confidenceThreshold: 0.5
    },
    options: {
      logExecution: true,
      validateSchema: true,
    }
  });

  console.log('Classification Result:', classResult);

  // Test selection directly
  const selectionResult = await defaultDispatcher.dispatch({
    toolName: 'selection',
    parameters: {
      type: 'history',
      data: [
        { id: 1, name: 'Item 1', timestamp: 1000 },
        { id: 2, name: 'Item 2', timestamp: 2000 },
        { id: 3, name: 'Item 3', timestamp: 3000 }
      ],
      filters: {}
    },
    options: {
      logExecution: true,
      validateSchema: true,
    }
  });

  console.log('Selection Result:', selectionResult);
}

// Example 6: Batch Tool Dispatch
async function testBatchDispatch() {
  console.log('\n=== Test 6: Batch Tool Dispatch ===\n');

  const results = await defaultDispatcher.dispatchBatch([
    {
      toolName: 'language-detection',
      parameters: {
        text: 'Hello world',
        supportedLanguages: ['en', 'es', 'fr']
      }
    },
    {
      toolName: 'classification',
      parameters: {
        text: 'The team won the championship',
        categories: ['technology', 'sports', 'finance']
      }
    },
    {
      toolName: 'selection',
      parameters: {
        type: 'map',
        data: {
          option1: { value: 'A', score: 10 },
          option2: { value: 'B', score: 20 }
        }
      }
    }
  ]);

  console.log('Batch Results:', results);
}

// Main test runner
async function main() {
  console.log('🚀 Testing AI SDK Tools with LongCat\n');
  console.log(`Using model: ${longcat.defaultModel}`);
  console.log(`Available tools: ${defaultDispatcher.getAvailableTools().join(', ')}\n`);

  try {
    // Run direct dispatch tests (no LLM needed)
    await testDirectDispatch();
    await testBatchDispatch();

    // Run LLM-powered tests
    // Uncomment these if you want to test with actual LLM calls
    // await testLanguageDetection();
    // await testClassification();
    // await testSelection();
    // await testConversational();

    console.log('\n✅ All tests completed successfully!');
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.main) {
  main();
}

export {
  testLanguageDetection,
  testClassification,
  testSelection,
  testConversational,
  testDirectDispatch,
  testBatchDispatch,
};
