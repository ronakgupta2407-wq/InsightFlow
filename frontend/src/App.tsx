import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cloud, Database, Menu } from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { AskView } from './components/AskView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { Sidebar } from './components/Sidebar';
import { SnowflakeView } from './components/SnowflakeView';
import { DEMO_DOCUMENTS, runDemoSearch } from './data/demoDocs';
import {
  addDocumentChunks,
  askBackend,
  checkHealth,
  deleteDocumentChunk,
  fetchDocuments,
  fetchSnowflakeStatus,
} from './services/api';
import type {
  ActiveTab,
  AnswerTone,
  ChatTurn,
  DocumentChunk,
  QueryHistoryItem,
  SnowflakeStatusResponse,
  ThemeMode,
} from './types';

const HISTORY_KEY = 'insightflow_query_history_v1';
const THEME_KEY = 'insightflow_theme_v2';
const DEMO_DOCS_KEY = 'insightflow_demo_docs_v1';

const TAB_META: Record<ActiveTab, { title: string; sub: string }> = {
  ask: {
    title: 'Ask Assistant',
    sub: 'RAG chat grounded in Snowflake database',
  },
  knowledge: {
    title: 'Knowledge Base',
    sub: 'Snowflake-backed records indexed for retrieval',
  },
  analytics: {
    title: 'Analytics',
    sub: 'Snowflake RAG relevance, hits & latency insights',
  },
  snowflake: {
    title: 'Snowflake Warehouse',
    sub: 'INSIGHTFLOW_DB · SUPPORT_SCHEMA',
  },
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('ask');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [backendOnline, setBackendOnline] = useState(false);
  const [snowflakeStatus, setSnowflakeStatus] = useState<SnowflakeStatusResponse | null>(null);
  const [checkingSnowflake, setCheckingSnowflake] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [question, setQuestion] = useState('');
  const [topK, setTopK] = useState(3);
  const [useLlm, setUseLlm] = useState(true);
  const [tone, setTone] = useState<AnswerTone>('balanced');
  const [loadingQuery, setLoadingQuery] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [thread, setThread] = useState<QueryHistoryItem[]>([]);

  const [liveDocs, setLiveDocs] = useState<DocumentChunk[]>([]);
  const [demoDocs, setDemoDocs] = useState<DocumentChunk[]>(() => {
    try {
      const raw = localStorage.getItem(DEMO_DOCS_KEY);
      if (raw) return JSON.parse(raw) as DocumentChunk[];
    } catch {
      // Ignore parse errors
    }
    return DEMO_DOCUMENTS;
  });
  const [loadingDocs, setLoadingDocs] = useState(false);

  const [history, setHistory] = useState<QueryHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) return JSON.parse(raw) as QueryHistoryItem[];
    } catch {
      // Ignore parse errors
    }
    return [];
  });

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const effectiveMode: 'live' | 'demo' = useMemo(
    () => (backendOnline ? 'live' : 'demo'),
    [backendOnline]
  );

  const activeDocs = backendOnline ? liveDocs : demoDocs;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_DOCS_KEY, JSON.stringify(demoDocs));
    } catch {
      // Ignore quota errors
    }
  }, [demoDocs]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  const loadLiveDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const res = await fetchDocuments();
      setLiveDocs(res.documents);
    } catch {
      // Ignore if unreachable
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  const testSnowflake = useCallback(async () => {
    setCheckingSnowflake(true);
    try {
      const res = await fetchSnowflakeStatus();
      setSnowflakeStatus(res);
      showToast(res.connected ? 'Snowflake connected' : 'Snowflake authorization required');
    } catch (err) {
      setSnowflakeStatus({
        connected: false,
        error: err instanceof Error ? err.message : 'Unable to reach Snowflake warehouse',
      });
    } finally {
      setCheckingSnowflake(false);
    }
  }, [showToast]);

  useEffect(() => {
    const init = async () => {
      try {
        const res = await checkHealth();
        const online = res.status === 'healthy';
        setBackendOnline(online);
        if (online) {
          await loadLiveDocuments();
        }
      } catch {
        setBackendOnline(false);
      }
    };
    init();
  }, [loadLiveDocuments]);

  const handleCopy = useCallback(
    async (text: string, key: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        showToast('Copied');
        window.setTimeout(() => {
          setCopiedKey((curr) => (curr === key ? null : curr));
        }, 1600);
      } catch {
        showToast('Clipboard unavailable');
      }
    },
    [showToast]
  );

  const handleRunQuery = useCallback(
    async (overrideQuestion?: string) => {
      const q = (overrideQuestion ?? question).trim();
      if (!q) return;

      setQuestion('');
      setLoadingQuery(true);
      setQueryError(null);
      const started = performance.now();

      const chatHistory: ChatTurn[] = thread.slice(-3).flatMap((turn) => {
        const items: ChatTurn[] = [{ role: 'user', content: turn.question }];
        if (turn.answer) {
          items.push({ role: 'assistant', content: turn.answer });
        }
        return items;
      });

      try {
        let response;
        let runMode: 'live' | 'demo' = effectiveMode;

        if (backendOnline) {
          try {
            response = await askBackend(q, topK, useLlm, tone, chatHistory);
          } catch {
            runMode = 'demo';
            setBackendOnline(false);
            response = runDemoSearch(q, topK, demoDocs, useLlm, tone);
          }
        } else {
          await new Promise((resolve) => window.setTimeout(resolve, 420));
          response = runDemoSearch(q, topK, demoDocs, useLlm, tone);
        }

        const latency = Math.max(1, Math.round(performance.now() - started));
        const avgSim =
          response.results.length > 0
            ? response.results.reduce((acc, r) => acc + Math.max(0, 1 - r.distance), 0) /
              response.results.length
            : 0;

        const record: QueryHistoryItem = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          question: q,
          top_k: topK,
          use_llm: useLlm,
          tone,
          timestamp: new Date().toISOString(),
          latency_ms: latency,
          mode: runMode,
          retrieved_count: response.retrieved_count,
          avg_similarity: avgSim,
          top_source: response.results[0]?.source_file ?? 'none',
          results: response.results,
          answer: response.answer,
          answer_error: response.answer_error,
          followups: response.followups ?? [],
          feedback: null,
        };

        setThread((prev) => [...prev, record]);
        setHistory((prev) => [record, ...prev].slice(0, 40));
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to execute query.';
        setQueryError(message);
      } finally {
        setLoadingQuery(false);
      }
    },
    [question, topK, useLlm, tone, effectiveMode, backendOnline, demoDocs, thread]
  );

  const handleFeedback = useCallback(
    (id: string, vote: 'up' | 'down') => {
      const update = (list: QueryHistoryItem[]) =>
        list.map((item) =>
          item.id === id ? { ...item, feedback: item.feedback === vote ? null : vote } : item
        );
      setThread(update);
      setHistory(update);
      showToast(vote === 'up' ? 'Feedback saved' : 'Noted — thank you');
    },
    [showToast]
  );

  const handleAddDocument = useCallback(
    async (doc: DocumentChunk): Promise<boolean> => {
      if (backendOnline) {
        try {
          await addDocumentChunks([doc]);
          await loadLiveDocuments();
          showToast(`Indexed "${doc.source_file}"`);
          return true;
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Save failed');
          return false;
        }
      }

      setDemoDocs((prev) => {
        const idx = prev.findIndex((d) => d.chunk_id === doc.chunk_id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = doc;
          return next;
        }
        return [doc, ...prev];
      });
      showToast(`Added "${doc.source_file}"`);
      return true;
    },
    [backendOnline, loadLiveDocuments, showToast]
  );

  const handleDeleteDocument = useCallback(
    async (chunkId: string) => {
      if (backendOnline) {
        try {
          await deleteDocumentChunk(chunkId);
          setLiveDocs((prev) => prev.filter((d) => d.chunk_id !== chunkId));
          showToast('Chunk removed');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Delete failed');
        }
        return;
      }

      setDemoDocs((prev) => prev.filter((d) => d.chunk_id !== chunkId));
      showToast('Chunk removed');
    },
    [backendOnline, showToast]
  );

  const handleSelectHistory = useCallback((item: QueryHistoryItem) => {
    setTopK(item.top_k);
    setUseLlm(item.use_llm);
    setTone(item.tone || 'balanced');
    setThread([item]);
    setQueryError(null);
    setActiveTab('ask');
  }, []);

  const meta = TAB_META[activeTab];

  return (
    <div className="app-shell">
      <div className="ambient-bg" aria-hidden="true" />
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        documentCount={activeDocs.length}
        history={history}
        onSelectHistory={handleSelectHistory}
        onClearHistory={() => {
          setHistory([]);
          showToast('History cleared');
        }}
        snowflakeConnected={Boolean(snowflakeStatus?.connected)}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <main className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <button
              type="button"
              className="btn btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={17} />
            </button>
            <div className="topbar-title-wrap">
              <div className="topbar-title">{meta.title}</div>
              <div className="topbar-sub">{meta.sub}</div>
            </div>
          </div>

          <div className="topbar-stats">
            <button
              type="button"
              className="mini-stat interactive-pill"
              onClick={() => setActiveTab('snowflake')}
            >
              <Cloud size={13} style={{ color: 'var(--cyan)' }} />
              <strong>Snowflake</strong>
            </button>
            <button
              type="button"
              className="mini-stat interactive-pill"
              onClick={() => setActiveTab('knowledge')}
            >
              <Database size={13} style={{ color: 'var(--accent)' }} />
              <strong>{activeDocs.length}</strong> records
            </button>
          </div>
        </header>

        <div className="view-scroll">
          {activeTab === 'ask' && (
            <AskView
              question={question}
              onQuestionChange={setQuestion}
              topK={topK}
              onTopKChange={setTopK}
              useLlm={useLlm}
              onUseLlmChange={setUseLlm}
              tone={tone}
              onToneChange={setTone}
              loading={loadingQuery}
              error={queryError}
              thread={thread}
              onSubmit={handleRunQuery}
              onNewThread={() => {
                setThread([]);
                setQueryError(null);
              }}
              onFeedback={handleFeedback}
              onCopy={handleCopy}
              copiedKey={copiedKey}
            />
          )}

          {activeTab === 'knowledge' && (
            <KnowledgeBaseView
              documents={activeDocs}
              loading={loadingDocs}
              onRefresh={backendOnline ? loadLiveDocuments : () => setDemoDocs(DEMO_DOCUMENTS)}
              onAddDocument={handleAddDocument}
              onDeleteDocument={handleDeleteDocument}
              effectiveMode={effectiveMode}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              history={history}
              documents={activeDocs}
              onReplayQuery={handleSelectHistory}
            />
          )}

          {activeTab === 'snowflake' && (
            <SnowflakeView
              status={snowflakeStatus}
              loading={checkingSnowflake}
              onTestConnection={testSnowflake}
              onCopy={handleCopy}
              copiedKey={copiedKey}
            />
          )}
        </div>
      </main>

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={15} style={{ color: 'var(--emerald)' }} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;
