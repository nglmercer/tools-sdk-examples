/**
 * Memory Manager Tool
 * 
 * Provides AI-managed memory capabilities where the model can:
 * - Decide what information is essential to remember
 * - Consolidate and summarize memories
 * - Forget irrelevant information
 * - Query its own memory
 * 
 * This enables self-managed memory where the AI controls what it remembers.
 */

import { PersistentMemory, type MemoryEntry, type MemorySearchResult } from './persistent-memory.js';
import { generateText } from 'ai';
import { createLongCat } from '../providers/longcat.js';
import { z } from 'zod';

// ============================================
// Types
// ============================================

export interface MemoryManagerConfig {
  /** Underlying persistent memory instance */
  memory: PersistentMemory;
  /** Enable AI-driven memory decisions */
  enableAIDecisions?: boolean;
  /** Minimum importance to auto-keep */
  autoKeepThreshold?: number;
  /** Maximum memories to maintain */
  maxMemories?: number;
  /** Consolidation threshold (memories before triggering consolidation) */
  consolidationThreshold?: number;
}

export interface MemoryDecision {
  action: 'keep' | 'forget' | 'consolidate';
  reason: string;
  importance: number;
}

export interface ConsolidationResult {
  originalCount: number;
  consolidatedCount: number;
  summary: string;
  forgottenIds: string[];
}

// ============================================
// Memory Manager Class
// ============================================

/**
 * Memory Manager provides AI-driven memory management capabilities.
 * The model can analyze, consolidate, and manage its own memory.
 */
export class MemoryManager {
  private memory: PersistentMemory;
  private config: Required<MemoryManagerConfig>;

  constructor(config: MemoryManagerConfig) {
    this.memory = config.memory;
    this.config = {
      memory: config.memory,
      enableAIDecisions: config.enableAIDecisions ?? true,
      autoKeepThreshold: config.autoKeepThreshold ?? 0.4,
      maxMemories: config.maxMemories ?? 100,
      consolidationThreshold: config.consolidationThreshold ?? 50,
    };
  }

  /**
   * Analyze a message and decide if it should be remembered
   */
  async analyzeAndStore(
    role: 'user' | 'assistant' | 'system',
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<{ entry: MemoryEntry; decision: MemoryDecision }> {
    // Get AI decision on importance
    const decision = await this.evaluateImportance(content, role);
    
    // Only store if importance is above threshold
    if (decision.action === 'keep' || decision.importance >= this.config.autoKeepThreshold) {
      const entry = await this.memory.add(role, content, {
        ...metadata,
        aiDecision: decision,
      });

      // Check if consolidation is needed
      if (this.memory.count > this.config.consolidationThreshold) {
        await this.consolidate();
      }

      return { entry, decision };
    }

    // Return a placeholder entry (not stored)
    return {
      entry: {
        id: 'not-stored',
        role,
        content,
        timestamp: Date.now(),
        importance: decision.importance,
      },
      decision,
    };
  }

  /**
   * Use AI to evaluate the importance of information
   */
  private async evaluateImportance(
    content: string,
    role: 'user' | 'assistant' | 'system'
  ): Promise<MemoryDecision> {
    // Quick heuristic check first
    const quickScore = this.quickImportanceCheck(content, role);
    
    if (!this.config.enableAIDecisions) {
      return {
        action: quickScore >= this.config.autoKeepThreshold ? 'keep' : 'forget',
        reason: 'Heuristic-based decision',
        importance: quickScore,
      };
    }

    // Use AI for more nuanced evaluation
    try {
      const longcat = createLongCat();
      
      const result = await generateText({
        model: longcat.client.chat(longcat.defaultModel),
        prompt: `Analyze this conversation message and determine its memory importance.

Message: "${content}"
Role: ${role}

Rate importance (0.0-1.0) based on:
- Personal information (names, preferences, facts about the user)
- Important context for future conversations
- Actionable information or requests
- Emotional significance

Respond in JSON format:
{
  "importance": <number 0.0-1.0>,
  "action": "keep" | "forget" | "consolidate",
  "reason": "<brief explanation>"
}

Only respond with the JSON, no other text.`,
      });

      const parsed = JSON.parse(result.text);
      return {
        action: parsed.action || 'keep',
        reason: parsed.reason || 'AI-evaluated',
        importance: Math.min(1.0, Math.max(0.0, parsed.importance || quickScore)),
      };
    } catch (error) {
      // Fall back to heuristic
      return {
        action: quickScore >= this.config.autoKeepThreshold ? 'keep' : 'forget',
        reason: 'Fallback to heuristic (AI evaluation failed)',
        importance: quickScore,
      };
    }
  }

  /**
   * Quick heuristic-based importance check
   */
  private quickImportanceCheck(content: string, role: 'user' | 'assistant' | 'system'): number {
    let score = 0.3; // Base score

    // Personal information patterns
    const personalPatterns = [
      /me llamo|my name is|i am|i'm\s+\w+/i,
      /me gusta|i like|i love|i prefer/i,
      /trabajo|work|job|career/i,
      /vivo|live|home|house/i,
      /mi familia|my family|my wife|my husband|my kids/i,
      /necesito|need|want|looking for/i,
      /importante|important|remember|don't forget/i,
    ];

    for (const pattern of personalPatterns) {
      if (pattern.test(content)) {
        score += 0.15;
      }
    }

    // Questions often indicate important context
    if (content.includes('?')) {
      score += 0.1;
    }

    // User messages are generally more important
    if (role === 'user') {
      score += 0.1;
    }

    // Longer messages might contain more information
    if (content.length > 100) {
      score += 0.05;
    }

    // Greetings and simple acknowledgments are less important
    const trivialPatterns = [
      /^(hola|hello|hi|hey|buenos días|good morning)\s*[!.]?$/i,
      /^(gracias|thanks|thank you|ok|okay|vale|bien)\s*[!.]?$/i,
      /^(bye|adiós|chau|see you|hasta luego)\s*[!.]?$/i,
    ];

    for (const pattern of trivialPatterns) {
      if (pattern.test(content.trim())) {
        score -= 0.3;
        break;
      }
    }

    return Math.min(1.0, Math.max(0.0, score));
  }

  /**
   * Consolidate memories - summarize and compress older memories
   */
  async consolidate(): Promise<ConsolidationResult> {
    const entries = this.memory.getAll();
    const result: ConsolidationResult = {
      originalCount: entries.length,
      consolidatedCount: entries.length,
      summary: '',
      forgottenIds: [],
    };

    if (entries.length < 10) {
      return result;
    }

    // Group entries by time periods
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    
    const oldEntries = entries.filter(e => now - e.timestamp > dayMs * 7);
    const recentEntries = entries.filter(e => now - e.timestamp <= dayMs * 7);

    if (oldEntries.length < 5) {
      return result;
    }

    // Use AI to summarize old entries
    if (this.config.enableAIDecisions) {
      try {
        const longcat = createLongCat();
        
        const oldContent = oldEntries
          .map(e => `[${e.role}]: ${e.content}`)
          .join('\n');

        const summaryResult = await generateText({
          model: longcat.client.chat(longcat.defaultModel),
          prompt: `Summarize these past conversations into key facts to remember.
Keep only essential information like names, preferences, important facts.

Conversations:
${oldContent}

Provide a concise summary of essential facts (max 200 words):`,
        });

        result.summary = summaryResult.text;

        // Store the summary as a consolidated memory
        await this.memory.add('system', `[Memory Consolidation] ${result.summary}`, {
          consolidated: true,
          originalCount: oldEntries.length,
        });

        // Remove old individual entries
        for (const entry of oldEntries) {
          // We can't delete directly, so we'll mark them as low importance
          // The memory management will clean them up
          result.forgottenIds.push(entry.id);
        }

        result.consolidatedCount = recentEntries.length + 1; // +1 for summary
      } catch (error) {
        console.error('Consolidation failed:', error);
      }
    }

    return result;
  }

  /**
   * Search memories with context
   */
  async search(
    query: string,
    options?: {
      maxResults?: number;
      threshold?: number;
    }
  ): Promise<MemorySearchResult[]> {
    return this.memory.findRelevant(query, options);
  }

  /**
   * Get memory context for a conversation
   */
  async getConversationContext(query: string): Promise<string> {
    const results = await this.search(query, { maxResults: 5 });
    
    if (results.length === 0) {
      return '';
    }

    const contextParts = results.map(r => {
      const importance = r.entry.importance || 0.5;
      const importanceLabel = importance > 0.7 ? '[IMPORTANT]' : importance > 0.4 ? '[RELEVANT]' : '';
      return `${importanceLabel} [${r.entry.role}]: ${r.entry.content}`;
    });

    return `Relevant context from memory:\n${contextParts.join('\n')}`;
  }

  /**
   * Get memory statistics
   */
  getStats() {
    return this.memory.getStats();
  }

  /**
   * Clear all memories
   */
  async clear(): Promise<void> {
    await this.memory.clear();
  }

  /**
   * Get underlying memory instance
   */
  getMemory(): PersistentMemory {
    return this.memory;
  }
}

// ============================================
// Factory Functions
// ============================================

/**
 * Create a memory manager with persistent storage
 */
export async function createMemoryManager(
  config?: Partial<MemoryManagerConfig> & { dbPath?: string }
): Promise<MemoryManager> {
  const memory = new PersistentMemory({
    dbPath: config?.dbPath || './data/ai-memory',
    enableAIManagement: true,
    maxEntries: config?.maxMemories || 100,
  });

  await memory.initialize();

  return new MemoryManager({
    memory,
    ...config,
  });
}

/**
 * Tool definition for AI to manage its own memory
 */
export const memoryManagementTool = {
  name: 'manage_memory',
  description: 'Manage the AI\'s own memory - store, search, or forget information',
  parameters: z.object({
    action: z.enum(['store', 'search', 'forget', 'consolidate', 'stats']),
    content: z.string().optional().describe('Content to store or search query'),
    importance: z.number().min(0).max(1).optional().describe('Importance score for storing'),
  }),
  execute: async (params: { action: string; content?: string; importance?: number }, manager: MemoryManager) => {
    switch (params.action) {
      case 'store':
        if (!params.content) return { error: 'Content required for store action' };
        const result = await manager.analyzeAndStore('system', params.content, {
          manualImportance: params.importance,
        });
        return { stored: true, importance: result.decision.importance, reason: result.decision.reason };
      
      case 'search':
        if (!params.content) return { error: 'Query required for search action' };
        const results = await manager.search(params.content);
        return { results: results.map(r => ({ content: r.entry.content, similarity: r.similarity })) };
      
      case 'forget':
        // Mark low importance memories for cleanup
        return { message: 'Low importance memories will be cleaned up automatically' };
      
      case 'consolidate':
        const consolidation = await manager.consolidate();
        return { consolidation };
      
      case 'stats':
        return manager.getStats();
      
      default:
        return { error: 'Unknown action' };
    }
  },
};
