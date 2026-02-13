import { createCommentResponder } from '../src/workflows/index.ts';

const responder = createCommentResponder({
  onResponse: (response) => {
    console.log(`Reply: ${response.response}`);
    console.log(response);
  },
  minPriorityToRespond: 3,
  batchSize: 5
});

await responder.submit({
  id: '1',
  author: 'User',
  content: 'no me respondas!'
});
