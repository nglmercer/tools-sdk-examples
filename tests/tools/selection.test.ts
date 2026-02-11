import { describe, it, expect, beforeEach } from 'vitest';
import { 
  selectionTool, 
  selectFromMap, 
  selectFromHistory, 
  selectFromFunctionOutput,
  calculateMapConfidence,
  calculateHistoryConfidence,
  calculateFunctionConfidence,
  generateAlternatives
} from '../../src/tools/selection.ts';
import { SelectionInputSchemaExtended } from '../../src/tools/selection.ts';

describe('Selection Tool', () => {
  beforeEach(() => {
    // Reset any state if needed
  });

  describe('Schema Validation', () => {
    it('should validate correct map input', () => {
      const validInput = {
        type: 'map',
        data: { key1: 'value1', key2: 'value2' },
        filters: { category: 'test' }
      };

      const result = SelectionInputSchemaExtended.parse(validInput);
      expect(result).toEqual(validInput);
    });

    it('should validate correct history input', () => {
      const validInput = {
        type: 'history',
        data: [{ id: 1, value: 'test' }, { id: 2, value: 'test2' }],
        priority: 'high'
      };

      const result = SelectionInputSchemaExtended.parse(validInput);
      expect(result).toEqual(validInput);
    });

    it('should validate correct function input', () => {
      const validInput = {
        type: 'function',
        data: { result: 'success', value: 42 }
      };

      const result = SelectionInputSchemaExtended.parse(validInput);
      expect(result).toEqual(validInput);
    });

    it('should reject invalid type', () => {
      const invalidInput = {
        type: 'invalid',
        data: {}
      };

      expect(() => SelectionInputSchemaExtended.parse(invalidInput)).toThrow();
    });
  });

  describe('selectFromMap', () => {
    it('should select from map without filters', () => {
      const data = {
        user1: { name: 'John', age: 30 },
        user2: { name: 'Jane', age: 25 }
      };

      const result = selectFromMap(data);
      expect(result).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(['John', 'Jane']).toContain((result as any).name);
    });

    it('should select from map with filters', () => {
      const data = {
        user1: { name: 'John', age: 30, category: 'admin' },
        user2: { name: 'Jane', age: 25, category: 'user' },
        user3: { name: 'Bob', age: 35, category: 'admin' }
      };

      const filters = { category: 'admin' };
      const result = selectFromMap(data, filters);
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any).category).toBe('admin');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(['John', 'Bob']).toContain((result as any).name);
    });

    it('should return first entry when no filters match', () => {
      const data = {
        user1: { name: 'John', age: 30 },
        user2: { name: 'Jane', age: 25 }
      };

      const filters = { category: 'nonexistent' };
      const result = selectFromMap(data, filters);
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any).name).toBe('John'); // First entry
    });

    it('should throw error for invalid data', () => {
      expect(() => selectFromMap(null as any)).toThrow('Map data must be an object');
      expect(() => selectFromMap('invalid' as any)).toThrow('Map data must be an object');
    });

    it('should return null for empty map', () => {
      const result = selectFromMap({});
      expect(result).toBeNull();
    });
  });

  describe('selectFromHistory', () => {
    it('should select from history without filters', () => {
      const data = [
        { id: 1, value: 'first', timestamp: 1000 },
        { id: 2, value: 'second', timestamp: 2000 }
      ];

      const result = selectFromHistory(data);
      expect(result).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any).value).toBe('second'); // Most recent
    });

    it('should select from history with filters', () => {
      const data = [
        { id: 1, value: 'first', category: 'A', timestamp: 1000 },
        { id: 2, value: 'second', category: 'B', timestamp: 2000 },
        { id: 3, value: 'third', category: 'A', timestamp: 3000 }
      ];

      const filters = { category: 'A' };
      const result = selectFromHistory(data, filters);
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any).category).toBe('A');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any).value).toBe('third'); // Most recent matching
    });

    it('should return most recent when no filters match', () => {
      const data = [
        { id: 1, value: 'first', category: 'A' },
        { id: 2, value: 'second', category: 'B' }
      ];

      const filters = { category: 'C' };
      const result = selectFromHistory(data, filters);
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result as any).value).toBe('second'); // Most recent
    });

    it('should throw error for invalid data', () => {
      expect(() => selectFromHistory(null as any)).toThrow('History data must be an array');
      expect(() => selectFromHistory('invalid' as any)).toThrow('History data must be an array');
    });

    it('should return null for empty history', () => {
      const result = selectFromHistory([]);
      expect(result).toBeNull();
    });
  });

  describe('selectFromFunctionOutput', () => {
    it('should return primitive data as-is', () => {
      const data = 'simple string';
      const result = selectFromFunctionOutput(data);
      expect(result).toBe('simple string');
    });

    it('should return object data as-is', () => {
      const data = { result: 'success', value: 42 };
      const result = selectFromFunctionOutput(data);
      expect(result).toEqual(data);
    });

    it('should handle complex objects', () => {
      const data = {
        users: [
          { id: 1, name: 'John' },
          { id: 2, name: 'Jane' }
        ],
        metadata: {
          total: 2,
          page: 1
        }
      };
      
      const result = selectFromFunctionOutput(data);
      expect(result).toEqual(data);
    });
  });

  describe('Confidence Calculations', () => {
    it('should calculate map confidence correctly', () => {
      const item = { name: 'test' };
      
      // No filters
      let confidence = calculateMapConfidence(item);
      expect(confidence).toBe(0.5);
      
      // With filters
      const filters = { category: 'test', status: 'active' };
      confidence = calculateMapConfidence(item, filters);
      expect(confidence).toBe(0.7); // 0.5 + 2 * 0.1
    });

    it('should calculate history confidence correctly', () => {
      const item = { name: 'test' };
      
      // No filters
      let confidence = calculateHistoryConfidence(item);
      expect(confidence).toBe(0.6);
      
      // With filters
      const filters = { category: 'test' };
      confidence = calculateHistoryConfidence(item, filters);
      expect(confidence).toBe(0.75); // 0.6 + 1 * 0.15
    });

    it('should calculate function confidence correctly', () => {
      const item = { name: 'test' };
      
      // No filters
      let confidence = calculateFunctionConfidence(item);
      expect(confidence).toBe(0.7);
      
      // With filters
      const filters = { category: 'test', status: 'active' };
      confidence = calculateFunctionConfidence(item, filters);
      expect(confidence).toBeCloseTo(0.9, 10); // 0.7 + 2 * 0.1
    });

    it('should cap confidence at 1.0', () => {
      const item = { name: 'test' };
      const filters = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9, j: 10 };
      
      const confidence = calculateMapConfidence(item, filters);
      expect(confidence).toBe(1.0);
    });
  });

  describe('generateAlternatives', () => {
    it('should generate alternatives for array data', () => {
      const data = [
        { id: 1, name: 'John' },
        { id: 2, name: 'Jane' },
        { id: 3, name: 'Bob' }
      ];
      const selectedItem = data[0];

      const alternatives = generateAlternatives(data, undefined, selectedItem);
      
      expect(alternatives).toHaveLength(2);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((alternatives[0] as any).item.name).toBe('Jane');
      expect(alternatives[0].confidence).toBeCloseTo(0.4, 10);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((alternatives[1] as any).item.name).toBe('Bob');
      expect(alternatives[1].confidence).toBeCloseTo(0.3, 10);
    });

    it('should generate alternatives for object data', () => {
      const data = {
        user1: { name: 'John' },
        user2: { name: 'Jane' },
        user3: { name: 'Bob' }
      };
      const selectedItem = data.user1;

      const alternatives = generateAlternatives(data, undefined, selectedItem);
      
      expect(alternatives).toHaveLength(2);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((alternatives[0] as any).item.name).toBe('Jane');
      expect(alternatives[0].confidence).toBeCloseTo(0.4, 10);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((alternatives[1] as any).item.name).toBe('Bob');
      expect(alternatives[1].confidence).toBeCloseTo(0.3, 10);
    });

    it('should return empty array when no alternatives available', () => {
      const data = [{ id: 1, name: 'John' }];
      const selectedItem = data[0];

      const alternatives = generateAlternatives(data, undefined, selectedItem);
      expect(alternatives).toHaveLength(0);
    });

    it('should limit alternatives to 2 by default', () => {
      const data = [
        { id: 1, name: 'John' },
        { id: 2, name: 'Jane' },
        { id: 3, name: 'Bob' },
        { id: 4, name: 'Alice' },
        { id: 5, name: 'Charlie' }
      ];
      const selectedItem = data[0];

      const alternatives = generateAlternatives(data, undefined, selectedItem);
      expect(alternatives).toHaveLength(2);
    });
  });

  describe('Tool Handler', () => {
    it('should handle map selection successfully', async () => {
      const input = {
        type: 'map' as const,
        data: {
          user1: { name: 'John', age: 30 },
          user2: { name: 'Jane', age: 25 }
        },
        filters: { age: 25 }
      };

      const result = await selectionTool.handler(input);
      
      expect(result.selectedItem).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.selectedItem as any).name).toBe('Jane');
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.reasoning).toBeDefined();
    });

    it('should handle history selection successfully', async () => {
      const input = {
        type: 'history' as const,
        data: [
          { id: 1, value: 'first', category: 'A' },
          { id: 2, value: 'second', category: 'B' }
        ],
        filters: { category: 'A' }
      };

      const result = await selectionTool.handler(input);
      
      expect(result.selectedItem).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.selectedItem as any).value).toBe('first');
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.reasoning).toBeDefined();
    });

    it('should handle function output selection successfully', async () => {
      const input = {
        type: 'function' as const,
        data: { result: 'success', value: 42 }
      };

      const result = await selectionTool.handler(input);
      
      expect(result.selectedItem).toBeDefined();
      expect(result.selectedItem).toEqual({ result: 'success', value: 42 });
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.reasoning).toBeDefined();
    });

    it('should handle timeout option', async () => {
      const input = {
        type: 'map' as const,
        data: { key: 'value' },
        timeout: 100
      };

      const result = await selectionTool.handler(input);
      expect(result.selectedItem).toBeDefined();
    });

    it('should throw error for unsupported type', async () => {
      const input = {
        type: 'unsupported' as any,
        data: {}
      };

      await expect(selectionTool.handler(input)).rejects.toThrow('Unsupported selection type');
    });
  });

  describe('Integration with AI SDK patterns', () => {
    it('should simulate tool call execution', async () => {
      // Simulate how this tool would be called by an AI SDK
      const toolCall = {
        name: 'selection',
        arguments: {
          type: 'map' as const,
          data: { user1: { name: 'John' }, user2: { name: 'Jane' } },
          filters: { name: 'John' }
        }
      };

      const result = await selectionTool.handler(toolCall.arguments);
      
      expect(result.selectedItem).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.selectedItem as any).name).toBe('John');
    });

    it('should handle complex nested data structures', async () => {
      const input = {
        type: 'map' as const,
        data: {
          complex1: {
            nested: {
              deep: {
                value: 'found',
                metadata: { source: 'test' }
              }
            }
          },
          complex2: {
            nested: {
              deep: {
                value: 'not-found',
                metadata: { source: 'other' }
              }
            }
          }
        },
        filters: { 'nested.deep.metadata.source': 'test' }
      };

      const result = await selectionTool.handler(input);
      expect(result.selectedItem).toBeDefined();
    });
  });
});