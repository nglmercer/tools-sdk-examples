import { createCommentResponder } from '../src/workflows/index.ts';

const responder = createCommentResponder({
  onResponse: (response) => {
    console.log(`Reply: ${response.response}`);
    console.log(response);
  },
  onDecision: (_msg, decision) => {
    console.log('Decision:', JSON.stringify(decision, null, 2));
  },
  minPriorityToRespond: 3,
  batchSize: 5
});
// Test 1: Message that should NOT trigger a response
console.log('=== Test 1: ');
await responder.submit({
  id: '1',
  author: 'User',
  content: 'no me respondas!'
});

// Test 2: Message that SHOULD trigger a response
console.log('\n=== Test 2:');
await responder.submit({
  id: '2',
  author: 'User',
  content: 'hola, cómo estás?'
});
