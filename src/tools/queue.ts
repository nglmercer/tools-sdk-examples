import { z } from 'zod';
import { QueueItem, QueueOptions, QueueStats, QueueItemStatusType, QueueItemStatus } from '../types/index.js';

// Queue item schema
export const QueueItemSchema = z.object({
  id: z.string(),
  data: z.unknown(),
  priority: z.number().default(0),
  status: QueueItemStatus.default('pending'),
  group: z.string().optional(),
  createdAt: z.number(),
  startedAt: z.number().optional(),
  completedAt: z.number().optional(),
  result: z.unknown().optional(),
  error: z.string().optional(),
  retries: z.number().default(0),
  maxRetries: z.number().default(3),
  metadata: z.record(z.unknown()).optional()
});

export type QueueItemInternal = z.infer<typeof QueueItemSchema>;

// Queue input schema
export const QueueInputSchema = z.object({
  action: z.enum(['enqueue', 'dequeue', 'peek', 'status', 'process', 'cancel', 'retry', 'clear', 'stats', 'list']),
  items: z.array(z.unknown()).optional(),
  itemId: z.string().optional(),
  options: z.object({
    priority: z.number().optional(),
    group: z.string().optional(),
    maxRetries: z.number().optional(),
    batchSize: z.number().optional(),
    filter: z.record(z.unknown()).optional(),
    metadata: z.record(z.unknown()).optional()
  }).optional()
});

// Queue result schema
export const QueueResultSchema = z.object({
  success: z.boolean(),
  action: z.string(),
  data: z.unknown().optional(),
  items: z.array(QueueItemSchema).optional(),
  stats: z.object({
    total: z.number(),
    pending: z.number(),
    processing: z.number(),
    completed: z.number(),
    failed: z.number(),
    cancelled: z.number()
  }).optional(),
  error: z.string().optional()
});

export type QueueInput = z.infer<typeof QueueInputSchema>;
export type QueueResult = z.infer<typeof QueueResultSchema>;

// In-memory queue storage
class QueueStorage {
  private items: Map<string, QueueItemInternal> = new Map();
  private processing: Set<string> = new Set();
  
  add(item: QueueItemInternal): void {
    this.items.set(item.id, item);
  }
  
  get(id: string): QueueItemInternal | undefined {
    return this.items.get(id);
  }
  
  remove(id: string): boolean {
    return this.items.delete(id);
  }
  
  getAll(): QueueItemInternal[] {
    return Array.from(this.items.values());
  }
  
  getByStatus(status: QueueItemStatusType): QueueItemInternal[] {
    return this.getAll().filter(item => item.status === status);
  }
  
  getByGroup(group: string): QueueItemInternal[] {
    return this.getAll().filter(item => item.group === group);
  }
  
  getPendingSorted(): QueueItemInternal[] {
    return this.getByStatus('pending')
      .sort((a, b) => b.priority - a.priority); // Higher priority first
  }
  
  setProcessing(id: string): void {
    this.processing.add(id);
  }
  
  clearProcessing(id: string): void {
    this.processing.delete(id);
  }
  
  clear(): void {
    this.items.clear();
    this.processing.clear();
  }
  
  getStats(): QueueStats {
    const items = this.getAll();
    return {
      total: items.length,
      pending: items.filter(i => i.status === 'pending').length,
      processing: items.filter(i => i.status === 'processing').length,
      completed: items.filter(i => i.status === 'completed').length,
      failed: items.filter(i => i.status === 'failed').length,
      cancelled: items.filter(i => i.status === 'cancelled').length
    };
  }
}

// Global queue storage
const queueStorage = new QueueStorage();

// Generate unique ID
function generateId(): string {
  return `queue_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Queue tool implementation
export const queueTool = {
  name: 'queue',
  description: 'Manages a task queue for processing items individually or in batches. Supports priorities, groups, and retry logic.',
  schema: QueueInputSchema,
  handler: async (input: QueueInput): Promise<QueueResult> => {
    const { action, items, itemId, options = {} } = input;
    
    switch (action) {
      case 'enqueue':
        return handleEnqueue(items || [], options);
      
      case 'dequeue':
        return handleDequeue(options);
      
      case 'peek':
        return handlePeek(options);
      
      case 'status':
        return handleStatus(itemId);
      
      case 'process':
        return handleProcess(itemId, options);
      
      case 'cancel':
        return handleCancel(itemId);
      
      case 'retry':
        return handleRetry(itemId);
      
      case 'clear':
        return handleClear(options);
      
      case 'stats':
        return handleStats();
      
      case 'list':
        return handleList(options);
      
      default:
        return {
          success: false,
          action,
          error: `Unknown action: ${action}`
        };
    }
  }
};

// Handle enqueue action
function handleEnqueue(items: unknown[], options: QueueInput['options']): QueueResult {
  const enqueuedItems: QueueItemInternal[] = [];
  
  for (const data of items) {
    const item: QueueItemInternal = {
      id: generateId(),
      data,
      priority: options?.priority || 0,
      status: 'pending',
      group: options?.group,
      createdAt: Date.now(),
      retries: 0,
      maxRetries: options?.maxRetries || 3,
      metadata: options?.metadata
    };
    
    queueStorage.add(item);
    enqueuedItems.push(item);
  }
  
  return {
    success: true,
    action: 'enqueue',
    items: enqueuedItems,
    data: {
      enqueued: enqueuedItems.length,
      message: `Enqueued ${enqueuedItems.length} item(s)`
    }
  };
}

// Handle dequeue action
function handleDequeue(options: QueueInput['options']): QueueResult {
  const batchSize = options?.batchSize || 1;
  const group = options?.group;
  
  let pendingItems = queueStorage.getPendingSorted();
  
  if (group) {
    pendingItems = pendingItems.filter(item => item.group === group);
  }
  
  const itemsToProcess = pendingItems.slice(0, batchSize);
  
  if (itemsToProcess.length === 0) {
    return {
      success: true,
      action: 'dequeue',
      items: [],
      data: {
        message: 'No items to dequeue'
      }
    };
  }
  
  // Mark items as processing
  const now = Date.now();
  for (const item of itemsToProcess) {
    item.status = 'processing';
    item.startedAt = now;
    queueStorage.setProcessing(item.id);
  }
  
  return {
    success: true,
    action: 'dequeue',
    items: itemsToProcess,
    data: {
      dequeued: itemsToProcess.length,
      message: `Dequeued ${itemsToProcess.length} item(s)`
    }
  };
}

// Handle peek action (get next items without removing)
function handlePeek(options: QueueInput['options']): QueueResult {
  const batchSize = options?.batchSize || 1;
  const group = options?.group;
  
  let pendingItems = queueStorage.getPendingSorted();
  
  if (group) {
    pendingItems = pendingItems.filter(item => item.group === group);
  }
  
  const items = pendingItems.slice(0, batchSize);
  
  return {
    success: true,
    action: 'peek',
    items,
    data: {
      message: `Next ${items.length} item(s) in queue`
    }
  };
}

// Handle status action
function handleStatus(itemId?: string): QueueResult {
  if (!itemId) {
    return {
      success: false,
      action: 'status',
      error: 'Item ID is required'
    };
  }
  
  const item = queueStorage.get(itemId);
  
  if (!item) {
    return {
      success: false,
      action: 'status',
      error: `Item not found: ${itemId}`
    };
  }
  
  return {
    success: true,
    action: 'status',
    items: [item],
    data: item
  };
}

// Handle process action (mark item as completed with result)
function handleProcess(itemId?: string, options?: QueueInput['options']): QueueResult {
  if (!itemId) {
    return {
      success: false,
      action: 'process',
      error: 'Item ID is required'
    };
  }
  
  const item = queueStorage.get(itemId);
  
  if (!item) {
    return {
      success: false,
      action: 'process',
      error: `Item not found: ${itemId}`
    };
  }
  
  if (item.status !== 'processing') {
    return {
      success: false,
      action: 'process',
      error: `Item is not in processing state: ${item.status}`
    };
  }
  
  // Update item
  item.status = 'completed';
  item.completedAt = Date.now();
  item.result = options?.metadata?.result;
  queueStorage.clearProcessing(itemId);
  
  return {
    success: true,
    action: 'process',
    items: [item],
    data: {
      message: `Item ${itemId} completed`,
      result: item.result
    }
  };
}

// Handle cancel action
function handleCancel(itemId?: string): QueueResult {
  if (!itemId) {
    return {
      success: false,
      action: 'cancel',
      error: 'Item ID is required'
    };
  }
  
  const item = queueStorage.get(itemId);
  
  if (!item) {
    return {
      success: false,
      action: 'cancel',
      error: `Item not found: ${itemId}`
    };
  }
  
  if (item.status === 'completed') {
    return {
      success: false,
      action: 'cancel',
      error: 'Cannot cancel completed item'
    };
  }
  
  item.status = 'cancelled';
  item.completedAt = Date.now();
  queueStorage.clearProcessing(itemId);
  
  return {
    success: true,
    action: 'cancel',
    items: [item],
    data: {
      message: `Item ${itemId} cancelled`
    }
  };
}

// Handle retry action
function handleRetry(itemId?: string): QueueResult {
  if (!itemId) {
    return {
      success: false,
      action: 'retry',
      error: 'Item ID is required'
    };
  }
  
  const item = queueStorage.get(itemId);
  
  if (!item) {
    return {
      success: false,
      action: 'retry',
      error: `Item not found: ${itemId}`
    };
  }
  
  if (item.status !== 'failed') {
    return {
      success: false,
      action: 'retry',
      error: 'Only failed items can be retried'
    };
  }
  
  if (item.retries >= item.maxRetries) {
    return {
      success: false,
      action: 'retry',
      error: `Max retries (${item.maxRetries}) exceeded`
    };
  }
  
  item.status = 'pending' as QueueItemStatusType;
  item.retries += 1;
  item.startedAt = undefined;
  item.error = undefined;
  queueStorage.clearProcessing(itemId);
  
  return {
    success: true,
    action: 'retry',
    items: [item],
    data: {
      message: `Item ${itemId} queued for retry (${item.retries}/${item.maxRetries})`
    }
  };
}

// Handle clear action
function handleClear(options?: QueueInput['options']): QueueResult {
  const filter = options?.filter;
  
  if (!filter) {
    // Clear all
    const stats = queueStorage.getStats();
    queueStorage.clear();
    return {
      success: true,
      action: 'clear',
      data: {
        message: 'Queue cleared',
        cleared: stats.total
      }
    };
  }
  
  // Clear with filter
  let items = queueStorage.getAll();
  
  if (filter.status) {
    items = items.filter(i => i.status === filter.status);
  }
  if (filter.group) {
    items = items.filter(i => i.group === filter.group);
  }
  
  for (const item of items) {
    queueStorage.remove(item.id);
  }
  
  return {
    success: true,
    action: 'clear',
    data: {
      message: `Cleared ${items.length} item(s)`,
      cleared: items.length
    }
  };
}

// Handle stats action
function handleStats(): QueueResult {
  return {
    success: true,
    action: 'stats',
    stats: queueStorage.getStats()
  };
}

// Handle list action
function handleList(options?: QueueInput['options']): QueueResult {
  let items = queueStorage.getAll();
  
  if (options?.filter) {
    if (options.filter.status) {
      items = items.filter(i => i.status === options.filter!.status);
    }
    if (options.filter.group) {
      items = items.filter(i => i.group === options.filter!.group);
    }
  }
  
  // Sort by priority and creation date
  items.sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }
    return a.createdAt - b.createdAt;
  });
  
  return {
    success: true,
    action: 'list',
    items,
    stats: queueStorage.getStats()
  };
}

// Export additional functions for external use
export function markItemFailed(itemId: string, error: string): QueueItemInternal | null {
  const item = queueStorage.get(itemId);
  if (!item) return null;
  
  item.status = 'failed' as QueueItemStatusType;
  item.error = error;
  item.completedAt = Date.now();
  queueStorage.clearProcessing(itemId);
  
  return item;
}

export function getQueueStorage(): QueueStorage {
  return queueStorage;
}

// Export for testing
export { QueueStorage };