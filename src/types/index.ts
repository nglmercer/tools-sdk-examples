import { z } from 'zod';

// ============== ENUMS ==============

export const QueueItemStatus = z.enum(['pending', 'processing', 'completed', 'failed', 'cancelled']);
export type QueueItemStatusType = z.infer<typeof QueueItemStatus>;

// ============== SCHEMAS ZOD BASE ==============

export const ToolSchema = z.object({
  name: z.string(),
  description: z.string(),
  parameters: z.record(z.unknown()),
  handler: z.function().returns(z.promise(z.unknown()))
});

export const MessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string(),
  timestamp: z.number().optional()
});

export const ConversationContextSchema = z.object({
  messages: z.array(MessageSchema),
  maxHistory: z.number().optional(),
  language: z.string().optional()
});

export const SelectionInputSchema = z.object({
  type: z.enum(['map', 'history', 'function']),
  data: z.unknown(),
  filters: z.record(z.unknown()).optional()
});

export const ClassificationInputSchema = z.object({
  text: z.string(),
  categories: z.array(z.string()),
  confidenceThreshold: z.number().optional()
});

export const ClassificationResultSchema = z.object({
  category: z.string(),
  confidence: z.number(),
  alternatives: z.array(z.object({
    category: z.string(),
    confidence: z.number()
  })).optional()
});

export const LanguageDetectionInputSchema = z.object({
  text: z.string(),
  supportedLanguages: z.array(z.string()).optional()
});

export const LanguageDetectionResultSchema = z.object({
  language: z.string(),
  confidence: z.number(),
  isSupported: z.boolean()
});

export const ToolCallSchema = z.object({
  toolName: z.string(),
  parameters: z.record(z.unknown()),
  context: z.unknown().optional()
});

export const SelfReferenceResultSchema = z.object({
  success: z.boolean(),
  result: z.unknown().optional(),
  error: z.string().optional()
});

// ============== INTERFACES ==============

export interface Tool<TParams = unknown, TResult = unknown> {
  name: string;
  description: string;
  schema: z.ZodSchema;
  handler: (params: TParams) => Promise<TResult>;
  metadata?: Record<string, unknown>;
}

export interface ToolRegistry {
  [key: string]: Tool;
}

export interface DispatchOptions {
  timeout?: number;
  retryCount?: number;
  validateSchema?: boolean;
  logExecution?: boolean;
}

export interface ExecutionMetadata {
  schemaValidated?: boolean;
  retryAttempts?: number;
  logs?: string[];
}

export interface DispatchInput<TParams = unknown> {
  toolName: string;
  parameters: TParams;
  context?: VariableRecord;
  options?: DispatchOptions;
}

export interface DispatchResult<TResult = unknown> {
  success: boolean;
  result?: TResult;
  error?: string;
  toolName: string;
  executionTime: number;
  metadata?: ExecutionMetadata;
}

export interface AIProvider {
  generateText: (params: AIGenerateTextParams) => Promise<AIGenerateTextResult>;
  generateObject: <T = unknown>(params: AIGenerateObjectParams<T>) => Promise<T>;
  streamText: (params: AIGenerateTextParams) => Promise<AsyncIterable<string>>;
}

export interface AIGenerateTextParams {
  model: unknown;
  system?: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  maxTokens?: number;
  temperature?: number;
}

export interface AIGenerateTextResult {
  text: string;
  usage?: {
    tokens: number;
  };
}

export interface AIGenerateObjectParams<T> {
  model: unknown;
  schema: z.ZodSchema<T>;
  system?: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  maxTokens?: number;
  temperature?: number;
}

// ============== UTILITY TYPES ==============

export type Message = z.infer<typeof MessageSchema>;
export type ConversationContext = z.infer<typeof ConversationContextSchema>;

export interface StructuredResponse {
  lang: string;
  cleanText: string;
}

export interface SelectionAlternative<T> {
  item: T;
  confidence: number;
}

export interface SelectionResult<T> {
  selectedItem: T;
  confidence: number;
  alternatives?: SelectionAlternative<T>[];
  reasoning?: string;
}

export interface ClassificationResultData {
  category: string;
  confidence: number;
  alternatives?: Array<{
    category: string;
    confidence: number;
  }>;
}

export interface QueueItem<T = unknown> {
  id: string;
  data: T;
  priority: number;
  status: QueueItemStatusType;
  group?: string;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  result?: unknown;
  error?: string;
  retries: number;
  maxRetries: number;
  metadata?: Record<string, unknown>;
}

export interface QueueOptions {
  priority?: number;
  group?: string;
  maxRetries?: number;
  batchSize?: number;
  filter?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface QueueStats {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  cancelled: number;
}

export interface Group<T = unknown> {
  id: string;
  name: string;
  description?: string;
  criteria?: Record<string, unknown>;
  items: T[];
  metadata?: Record<string, unknown>;
  createdAt: number;
  updatedAt?: number;
}

export interface GroupManagerOptions {
  name?: string;
  description?: string;
  criteria?: Record<string, unknown>;
  classifyBy?: string;
  batchSize?: number;
  metadata?: Record<string, unknown>;
  strategy?: 'equal' | 'by-property' | 'by-size';
  property?: string;
  targetSize?: number;
}

export interface GroupManagerResult<T = unknown> {
  success: boolean;
  action: string;
  groups?: Group<T>[];
  data?: unknown;
  stats?: {
    totalGroups: number;
    totalItems: number;
    groupsBySize?: Record<string, number>;
  };
  error?: string;
}

export interface WorkflowStepResult {
  stepId: string;
  result?: unknown;
  error?: string;
  skipped?: boolean;
  success?: boolean;
}

export interface WorkflowStep<TParams = VariableRecord> {
  id: string;
  toolName: string;
  parameters: TParams;
  condition?: string;
  onSuccess?: string;
  onError?: 'continue' | 'stop' | 'retry';
  retries?: number;
  timeout?: number;
  metadata?: {
    outputVariable?: string;
    [key: string]: unknown;
  };
}

export interface Workflow<TParams = VariableRecord, TResult = unknown> {
  id: string;
  name: string;
  description?: string;
  steps: WorkflowStep<TParams>[];
  variables: VariableRecord;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'paused';
  currentStep: number;
  results: WorkflowStepResult[];
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  metadata?: VariableRecord;
}

export interface AIOrchestratorInput<TParams = VariableRecord> {
  action: AIOrchestratorAction;
  workflowId?: string;
  workflow?: {
    name: string;
    description?: string;
    steps: WorkflowStep<TParams>[];
    variables?: VariableRecord;
  };
  steps?: WorkflowStep<TParams>[];
  toolCalls?: Array<{
    toolName: string;
    parameters: VariableRecord;
  }>;
  options?: {
    parallel?: boolean;
    stopOnError?: boolean;
    timeout?: number;
    variables?: VariableRecord;
    condition?: string;
    metadata?: VariableRecord;
  };
  variables?: VariableRecord;
  variableName?: string;
  variableValue?: unknown;
}

export type AIOrchestratorAction = 
  | 'create-workflow'
  | 'execute-workflow'
  | 'pause-workflow'
  | 'resume-workflow'
  | 'cancel-workflow'
  | 'get-workflow'
  | 'list-workflows'
  | 'plan-workflow'
  | 'chain-tools'
  | 'batch-execute'
  | 'conditional-execute'
  | 'self-call'
  | 'get-status'
  | 'set-variable'
  | 'get-variables';

export interface AIOrchestratorResult<TResult = unknown> {
  success: boolean;
  action: AIOrchestratorAction;
  workflow?: Workflow;
  workflows?: Workflow[];
  results?: WorkflowStepResult[];
  result?: TResult;
  variables?: VariableRecord;
  status?: unknown;
  error?: string;
  metadata?: VariableRecord;
}

// ============== TYPE ALIASES ==============

export type VariableRecord = Record<string, unknown>;
export type FilterCriteria = Record<string, unknown>;

// ============== TTS-SPECIFIC TYPES ==============

export type TTSCompatibilityLevel = 'excellent' | 'good' | 'acceptable' | 'poor' | 'unsuitable';

export type TTSIssueSeverity = 'info' | 'warning' | 'error' | 'critical';

export type TTSIssueCategory = 
  | 'pronunciation' 
  | 'rhythm' 
  | 'complexity' 
  | 'formatting' 
  | 'abbreviation' 
  | 'special_character' 
  | 'language' 
  | 'punctuation' 
  | 'grammar' 
  | 'ambiguity';

export type TTTSPersonality = 'neutral' | 'friendly' | 'professional' | 'enthusiastic';

export type TTSEmphasisLevel = 'none' | 'subtle' | 'moderate' | 'strong';

export interface TTSIssue {
  category: TTSIssueCategory;
  severity: TTSIssueSeverity;
  message: string;
  suggestion?: string;
  position?: number;
  original?: string;
}

export interface TTSMetrics {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  avgCharsPerWord: number;
  readabilityScore: number;
  pronunciationDifficulty: number;
  rhythmScore: number;
  complexityScore: number;
}

export interface TTSLanguageHint {
  language: string;
  confidence: number;
  suggestion?: string;
  detectedBy?: 'pattern' | 'ai';
}

export interface TTSLanguageDetectionDetails {
  detectedLanguage: string;
  confidence: number;
  detectedBy: 'pattern' | 'ai';
  processingTime?: number;
}

export interface TTSModification {
  type: 'pause' | 'conversion' | 'emphasis' | 'intonation' | 'formatting';
  original?: string;
  replacement?: string;
  position: number;
}

export interface TTSEnhancementStats {
  originalLength: number;
  enhancedLength: number;
  pausesAdded: number;
  charsConverted: number;
  emphasisAdded: number;
}

export interface TTSClassifierResult {
  compatibilityLevel: TTSCompatibilityLevel;
  overallScore: number;
  issues: TTSIssue[];
  recommendations: string[];
  metrics: TTSMetrics;
  languageHints: TTSLanguageHint[];
  ttsOptimizedText?: string;
  languageDetectionDetails?: TTSLanguageDetectionDetails;
}

export interface TTSEnhancerResult {
  enhancedText: string;
  modifications: TTSModification[];
  stats: TTSEnhancementStats;
}

export interface AILanguageDetectionResult {
  language: string;
  confidence: number;
  dialect?: string;
  script?: string;
  alternativeLanguages?: Array<{
    language: string;
    confidence: number;
  }>;
}