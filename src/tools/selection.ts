import { z } from 'zod';
import { SelectionInputSchema } from '../types/index.ts';

// Selection tool schemas
export const SelectionInputSchemaExtended = SelectionInputSchema.extend({
  priority: z.enum(['high', 'medium', 'low']).optional(),
  timeout: z.number().optional()
});

export const SelectionResultSchema = z.object({
  selectedItem: z.any(),
  confidence: z.number(),
  alternatives: z.array(z.object({
    item: z.any(),
    confidence: z.number()
  })).optional(),
  reasoning: z.string().optional()
});

export type SelectionInput = z.infer<typeof SelectionInputSchemaExtended>;
export type SelectionResult = z.infer<typeof SelectionResultSchema>;

// Selection tool implementation
export const selectionTool = {
  name: 'selection',
  description: 'Selects items from maps, histories, or function outputs based on criteria and filters',
  schema: SelectionInputSchemaExtended,
  handler: async (input: SelectionInput): Promise<SelectionResult> => {
    const { type, data, filters, priority, timeout } = input;
    
    // Simulate processing timeout
    if (timeout) {
      await new Promise(resolve => setTimeout(resolve, timeout));
    }
    
    let selectedItem: any;
    let confidence: number;
    let reasoning: string;
    
    switch (type) {
      case 'map':
        selectedItem = selectFromMap(data, filters);
        confidence = calculateMapConfidence(selectedItem, filters);
        reasoning = `Selected from map with confidence ${confidence}`;
        break;
        
      case 'history':
        selectedItem = selectFromHistory(data, filters);
        confidence = calculateHistoryConfidence(selectedItem, filters);
        reasoning = `Selected from history with confidence ${confidence}`;
        break;
        
      case 'function':
        selectedItem = selectFromFunctionOutput(data, filters);
        confidence = calculateFunctionConfidence(selectedItem, filters);
        reasoning = `Selected from function output with confidence ${confidence}`;
        break;
        
      default:
        throw new Error(`Unsupported selection type: ${type}`);
    }
    
    // Generate alternatives
    const alternatives = generateAlternatives(data, filters, selectedItem);
    
    return {
      selectedItem,
      confidence,
      alternatives: alternatives.length > 0 ? alternatives : undefined,
      reasoning
    };
  }
};

// Helper functions for different selection types
function selectFromMap(data: any, filters?: any): any {
  if (!data || typeof data !== 'object') {
    throw new Error('Map data must be an object');
  }
  
  // Simple selection logic - in real implementation, this would be more sophisticated
  const entries = Object.entries(data);
  if (entries.length === 0) {
    return null;
  }
  
  // Apply filters if provided
  let filteredEntries = entries;
  if (filters) {
    filteredEntries = entries.filter(([key, value]) => {
      return Object.entries(filters).every(([filterKey, filterValue]) => {
        return (value as Record<string, unknown>)[filterKey] === filterValue;
      });
    });
  }
  
  // Return first matching entry or first entry if no filters
  return filteredEntries.length > 0 ? filteredEntries[0][1] : entries[0][1];
}

function selectFromHistory(data: any[], filters?: any): any {
  if (!Array.isArray(data)) {
    throw new Error('History data must be an array');
  }
  
  if (data.length === 0) {
    return null;
  }
  
  // Apply filters if provided
  let filteredData = data;
  if (filters) {
    filteredData = data.filter(item => {
      return Object.entries(filters).every(([filterKey, filterValue]) => {
        return item[filterKey] === filterValue;
      });
    });
  }
  
  // Return most recent item or first matching item
  return filteredData.length > 0 ? filteredData[filteredData.length - 1] : data[data.length - 1];
}

function selectFromFunctionOutput(data: any, filters?: any): any {
  // For function outputs, we assume the data is the result
  // and apply filters to determine the best result
  if (typeof data !== 'object') {
    return data;
  }
  
  // Simple selection - return the data as-is for now
  // In real implementation, this would analyze function output
  return data;
}

// Confidence calculation helpers
function calculateMapConfidence(item: any, filters?: any): number {
  let confidence = 0.5; // Base confidence
  
  if (filters) {
    // Increase confidence based on filter matches
    const matches = Object.keys(filters).length;
    confidence += matches * 0.1;
  }
  
  return Math.min(confidence, 1.0);
}

function calculateHistoryConfidence(item: any, filters?: any): number {
  let confidence = 0.6; // Base confidence for history
  
  if (filters) {
    const matches = Object.keys(filters).length;
    confidence += matches * 0.15;
  }
  
  return Math.min(confidence, 1.0);
}

function calculateFunctionConfidence(item: any, filters?: any): number {
  let confidence = 0.7; // Base confidence for function output
  
  if (filters) {
    const matches = Object.keys(filters).length;
    confidence += matches * 0.1;
  }
  
  return Math.min(confidence, 1.0);
}

// Alternative generation
function generateAlternatives(data: any, filters?: any, selectedItem?: any): any[] {
  const alternatives = [];
  
  // Generate 2-3 alternatives based on the data
  if (Array.isArray(data)) {
    // For arrays, find other items that are similar
    const otherItems = data.filter(item => item !== selectedItem);
    for (let i = 0; i < Math.min(2, otherItems.length); i++) {
      alternatives.push({
        item: otherItems[i],
        confidence: 0.4 - (i * 0.1) // Decreasing confidence: 0.4, 0.3
      });
    }
  } else if (typeof data === 'object') {
    // For objects, find other properties
    const keys = Object.keys(data);
    const selectedKey = Object.keys(data).find(key => data[key] === selectedItem);
    
    if (selectedKey) {
      const otherKeys = keys.filter(key => key !== selectedKey);
      for (let i = 0; i < Math.min(2, otherKeys.length); i++) {
        alternatives.push({
          item: data[otherKeys[i]],
          confidence: 0.4 - (i * 0.1) // Decreasing confidence: 0.4, 0.3
        });
      }
    }
  }
  
  return alternatives;
}

// Export for testing
export { 
  selectFromMap, 
  selectFromHistory, 
  selectFromFunctionOutput,
  calculateMapConfidence,
  calculateHistoryConfidence,
  calculateFunctionConfidence,
  generateAlternatives
};