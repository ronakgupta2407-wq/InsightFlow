export type AnswerTone = 'concise' | 'balanced' | 'detailed' | 'executive';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface RetrievalResult {
  chunk_id: string;
  text: string;
  source_file: string;
  distance: number;
}

export interface AskResponse {
  question: string;
  retrieved_count: number;
  results: RetrievalResult[];
  answer?: string | null;
  answer_error?: string | null;
  followups?: string[];
  tone?: AnswerTone;
}

export interface DocumentChunk {
  chunk_id: string;
  source_file: string;
  text: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  document_count?: number;
  collection?: string;
}

export interface GeminiStatusResponse {
  configured: boolean;
  model: string;
}

export interface SnowflakeStatusResponse {
  connected: boolean;
  error?: string;
  info?: {
    account?: string;
    user?: string;
    role?: string;
    warehouse?: string;
    database_name?: string;
    schema_name?: string;
    version?: string;
  };
  tables?: string[];
  config?: {
    account?: string;
    user?: string;
    warehouse?: string;
    database?: string;
    schema?: string;
    auth_mode?: string;
    private_key_found?: boolean;
  };
}

export interface QueryHistoryItem {
  id: string;
  question: string;
  top_k: number;
  use_llm: boolean;
  tone: AnswerTone;
  timestamp: string;
  latency_ms: number;
  mode: 'live' | 'demo';
  retrieved_count: number;
  avg_similarity: number;
  top_source: string;
  results: RetrievalResult[];
  answer?: string | null;
  answer_error?: string | null;
  followups?: string[];
  feedback?: 'up' | 'down' | null;
}

export type ActiveTab = 'ask' | 'knowledge' | 'analytics' | 'snowflake';
export type ThemeMode = 'dark' | 'light';
export type DataMode = 'auto' | 'live' | 'demo';
