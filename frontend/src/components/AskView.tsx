import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Database,
  FileText,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Timer,
  User,
} from 'lucide-react';
import { SUGGESTED_QUESTIONS } from '../data/demoDocs';
import type { AnswerTone, QueryHistoryItem } from '../types';
import { MarkdownText } from './MarkdownText';

interface AskViewProps {
  question: string;
  onQuestionChange: (val: string) => void;
  topK: number;
  onTopKChange: (val: number) => void;
  useLlm: boolean;
  onUseLlmChange: (val: boolean) => void;
  tone: AnswerTone;
  onToneChange: (tone: AnswerTone) => void;
  loading: boolean;
  error: string | null;
  thread: QueryHistoryItem[];
  onSubmit: (overrideQuestion?: string) => void;
  onNewThread: () => void;
  onFeedback: (id: string, vote: 'up' | 'down') => void;
  onCopy: (text: string, label: string) => void;
  copiedKey: string | null;
}

const TONE_OPTIONS: { value: AnswerTone; label: string }[] = [
  { value: 'concise', label: 'Concise' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'detailed', label: 'Detailed' },
  { value: 'executive', label: 'Executive' },
];

function getSimilarityColor(similarity: number): string {
  if (similarity >= 0.72) return 'var(--emerald)';
  if (similarity >= 0.48) return 'var(--cyan)';
  if (similarity >= 0.32) return 'var(--amber)';
  return 'var(--rose)';
}

function highlightQueryTerms(text: string, query: string): React.ReactNode {
  const tokens = Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3)
    )
  );

  if (tokens.length === 0) return text;

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, idx) =>
    tokens.includes(part.toLowerCase()) ? (
      <mark key={idx} className="hl">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export const AskView: React.FC<AskViewProps> = ({
  question,
  onQuestionChange,
  topK,
  onTopKChange,
  useLlm,
  onUseLlmChange,
  tone,
  onToneChange,
  loading,
  error,
  thread,
  onSubmit,
  onNewThread,
  onFeedback,
  onCopy,
  copiedKey,
}) => {
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [loadingStep, setLoadingStep] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (thread.length > 0 || loading) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [thread.length, loading]);

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }
    const t1 = window.setTimeout(() => setLoadingStep(1), 650);
    const t2 = window.setTimeout(() => setLoadingStep(2), 1800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [loading]);

  const toggleSources = (id: string, defaultOpen: boolean) => {
    setExpandedSources((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? defaultOpen),
    }));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey || !e.shiftKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!loading && question.trim()) onSubmit();
    }
  };

  const stepLabels = useLlm
    ? [
        'Searching Snowflake database records...',
        'Ranking top semantic chunks...',
        'Composing cited RAG answer...',
      ]
    : [
        'Searching Snowflake database records...',
        'Ranking top semantic chunks...',
        'Formatting source matches...',
      ];

  return (
    <div className="view-container">
      {thread.length === 0 && !loading && (
        <div className="hero-banner">
          <div className="hero-badge">
            <Cloud size={13} />
            <span>Powered by Snowflake</span>
          </div>
          <h2 className="hero-title">Ask your Snowflake database anything</h2>
          <p className="hero-sub">
            Knowledge stored in <strong>Snowflake</strong> (<code>INSIGHTFLOW_DB.SUPPORT_SCHEMA</code>),
            retrieved via semantic RAG search to deliver accurate, source-cited answers.
          </p>

          <div className="pipeline-strip" aria-label="RAG architecture pipeline">
            <div className="pipeline-step">
              <Cloud size={15} style={{ color: 'var(--cyan)' }} />
              <span>
                <strong>Snowflake DB</strong>
                <small>Enterprise storage</small>
              </span>
            </div>
            <ArrowRight size={14} className="pipeline-arrow" />
            <div className="pipeline-step">
              <Database size={15} style={{ color: 'var(--emerald)' }} />
              <span>
                <strong>RAG Retrieval</strong>
                <small>Vector similarity</small>
              </span>
            </div>
            <ArrowRight size={14} className="pipeline-arrow" />
            <div className="pipeline-step">
              <Sparkles size={15} style={{ color: 'var(--accent)' }} />
              <span>
                <strong>Smart Answers</strong>
                <small>Source citations</small>
              </span>
            </div>
          </div>

          <div className="suggestions-row" style={{ justifyContent: 'center' }}>
            {SUGGESTED_QUESTIONS.map((q, idx) => (
              <button
                key={q}
                type="button"
                className="suggestion-chip"
                style={{ animationDelay: `${idx * 60}ms` }}
                onClick={() => {
                  onQuestionChange(q);
                  onSubmit(q);
                }}
                disabled={loading}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {thread.length > 0 && (
        <div className="thread-toolbar">
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Snowflake RAG Session · <strong>{thread.length}</strong>{' '}
            {thread.length === 1 ? 'turn' : 'turns'}
          </span>
          <button type="button" className="btn btn-sm" onClick={onNewThread}>
            <MessageSquarePlus size={14} />
            <span>New Chat</span>
          </button>
        </div>
      )}

      <div className="chat-thread">
        {thread.map((turn, turnIndex) => {
          const isLatest = turnIndex === thread.length - 1;
          const isSourcesOpen = expandedSources[turn.id] ?? !turn.answer;
          const bestSim =
            turn.results.length > 0
              ? Math.round(Math.max(...turn.results.map((r) => Math.max(0, 1 - r.distance))) * 100)
              : 0;

          return (
            <div key={turn.id} className="turn-block">
              <div className="user-bubble-row">
                <div className="user-bubble">
                  <span>{turn.question}</span>
                </div>
                <div className="avatar user-avatar">
                  <User size={14} />
                </div>
              </div>

              <div className="assistant-turn">
                <div className="avatar ai-avatar">
                  <Sparkles size={14} />
                </div>

                <div className="assistant-content">
                  {turn.answer ? (
                    <div className="answer-card">
                      <div className="answer-header">
                        <div className="answer-badge">
                          <span>InsightFlow · Snowflake RAG</span>
                          <span className="tone-tag">{turn.tone}</span>
                        </div>
                        <div className="results-meta">
                          <span className="mono-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Timer size={11} />
                            {turn.latency_ms} ms
                          </span>
                          <span style={{ fontSize: 11.5, color: 'var(--emerald)', fontWeight: 600 }}>
                            {bestSim}% match
                          </span>
                        </div>
                      </div>

                      <MarkdownText text={turn.answer} />

                      <div className="answer-actions">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={`btn btn-ghost btn-sm icon-pop ${turn.feedback === 'up' ? 'vote-up' : ''}`}
                            onClick={() => onFeedback(turn.id, 'up')}
                            title="Helpful"
                          >
                            <ThumbsUp size={13} />
                          </button>
                          <button
                            type="button"
                            className={`btn btn-ghost btn-sm icon-pop ${turn.feedback === 'down' ? 'vote-down' : ''}`}
                            onClick={() => onFeedback(turn.id, 'down')}
                            title="Not helpful"
                          >
                            <ThumbsDown size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onCopy(turn.answer ?? '', `ans-${turn.id}`)}
                          >
                            {copiedKey === `ans-${turn.id}` ? <Check size={13} /> : <Copy size={13} />}
                            <span>{copiedKey === `ans-${turn.id}` ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onSubmit(turn.question)}
                            disabled={loading}
                          >
                            <RotateCcw size={13} />
                            <span>Regenerate</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {turn.answer_error && (
                    <div className="alert-banner info">
                      <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <strong>Answer generation paused:</strong> {turn.answer_error}. Retrieved
                        Snowflake sources are shown below.
                      </div>
                    </div>
                  )}

                  {turn.followups && turn.followups.length > 0 && isLatest && (
                    <div className="followups-wrap">
                      <span className="followups-label">Continue exploring</span>
                      <div className="suggestions-row">
                        {turn.followups.map((fq, fIdx) => (
                          <button
                            key={fq}
                            type="button"
                            className="followup-chip"
                            style={{ animationDelay: `${fIdx * 80}ms` }}
                            disabled={loading}
                            onClick={() => onSubmit(fq)}
                          >
                            <Sparkles size={12} />
                            <span>{fq}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="sources-drawer">
                    <button
                      type="button"
                      className="sources-toggle"
                      onClick={() => toggleSources(turn.id, !turn.answer)}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                        <FileText size={13} style={{ color: 'var(--cyan)' }} />
                        <strong>{turn.retrieved_count} Snowflake Sources</strong>
                        <span style={{ color: 'var(--text-dim)', fontSize: 11.5 }}>
                          Best {bestSim}% · Avg {Math.round(turn.avg_similarity * 100)}%
                        </span>
                      </span>
                      {isSourcesOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>

                    {isSourcesOpen && (
                      <div className="results-grid" style={{ marginTop: 12 }}>
                        {turn.results.map((item, idx) => {
                          const similarity = Math.max(0, Math.min(1, 1 - item.distance));
                          const pct = Math.round(similarity * 100);
                          const color = getSimilarityColor(similarity);

                          return (
                            <article key={`${item.chunk_id}-${idx}`} className="result-card">
                              <div className="result-top">
                                <span className="source-tag" title={item.source_file}>
                                  <FileText size={12} />
                                  {item.source_file}
                                </span>
                                <span className="rank-pill">#{idx + 1}</span>
                              </div>

                              <p className="result-text">
                                {highlightQueryTerms(item.text, turn.question)}
                              </p>

                              <div className="similarity-block">
                                <div className="sim-labels">
                                  <span>Relevance</span>
                                  <span style={{ fontWeight: 600, color }}>
                                    {pct}%
                                  </span>
                                </div>
                                <div className="sim-track">
                                  <div
                                    className="sim-fill"
                                    style={{ width: `${pct}%`, background: color }}
                                  />
                                </div>
                              </div>

                              <div className="result-footer">
                                <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                                  {item.chunk_id}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: '3px 7px' }}
                                  onClick={() => onCopy(item.text, `${turn.id}-${item.chunk_id}`)}
                                >
                                  {copiedKey === `${turn.id}-${item.chunk_id}` ? (
                                    <Check size={12} />
                                  ) : (
                                    <Copy size={12} />
                                  )}
                                  <span>
                                    {copiedKey === `${turn.id}-${item.chunk_id}` ? 'Copied' : 'Copy'}
                                  </span>
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="assistant-turn">
            <div className="avatar ai-avatar pulse-ring">
              <Loader2 size={14} className="spin" />
            </div>
            <div className="thinking-card">
              <div className="thinking-title">{stepLabels[loadingStep]}</div>
              <div className="thinking-bar">
                <div
                  className="thinking-bar-fill"
                  style={{ width: `${(loadingStep + 1) * 32}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="alert-banner error">
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>{error}</div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="composer-card sticky-composer">
        <textarea
          className="composer-textarea"
          placeholder="Ask InsightFlow anything from Snowflake..."
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
        />

        <div className="composer-controls">
          <div className="controls-left">
            <div className="tone-switcher" role="group" aria-label="Answer style">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`tone-btn ${tone === opt.value ? 'active' : ''}`}
                  onClick={() => onToneChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="slider-control">
              <span>Top K</span>
              <input
                type="range"
                min={1}
                max={10}
                value={topK}
                onChange={(e) => onTopKChange(Number(e.target.value))}
              />
              <span className="mono-badge">{topK}</span>
            </label>

            <button
              type="button"
              className={`toggle-chip ${useLlm ? 'active' : ''}`}
              onClick={() => onUseLlmChange(!useLlm)}
            >
              <Sparkles size={13} />
              <span>AI Answers</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-shine"
            onClick={() => onSubmit()}
            disabled={loading || !question.trim()}
          >
            {loading ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
            <span>{loading ? 'Searching...' : 'Ask Snowflake'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
