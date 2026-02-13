import { createCommentResponder } from '../src/workflows/index.ts';

// Create responder with semantic memory enabled
const responder = createCommentResponder({
  onResponse: (response) => {
    console.log(`\n bot: ${response.response}`);
  },
  onDecision: (_msg, decision) => {
    console.log('  [Decision:', decision.decision, ']');
  },
  minPriorityToRespond: 3,
  batchSize: 5,
  // Enable semantic memory for context-aware responses
  enableMemory: true,
  memoryMaxEntries: 500,
  memorySimilarityThreshold: 0.3, // Lower threshold to find more context
  memoryMaxContextResults: 5
});

// Wait for memory to initialize
console.log('Initializing semantic memory...');
await responder.waitForMemory();
console.log('Semantic memory ready!\n');
console.log('========================================');
console.log('  CONVERSATION WITH MEMORY CONTEXT');
console.log('========================================\n');

// Test 1: Initial greeting and introduction
console.log('user: Hola, me llamo Carlos y trabajo como desarrollador');
await responder.submit({
  id: '1',
  author: 'User',
  content: 'Hola, me llamo Carlos y trabajo como desarrollador'
});

// Test 2: Share some personal info
console.log('\nuser: Me gustan mucho las pizzas italianas y el café');
await responder.submit({
  id: '2',
  author: 'User',
  content: 'Me gustan mucho las pizzas italianas y el café'
});

// Test 3: Ask about something else
console.log('\nuser: ¿Qué hora es?');
await responder.submit({
  id: '3',
  author: 'User',
  content: '¿Qué hora es?'
});

// Test 4: Ask about previously mentioned information - THIS TESTS MEMORY
console.log('\n--- TESTING MEMORY RECALL ---');
console.log('\nuser: ¿Cómo me llamo? (should remember Carlos)');
await responder.submit({
  id: '4',
  author: 'User',
  content: '¿Cómo me llamo?'
});

// Test 5: Ask about job
console.log('\nuser: ¿A qué me dedico? (should remember developer)');
await responder.submit({
  id: '5',
  author: 'User',
  content: '¿A qué me dedico?'
});

// Test 6: Ask about food preferences
console.log('\nuser: ¿Qué comida me gusta? (should remember pizza)');
await responder.submit({
  id: '6',
  author: 'User',
  content: '¿Qué comida me gusta?'
});

// Test 7: Continue conversation with context
console.log('\nuser: ¿Me recomiendas algún restaurante?');
await responder.submit({
  id: '7',
  author: 'User',
  content: '¿Me recomiendas algún restaurante?'
});

// Show memory stats
const memory = responder.getMemory();
if (memory) {
  console.log('\n========================================');
  console.log('  MEMORY STATISTICS');
  console.log('========================================');
  console.log(`Total entries stored: ${memory.count}`);
  
  // Test semantic search directly
  console.log('\n--- Semantic Search Test ---');
  const searchResults = await memory.findRelevant('nombre llamo Carlos', { maxResults: 3 });
  console.log('Search for "nombre llamo Carlos":');
  for (const result of searchResults) {
    console.log(`  [${result.entry.role}]: "${result.entry.content}" (similarity: ${result.similarity.toFixed(3)})`);
  }
  
  console.log('\nAll stored entries:');
  const all = memory.getAll();
  for (const entry of all) {
    const preview = entry.content.length > 60 ? entry.content.substring(0, 60) + '...' : entry.content;
    console.log(`  [${entry.role}]: ${preview}`);
  }
}
