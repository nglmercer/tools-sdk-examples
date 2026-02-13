/**
 * Tools Barrel Export
 * 
 * Provides unified access to all tool modules
 */

// Core tools
export { conversationalTool } from './conversational.js';
export { selectionTool } from './selection.js';
export { classificationTool } from './classification.js';
export { languageDetectionTool } from './language-detection.js';

// Advanced tools
export { SelfReferenceTool, createSelfReferenceTool } from './self-reference.js';
export { aiOrchestratorTool, setGlobalToolRegistry } from './ai-orchestrator.js';

// Processing tools
export { queueTool } from './queue.js';
export { groupManagerTool } from './group-manager.js';

// TTS tools
export { ttsTextEnhancerTool } from './tts-enhancer.js';
export { ttsClassifierTool } from './tts-classifier.js';
export { textCleanerTool } from './text-cleaner.js';

// Semantic Memory tools (in-memory)
export {
  SemanticMemory,
  createSemanticMemory,
  createInitializedSemanticMemory,
  calculateTextSimilarity,
  findMostSimilar,
  type MemoryEntry,
  type MemorySearchResult,
  type SemanticMemoryConfig,
} from './semantic-memory.js';

// Persistent Memory tools (disk-based with LanceDB)
export {
  PersistentMemory,
  createPersistentMemory,
  createInitializedPersistentMemory,
  type MemoryEntry as PersistentMemoryEntry,
  type MemorySearchResult as PersistentMemorySearchResult,
  type PersistentMemoryConfig,
} from './persistent-memory.js';

// Tool list for easy access
export const TOOL_LIST = [
  'conversational',
  'selection',
  'classification',
  'language-detection',
  'self-reference',
  'queue',
  'group-manager',
  'ai-orchestrator',
  'tts-enhancer',
  'tts-classifier',
  'text-cleaner',
  'semantic-memory',
  'persistent-memory'
] as const;

export type ToolName = typeof TOOL_LIST[number];
