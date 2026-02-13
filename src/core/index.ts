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
} from '../utils/index.js';

// Re-export types
export * from '../types/index.js';

// Re-export tools (for backwards compatibility and easy access)
export { conversationalTool } from '../tools/conversational.js';
export { selectionTool } from '../tools/selection.js';
export { classificationTool } from '../tools/classification.js';
export { languageDetectionTool } from '../tools/language-detection.js';
export { SelfReferenceTool } from '../tools/self-reference.js';
export { queueTool } from '../tools/queue.js';
export { groupManagerTool } from '../tools/group-manager.js';
export { aiOrchestratorTool } from '../tools/ai-orchestrator.js';
export { ttsTextEnhancerTool } from '../tools/tts-enhancer.js';
export { ttsClassifierTool } from '../tools/tts-classifier.js';
export { textCleanerTool } from '../tools/text-cleaner.js';

// Factory functions
export {
  createDispatcher,
  createRegistryWithDefaults,
  getDispatcher,
  getLoadedDispatcher,
  resetDispatcher
} from './factory.js';

// Re-export LongCat provider
export {
  createLongCat,
  LongCatModels,
  type LongCatModel
} from '../providers/longcat.js';
