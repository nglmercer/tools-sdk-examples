import { z } from 'zod';
import { Tool, VariableRecord } from '../types/index';

// AI Orchestrator - Self-management and workflow orchestration for AI

// Workflow step schema
export const WorkflowStepSchema = z.object({
  id: z.string(),
  toolName: z.string(),
  parameters: z.record(z.unknown()),
  condition: z.string().optional(), // JavaScript expression to evaluate
  onSuccess: z.string().optional(), // Next step on success
  onError: z.enum(['continue', 'stop', 'retry']).optional(),
  retries: z.number().optional().default(0),
  timeout: z.number().optional(),
  metadata: z.record(z.unknown()).optional()
});

export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

// Workflow schema
export const WorkflowSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  steps: z.array(WorkflowStepSchema),
  variables: z.record(z.unknown()).optional(),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'paused']).default('pending'),
  currentStep: z.number().default(0),
  results: z.array(z.unknown()).default([]),
  createdAt: z.number(),
  startedAt: z.number().optional(),
  completedAt: z.number().optional(),
  metadata: z.record(z.unknown()).optional()
});

export type Workflow = z.infer<typeof WorkflowSchema>;

// AI Orchestrator input schema
export const AIOrchestratorInputSchema = z.object({
  action: z.enum([
    'create-workflow',
    'execute-workflow',
    'pause-workflow',
    'resume-workflow',
    'cancel-workflow',
    'get-workflow',
    'list-workflows',
    'plan-workflow',
    'chain-tools',
    'batch-execute',
    'conditional-execute',
    'self-call',
    'get-status',
    'set-variable',
    'get-variables'
  ]),
  workflowId: z.string().optional(),
  workflow: z.object({
    name: z.string(),
    description: z.string().optional(),
    steps: z.array(WorkflowStepSchema),
    variables: z.record(z.unknown()).optional()
  }).optional(),
  steps: z.array(WorkflowStepSchema).optional(),
  toolCalls: z.array(z.object({
    toolName: z.string(),
    parameters: z.record(z.unknown())
  })).optional(),
  options: z.object({
    parallel: z.boolean().optional(),
    stopOnError: z.boolean().optional(),
    timeout: z.number().optional(),
    variables: z.record(z.unknown()).optional(),
    condition: z.string().optional(),
    metadata: z.record(z.unknown()).optional()
  }).optional(),
  variables: z.record(z.unknown()).optional(),
  variableName: z.string().optional(),
  variableValue: z.unknown().optional()
});

// AI Orchestrator result schema
export const AIOrchestratorResultSchema = z.object({
  success: z.boolean(),
  action: z.string(),
  workflow: WorkflowSchema.optional(),
  workflows: z.array(WorkflowSchema).optional(),
  results: z.array(z.unknown()).optional(),
  result: z.unknown().optional(),
  variables: z.record(z.unknown()).optional(),
  status: z.unknown().optional(),
  error: z.string().optional(),
  metadata: z.record(z.unknown()).optional()
});

export type AIOrchestratorInput = z.infer<typeof AIOrchestratorInputSchema>;
export type AIOrchestratorResult = z.infer<typeof AIOrchestratorResultSchema>;

// In-memory workflow storage
class WorkflowStorage {
  private workflows: Map<string, Workflow> = new Map();
  private variables: Map<string, unknown> = new Map();
  
  add(workflow: Workflow): void {
    this.workflows.set(workflow.id, workflow);
  }
  
  get(id: string): Workflow | undefined {
    return this.workflows.get(id);
  }
  
  remove(id: string): boolean {
    return this.workflows.delete(id);
  }
  
  getAll(): Workflow[] {
    return Array.from(this.workflows.values());
  }
  
  getByStatus(status: Workflow['status']): Workflow[] {
    return this.getAll().filter(w => w.status === status);
  }
  
  setVariable(name: string, value: unknown): void {
    this.variables.set(name, value);
  }
  
  getVariable(name: string): unknown {
    return this.variables.get(name);
  }
  
  getVariables(): Record<string, unknown> {
    return Object.fromEntries(this.variables);
  }
  
  clearVariables(): void {
    this.variables.clear();
  }
  
  clear(): void {
    this.workflows.clear();
    this.variables.clear();
  }
}

// Global workflow storage
const workflowStorage = new WorkflowStorage();

// Tool registry for self-calling
interface ToolRegistry {
  [key: string]: Tool;
}

// Global tool registry (will be set by the dispatcher)
let globalToolRegistry: ToolRegistry = {};

export function setGlobalToolRegistry(registry: ToolRegistry): void {
  globalToolRegistry = registry;
}

export function getGlobalToolRegistry(): ToolRegistry {
  return globalToolRegistry;
}

// Generate unique ID
function generateId(): string {
  return `wf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Evaluate a simple condition expression
function evaluateCondition(condition: string, context: Record<string, unknown>): boolean {
  try {
    // Simple expression evaluation with safety
    const sanitized = condition.replace(/[^a-zA-Z0-9_\s.<>=!&|()'"]/g, '');
    const fn = new Function('context', `with(context) { return ${sanitized}; }`);
    return fn(context);
  } catch {
    return false;
  }
}

// Execute a single tool call
async function executeToolCall(
  toolName: string, 
  parameters: Record<string, unknown>,
  timeout: number = 30000
): Promise<{ success: boolean; result?: unknown; error?: string }> {
  const tool = globalToolRegistry[toolName];
  
  if (!tool) {
    return { success: false, error: `Tool not found: ${toolName}` };
  }
  
  try {
    const result = await Promise.race([
      tool.handler(parameters),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error(`Timeout after ${timeout}ms`)), timeout)
      )
    ]);
    
    return { success: true, result };
  } catch (error) {
    return { 
      success: false, 
      error: error instanceof Error ? error.message : String(error) 
    };
  }
}

// AI Orchestrator tool implementation
export const aiOrchestratorTool = {
  name: 'ai-orchestrator',
  description: 'Self-management tool for AI to create workflows, chain tool calls, manage variables, and orchestrate complex operations.',
  schema: AIOrchestratorInputSchema,
  handler: async (input: AIOrchestratorInput): Promise<AIOrchestratorResult> => {
    const { action, workflowId, workflow, steps, toolCalls, options = {}, variables, variableName, variableValue } = input;
    
    switch (action) {
      case 'create-workflow':
        return handleCreateWorkflow(workflow!);
      
      case 'execute-workflow':
        return handleExecuteWorkflow(workflowId!, options);
      
      case 'pause-workflow':
        return handlePauseWorkflow(workflowId!);
      
      case 'resume-workflow':
        return handleResumeWorkflow(workflowId!, options);
      
      case 'cancel-workflow':
        return handleCancelWorkflow(workflowId!);
      
      case 'get-workflow':
        return handleGetWorkflow(workflowId!);
      
      case 'list-workflows':
        return handleListWorkflows();
      
      case 'plan-workflow':
        return handlePlanWorkflow(steps || [], options);
      
      case 'chain-tools':
        return handleChainTools(toolCalls || [], options);
      
      case 'batch-execute':
        return handleBatchExecute(toolCalls || [], options);
      
      case 'conditional-execute':
        return handleConditionalExecute(toolCalls || [], options);
      
      case 'self-call':
        return handleSelfCall(toolCalls?.[0]!, options);
      
      case 'get-status':
        return handleGetStatus();
      
      case 'set-variable':
        return handleSetVariable(variableName!, variableValue!);
      
      case 'get-variables':
        return handleGetVariables();
      
      default:
        return {
          success: false,
          action,
          error: `Unknown action: ${action}`
        };
    }
  }
};

// Handle create workflow
function handleCreateWorkflow(workflow: AIOrchestratorInput['workflow']): AIOrchestratorResult {
  if (!workflow) {
    return { success: false, action: 'create-workflow', error: 'Workflow definition is required' };
  }
  
  const newWorkflow: Workflow = {
    id: generateId(),
    name: workflow.name,
    description: workflow.description,
    steps: workflow.steps,
    variables: workflow.variables || {},
    status: 'pending',
    currentStep: 0,
    results: [],
    createdAt: Date.now(),
    metadata: {}
  };
  
  workflowStorage.add(newWorkflow);
  
  return {
    success: true,
    action: 'create-workflow',
    workflow: newWorkflow,
    result: { workflowId: newWorkflow.id, message: `Workflow '${newWorkflow.name}' created` }
  };
}

// Handle execute workflow
async function handleExecuteWorkflow(workflowId: string, options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  const workflow = workflowStorage.get(workflowId);
  
  if (!workflow) {
    return { success: false, action: 'execute-workflow', error: `Workflow not found: ${workflowId}` };
  }
  
  workflow.status = 'running';
  workflow.startedAt = workflow.startedAt || Date.now();
  
  const context: { variables: Record<string, unknown>; results: unknown[] } = {
    variables: { ...workflow.variables, ...options?.variables },
    results: workflow.results
  };
  
  for (let i = workflow.currentStep; i < workflow.steps.length; i++) {
    const step = workflow.steps[i];
    workflow.currentStep = i;
    
    // Check condition
    if (step.condition && !evaluateCondition(step.condition, context)) {
      workflow.results.push({ stepId: step.id, skipped: true, reason: 'Condition not met' });
      continue;
    }
    
    // Replace variables in parameters
    const resolvedParams = resolveVariables(step.parameters, context.variables);
    
    // Execute step
    const result = await executeToolCall(step.toolName, resolvedParams, step.timeout || options?.timeout || 30000);
    
    if (!result.success) {
      if (step.onError === 'retry' && step.retries > 0) {
        // Retry logic
        for (let r = 0; r < step.retries; r++) {
          const retryResult = await executeToolCall(step.toolName, resolvedParams, step.timeout || options?.timeout || 30000);
          if (retryResult.success) {
            result.result = retryResult.result;
            result.success = true;
            break;
          }
        }
      }
      
      if (!result.success && step.onError !== 'continue') {
        workflow.status = 'failed';
        workflow.completedAt = Date.now();
        workflow.results.push({ stepId: step.id, error: result.error });
        return {
          success: false,
          action: 'execute-workflow',
          workflow,
          error: `Workflow failed at step ${step.id}: ${result.error}`
        };
      }
    }
    
    workflow.results.push({ stepId: step.id, result: result.result, success: result.success });
    context.results = workflow.results;
    
    // Update context with result
    if (result.result && step.metadata?.outputVariable) {
      context.variables[step.metadata.outputVariable as string] = result.result;
    }
  }
  
  workflow.status = 'completed';
  workflow.completedAt = Date.now();
  
  return {
    success: true,
    action: 'execute-workflow',
    workflow,
    results: workflow.results,
    result: { message: `Workflow '${workflow.name}' completed successfully` }
  };
}

// Handle pause workflow
function handlePauseWorkflow(workflowId: string): AIOrchestratorResult {
  const workflow = workflowStorage.get(workflowId);
  
  if (!workflow) {
    return { success: false, action: 'pause-workflow', error: `Workflow not found: ${workflowId}` };
  }
  
  if (workflow.status !== 'running') {
    return { success: false, action: 'pause-workflow', error: 'Can only pause running workflows' };
  }
  
  workflow.status = 'paused';
  
  return {
    success: true,
    action: 'pause-workflow',
    workflow,
    result: { message: `Workflow '${workflow.name}' paused at step ${workflow.currentStep}` }
  };
}

// Handle resume workflow
async function handleResumeWorkflow(workflowId: string, options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  const workflow = workflowStorage.get(workflowId);
  
  if (!workflow) {
    return { success: false, action: 'resume-workflow', error: `Workflow not found: ${workflowId}` };
  }
  
  if (workflow.status !== 'paused') {
    return { success: false, action: 'resume-workflow', error: 'Can only resume paused workflows' };
  }
  
  return handleExecuteWorkflow(workflowId, options);
}

// Handle cancel workflow
function handleCancelWorkflow(workflowId: string): AIOrchestratorResult {
  const workflow = workflowStorage.get(workflowId);
  
  if (!workflow) {
    return { success: false, action: 'cancel-workflow', error: `Workflow not found: ${workflowId}` };
  }
  
  workflow.status = 'failed';
  workflow.completedAt = Date.now();
  
  return {
    success: true,
    action: 'cancel-workflow',
    workflow,
    result: { message: `Workflow '${workflow.name}' cancelled` }
  };
}

// Handle get workflow
function handleGetWorkflow(workflowId: string): AIOrchestratorResult {
  const workflow = workflowStorage.get(workflowId);
  
  if (!workflow) {
    return { success: false, action: 'get-workflow', error: `Workflow not found: ${workflowId}` };
  }
  
  return {
    success: true,
    action: 'get-workflow',
    workflow
  };
}

// Handle list workflows
function handleListWorkflows(): AIOrchestratorResult {
  const workflows = workflowStorage.getAll();
  
  return {
    success: true,
    action: 'list-workflows',
    workflows,
    result: { count: workflows.length }
  };
}

// Handle plan workflow (create and execute in one step)
async function handlePlanWorkflow(steps: WorkflowStep[], options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  const workflow: AIOrchestratorInput['workflow'] = {
    name: `Ad-hoc Workflow ${Date.now()}`,
    description: 'Auto-created workflow',
    steps,
    variables: options?.variables
  };
  
  const createResult = handleCreateWorkflow(workflow);
  
  if (!createResult.success) {
    return createResult;
  }
  
  return handleExecuteWorkflow(createResult.workflow!.id, options);
}

// Handle chain tools (sequential execution with result passing)
async function handleChainTools(toolCalls: AIOrchestratorInput['toolCalls'], options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  if (!toolCalls || toolCalls.length === 0) {
    return { success: false, action: 'chain-tools', error: 'No tool calls provided' };
  }
  
  const results: { toolName: string; success: boolean; result?: unknown; error?: string }[] = [];
  let lastResult: unknown = null;
  
  for (const call of toolCalls) {
    // Pass previous result to next call if parameters contain $previousResult
    const params = { ...call.parameters };
    if (params.$previousResult !== undefined) {
      params.$previousResult = lastResult;
    }
    
    const result = await executeToolCall(call.toolName, params, options?.timeout || 30000);
    
    if (!result.success && options?.stopOnError !== false) {
      return {
        success: false,
        action: 'chain-tools',
        results,
        error: `Chain failed at tool '${call.toolName}': ${result.error}`
      };
    }
    
    results.push({ toolName: call.toolName, ...result });
    lastResult = result.result;
  }
  
  return {
    success: true,
    action: 'chain-tools',
    results,
    result: lastResult
  };
}

// Handle batch execute (parallel execution)
async function handleBatchExecute(toolCalls: AIOrchestratorInput['toolCalls'], options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  if (!toolCalls || toolCalls.length === 0) {
    return { success: false, action: 'batch-execute', error: 'No tool calls provided' };
  }
  
  const parallel = options?.parallel !== false;
  
  if (parallel) {
    // Execute all in parallel
    const promises = toolCalls.map(call => 
      executeToolCall(call.toolName, call.parameters, options?.timeout || 30000)
    );
    
    const results = await Promise.all(promises);
    
    return {
      success: true,
      action: 'batch-execute',
      results: results.map((r, i) => ({ toolName: toolCalls[i].toolName, ...r })),
      result: { message: `Executed ${toolCalls.length} tool calls in parallel` }
    };
  } else {
    // Execute sequentially
    const results: { toolName: string; success: boolean; result?: unknown; error?: string }[] = [];
    
    for (const call of toolCalls) {
      const result = await executeToolCall(call.toolName, call.parameters, options?.timeout || 30000);
      results.push({ toolName: call.toolName, ...result });
    }
    
    return {
      success: true,
      action: 'batch-execute',
      results,
      result: { message: `Executed ${toolCalls.length} tool calls sequentially` }
    };
  }
}

// Handle conditional execute
async function handleConditionalExecute(toolCalls: AIOrchestratorInput['toolCalls'], options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  if (!toolCalls || toolCalls.length === 0) {
    return { success: false, action: 'conditional-execute', error: 'No tool calls provided' };
  }
  
  const condition = options?.condition;
  const variables = options?.variables || {};
  
  if (condition && !evaluateCondition(condition, { variables })) {
    return {
      success: true,
      action: 'conditional-execute',
      result: { message: 'Condition not met, no tools executed', executed: false }
    };
  }
  
  const results: { toolName: string; success: boolean; result?: unknown; error?: string }[] = [];
  
  for (const call of toolCalls) {
    const result = await executeToolCall(call.toolName, call.parameters, options?.timeout || 30000);
    results.push({ toolName: call.toolName, ...result });
    
    if (!result.success && options?.stopOnError !== false) {
      break;
    }
  }
  
  return {
    success: true,
    action: 'conditional-execute',
    results,
    result: { message: `Executed ${results.length} tool calls`, executed: true }
  };
}

// Handle self call (single tool call with enhanced features)
async function handleSelfCall(toolCall: { toolName: string; parameters: Record<string, unknown> }, options: AIOrchestratorInput['options']): Promise<AIOrchestratorResult> {
  if (!toolCall) {
    return { success: false, action: 'self-call', error: 'Tool call is required' };
  }
  
  const result = await executeToolCall(toolCall.toolName, toolCall.parameters, options?.timeout || 30000);
  
  return {
    success: result.success,
    action: 'self-call',
    result: result.result,
    error: result.error
  };
}

// Handle get status
function handleGetStatus(): AIOrchestratorResult {
  const workflows = workflowStorage.getAll();
  const stats = {
    total: workflows.length,
    pending: workflows.filter(w => w.status === 'pending').length,
    running: workflows.filter(w => w.status === 'running').length,
    paused: workflows.filter(w => w.status === 'paused').length,
    completed: workflows.filter(w => w.status === 'completed').length,
    failed: workflows.filter(w => w.status === 'failed').length
  };
  
  return {
    success: true,
    action: 'get-status',
    status: stats,
    variables: workflowStorage.getVariables()
  };
}

// Handle set variable
function handleSetVariable(name: string, value: unknown): AIOrchestratorResult {
  if (!name) {
    return { success: false, action: 'set-variable', error: 'Variable name is required' };
  }
  
  workflowStorage.setVariable(name, value);
  
  return {
    success: true,
    action: 'set-variable',
    result: { message: `Variable '${name}' set`, name, value }
  };
}

// Handle get variables
function handleGetVariables(): AIOrchestratorResult {
  return {
    success: true,
    action: 'get-variables',
    variables: workflowStorage.getVariables()
  };
}

// Helper function to resolve variables in parameters
function resolveVariables(params: Record<string, unknown>, variables: Record<string, unknown>): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};
  
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value.startsWith('$')) {
      const varName = value.slice(1);
      resolved[key] = variables[varName];
    } else if (typeof value === 'object' && value !== null) {
      resolved[key] = resolveVariables(value as Record<string, unknown>, variables);
    } else {
      resolved[key] = value;
    }
  }
  
  return resolved;
}

// Export storage for external use
export function getWorkflowStorage(): WorkflowStorage {
  return workflowStorage;
}

// Export for testing
export { WorkflowStorage };
