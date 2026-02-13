import { describe, it, expect, beforeEach } from 'vitest';
import { 
  generateComments, 
  analyzeComment, 
  createWorkflowDispatcher,
  type Comment, 
  type CommentAnalysis, 
  type WorkflowState 
} from '../../examples/autonomous-workflow.ts';
import { defaultDispatcher } from '../../src/utils/tool-dispatcher.ts';

/**
 * Autonomous Workflow Tests
 * Tests for the autonomous comment processing workflow
 */
describe('Autonomous Workflow', () => {
  // Create a workflow dispatcher for tests that need custom tools
  const workflowDispatcher = createWorkflowDispatcher();

  describe('Comment Generation', () => {
    it('should generate exactly 20 comments', () => {
      const comments = generateComments();
      expect(comments).toHaveLength(20);
    });

    it('should generate comments with only required properties', () => {
      const comments = generateComments();
      
      for (const comment of comments) {
        expect(comment).toHaveProperty('id');
        expect(comment).toHaveProperty('author');
        expect(comment).toHaveProperty('content');
        expect(comment).not.toHaveProperty('timestamp');
        expect(comment).not.toHaveProperty('type');
        expect(comment).not.toHaveProperty('priority');
      }
    });

    it('should have diverse authors', () => {
      const comments = generateComments();
      const authors = new Set(comments.map((c: Comment) => c.author));
      
      expect(authors.size).toBeGreaterThan(10);
    });

    it('should have non-empty content', () => {
      const comments = generateComments();
      
      for (const comment of comments) {
        expect(comment.content.length).toBeGreaterThan(0);
        expect(comment.author.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Comment Analysis', () => {
    it('should analyze comment to derive type using classification tool', async () => {
      const comments = generateComments();
      
      for (const comment of comments.slice(0, 3)) {
        const analyzed = await analyzeComment(workflowDispatcher, comment);
        
        expect(analyzed).toHaveProperty('analysis');
        expect(analyzed.analysis).toHaveProperty('type');
        expect(['question', 'statement', 'request', 'greeting']).toContain(analyzed.analysis.type);
      }
    });

    it('should analyze comment to derive priority using selection tool', async () => {
      const comments = generateComments();
      
      for (const comment of comments.slice(0, 3)) {
        const analyzed = await analyzeComment(workflowDispatcher, comment);
        
        expect(analyzed.analysis.priority).toBeGreaterThanOrEqual(1);
        expect(analyzed.analysis.priority).toBeLessThanOrEqual(5);
      }
    });

    it('should analyze comment to derive language using language-detection tool', async () => {
      const comments = generateComments();
      
      for (const comment of comments.slice(0, 3)) {
        const analyzed = await analyzeComment(workflowDispatcher, comment);
        
        expect(analyzed.analysis.language).toBeDefined();
        expect(typeof analyzed.analysis.language).toBe('string');
      }
    });

    it('should preserve original comment properties', async () => {
      const comments = generateComments();
      
      for (const comment of comments) {
        const analyzed = await analyzeComment(workflowDispatcher, comment);
        
        expect(analyzed.id).toBe(comment.id);
        expect(analyzed.author).toBe(comment.author);
        expect(analyzed.content).toBe(comment.content);
      }
    });
  });

  describe('Classification Tool', () => {
    it('should classify questions with question mark', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {
          text: 'What is the meaning of life question?',
          categories: ['question', 'request', 'statement', 'greeting'],
          confidenceThreshold: 0.3
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).category).toBe('question');
    });

    it('should classify requests with request keyword', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {
          text: 'I have a urgent request help',
          categories: ['question', 'request', 'statement', 'greeting'],
          confidenceThreshold: 0.3
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).category).toBe('request');
    });

    it('should classify statements', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'classification',
        parameters: {
          text: 'This is a statement feature',
          categories: ['question', 'request', 'statement', 'greeting'],
          confidenceThreshold: 0.3
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).category).toBe('statement');
    });

    it('should return a valid category', async () => {
      const categories = ['question', 'request', 'statement', 'greeting'];
      
      // Test multiple texts
      const texts = [
        'Hello world',
        'How are you?',
        'Please help me',
        'Great job!'
      ];
      
      for (const text of texts) {
        const result = await defaultDispatcher.dispatch({
          toolName: 'classification',
          parameters: {
            text,
            categories,
            confidenceThreshold: 0.1
          }
        });
        
        expect(result.success).toBe(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect(categories).toContain((result.result as any).category);
      }
    });
  });

  describe('Language Detection Tool', () => {
    it('should detect English', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'language-detection',
        parameters: {
          text: 'Hello, how are you doing today?'
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).language).toBe('en');
    });

    it('should detect Spanish', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'language-detection',
        parameters: {
          text: 'Hola, ¿cómo estás?'
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).language).toBe('es');
    });
  });

  describe('Selection Tool (Priority)', () => {
    it('should select high priority for urgent keywords', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'selection',
        parameters: {
          type: 'map',
          data: [
            { id: 'urgent', score: 10 },
            { id: 'high', score: 5 },
            { id: 'medium', score: 2 },
            { id: 'low', score: 1 }
          ]
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).selectedItem.id).toBe('urgent');
    });

    it('should select based on keyword counts', async () => {
      const options = [
        { id: 'urgent', score: 5 },
        { id: 'high', score: 0 },
        { id: 'medium', score: 1 },
        { id: 'low', score: 2 }
      ];

      const result = await defaultDispatcher.dispatch({
        toolName: 'selection',
        parameters: {
          type: 'map',
          data: options
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).selectedItem.id).toBe('urgent');
    });
  });

  describe('Queue Management', () => {
    beforeEach(async () => {
      // Clear queue before each test
      await defaultDispatcher.dispatch({
        toolName: 'queue',
        parameters: { action: 'clear' }
      });
    });

    it('should enqueue analyzed comments', async () => {
      const analyzed = await analyzeComment(workflowDispatcher, {
        id: 'test1',
        author: 'TestUser',
        content: 'Hello, I need help'
      });

      const result = await defaultDispatcher.dispatch({
        toolName: 'queue',
        parameters: {
          action: 'enqueue',
          items: [analyzed],
          options: {
            priority: analyzed.analysis.priority,
            metadata: { author: analyzed.author, type: analyzed.analysis.type }
          }
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).items).toHaveLength(1);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).items![0].data.id).toBe('test1');
    });

    it('should return queue statistics', async () => {
      await defaultDispatcher.dispatch({
        toolName: 'queue',
        parameters: {
          action: 'enqueue',
          items: [
            { id: 'item1', author: 'User1', content: 'Message 1' },
            { id: 'item2', author: 'User2', content: 'Message 2' }
          ]
        }
      });

      const stats = await defaultDispatcher.dispatch({
        toolName: 'queue',
        parameters: { action: 'stats' }
      });

      expect(stats.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((stats.result as any).stats?.total).toBeGreaterThanOrEqual(2);
    });

    it('should clear queue', async () => {
      const result = await defaultDispatcher.dispatch({
        toolName: 'queue',
        parameters: { action: 'clear' }
      });

      expect(result.success).toBe(true);
    });
  });

  describe('Group Management', () => {
    it('should batch comments into groups by type', async () => {
      const comments = generateComments();
      
      const analyzedComments = await Promise.all(
        comments.slice(0, 10).map((c: Comment) => analyzeComment(workflowDispatcher, c))
      );

      const result = await defaultDispatcher.dispatch({
        toolName: 'group-manager',
        parameters: {
          action: 'classify',
          items: analyzedComments,
          options: {
            classifyBy: 'type'
          }
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any).data?.classificationResults).toBeDefined();
    });
  });

  describe('Conversational Context', () => {
    it('should manage conversation context', async () => {
      const result1 = await defaultDispatcher.dispatch({
        toolName: 'conversational',
        parameters: {
          message: 'Hello, I need help',
          context: {
            messages: [],
            maxHistory: 10
          }
        }
      });

      expect(result1.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result1.result as any).updatedContext.messages).toHaveLength(2);

      const result2 = await defaultDispatcher.dispatch({
        toolName: 'conversational',
        parameters: {
          message: 'Thank you!',
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          context: (result1.result as any).updatedContext
        }
      });

      expect(result2.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result2.result as any).updatedContext.messages).toHaveLength(4);
    });

    it('should respect max history limit', async () => {
      let context = { messages: [], maxHistory: 3 };

      for (let i = 0; i < 5; i++) {
        const result = await defaultDispatcher.dispatch({
          toolName: 'conversational',
          parameters: {
            message: `Message ${i}`,
            context
          }
        });
        context = (result.result as any).updatedContext;
      }

      expect(context.messages.length).toBeLessThanOrEqual(6);
    });
  });

  describe('Workflow State', () => {
    it('should initialize workflow state correctly', () => {
      const state: WorkflowState = {
        comments: [],
        analyzedComments: [],
        pendingQueue: [],
        processedQueue: [],
        context: {
          messages: [],
          maxHistory: 20,
          batchThreshold: 3
        },
        decisions: [],
        batchStartTime: Date.now()
      };

      expect(state.comments).toHaveLength(0);
      expect(state.analyzedComments).toHaveLength(0);
      expect(state.pendingQueue).toHaveLength(0);
      expect(state.context.maxHistory).toBe(20);
      expect(state.context.batchThreshold).toBe(3);
    });

    it('should track analyzed comments', async () => {
      const comments = generateComments().slice(0, 5);
      const analyzed = await Promise.all(comments.map((c: Comment) => analyzeComment(workflowDispatcher, c)));

      expect(analyzed).toHaveLength(5);
      expect(analyzed.every((c: Comment & { analysis: CommentAnalysis }) => c.analysis && c.analysis.type)).toBe(true);
    });
  });

  describe('Integration', () => {
    it('should analyze all comments without errors', async () => {
      const comments = generateComments();
      
      const analyzed = await Promise.all(
        comments.map((c: Comment) => analyzeComment(workflowDispatcher, c))
      );

      expect(analyzed).toHaveLength(20);
      expect(analyzed.every((c: Comment & { analysis: CommentAnalysis }) => c.analysis.type)).toBe(true);
      expect(analyzed.every((c: Comment & { analysis: CommentAnalysis }) => typeof c.analysis.priority === 'number')).toBe(true);
      expect(analyzed.every((c: Comment & { analysis: CommentAnalysis }) => c.analysis.language)).toBe(true);
    });

    it('should handle random delays', async () => {
      const delays: number[] = [];
      
      for (let i = 0; i < 3; i++) {
        const start = Date.now();
        await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
        delays.push(Date.now() - start);
      }

      expect(delays).toHaveLength(3);
      expect(delays.every(d => d >= 0)).toBe(true);
    });
  });
});
