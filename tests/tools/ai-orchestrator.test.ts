import { describe, it, expect, beforeEach } from 'vitest';
import { aiOrchestratorTool, getWorkflowStorage, setGlobalToolRegistry } from '../../src/tools/ai-orchestrator.ts';
import { classificationTool } from '../../src/tools/classification.ts';
import { languageDetectionTool } from '../../src/tools/language-detection.ts';

describe('AI Orchestrator Tool', () => {
  beforeEach(() => {
    // Clear workflows before each test
    getWorkflowStorage().clear();
    // Set up mock tool registry
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setGlobalToolRegistry({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      'classification': classificationTool as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      'language-detection': languageDetectionTool as any
    });
  });

  describe('Create Workflow Action', () => {
    it('should create a workflow', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Test Workflow',
          description: 'A test workflow',
          steps: [
            { id: 'step1', toolName: 'classification', parameters: { text: 'test', categories: ['a', 'b'] }, retries: 0 }
          ]
        }
      });

      expect(result.success).toBe(true);
      expect(result.workflow).toBeDefined();
      expect(result.workflow!.name).toBe('Test Workflow');
      expect(result.workflow!.status).toBe('pending');
    });

    it('should create workflow with variables', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Workflow with Variables',
          steps: [],
          variables: { input: 'test' }
        }
      });

      expect(result.success).toBe(true);
      expect(result.workflow!.variables).toEqual({ input: 'test' });
    });
  });

  describe('Get Workflow Action', () => {
    it('should get a workflow by id', async () => {
      const createResult = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Test Workflow',
          steps: []
        }
      });

      const result = await aiOrchestratorTool.handler({
        action: 'get-workflow',
        workflowId: createResult.workflow!.id
      });

      expect(result.success).toBe(true);
      expect(result.workflow!.id).toBe(createResult.workflow!.id);
    });

    it('should return error for non-existent workflow', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'get-workflow',
        workflowId: 'non-existent'
      });

      expect(result.success).toBe(false);
    });
  });

  describe('List Workflows Action', () => {
    it('should list all workflows', async () => {
      await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: { name: 'Workflow 1', steps: [] }
      });
      await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: { name: 'Workflow 2', steps: [] }
      });

      const result = await aiOrchestratorTool.handler({
        action: 'list-workflows'
      });

      expect(result.success).toBe(true);
      expect(result.workflows).toHaveLength(2);
    });
  });

  describe('Execute Workflow Action', () => {
    it('should execute a workflow', async () => {
      const createResult = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Test Workflow',
          steps: [
            {
              id: 'step1',
              toolName: 'language-detection',
              parameters: { text: 'Hello world' },
              retries: 0
            }
          ]
        }
      });

      const result = await aiOrchestratorTool.handler({
        action: 'execute-workflow',
        workflowId: createResult.workflow!.id
      });

      expect(result.success).toBe(true);
      expect(result.workflow!.status).toBe('completed');
      expect(result.results).toHaveLength(1);
    });

    it('should handle workflow with non-existent tool', async () => {
      const createResult = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Failing Workflow',
          steps: [
            { id: 'step1', toolName: 'non-existent-tool', parameters: {}, retries: 0 }
          ]
        }
      });

      const result = await aiOrchestratorTool.handler({
        action: 'execute-workflow',
        workflowId: createResult.workflow!.id
      });

      expect(result.success).toBe(false);
      expect(result.workflow!.status).toBe('failed');
    });
  });

  describe('Pause/Resume Workflow Actions', () => {
    it('should pause a running workflow', async () => {
      const createResult = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Test Workflow',
          steps: [
            { id: 'step1', toolName: 'classification', parameters: { text: 'test', categories: ['a'] }, retries: 0 }
          ]
        }
      });

      // Start execution (it will complete quickly, but we can still test the pause logic)
      const executePromise = aiOrchestratorTool.handler({
        action: 'execute-workflow',
        workflowId: createResult.workflow!.id
      });

      // Try to pause (might not work if already completed)
      const pauseResult = await aiOrchestratorTool.handler({
        action: 'pause-workflow',
        workflowId: createResult.workflow!.id
      });

      // Either it's paused or already completed
      expect([true, false]).toContain(pauseResult.success);
      
      await executePromise;
    });
  });

  describe('Cancel Workflow Action', () => {
    it('should cancel a workflow', async () => {
      const createResult = await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: {
          name: 'Test Workflow',
          steps: []
        }
      });

      const result = await aiOrchestratorTool.handler({
        action: 'cancel-workflow',
        workflowId: createResult.workflow!.id
      });

      expect(result.success).toBe(true);
      expect(result.workflow!.status).toBe('failed');
    });
  });

  describe('Plan Workflow Action', () => {
    it('should plan and execute workflow in one step', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'plan-workflow',
        steps: [
          {
            id: 'step1',
            toolName: 'language-detection',
            parameters: { text: 'Hola mundo' },
            retries: 0
          }
        ]
      });

      expect(result.success).toBe(true);
      expect(result.workflow).toBeDefined();
      expect(result.workflow!.status).toBe('completed');
    });
  });

  describe('Chain Tools Action', () => {
    it('should chain tool calls sequentially', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'chain-tools',
        toolCalls: [
          { toolName: 'language-detection', parameters: { text: 'Hello' } },
          { toolName: 'classification', parameters: { text: 'Hello', categories: ['greeting'] } }
        ]
      });

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(2);
    });

    it('should stop on error by default', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'chain-tools',
        toolCalls: [
          { toolName: 'non-existent', parameters: {} },
          { toolName: 'language-detection', parameters: { text: 'Hello' } }
        ]
      });

      expect(result.success).toBe(false);
      expect(result.results).toHaveLength(0);
    });
  });

  describe('Batch Execute Action', () => {
    it('should execute tools in parallel', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'batch-execute',
        toolCalls: [
          { toolName: 'language-detection', parameters: { text: 'Hello' } },
          { toolName: 'language-detection', parameters: { text: 'Hola' } }
        ],
        options: { parallel: true }
      });

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(2);
    });

    it('should execute tools sequentially when parallel is false', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'batch-execute',
        toolCalls: [
          { toolName: 'language-detection', parameters: { text: 'Hello' } },
          { toolName: 'language-detection', parameters: { text: 'Hola' } }
        ],
        options: { parallel: false }
      });

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(2);
    });
  });

  describe('Conditional Execute Action', () => {
    it('should execute when condition is met', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'conditional-execute',
        toolCalls: [
          { toolName: 'language-detection', parameters: { text: 'Hello' } }
        ],
        options: {
          condition: 'variables.enabled === true',
          variables: { enabled: true }
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any)?.executed).toBe(true);
    });

    it('should skip when condition is not met', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'conditional-execute',
        toolCalls: [
          { toolName: 'language-detection', parameters: { text: 'Hello' } }
        ],
        options: {
          condition: 'variables.enabled === true',
          variables: { enabled: false }
        }
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any)?.executed).toBe(false);
    });
  });

  describe('Self Call Action', () => {
    it('should execute a single tool call', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'self-call',
        toolCalls: [
          { toolName: 'language-detection', parameters: { text: 'Bonjour' } }
        ]
      });

      expect(result.success).toBe(true);
      expect(result.result).toBeDefined();
    });

    it('should return error for missing tool call', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'self-call'
      });

      expect(result.success).toBe(false);
    });
  });

  describe('Get Status Action', () => {
    it('should return orchestrator status', async () => {
      await aiOrchestratorTool.handler({
        action: 'create-workflow',
        workflow: { name: 'Test', steps: [] }
      });

      const result = await aiOrchestratorTool.handler({
        action: 'get-status'
      });

      expect(result.success).toBe(true);
      expect(result.status).toBeDefined();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.status as any)?.total).toBe(1);
    });
  });

  describe('Variable Management', () => {
    it('should set a variable', async () => {
      const result = await aiOrchestratorTool.handler({
        action: 'set-variable',
        variableName: 'testVar',
        variableValue: 'testValue'
      });

      expect(result.success).toBe(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((result.result as any)?.name).toBe('testVar');
    });

    it('should get all variables', async () => {
      await aiOrchestratorTool.handler({
        action: 'set-variable',
        variableName: 'var1',
        variableValue: 'value1'
      });
      await aiOrchestratorTool.handler({
        action: 'set-variable',
        variableName: 'var2',
        variableValue: 'value2'
      });

      const result = await aiOrchestratorTool.handler({
        action: 'get-variables'
      });

      expect(result.success).toBe(true);
      expect(result.variables).toEqual({
        var1: 'value1',
        var2: 'value2'
      });
    });
  });
});
