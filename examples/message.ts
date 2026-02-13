import { createCommentResponder } from '../src/workflows/index.ts';

// Create responder with built-in semantic memory for context-aware responses
const responder = createCommentResponder({
  onResponse: (response) => {
    console.log(`\n🤖 bot: ${response.response}`);
  },
  onDecision: (_msg, decision) => {
    console.log('  [Decision:', decision.decision, ']');
  },
  minPriorityToRespond: 1, // Lower threshold to respond to more messages
  batchSize: 5,
  // Enable built-in semantic memory for context-aware responses
  enableMemory: true,
  memoryMaxEntries: 500,
  memorySimilarityThreshold: 0.1, memoryMaxContextResults: 10,
});

console.log('========================================');
console.log('  CONVERSATION WITH SEMANTIC MEMORY');
console.log('  (AI-Managed Context-Aware Responses)');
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

console.log('\n========================================');
console.log('  EXAMPLE COMPLETE');
console.log('========================================');
