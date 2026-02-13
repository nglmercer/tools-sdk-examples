/**
 * Core exports - Main SDK entry point
 * 
 * This module provides the primary exports for the AI SDK.
 */

// Re-export utilities
export {
  ToolBuilder,
  ToolDecorators,
  ToolFactory,
  ToolRegistry,
  getGlobalRegistry,
  setGlobalRegistry,
  createRegistry,
  ToolImporter,
  loadTools,
  importTools,
  registerTools,
  createSDKRegistry,
  preloadTools,
  ToolDispatcher
} from '../utils/index.ts';

// Re-export types
export * from '../types/index.ts';

// Re-export tools (for backwards compatibility and easy access)
export { conversationalTool } from '../tools/conversational.ts';
export { selectionTool } from '../tools/selection.ts';
export { classificationTool } from '../tools/classification.ts';
export { languageDetectionTool } from '../tools/language-detection.ts';
export { SelfReferenceTool } from '../tools/self-reference.ts';
export { queueTool } from '../tools/queue.ts';
export { groupManagerTool } from '../tools/group-manager.ts';
export { aiOrchestratorTool } from '../tools/ai-orchestrator.ts';
export { ttsTextEnhancerTool } from '../tools/tts-enhancer.ts';
export { ttsClassifierTool } from '../tools/tts-classifier.ts';
export { textCleanerTool } from '../tools/text-cleaner.ts';

// Factory functions
export {
  createDispatcher,
  createRegistryWithDefaults,
  getDispatcher,
  getLoadedDispatcher,
  resetDispatcher
} from './factory.ts';

// Re-export LongCat provider
export {
  createLongCat,
  LongCatModels,
  type LongCatModel
} from '../providers/longcat.ts';
