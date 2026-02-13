/**
 * Persistent Memory Module using LanceDB
 * 
 * Provides persistent vector storage for semantic memory using LanceDB.
 * Supports automatic embedding generation and intelligent memory management.
 * 
 * @example
 * ```ts
 * import { PersistentMemory } from 'ai-sdk-tools/tools';
 * 
 * const memory = new PersistentMemory({
 *   dbPath: './data/memory',
 *   maxEntries: 1000,
 *   similarityThreshold: 0.5
 * });
 * 
 * await memory.initialize();
 * 
 * // Store conversations
 * await memory.add('user', 'Hello, my name is Carlos');
 * await memory.add('assistant', 'Nice to meet you, Carlos!');
 * 
 * // Find similar context
 * const context = await memory.findRelevant('What is my name?');
 * console.log(context); // Returns similar past conversations
 * ```
 */

import lancedb from '@lancedb/lancedb';
import type { Table, Connection } from '@lancedb/lancedb';
import { pipeline, cos_sim } from '@huggingface/transformers';
import type { Tensor } from '@huggingface/transformers';
import { Schema, Field, FixedSizeList, Float32, Utf8, Int64, Int32 } from 'apache-arrow';

// ============================================
// Types
// ============================================

export interface MemoryEntry {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  embedding?: number[];
  timestamp: number;
  metadata?: Record<string, unknown>;
  importance?: number; // AI-determined importance score (0-1)
  accessCount?: number;
  lastAccessed?: number;
}

export interface MemorySearchResult {
  entry: MemoryEntry;
  similarity: number;
}

export interface PersistentMemoryConfig {
  /** Path to LanceDB database */
  dbPath?: string;
  /** Model to use for embeddings (default: 'mixedbread-ai/mxbai-embed-large-v1') */
  embeddingModel?: string;
  /** Data type for embeddings (default: 'fp32') */
  dtype?: 'fp32' | 'fp16' | 'q8';
  /** Maximum entries to store (default: 1000) */
  maxEntries?: number;
  /** Minimum similarity threshold for search results (default: 0.5) */
  similarityThreshold?: number;
  /** Maximum results to return from search (default: 5) */
  maxSearchResults?: number;
  /** Whether to store embeddings (default: true) */
  storeEmbeddings?: boolean;
  /** Enable AI-managed memory (model decides what to keep) */
  enableAIManagement?: boolean;
  /** Importance threshold for auto-retention (default: 0.3) */
  importanceThreshold?: number;
  /** Vector column name */
  vectorColumn?: string;
  /** Table name */
  tableName?: string;
  /** Enable auto-clean duplicate entries (default: true) */
  autoCleanDuplicates?: boolean;
  /** Minimum similarity to consider as duplicate (default: 0.95) */
  duplicateThreshold?: number;
  /** Maximum duplicates to keep per unique content (default: 1) */
  maxDuplicates?: number;
  /** Enable embedding cache for performance (default: true) */
  enableEmbeddingCache?: boolean;
}

// Pipeline type from @huggingface/transformers
type FeatureExtractionPipeline = (inputs: string | string[], options?: { pooling?: string }) => Promise<Tensor>;

// LanceDB record type
type MemoryRecord = {
  id: string;
  role: string;
  content: string;
  embedding: number[];
  timestamp: number;
  metadata: string; // JSON stringified
  importance: number;
  accessCount: number;
  lastAccessed: number;
  [key: string]: unknown;
}

// ============================================
// PersistentMemory Class
// ============================================

/**
 * Persistent memory system using LanceDB for vector storage.
 * Supports AI-managed memory retention and importance scoring.
 */
export class PersistentMemory {
  private config: Required<PersistentMemoryConfig>;
  private db: Connection | null = null;
  private table: Table | null = null;
  private extractor: FeatureExtractionPipeline | null = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private embeddingDimension = 1024; // mxbai-embed-large-v1 default
  
  // In-memory cache for quick access
  private cache: Map<string, MemoryEntry> = new Map();

  // Embedding cache for performance
  private embeddingCache: Map<string, number[]> = new Map();
  private embeddingCacheMaxSize = 500;

  constructor(config: PersistentMemoryConfig = {}) {
    this.config = {
      dbPath: config.dbPath || './data/semantic-memory',
      embeddingModel: config.embeddingModel || 'mixedbread-ai/mxbai-embed-large-v1',
      dtype: config.dtype || 'fp32',
      maxEntries: config.maxEntries ?? 1000,
      similarityThreshold: config.similarityThreshold ?? 0.5,
      maxSearchResults: config.maxSearchResults ?? 5,
      storeEmbeddings: config.storeEmbeddings ?? true,
      enableAIManagement: config.enableAIManagement ?? false,
      importanceThreshold: config.importanceThreshold ?? 0.3,
      vectorColumn: config.vectorColumn || 'embedding',
      tableName: config.tableName || 'memory',
      autoCleanDuplicates: config.autoCleanDuplicates ?? true,
      duplicateThreshold: config.duplicateThreshold ?? 0.70,
      maxDuplicates: config.maxDuplicates ?? 1,
      enableEmbeddingCache: config.enableEmbeddingCache ?? true,
    };
  }

  /**
   * Initialize the memory system
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.doInitialize();
    await this.initPromise;
  }

  private async doInitialize(): Promise<void> {
    try {
      // Initialize embedding model
      console.log('Loading embedding model...');
      this.extractor = await pipeline('feature-extraction', this.config.embeddingModel, {
        dtype: this.config.dtype,
      }) as unknown as FeatureExtractionPipeline;

      // Test embedding to get dimension
      const testEmbedding = await this.getEmbedding('test');
      this.embeddingDimension = testEmbedding.length;
      console.log(`Embedding dimension: ${this.embeddingDimension}`);

      // Connect to LanceDB
      console.log('Connecting to LanceDB...');
      this.db = await lancedb.connect(this.config.dbPath);

      // Create or open table
      await this.ensureTable();

      // Load existing entries into cache
      await this.loadCache();

      // Clean duplicates on startup
      await this.cleanDuplicates();

      this.isInitialized = true;
      console.log('Persistent memory initialized successfully');
    } catch (error) {
      console.error('Failed to initialize persistent memory:', error);
      throw error;
    }
  }

  /**
   * Create Arrow schema for the table
   */
  private createSchema(): Schema {
    return new Schema([
      new Field('id', new Utf8(), false),
      new Field('role', new Utf8(), false),
      new Field('content', new Utf8(), false),
      new Field('embedding', new FixedSizeList(
        this.embeddingDimension,
        new Field('item', new Float32(), true)
      ), true),
      new Field('timestamp', new Int64(), false),
      new Field('metadata', new Utf8(), true),
      new Field('importance', new Float32(), true),
      new Field('accessCount', new Int32(), true),
      new Field('lastAccessed', new Int64(), true),
    ]);
  }

  /**
   * Ensure table exists, create if not
   */
  private async ensureTable(): Promise<void> {
    if (!this.db) throw new Error('Database not connected');

    const tableName = this.config.tableName;
    const existingTables = await this.db.tableNames();
    
    if (existingTables.includes(tableName)) {
      this.table = await this.db.openTable(tableName);
    } else {
      // Create new table with schema
      const schema = this.createSchema();
      this.table = await this.db.createTable(tableName, [], { schema });
    }
  }

  /**
   * Convert BigInt-like value to safe number
   */
  private toNumber(value: unknown): number {
    if (value === null || value === undefined) return 0;
    if (typeof value === 'number') return value;
    if (typeof value === 'bigint') return Number(value);
    if (typeof value === 'string') return parseInt(value, 10) || 0;
    return 0;
  }

  /**
   * Load entries into memory cache
   */
  private async loadCache(): Promise<void> {
    if (!this.table) return;

    try {
      const results = await this.table.query().limit(this.config.maxEntries).toArray();
      
      for (const record of results) {
        const entry: MemoryEntry = {
          id: record.id as string,
          role: record.role as MemoryEntry['role'],
          content: record.content as string,
          embedding: this.extractEmbedding(record.embedding),
          timestamp: this.toNumber(record.timestamp),
          metadata: record.metadata ? JSON.parse(record.metadata as string) : undefined,
          importance: this.toNumber(record.importance),
          accessCount: this.toNumber(record.accessCount),
          lastAccessed: this.toNumber(record.lastAccessed),
        };
        this.cache.set(entry.id, entry);
      }
      
      console.log(`Loaded ${this.cache.size} entries from disk`);
    } catch (error) {
      console.warn('Failed to load cache:', error);
    }
  }

  /**
   * Extract embedding from various formats
   */
  private extractEmbedding(rawEmbedding: unknown): number[] {
    if (!rawEmbedding) return [];
    
    if (Array.isArray(rawEmbedding)) {
      return rawEmbedding.map((v: unknown) => Number(v));
    }
    
    if (typeof rawEmbedding === 'object') {
      // Handle Arrow FixedSizeList format
      if ('toArray' in rawEmbedding && typeof (rawEmbedding as { toArray: () => unknown }).toArray === 'function') {
        const arr = (rawEmbedding as { toArray: () => unknown }).toArray();
        return Array.from(arr as ArrayLike<unknown>).map((v: unknown) => Number(v));
      }
      // Handle object with numeric values
      const values = Object.values(rawEmbedding);
      if (values.length > 0 && typeof values[0] === 'number') {
        return values as number[];
      }
    }
    
    return [];
  }

  /**
   * Check if initialized
   */
  get ready(): boolean {
    return this.isInitialized;
  }

  /**
   * Generate embedding for text with caching
   */
  private async getEmbedding(text: string): Promise<number[]> {
    // Check embedding cache first
    const cacheKey = text.toLowerCase().trim();
    if (this.config.enableEmbeddingCache && this.embeddingCache.has(cacheKey)) {
      return this.embeddingCache.get(cacheKey)!;
    }
    
    if (!this.extractor) {
      throw new Error('PersistentMemory not initialized');
    }
    
    const output = await this.extractor(text, { pooling: 'cls' });
    const embedding = (output.tolist() as number[][])[0];
    
    // Cache the embedding
    if (this.config.enableEmbeddingCache) {
      // Evict oldest if cache is full
      if (this.embeddingCache.size >= this.embeddingCacheMaxSize) {
        const firstKey = this.embeddingCache.keys().next().value;
        if (firstKey) this.embeddingCache.delete(firstKey);
      }
      this.embeddingCache.set(cacheKey, embedding);
    }
    
    return embedding;
  }

  /**
   * Auto-clean duplicate entries based on similarity
   */
  private async cleanDuplicates(): Promise<number> {
    if (!this.config.autoCleanDuplicates || !this.table || this.cache.size === 0) {
      return 0;
    }

    const entries = Array.from(this.cache.values());
    const toDelete: string[] = [];
    const threshold = this.config.duplicateThreshold;
    const maxDupes = this.config.maxDuplicates;

    // Group similar entries by content similarity
    for (let i = 0; i < entries.length; i++) {
      if (toDelete.includes(entries[i].id)) continue;
      
      const similar: typeof entries = [entries[i]];
      
      for (let j = i + 1; j < entries.length; j++) {
        if (toDelete.includes(entries[j].id)) continue;
        
        // Check if same role and similar content
        if (entries[i].role !== entries[j].role) continue;
        
        // Calculate similarity
        const embeddingI = entries[i].embedding;
        const embeddingJ = entries[j].embedding;
        if (embeddingI && embeddingJ) {
          const similarity = cos_sim(embeddingI, embeddingJ);
          
          if (similarity >= threshold) {
            similar.push(entries[j]);
          }
        }
      }
      
      // Keep only the most recent entries up to maxDuplicates
      if (similar.length > maxDupes) {
        // Sort by timestamp (newest first)
        similar.sort((a, b) => b.timestamp - a.timestamp);
        // Mark excess for deletion
        const excess = similar.slice(maxDupes);
        for (const entry of excess) {
          toDelete.push(entry.id);
        }
      }
    }

    // Delete duplicates from database and cache
    let deleted = 0;
    for (const id of toDelete) {
      try {
        await this.table.delete(`id = '${id}'`);
        this.cache.delete(id);
        deleted++;
      } catch (e) {
        console.warn('Failed to delete duplicate:', e);
      }
    }

    if (deleted > 0) {
      console.log(`[Memory] Auto-cleaned ${deleted} duplicate entries`);
    }

    return deleted;
  }

  /**
   * Add a memory entry
   */
  async add(
    role: MemoryEntry['role'],
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<MemoryEntry> {
    // Determine importance using AI if enabled
    let importance = 0.5; // Default importance
    if (this.config.enableAIManagement) {
      importance = this.assessImportance(content, role);
    }

    const entry: MemoryEntry = {
      id: `mem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role,
      content,
      timestamp: Date.now(),
      metadata,
      importance,
      accessCount: 1,
      lastAccessed: Date.now(),
    };

    // Generate embedding
    if (this.config.storeEmbeddings && this.isInitialized) {
      try {
        entry.embedding = await this.getEmbedding(content);
      } catch (error) {
        console.warn('Failed to generate embedding:', error);
      }
    }

    // Store in database
    if (this.table) {
      const record: MemoryRecord = {
        id: entry.id,
        role: entry.role,
        content: entry.content,
        embedding: entry.embedding || new Array(this.embeddingDimension).fill(0),
        timestamp: entry.timestamp,
        metadata: JSON.stringify(entry.metadata || {}),
        importance: entry.importance || 0.5,
        accessCount: entry.accessCount || 1,
        lastAccessed: entry.lastAccessed || Date.now(),
      };
      
      await this.table.add([record]);
    }

    // Update cache
    this.cache.set(entry.id, entry);

    // Manage memory if AI management enabled
    if (this.config.enableAIManagement) {
      await this.manageMemory();
    }

    // Enforce max entries
    await this.enforceMaxEntries();

    // Auto-clean duplicates periodically (every 10 entries)
    if (this.cache.size % 10 === 0) {
      await this.cleanDuplicates();
    }

    return entry;
  }

  /**
   * Assess importance of a memory entry using heuristics
   */
  private assessImportance(content: string, role: MemoryEntry['role']): number {
    let importance = 0.5;
    
    // Personal information tends to be more important
    const personalKeywords = [
      'nombre', 'me llamo', 'trabajo', ' vivo', ' gusta', ' prefiero',
      '我叫', 'I am', 'my name', 'I work', 'I like', 'I prefer',
      'mi trabajo', 'mi casa', 'mi familia', 'my family', 'my job'
    ];
    for (const keyword of personalKeywords) {
      if (content.toLowerCase().includes(keyword.toLowerCase())) {
        importance += 0.2;
      }
    }
    
    // Questions might indicate important context
    if (content.includes('?')) {
      importance += 0.1;
    }
    
    // Assistant responses are slightly less important than user input
    if (role === 'assistant') {
      importance -= 0.1;
    }
    
    // Longer content might contain more information
    if (content.length > 100) {
      importance += 0.1;
    }
    
    // Cap at 1.0
    return Math.min(1.0, Math.max(0.0, importance));
  }

  /**
   * AI-managed memory: decide what to keep or discard
   */
  private async manageMemory(): Promise<void> {
    if (!this.table || !this.config.enableAIManagement) return;

    // Find entries below importance threshold
    const lowImportance: string[] = [];
    
    for (const [id, entry] of this.cache) {
      if ((entry.importance || 0) < this.config.importanceThreshold) {
        lowImportance.push(id);
      }
    }

    // Remove low importance entries if we have too many
    if (lowImportance.length > 0 && this.cache.size > this.config.maxEntries * 0.8) {
      // Delete from database
      const idsToDelete = lowImportance.slice(0, Math.min(lowImportance.length, 10));
      for (const id of idsToDelete) {
        try {
          await this.table.delete(`id = '${id}'`);
          this.cache.delete(id);
        } catch (e) {
          console.warn('Failed to delete entry:', e);
        }
      }
    }
  }

  /**
   * Enforce maximum entries limit
   */
  private async enforceMaxEntries(): Promise<void> {
    if (!this.table) return;

    if (this.cache.size > this.config.maxEntries) {
      // Get entries sorted by importance and recency
      const entries = Array.from(this.cache.values()).sort((a, b) => {
        // Prioritize importance, then recency
        const importanceDiff = (b.importance || 0.5) - (a.importance || 0.5);
        if (Math.abs(importanceDiff) > 0.1) return importanceDiff;
        return b.timestamp - a.timestamp;
      });

      // Remove oldest/least important entries
      const toRemove = entries.slice(this.config.maxEntries);
      for (const entry of toRemove) {
        try {
          await this.table.delete(`id = '${entry.id}'`);
          this.cache.delete(entry.id);
        } catch (e) {
          console.warn('Failed to remove entry:', e);
        }
      }
    }
  }

  /**
   * Find relevant memories - uses in-memory cache for reliability
   */
  async findRelevant(
    query: string,
    options?: {
      maxResults?: number;
      threshold?: number;
      roles?: MemoryEntry['role'][];
    }
  ): Promise<MemorySearchResult[]> {
    if (!this.isInitialized || this.cache.size === 0) {
      return [];
    }

    const maxResults = options?.maxResults ?? this.config.maxSearchResults;
    const threshold = options?.threshold ?? this.config.similarityThreshold;

    try {
      // Generate query embedding
      const queryEmbedding = await this.getEmbedding(query);

      const searchResults: MemorySearchResult[] = [];

      // Use cache for search (simpler and more reliable)
      for (const entry of this.cache.values()) {
        // Filter by role if specified
        if (options?.roles && !options.roles.includes(entry.role)) {
          continue;
        }

        // Calculate similarity with stored embedding
        if (entry.embedding && entry.embedding.length > 0) {
          const similarity = cos_sim(queryEmbedding, entry.embedding);

          if (similarity >= threshold) {
            // Create a copy to avoid mutating cache directly
            const entryCopy: MemoryEntry = { ...entry };
            searchResults.push({ entry: entryCopy, similarity });

            // Update access stats
            entry.accessCount = (entry.accessCount || 0) + 1;
            entry.lastAccessed = Date.now();
          }
        }
      }

      // Sort by similarity and limit results
      return searchResults
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, maxResults);
    } catch (error) {
      console.error('Failed to find relevant memories:', error);
    }

    return [];
  }

  /**
   * Get conversation context
   */
  async getContext(
    query: string,
    options?: {
      maxResults?: number;
      threshold?: number;
      format?: 'plain' | 'markdown';
    }
  ): Promise<string> {
    const results = await this.findRelevant(query, options);
    
    if (results.length === 0) {
      return '';
    }

    const format = options?.format ?? 'plain';
    
    if (format === 'markdown') {
      const lines = results.map(r => {
        const role = r.entry.role.charAt(0).toUpperCase() + r.entry.role.slice(1);
        return `**${role}**: ${r.entry.content} (importance: ${(r.entry.importance || 0.5).toFixed(2)}, similarity: ${r.similarity.toFixed(2)})`;
      });
      return '### Relevant Context\n\n' + lines.join('\n\n');
    }

    const lines = results.map(r => {
      const role = r.entry.role.charAt(0).toUpperCase() + r.entry.role.slice(1);
      return `[${role}]: ${r.entry.content}`;
    });
    return 'Relevant context:\n' + lines.join('\n');
  }

  /**
   * Get all entries
   */
  getAll(): MemoryEntry[] {
    return Array.from(this.cache.values()).sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get entries by role
   */
  getByRole(role: MemoryEntry['role']): MemoryEntry[] {
    return Array.from(this.cache.values()).filter(entry => entry.role === role);
  }

  /**
   * Get recent entries
   */
  getRecent(count: number = 10): MemoryEntry[] {
    return this.getAll().slice(0, count);
  }

  /**
   * Get entry count
   */
  get count(): number {
    return this.cache.size;
  }

  /**
   * Get memory instance
   */
  getMemory(): PersistentMemory {
    return this;
  }

  /**
   * Clear all memories
   */
  async clear(): Promise<void> {
    if (this.table) {
      // Delete all rows
      await this.table.delete('true');
    }
    this.cache.clear();
  }

  /**
   * Export memories to JSON
   */
  export(): string {
    return JSON.stringify({
      config: this.config,
      entries: this.getAll(),
    }, null, 2);
  }

  /**
   * Import memories from JSON
   */
  async import(json: string): Promise<void> {
    try {
      const data = JSON.parse(json);
      if (data.entries && Array.isArray(data.entries)) {
        for (const entry of data.entries) {
          await this.add(entry.role, entry.content, entry.metadata);
        }
      }
    } catch (error) {
      console.error('Failed to import memories:', error);
    }
  }

  /**
   * Close connection
   */
  async close(): Promise<void> {
    if (this.db) {
      // LanceDB doesn't have explicit close, just clear references
      this.db = null;
      this.table = null;
      this.isInitialized = false;
      this.cache.clear();
    }
  }

  /**
   * Get memory statistics
   */
  getStats(): {
    totalEntries: number;
    avgImportance: number;
    oldestEntry: number | null;
    newestEntry: number | null;
    byRole: Record<string, number>;
  } {
    const entries = this.getAll();
    const byRole: Record<string, number> = {};
    let totalImportance = 0;
    let oldest: number | null = null;
    let newest: number | null = null;

    for (const entry of entries) {
      byRole[entry.role] = (byRole[entry.role] || 0) + 1;
      totalImportance += entry.importance || 0.5;
      if (oldest === null || entry.timestamp < oldest) oldest = entry.timestamp;
      if (newest === null || entry.timestamp > newest) newest = entry.timestamp;
    }

    return {
      totalEntries: entries.length,
      avgImportance: entries.length > 0 ? totalImportance / entries.length : 0,
      oldestEntry: oldest,
      newestEntry: newest,
      byRole,
    };
  }
}

// ============================================
// Factory Functions
// ============================================

/**
 * Create a new PersistentMemory instance
 */
export function createPersistentMemory(config?: PersistentMemoryConfig): PersistentMemory {
  return new PersistentMemory(config);
}

/**
 * Create and initialize PersistentMemory
 */
export async function createInitializedPersistentMemory(
  config?: PersistentMemoryConfig
): Promise<PersistentMemory> {
  const memory = new PersistentMemory(config);
  await memory.initialize();
  return memory;
}
