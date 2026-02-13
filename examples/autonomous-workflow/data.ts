/**
 * Sample data generation for the autonomous workflow
 */
import type { Comment } from './types.ts';

/**
 * Generate sample comments for testing
 */
export function generateComments(): Comment[] {
  return [
    { id: 'c1', author: 'Alice', content: 'Hello! How are you doing?' },
    { id: 'c2', author: 'Bob', content: 'Can you help me with the API documentation?' },
    { id: 'c3', author: 'Charlie', content: 'The new feature is amazing!' },
    { id: 'c4', author: 'Diana', content: 'I need to schedule a meeting for tomorrow' },
    { id: 'c5', author: 'Eve', content: 'What are the system requirements?' },
    { id: 'c6', author: 'Frank', content: 'Thanks for the quick response!' },
    { id: 'c7', author: 'Grace', content: 'Can you explain the pricing model?' },
    { id: 'c8', author: 'Henry', content: 'I found a bug in the login flow' },
    { id: 'c9', author: 'Ivy', content: 'Nice work on the latest update!' },
    { id: 'c10', author: 'Jack', content: 'How do I integrate with Slack?' },
    { id: 'c11', author: 'Karen', content: 'Can you add me to the beta program?' },
    { id: 'c12', author: 'Leo', content: 'The documentation needs updating' },
    { id: 'c13', author: 'Mia', content: 'Is there a mobile app available?' },
    { id: 'c14', author: 'Nick', content: 'Great job team!' },
    { id: 'c15', author: 'Olivia', content: 'I need assistance with billing' },
    { id: 'c16', author: 'Peter', content: 'What languages are supported?' },
    { id: 'c17', author: 'Quinn', content: 'The performance is much better now' },
    { id: 'c18', author: 'Rachel', content: 'Can you create a tutorial video?' },
    { id: 'c19', author: 'Sam', content: 'Good morning! Ready to start the day!' },
    { id: 'c20', author: 'Tina', content: 'How do I export my data?' },
  ];
}

/**
 * Random delay helper for simulating real-world processing
 */
export function randomDelay(minMs: number = 100, maxMs: number = 2000): Promise<void> {
  const delay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise(resolve => setTimeout(resolve, delay));
}
