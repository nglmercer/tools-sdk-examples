import { describe, it, expect, beforeEach } from 'vitest';
import { queueTool, getQueueStorage, QueueItemSchema } from '../../src/tools/queue.ts';

describe('Queue Tool', () => {
  beforeEach(() => {
    // Clear queue before each test
    getQueueStorage().clear();
  });

  describe('Schema Validation', () => {
    it('should validate queue item schema', () => {
      const validItem = {
        id: 'test-1',
        data: { message: 'test' },
        priority: 5,
        status: 'pending' as const,
        createdAt: Date.now(),
        retries: 0,
        maxRetries: 3
      };
      
      const result = QueueItemSchema.safeParse(validItem);
      expect(result.success).toBe(true);
    });

    it('should reject invalid status', () => {
      const invalidItem = {
        id: 'test-1',
        data: { message: 'test' },
        status: 'invalid-status',
        createdAt: Date.now()
      };
      
      const result = QueueItemSchema.safeParse(invalidItem);
      expect(result.success).toBe(false);
    });
  });

  describe('Enqueue Action', () => {
    it('should enqueue single item', async () => {
      const result = await queueTool.handler({
        action: 'enqueue',
        items: [{ message: 'test task' }],
        options: { priority: 5 }
      });

      expect(result.success).toBe(true);
      expect(result.action).toBe('enqueue');
      expect(result.items).toHaveLength(1);
      expect(result.items![0].data).toEqual({ message: 'test task' });
      expect(result.items![0].priority).toBe(5);
      expect(result.items![0].status).toBe('pending');
    });

    it('should enqueue multiple items', async () => {
      const result = await queueTool.handler({
        action: 'enqueue',
        items: [
          { id: 1, task: 'task1' },
          { id: 2, task: 'task2' },
          { id: 3, task: 'task3' }
        ]
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(3);
    });

    it('should enqueue items with group', async () => {
      const result = await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }],
        options: { group: 'processing' }
      });

      expect(result.success).toBe(true);
      expect(result.items![0].group).toBe('processing');
    });
  });

  describe('Dequeue Action', () => {
    it('should dequeue item by priority', async () => {
      // Enqueue items with different priorities
      await queueTool.handler({
        action: 'enqueue',
        items: [{ priority: 1, data: 'low' }],
        options: { priority: 1 }
      });
      await queueTool.handler({
        action: 'enqueue',
        items: [{ priority: 10, data: 'high' }],
        options: { priority: 10 }
      });

      const result = await queueTool.handler({
        action: 'dequeue'
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(1);
      expect(result.items![0].data).toEqual({ priority: 10, data: 'high' });
      expect(result.items![0].status).toBe('processing');
    });

    it('should dequeue batch of items', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
      });

      const result = await queueTool.handler({
        action: 'dequeue',
        options: { batchSize: 2 }
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(2);
    });

    it('should dequeue from specific group', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'group-a' }],
        options: { group: 'group-a' }
      });
      await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'group-b' }],
        options: { group: 'group-b' }
      });

      const result = await queueTool.handler({
        action: 'dequeue',
        options: { group: 'group-b' }
      });

      expect(result.success).toBe(true);
      expect(result.items![0].data).toEqual({ data: 'group-b' });
    });

    it('should return empty when no items', async () => {
      const result = await queueTool.handler({
        action: 'dequeue'
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(0);
    });
  });

  describe('Peek Action', () => {
    it('should peek without removing items', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }]
      });

      const result = await queueTool.handler({
        action: 'peek'
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(1);
      expect(result.items![0].status).toBe('pending'); // Status unchanged
    });
  });

  describe('Status Action', () => {
    it('should get item status', async () => {
      const enqueueResult = await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }]
      });

      const result = await queueTool.handler({
        action: 'status',
        itemId: enqueueResult.items![0].id
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(1);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.data as any).status).toBe('pending');
    });

    it('should return error for non-existent item', async () => {
      const result = await queueTool.handler({
        action: 'status',
        itemId: 'non-existent'
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });
  });

  describe('Process Action', () => {
    it('should mark item as completed', async () => {
      const enqueueResult = await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }]
      });
      const itemId = enqueueResult.items![0].id;

      // First dequeue to set status to processing
      await queueTool.handler({
        action: 'dequeue'
      });

      const result = await queueTool.handler({
        action: 'process',
        itemId,
        options: {
          metadata: { result: 'success' }
        }
      });

      expect(result.success).toBe(true);
      expect(result.items![0].status).toBe('completed');
    });
  });

  describe('Cancel Action', () => {
    it('should cancel pending item', async () => {
      const enqueueResult = await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }]
      });
      const itemId = enqueueResult.items![0].id;

      const result = await queueTool.handler({
        action: 'cancel',
        itemId
      });

      expect(result.success).toBe(true);
      expect(result.items![0].status).toBe('cancelled');
    });
  });

  describe('Retry Action', () => {
    it('should retry failed item', async () => {
      const enqueueResult = await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }]
      });
      const itemId = enqueueResult.items![0].id;

      // Dequeue and manually mark as failed
      await queueTool.handler({ action: 'dequeue' });
      const { markItemFailed } = await import('../../src/tools/queue.ts');
      markItemFailed(itemId, 'Test error');

      const result = await queueTool.handler({
        action: 'retry',
        itemId
      });

      expect(result.success).toBe(true);
      expect(result.items![0].status).toBe('pending');
      expect(result.items![0].retries).toBe(1);
    });

    it('should not retry non-failed item', async () => {
      const enqueueResult = await queueTool.handler({
        action: 'enqueue',
        items: [{ data: 'test' }]
      });

      const result = await queueTool.handler({
        action: 'retry',
        itemId: enqueueResult.items![0].id
      });

      expect(result.success).toBe(false);
    });
  });

  describe('Stats Action', () => {
    it('should return queue statistics', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 1 }, { id: 2 }, { id: 3 }]
      });

      const result = await queueTool.handler({
        action: 'stats'
      });

      expect(result.success).toBe(true);
      expect(result.stats).toBeDefined();
      expect(result.stats!.total).toBe(3);
      expect(result.stats!.pending).toBe(3);
    });
  });

  describe('List Action', () => {
    it('should list all items', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 1 }, { id: 2 }]
      });

      const result = await queueTool.handler({
        action: 'list'
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(2);
    });

    it('should filter by status', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 1 }, { id: 2 }]
      });
      await queueTool.handler({ action: 'dequeue', options: { batchSize: 2 } });

      const result = await queueTool.handler({
        action: 'list',
        options: { filter: { status: 'processing' } }
      });

      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(2);
      expect(result.items![0].status).toBe('processing');
    });
  });

  describe('Clear Action', () => {
    it('should clear all items', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 1 }, { id: 2 }, { id: 3 }]
      });

      const result = await queueTool.handler({
        action: 'clear'
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.data as any).cleared).toBe(3);

      const stats = await queueTool.handler({ action: 'stats' });
      expect(stats.stats!.total).toBe(0);
    });

    it('should clear with filter', async () => {
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 1 }],
        options: { group: 'keep' }
      });
      await queueTool.handler({
        action: 'enqueue',
        items: [{ id: 2 }],
        options: { group: 'remove' }
      });

      const result = await queueTool.handler({
        action: 'clear',
        options: { filter: { group: 'remove' } }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.data as any).cleared).toBe(1);

      const list = await queueTool.handler({ action: 'list' });
      expect(list.items).toHaveLength(1);
    });
  });
});
