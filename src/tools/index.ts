/**
 * Tools Barrel Export
 * 
 * Provides unified access to all tool modules
 */

// Core tools
export { conversationalTool } from './conversational.ts';
export { selectionTool } from './selection.ts';
export { classificationTool } from './classification.ts';
export { languageDetectionTool } from './language-detection.ts';

// Advanced tools
export { SelfReferenceTool, createSelfReferenceTool } from './self-reference.ts';
export { aiOrchestratorTool, setGlobalToolRegistry } from './ai-orchestrator.ts';

// Processing tools
export { queueTool } from './queue.ts';
export { groupManagerTool } from './group-manager.ts';

// TTS tools
export { ttsTextEnhancerTool } from './tts-enhancer.ts';
export { ttsClassifierTool } from './tts-classifier.ts';
export { textCleanerTool } from './text-cleaner.ts';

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
  'text-cleaner'
] as const;

export type ToolName = typeof TOOL_LIST[number];
