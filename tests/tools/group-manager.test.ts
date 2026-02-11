import { describe, it, expect, beforeEach } from 'vitest';
import { groupManagerTool, getGroupStorage } from '../../src/tools/group-manager.ts';

describe('Group Manager Tool', () => {
  beforeEach(() => {
    // Clear groups before each test
    getGroupStorage().clear();
  });

  describe('Create Action', () => {
    it('should create a group', async () => {
      const result = await groupManagerTool.handler({
        action: 'create',
        options: {
          name: 'Test Group',
          description: 'A test group'
        }
      });

      expect(result.success).toBe(true);
      expect(result.groups).toHaveLength(1);
      expect(result.groups![0].name).toBe('Test Group');
      expect(result.groups![0].description).toBe('A test group');
    });

    it('should create group with criteria', async () => {
      const result = await groupManagerTool.handler({
        action: 'create',
        options: {
          name: 'Priority Items',
          criteria: { priority: 'high' }
        }
      });

      expect(result.success).toBe(true);
      expect(result.groups![0].criteria).toEqual({ priority: 'high' });
    });

    it('should require group name', async () => {
      const result = await groupManagerTool.handler({
        action: 'create',
        options: {}
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('name is required');
    });
  });

  describe('Delete Action', () => {
    it('should delete a group', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'To Delete' }
      });

      const result = await groupManagerTool.handler({
        action: 'delete',
        groupId: createResult.groups![0].id
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.data as any).message).toContain('deleted');
    });

    it('should return error for non-existent group', async () => {
      const result = await groupManagerTool.handler({
        action: 'delete',
        groupId: 'non-existent'
      });

      expect(result.success).toBe(false);
    });
  });

  describe('Add Action', () => {
    it('should add items to group', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Test Group' }
      });

      const result = await groupManagerTool.handler({
        action: 'add',
        groupId: createResult.groups![0].id,
        items: [{ id: 1 }, { id: 2 }]
      });

      expect(result.success).toBe(true);
      expect(result.groups![0].items).toHaveLength(2);
    });

    it('should add single item', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Test Group' }
      });

      const result = await groupManagerTool.handler({
        action: 'add',
        groupId: createResult.groups![0].id,
        item: { id: 1 }
      });

      expect(result.success).toBe(true);
      expect(result.groups![0].items).toHaveLength(1);
    });
  });

  describe('Remove Action', () => {
    it('should remove items from group', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Test Group' }
      });

      await groupManagerTool.handler({
        action: 'add',
        groupId: createResult.groups![0].id,
        items: [{ id: 1 }, { id: 2 }, { id: 3 }]
      });

      const result = await groupManagerTool.handler({
        action: 'remove',
        groupId: createResult.groups![0].id,
        items: [{ id: 2 }]
      });

      expect(result.success).toBe(true);
      expect(result.groups![0].items).toHaveLength(2);
    });
  });

  describe('Classify Action', () => {
    it('should classify items into groups by criteria', async () => {
      // Create groups with criteria
      await groupManagerTool.handler({
        action: 'create',
        options: {
          name: 'High Priority',
          criteria: { priority: 'high' }
        }
      });
      await groupManagerTool.handler({
        action: 'create',
        options: {
          name: 'Low Priority',
          criteria: { priority: 'low' }
        }
      });

      const result = await groupManagerTool.handler({
        action: 'classify',
        items: [
          { id: 1, priority: 'high' },
          { id: 2, priority: 'low' },
          { id: 3, priority: 'high' },
          { id: 4, priority: 'medium' }
        ],
        options: { classifyBy: 'priority' }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.data as any).unclassified).toHaveLength(1); // medium priority
    });
  });

  describe('Batch Action', () => {
    it('should create batches with equal distribution', async () => {
      const items = Array.from({ length: 25 }, (_, i) => ({ id: i + 1 }));
      
      const result = await groupManagerTool.handler({
        action: 'batch',
        items,
        options: {
          strategy: 'equal',
          batchSize: 10
        }
      });

      expect(result.success).toBe(true);
      expect(result.groups).toHaveLength(3); // 10 + 10 + 5
    });

    it('should create batches by property', async () => {
      const items = [
        { type: 'A', value: 1 },
        { type: 'B', value: 2 },
        { type: 'A', value: 3 },
        { type: 'B', value: 4 }
      ];
      
      const result = await groupManagerTool.handler({
        action: 'batch',
        items,
        options: {
          strategy: 'by-property',
          property: 'type'
        }
      });

      expect(result.success).toBe(true);
      expect(result.groups).toHaveLength(2); // Type A and Type B
    });
  });

  describe('List Action', () => {
    it('should list all groups', async () => {
      await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Group 1' }
      });
      await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Group 2' }
      });

      const result = await groupManagerTool.handler({
        action: 'list'
      });

      expect(result.success).toBe(true);
      expect(result.groups).toHaveLength(2);
    });

    it('should filter groups by criteria', async () => {
      await groupManagerTool.handler({
        action: 'create',
        options: {
          name: 'Group A',
          criteria: { category: 'A' }
        }
      });
      await groupManagerTool.handler({
        action: 'create',
        options: {
          name: 'Group B',
          criteria: { category: 'B' }
        }
      });

      const result = await groupManagerTool.handler({
        action: 'list',
        options: { criteria: { category: 'A' } }
      });

      expect(result.success).toBe(true);
      expect(result.groups).toHaveLength(1);
      expect(result.groups![0].name).toBe('Group A');
    });
  });

  describe('Get Action', () => {
    it('should get a specific group', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Test Group' }
      });

      const result = await groupManagerTool.handler({
        action: 'get',
        groupId: createResult.groups![0].id
      });

      expect(result.success).toBe(true);
      expect(result.groups).toHaveLength(1);
    });
  });

  describe('Update Action', () => {
    it('should update group properties', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Original Name' }
      });

      const result = await groupManagerTool.handler({
        action: 'update',
        groupId: createResult.groups![0].id,
        options: {
          name: 'Updated Name',
          description: 'New description'
        }
      });

      expect(result.success).toBe(true);
      expect(result.groups![0].name).toBe('Updated Name');
      expect(result.groups![0].description).toBe('New description');
    });
  });

  describe('Merge Action', () => {
    it('should merge multiple groups', async () => {
      const group1 = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Group 1' }
      });
      await groupManagerTool.handler({
        action: 'add',
        groupId: group1.groups![0].id,
        items: [{ id: 1 }, { id: 2 }]
      });

      const group2 = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Group 2' }
      });
      await groupManagerTool.handler({
        action: 'add',
        groupId: group2.groups![0].id,
        items: [{ id: 3 }, { id: 4 }]
      });

      const result = await groupManagerTool.handler({
        action: 'merge',
        groupIds: [group1.groups![0].id, group2.groups![0].id],
        options: { name: 'Merged Group' }
      });

      expect(result.success).toBe(true);
      expect(result.groups![0].name).toBe('Merged Group');
      expect(result.groups![0].items).toHaveLength(4);
    });

    it('should require at least 2 groups', async () => {
      const result = await groupManagerTool.handler({
        action: 'merge',
        groupIds: ['only-one']
      });

      expect(result.success).toBe(false);
    });
  });

  describe('Split Action', () => {
    it('should split a group into multiple groups', async () => {
      const createResult = await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Large Group' }
      });
      
      await groupManagerTool.handler({
        action: 'add',
        groupId: createResult.groups![0].id,
        items: Array.from({ length: 10 }, (_, i) => ({ id: i + 1 }))
      });

      const result = await groupManagerTool.handler({
        action: 'split',
        groupId: createResult.groups![0].id,
        options: { batchSize: 3 }
      });

      expect(result.success).toBe(true);
      expect(result.groups!.length).toBeGreaterThan(1);
    });
  });

  describe('Stats Action', () => {
    it('should return group statistics', async () => {
      await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Group 1' }
      });
      await groupManagerTool.handler({
        action: 'create',
        options: { name: 'Group 2' }
      });

      const result = await groupManagerTool.handler({
        action: 'stats'
      });

      expect(result.success).toBe(true);
      expect(result.stats).toBeDefined();
      expect(result.stats!.totalGroups).toBe(2);
    });
  });
});
