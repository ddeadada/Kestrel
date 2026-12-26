import type { Effort } from '../server/effort.mjs';
export type Theme = 'dark' | 'light' | 'midnight' | 'aurora' | 'sunset' | 'rose';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  initials: string;
}

export type NavTab = 'chat' | 'keys' | 'billing' | 'models' | 'settings' | 'faq' | 'projects' | 'bookmarks';

export interface UserPreferences {
  defaultModelId: string;
  defaultSystemPrompt: string;
  defaultTemperature: number;
  defaultWebSearch: boolean;
  sendOnEnter: boolean;
}

export type PlanId = 'payg' | 'pro' | 'team';

export interface PricingPlan {
  id: PlanId;
  name: string;
  priceMonthly: number;
  includedCreditsUsd: number;
  rpmLimit: string;
  apiKeysLimit: string;
  description: string;
  features: string[];
}

export type ModelCategory = 'flagship' | 'fast' | 'reasoning' | 'free' | 'pollinations' | 'direct';

export interface AIModel {
  id: string;
  name: string;
  provider:
    | 'Anthropic'
    | 'OpenAI'
    | 'Google'
    | 'DeepSeek'
    | 'NVIDIA'
    | 'Qwen'
    | 'xAI'
    | 'Mistral'
    | 'Meta'
    | 'Moonshot'
    | 'LM Studio'
    | 'Ollama';
  category: ModelCategory;
  isFree?: boolean;
  isLocal?: boolean;
  fixedTemperature?: boolean;
  textOnly?: boolean;
  contextWindow: string;
  inputPricePer1M: number; // USD
  outputPricePer1M: number; // USD
  avgLatencySec: number;
  description: string;
}

export type AgentMode = 'review' | 'auto' | 'read';
export interface AgentApproval {
  expiresAt?:number;
  id: string;
  tool: string;
  workspace: string;
  detail: string;
  edit?: PendingEdit;
}

export type AgentPlan = {items:string[];current:number};

export interface AgentStep {
  command?: string;
  id: string;
  tool: string;
  label: string;
  status: 'running' | 'done' | 'error' | 'skipped' | 'stopped';
  duration?: number;
  output?: string;
}

export interface PendingEdit {
  id: string;
  path: string;
  before: string;
  after: string;
  workspace?: string;
  kind?: 'create' | 'edit' | 'delete';
  status: 'pending' | 'accepted' | 'rejected' | 'reverted';
}

export interface ChatAttachment {
  id: string;
  name: string;
  kind: 'image' | 'text';
  mimeType: string;
  dataUrl?: string;
  textContent?: string;
  sizeBytes: number;
}

export interface McpServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  enabled: boolean;
}

export interface SearchSource {
  pageRead?: boolean;
  title: string;
  url: string;
  snippet: string;
}

export interface ChatMessage {
  inherited?:boolean;
  failed?: 'error' | 'stopped';
  actualModel?: string;
  limited?: boolean;
  stepLimit?: boolean;
  estimatedTokens?: boolean;
  interrupted?: 'error' | 'stopped';
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  modelId?: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
  latencySec?: number;
  agentContext?: {path:string;reason:string;start:number;end:number}[];
  agentSteps?: AgentStep[];
  agentPlan?: AgentPlan;
  agentNotes?: string[];
  agentProject?: string;
  pendingEdits?: PendingEdit[];
  attachments?: ChatAttachment[];
  sources?: SearchSource[];
}

export interface Conversation {
  bookmarks?:string[];
  parent?:{id:string;message:string};
  effort?: Effort;
  project?: string;
  agentMode?: boolean;
  autoCheck?: boolean;
  pinned?: boolean;
  customTitle?: boolean;
  id: string;
  title: string;
  updatedAt: string;
  group: 'Сегодня' | 'На этой неделе';
  modelId: string;
  messages: ChatMessage[];
}

export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  secret?: string;
  createdAt: string;
  lastUsed: string;
  spendUsd: number;
  limitUsd: number | null;
  status: 'active' | 'revoked';
}

export interface UsageLogItem {
  id: string;
  timestamp: string;
  external?: boolean;
  source: 'Chat UI' | 'API' | 'Top-up';
  modelName: string;
  tokensIn: number;
  tokensOut: number;
  amountUsd: number; // negative for spend, positive for top-up
}

export interface DailySpendPoint {
  date: string;
  label: string;
  chatUsd: number;
  apiUsd: number;
  requests: number;
}
