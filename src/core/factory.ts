/**
 * Factory functions for creating SDK instances
 * 
 * This module provides convenient factory functions for creating
 * dispatchers and registries with default configurations.
 */

import { ToolDispatcher } from '../utils/tool-dispatcher.ts';
import { ToolRegistry } from '../utils/tool-registry.ts';
import { createSDKRegistry } from '../utils/tool-importer.ts';

/**
 * Create a new ToolDispatcher with all default tools pre-loaded
 */
export async function createDispatcher(): Promise<ToolDispatcher> {
  const dispatcher = new ToolDispatcher();
  await dispatcher.loadDefaultTools();
  return dispatcher;
}

/**
 * Create a new ToolRegistry with all default tools
 */
export async function createRegistryWithDefaults(): Promise<ToolRegistry> {
  return createSDKRegistry();
}

/**
 * Default dispatcher instance (lazy loaded)
 */
let defaultDispatcher: ToolDispatcher | null = null;

/**
 * Get or create the default dispatcher (without loading tools)
 */
export function getDispatcher(): ToolDispatcher {
  if (!defaultDispatcher) {
    defaultDispatcher = new ToolDispatcher();
  }
  return defaultDispatcher;
}

/**
 * Get or create the default dispatcher with all tools loaded
 */
export async function getLoadedDispatcher(): Promise<ToolDispatcher> {
  if (!defaultDispatcher) {
    defaultDispatcher = await createDispatcher();
  }
  return defaultDispatcher;
}

/**
 * Reset the default dispatcher (useful for testing)
 */
export function resetDispatcher(): void {
  defaultDispatcher = null;
}
