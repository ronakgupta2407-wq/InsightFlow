import type {
  AnswerTone,
  AskResponse,
  ChatTurn,
  DocumentChunk,
  GeminiStatusResponse,
  HealthResponse,
  SnowflakeStatusResponse,
} from '../types';

const API_BASE = '/api';

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        if (body?.detail) detail = String(body.detail);
      } catch {
        // Ignore parse error
      }
      throw new Error(detail);
    }

    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkHealth(): Promise<HealthResponse> {
  return fetchJson<HealthResponse>('/health', { method: 'GET' }, 3500);
}

export async function fetchGeminiStatus(): Promise<GeminiStatusResponse> {
  return fetchJson<GeminiStatusResponse>('/gemini/status', { method: 'GET' }, 4000);
}

export async function fetchSnowflakeStatus(): Promise<SnowflakeStatusResponse> {
  return fetchJson<SnowflakeStatusResponse>('/snowflake/status', { method: 'GET' }, 20000);
}

export async function askBackend(
  question: string,
  top_k: number,
  use_llm: boolean,
  tone: AnswerTone,
  history: ChatTurn[]
): Promise<AskResponse> {
  return fetchJson<AskResponse>(
    '/ask',
    {
      method: 'POST',
      body: JSON.stringify({ question, top_k, use_llm, tone, history }),
    },
    use_llm ? 60000 : 12000
  );
}

export async function fetchDocuments(): Promise<{ count: number; documents: DocumentChunk[] }> {
  return fetchJson<{ count: number; documents: DocumentChunk[] }>('/documents', { method: 'GET' }, 6000);
}

export async function addDocumentChunks(
  documents: DocumentChunk[]
): Promise<{ status: string; added_count: number; total_count: number }> {
  return fetchJson('/documents', {
    method: 'POST',
    body: JSON.stringify({ documents }),
  }, 15000);
}

export async function deleteDocumentChunk(
  chunkId: string
): Promise<{ status: string; chunk_id: string; total_count: number }> {
  return fetchJson(`/documents/${encodeURIComponent(chunkId)}`, {
    method: 'DELETE',
  }, 8000);
}
