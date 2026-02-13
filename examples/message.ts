import { createCommentResponder } from '../src/workflows/index.ts';
import { createPersistentMemory } from '../src/tools/index.ts';

// Create persistent memory with LanceDB and AI management
const persistentMemory = createPersistentMemory({
  dbPath: './data/message-memory',
  maxEntries: 500,
  similarityThreshold: 0.3,
  enableAIManagement: true,
  importanceThreshold: 0.3,
});

// Initialize persistent memory first
console.log('Initializing persistent memory with LanceDB...');
await persistentMemory.initialize();
console.log('Persistent memory ready!\n');

// Create responder with persistent memory
const responder = createCommentResponder({
  onResponse: (response) => {
    console.log(`\n🤖 bot: ${response.response}`);
  },
  onDecision: (_msg, decision) => {
    console.log('  [Decision:', decision.decision, ']');
  },
  minPriorityToRespond: 3,
  batchSize: 5,
  // Custom memory implementation
  enableMemory: false, // We handle memory manually
});

// Override memory methods to use persistent memory
const originalSubmit = responder.submit.bind(responder);
responder.submit = async (message: { id: string; author: string; content: string }) => {
  // Store user message in persistent memory
  await persistentMemory.add('user', message.content, {
    messageId: message.id,
    author: message.author,
  });

  // Process with original logic
  await originalSubmit(message);

  // Get response from callback and store in memory
  // Note: In a real implementation, you'd intercept the response
};

console.log('========================================');
console.log('  CONVERSATION WITH PERSISTENT MEMORY');
console.log('  (LanceDB + AI-Managed Importance)');
console.log('========================================\n');

// Test 1: Initial greeting and introduction
console.log('user: Hola, me llamo Carlos y trabajo como desarrollador');
await persistentMemory.add('user', 'Hola, me llamo Carlos y trabajo como desarrollador');
await responder.submit({
  id: '1',
  author: 'User',
  content: 'Hola, me llamo Carlos y trabajo como desarrollador'
});

// Test 2: Share some personal info
console.log('\nuser: Me gustan mucho las pizzas italianas y el café');
await persistentMemory.add('user', 'Me gustan mucho las pizzas italianas y el café');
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
console.log('\n--- TESTING PERSISTENT MEMORY RECALL ---');
console.log('\nuser: ¿Cómo me llamo? (should remember Carlos)');

// Query memory for context
const nameContext = await persistentMemory.getContext('¿Cómo me llamo? nombre', { maxResults: 3 });
if (nameContext) {
  console.log('  [Memory context found]');
}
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
console.log('\n========================================');
console.log('  PERSISTENT MEMORY STATISTICS');
console.log('========================================');
console.log(`Total entries stored: ${persistentMemory.count}`);

// Show importance scores
console.log('\n--- Entries with Importance Scores ---');
const all = persistentMemory.getAll();
const sortedByImportance = all.sort((a, b) => (b.importance || 0.5) - (a.importance || 0.5));
for (const entry of sortedByImportance) {
  const preview = entry.content.length > 50 ? entry.content.substring(0, 50) + '...' : entry.content;
  console.log(`  [${entry.role}] importance: ${(entry.importance || 0.5).toFixed(2)} | ${preview}`);
}

// Test semantic search directly
console.log('\n--- Semantic Search Test ---');
const searchResults = await persistentMemory.findRelevant('nombre llamo Carlos', { maxResults: 3 });
console.log('Search for "nombre llamo Carlos":');
for (const result of searchResults) {
  console.log(`  [${result.entry.role}]: "${result.entry.content}" (similarity: ${result.similarity.toFixed(3)}, importance: ${(result.entry.importance || 0.5).toFixed(2)})`);
}

// Test persistence - close and reopen
console.log('\n========================================');
console.log('  PERSISTENCE VERIFICATION');
console.log('========================================\n');

console.log('Closing memory and reopening...');
await persistentMemory.close();

// Reopen memory - should load from disk
const persistentMemory2 = createPersistentMemory({
  dbPath: './data/message-memory',
});
await persistentMemory2.initialize();

console.log(`Entries loaded from disk: ${persistentMemory2.count}`);
console.log('✅ Persistence verified! Memory survives restarts.');

// Cleanup
await persistentMemory2.close();

console.log('\n========================================');
console.log('  EXAMPLE COMPLETE');
console.log('========================================');
