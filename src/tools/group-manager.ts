import { z } from 'zod';
import { Group, GroupManagerOptions, GroupManagerResult, FilterCriteria } from '../types/index.ts';

// Group schema
export const GroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  criteria: z.record(z.unknown()).optional(),
  items: z.array(z.unknown()).default([]),
  metadata: z.record(z.unknown()).optional(),
  createdAt: z.number(),
  updatedAt: z.number().optional()
});

export type GroupInternal = z.infer<typeof GroupSchema>;

// Group manager input schema
export const GroupManagerInputSchema = z.object({
  action: z.enum(['create', 'delete', 'add', 'remove', 'classify', 'batch', 'list', 'get', 'update', 'merge', 'split', 'stats']),
  groupId: z.string().optional(),
  groupIds: z.array(z.string()).optional(),
  items: z.array(z.unknown()).optional(),
  item: z.unknown().optional(),
  options: z.object({
    name: z.string().optional(),
    description: z.string().optional(),
    criteria: z.record(z.unknown()).optional(),
    classifyBy: z.string().optional(),
    batchSize: z.number().optional(),
    metadata: z.record(z.unknown()).optional(),
    strategy: z.enum(['equal', 'by-property', 'by-size']).optional(),
    property: z.string().optional(),
    targetSize: z.number().optional()
  }).optional()
});

// Group manager result schema
export const GroupManagerResultSchema = z.object({
  success: z.boolean(),
  action: z.string(),
  groups: z.array(GroupSchema).optional(),
  data: z.unknown().optional(),
  stats: z.object({
    totalGroups: z.number(),
    totalItems: z.number(),
    groupsBySize: z.record(z.number()).optional()
  }).optional(),
  error: z.string().optional()
});

export type GroupManagerInput = z.infer<typeof GroupManagerInputSchema>;
export type GroupManagerResultInternal = z.infer<typeof GroupManagerResultSchema>;

// In-memory group storage
class GroupStorage {
  private groups: Map<string, GroupInternal> = new Map();
  
  add(group: GroupInternal): void {
    this.groups.set(group.id, group);
  }
  
  get(id: string): GroupInternal | undefined {
    return this.groups.get(id);
  }
  
  remove(id: string): boolean {
    return this.groups.delete(id);
  }
  
  getAll(): GroupInternal[] {
    return Array.from(this.groups.values());
  }
  
  getStats(): GroupManagerResultInternal['stats'] {
    const groups = this.getAll();
    const groupsBySize: Record<string, number> = {};
    
    for (const group of groups) {
      const size = group.items.length;
      const key = size <= 5 ? 'small' : size <= 20 ? 'medium' : 'large';
      groupsBySize[key] = (groupsBySize[key] || 0) + 1;
    }
    
    return {
      totalGroups: groups.length,
      totalItems: groups.reduce((sum, g) => sum + g.items.length, 0),
      groupsBySize
    };
  }
  
  clear(): void {
    this.groups.clear();
  }
}

// Global group storage
const groupStorage = new GroupStorage();

// Generate unique ID
function generateId(): string {
  return `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Group manager tool implementation
export const groupManagerTool = {
  name: 'group-manager',
  description: 'Manages groups for organizing and classifying items. Supports creating groups, adding/removing items, batch classification, and group operations.',
  schema: GroupManagerInputSchema,
  handler: async (input: GroupManagerInput): Promise<GroupManagerResultInternal> => {
    const { action, groupId, groupIds, items, item, options = {} } = input;
    
    switch (action) {
      case 'create':
        return handleCreate(options);
      
      case 'delete':
        return handleDelete(groupId);
      
      case 'add':
        return handleAdd(groupId, items || (item ? [item] : []));
      
      case 'remove':
        return handleRemove(groupId, items || (item ? [item] : []));
      
      case 'classify':
        return handleClassify(items || [], options);
      
      case 'batch':
        return handleBatch(items || [], options);
      
      case 'list':
        return handleList(options);
      
      case 'get':
        return handleGet(groupId);
      
      case 'update':
        return handleUpdate(groupId, options);
      
      case 'merge':
        return handleMerge(groupIds || [], options);
      
      case 'split':
        return handleSplit(groupId, options);
      
      case 'stats':
        return handleStats();
      
      default:
        return {
          success: false,
          action,
          error: `Unknown action: ${action}`
        };
    }
  }
};

// Handle create action
function handleCreate(options: GroupManagerInput['options']): GroupManagerResultInternal {
  if (!options?.name) {
    return {
      success: false,
      action: 'create',
      error: 'Group name is required'
    };
  }
  
  const group: GroupInternal = {
    id: generateId(),
    name: options.name,
    description: options.description,
    criteria: options.criteria,
    items: [],
    metadata: options.metadata,
    createdAt: Date.now()
  };
  
  groupStorage.add(group);
  
  return {
    success: true,
    action: 'create',
    groups: [group],
    data: {
      message: `Group '${options.name}' created`,
      groupId: group.id
    }
  };
}

// Handle delete action
function handleDelete(groupId?: string): GroupManagerResultInternal {
  if (!groupId) {
    return {
      success: false,
      action: 'delete',
      error: 'Group ID is required'
    };
  }
  
  const group = groupStorage.get(groupId);
  
  if (!group) {
    return {
      success: false,
      action: 'delete',
      error: `Group not found: ${groupId}`
    };
  }
  
  groupStorage.remove(groupId);
  
  return {
    success: true,
    action: 'delete',
    data: {
      message: `Group '${group.name}' deleted`,
      itemsRemoved: group.items.length
    }
  };
}

// Handle add items action
function handleAdd(groupId?: string, items: unknown[] = []): GroupManagerResultInternal {
  if (!groupId) {
    return {
      success: false,
      action: 'add',
      error: 'Group ID is required'
    };
  }
  
  const group = groupStorage.get(groupId);
  
  if (!group) {
    return {
      success: false,
      action: 'add',
      error: `Group not found: ${groupId}`
    };
  }
  
  group.items.push(...items);
  group.updatedAt = Date.now();
  
  return {
    success: true,
    action: 'add',
    groups: [group],
    data: {
      message: `Added ${items.length} item(s) to group '${group.name}'`,
      totalItems: group.items.length
    }
  };
}

// Handle remove items action
function handleRemove(groupId?: string, items: unknown[] = []): GroupManagerResultInternal {
  if (!groupId) {
    return {
      success: false,
      action: 'remove',
      error: 'Group ID is required'
    };
  }
  
  const group = groupStorage.get(groupId);
  
  if (!group) {
    return {
      success: false,
      action: 'remove',
      error: `Group not found: ${groupId}`
    };
  }
  
  // Simple removal by reference or by matching properties
  const initialLength = group.items.length;
  group.items = group.items.filter(existingItem => 
    !items.some(itemToRemove => {
      // Check if items are exactly equal (by reference or by JSON)
      if (JSON.stringify(existingItem) === JSON.stringify(itemToRemove)) {
        return true;
      }
      
      // Check if both have an 'id' property and they match
      const existingRecord = existingItem as Record<string, unknown>;
      const removeRecord = itemToRemove as Record<string, unknown>;
      
      if (existingRecord.id !== undefined && removeRecord.id !== undefined) {
        const existingId = existingRecord.id;
        const removeId = removeRecord.id;
        return String(existingId) === String(removeId);
      }
      
      return false;
    })
  );
  group.updatedAt = Date.now();
  
  const removedCount = initialLength - group.items.length;
  
  return {
    success: true,
    action: 'remove',
    groups: [group],
    data: {
      message: `Removed ${removedCount} item(s) from group '${group.name}'`,
      totalItems: group.items.length
    }
  };
}

// Handle classify action - classify items into existing groups based on criteria
function handleClassify(items: unknown[], options: GroupManagerInput['options']): GroupManagerResultInternal {
  if (items.length === 0) {
    return {
      success: false,
      action: 'classify',
      error: 'No items to classify'
    };
  }
  
  const classifyBy = options?.classifyBy || 'type';
  const groups = groupStorage.getAll();
  const classificationResults: Record<string, unknown[]> = {};
  const unclassified: unknown[] = [];
  
  for (const item of items) {
    const itemObj = item as Record<string, unknown>;
    const itemValue = itemObj[classifyBy];
    let classified = false;
    
    // Find matching group
    for (const group of groups) {
      if (group.criteria && group.criteria[classifyBy]) {
        const criteriaValue = group.criteria[classifyBy];
        if (Array.isArray(criteriaValue)) {
          if (criteriaValue.includes(itemValue)) {
            group.items.push(item);
            group.updatedAt = Date.now();
            
            if (!classificationResults[group.name]) {
              classificationResults[group.name] = [];
            }
            classificationResults[group.name].push(item);
            classified = true;
            break;
          }
        } else if (criteriaValue === itemValue) {
          group.items.push(item);
          group.updatedAt = Date.now();
          
          if (!classificationResults[group.name]) {
            classificationResults[group.name] = [];
          }
          classificationResults[group.name].push(item);
          classified = true;
          break;
        }
      }
    }
    
    if (!classified) {
      unclassified.push(item);
    }
  }
  
  return {
    success: true,
    action: 'classify',
    groups: groups.filter(g => classificationResults[g.name]),
    data: {
      message: `Classified ${items.length - unclassified.length} items`,
      classificationResults,
      unclassified,
      unclassifiedCount: unclassified.length
    }
  };
}

// Handle batch action - create groups and distribute items
function handleBatch(items: unknown[], options: GroupManagerInput['options']): GroupManagerResultInternal {
  if (items.length === 0) {
    return {
      success: false,
      action: 'batch',
      error: 'No items to batch'
    };
  }
  
  const strategy = options?.strategy || 'equal';
  const batchSize = options?.batchSize || 10;
  const property = options?.property;
  const createdGroups: GroupInternal[] = [];
  
  if (strategy === 'equal') {
    // Distribute items equally across batches
    const batchCount = Math.ceil(items.length / batchSize);
    
    for (let i = 0; i < batchCount; i++) {
      const batchItems = items.slice(i * batchSize, (i + 1) * batchSize);
      const group: GroupInternal = {
        id: generateId(),
        name: `Batch ${i + 1}`,
        description: `Auto-created batch ${i + 1} of ${batchCount}`,
        items: batchItems,
        createdAt: Date.now()
      };
      
      groupStorage.add(group);
      createdGroups.push(group);
    }
  } else if (strategy === 'by-property' && property) {
    // Group items by a property value
    const grouped: Record<string, unknown[]> = {};
    
    for (const item of items) {
      const itemObj = item as Record<string, unknown>;
      const value = String(itemObj[property] || 'unknown');
      if (!grouped[value]) {
        grouped[value] = [];
      }
      grouped[value].push(item);
    }
    
    for (const [value, groupItems] of Object.entries(grouped)) {
      const group: GroupInternal = {
        id: generateId(),
        name: `${property}: ${value}`,
        description: `Items with ${property} = ${value}`,
        criteria: { [property]: value },
        items: groupItems,
        createdAt: Date.now()
      };
      
      groupStorage.add(group);
      createdGroups.push(group);
    }
  } else if (strategy === 'by-size') {
    // Create groups based on target size
    const targetSize = options?.targetSize || batchSize;
    const groupCount = Math.ceil(items.length / targetSize);
    
    for (let i = 0; i < groupCount; i++) {
      const groupItems = items.slice(i * targetSize, (i + 1) * targetSize);
      const group: GroupInternal = {
        id: generateId(),
        name: `Size Group ${i + 1}`,
        description: `Group with target size ${targetSize}`,
        items: groupItems,
        createdAt: Date.now()
      };
      
      groupStorage.add(group);
      createdGroups.push(group);
    }
  }
  
  return {
    success: true,
    action: 'batch',
    groups: createdGroups,
    data: {
      message: `Created ${createdGroups.length} group(s) with ${items.length} items`,
      strategy,
      groupsCreated: createdGroups.length
    }
  };
}

// Handle list action
function handleList(options?: GroupManagerInput['options']): GroupManagerResultInternal {
  let groups = groupStorage.getAll();
  
  // Filter by criteria if provided
  if (options?.criteria) {
    groups = groups.filter(g => {
      if (!g.criteria) return false;
      return Object.entries(options.criteria!).every(([key, value]) => 
        g.criteria![key] === value
      );
    });
  }
  
  return {
    success: true,
    action: 'list',
    groups,
    stats: groupStorage.getStats()
  };
}

// Handle get action
function handleGet(groupId?: string): GroupManagerResultInternal {
  if (!groupId) {
    return {
      success: false,
      action: 'get',
      error: 'Group ID is required'
    };
  }
  
  const group = groupStorage.get(groupId);
  
  if (!group) {
    return {
      success: false,
      action: 'get',
      error: `Group not found: ${groupId}`
    };
  }
  
  return {
    success: true,
    action: 'get',
    groups: [group],
    data: group
  };
}

// Handle update action
function handleUpdate(groupId?: string, options?: GroupManagerInput['options']): GroupManagerResultInternal {
  if (!groupId) {
    return {
      success: false,
      action: 'update',
      error: 'Group ID is required'
    };
  }
  
  const group = groupStorage.get(groupId);
  
  if (!group) {
    return {
      success: false,
      action: 'update',
      error: `Group not found: ${groupId}`
    };
  }
  
  if (options?.name) group.name = options.name;
  if (options?.description !== undefined) group.description = options.description;
  if (options?.criteria) group.criteria = { ...group.criteria, ...options.criteria };
  if (options?.metadata) group.metadata = { ...group.metadata, ...options.metadata };
  group.updatedAt = Date.now();
  
  return {
    success: true,
    action: 'update',
    groups: [group],
    data: {
      message: `Group '${group.name}' updated`
    }
  };
}

// Handle merge action
function handleMerge(groupIds: string[], options?: GroupManagerInput['options']): GroupManagerResultInternal {
  if (groupIds.length < 2) {
    return {
      success: false,
      action: 'merge',
      error: 'At least 2 groups are required for merge'
    };
  }
  
  const groups: GroupInternal[] = [];
  const allItems: unknown[] = [];
  
  for (const id of groupIds) {
    const group = groupStorage.get(id);
    if (!group) {
      return {
        success: false,
        action: 'merge',
        error: `Group not found: ${id}`
      };
    }
    groups.push(group);
    allItems.push(...group.items);
  }
  
  // Create merged group
  const mergedGroup: GroupInternal = {
    id: generateId(),
    name: options?.name || `Merged: ${groups.map(g => g.name).join(' + ')}`,
    description: options?.description || `Merged from ${groups.length} groups`,
    items: allItems,
    createdAt: Date.now()
  };
  
  // Remove old groups and add merged
  for (const group of groups) {
    groupStorage.remove(group.id);
  }
  groupStorage.add(mergedGroup);
  
  return {
    success: true,
    action: 'merge',
    groups: [mergedGroup],
    data: {
      message: `Merged ${groups.length} groups into '${mergedGroup.name}'`,
      totalItems: allItems.length,
      mergedFrom: groups.map(g => g.name)
    }
  };
}

// Handle split action
function handleSplit(groupId?: string, options?: GroupManagerInput['options']): GroupManagerResultInternal {
  if (!groupId) {
    return {
      success: false,
      action: 'split',
      error: 'Group ID is required'
    };
  }
  
  const group = groupStorage.get(groupId);
  
  if (!group) {
    return {
      success: false,
      action: 'split',
      error: `Group not found: ${groupId}`
    };
  }
  
  const batchSize = options?.batchSize || options?.targetSize || Math.ceil(group.items.length / 2);
  const splitGroups: GroupInternal[] = [];
  
  for (let i = 0; i < group.items.length; i += batchSize) {
    const batchItems = group.items.slice(i, i + batchSize);
    const newGroup: GroupInternal = {
      id: generateId(),
      name: `${group.name} (Part ${Math.floor(i / batchSize) + 1})`,
      description: `Split from '${group.name}'`,
      items: batchItems,
      createdAt: Date.now()
    };
    
    groupStorage.add(newGroup);
    splitGroups.push(newGroup);
  }
  
  // Remove original group
  groupStorage.remove(groupId);
  
  return {
    success: true,
    action: 'split',
    groups: splitGroups,
    data: {
      message: `Split '${group.name}' into ${splitGroups.length} groups`,
      originalGroup: group.name,
      splitInto: splitGroups.length
    }
  };
}

// Handle stats action
function handleStats(): GroupManagerResultInternal {
  return {
    success: true,
    action: 'stats',
    stats: groupStorage.getStats()
  };
}

// Export storage for external use
export function getGroupStorage(): GroupStorage {
  return groupStorage;
}

// Export for testing
export { GroupStorage };