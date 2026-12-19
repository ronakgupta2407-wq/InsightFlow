import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Database, FileText, Gauge, Timer, TrendingUp } from 'lucide-react';
import type { DocumentChunk, QueryHistoryItem } from '../types';

interface AnalyticsViewProps {
  history: QueryHistoryItem[];
  documents: DocumentChunk[];
  onReplayQuery: (item: QueryHistoryItem) => void;
}

const CHART_COLORS = ['#6366f1', '#22d3ee', '#34d399', '#fbbf24', '#fb7185', '#a78bfa'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  history,
  documents,
  onReplayQuery,
}) => {
  const stats = useMemo(() => {
    const totalQueries = history.length;
    const avgSim =
      totalQueries > 0
        ? history.reduce((sum, h) => sum + h.avg_similarity, 0) / totalQueries
        : 0;
    const avgLatency =
      totalQueries > 0
        ? Math.round(history.reduce((sum, h) => sum + h.latency_ms, 0) / totalQueries)
        : 0;
    const uniqueSources = new Set(documents.map((d) => d.source_file)).size;

    const trendData = [...history]
      .reverse()
      .map((item, idx) => ({
        name: `Q${idx + 1}`,
        similarity: Math.round(item.avg_similarity * 100),
        latency: item.latency_ms,
        question: item.question,
      }));

    const sourceHits = new Map<string, number>();
    history.forEach((h) => {
      h.results.forEach((r) => {
        sourceHits.set(r.source_file, (sourceHits.get(r.source_file) ?? 0) + 1);
      });
    });

    const sourceData =
      sourceHits.size > 0
        ? Array.from(sourceHits.entries())
            .map(([name, hits]) => ({
              name: name.replace(/\.txt$/i, ''),
              hits,
            }))
            .sort((a, b) => b.hits - a.hits)
        : documents.reduce<{ name: string; hits: number }[]>((acc, doc) => {
            const label = doc.source_file.replace(/\.txt$/i, '');
            const existing = acc.find((item) => item.name === label);
            if (existing) existing.hits += 1;
            else acc.push({ name: label, hits: 1 });
            return acc;
          }, []);

    return {
      totalQueries,
      avgSim,
      avgLatency,
      uniqueSources,
      trendData,
      sourceData,
      hasHitData: sourceHits.size > 0,
    };
  }, [history, documents]);

  return (
    <div className="view-container">
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-top">
            <span>Session Queries</span>
            <span className="kpi-icon">
              <Activity size={16} />
            </span>
          </div>
          <div className="kpi-value">{stats.totalQueries}</div>
          <div className="kpi-sub">Total RAG lookups executed</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Avg Similarity</span>
            <span className="kpi-icon" style={{ background: 'var(--emerald-soft)', color: 'var(--emerald)' }}>
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="kpi-value">{Math.round(stats.avgSim * 100)}%</div>
          <div className="kpi-sub">Mean cosine relevance score</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Avg Latency</span>
            <span className="kpi-icon" style={{ background: 'var(--cyan-soft)', color: 'var(--cyan)' }}>
              <Timer size={16} />
            </span>
          </div>
          <div className="kpi-value">
            {stats.avgLatency}
            <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-muted)' }}> ms</span>
          </div>
          <div className="kpi-sub">End-to-end query response</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span>Indexed Chunks</span>
            <span className="kpi-icon" style={{ background: 'var(--amber-soft)', color: 'var(--amber)' }}>
              <Database size={16} />
            </span>
          </div>
          <div className="kpi-value">{documents.length}</div>
          <div className="kpi-sub">Across {stats.uniqueSources} source files</div>
        </div>
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-title-row">
            <div className="card-title">
              <Gauge size={16} style={{ color: 'var(--accent)' }} />
              <span>Similarity &amp; Latency Trend</span>
            </div>
          </div>
          {stats.trendData.length === 0 ? (
            <div
              style={{
                height: 250,
                display: 'grid',
                placeItems: 'center',
                color: 'var(--text-dim)',
                fontSize: 13,
              }}
            >
              Run queries in Ask Assistant to populate trend analytics.
            </div>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.trendData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="name" stroke="var(--text-dim)" fontSize={12} />
                  <YAxis stroke="var(--text-dim)" fontSize={12} domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-surface-elevated)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 10,
                      color: 'var(--text-primary)',
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="similarity"
                    name="Avg Similarity (%)"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#6366f1' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title-row">
            <div className="card-title">
              <FileText size={16} style={{ color: 'var(--cyan)' }} />
              <span>{stats.hasHitData ? 'Retrieved Source Hits' : 'Chunks per Source'}</span>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.sourceData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" stroke="var(--text-dim)" fontSize={11} />
                <YAxis stroke="var(--text-dim)" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="hits" name={stats.hasHitData ? 'Hits' : 'Chunks'} radius={[6, 6, 0, 0]}>
                  {stats.sourceData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title-row">
          <div className="card-title">
            <Activity size={16} style={{ color: 'var(--emerald)' }} />
            <span>Query Execution Log</span>
          </div>
        </div>
        {history.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-dim)', padding: '12px 0' }}>
            No queries recorded in this session yet.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Top Source</th>
                  <th>Top K</th>
                  <th>Avg Sim</th>
                  <th>Latency</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <td style={{ maxWidth: 340 }}>{item.question}</td>
                    <td>
                      <span className="source-tag">{item.top_source}</span>
                    </td>
                    <td>
                      <span className="mono-badge">{item.top_k}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{Math.round(item.avg_similarity * 100)}%</td>
                    <td>{item.latency_ms} ms</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onReplayQuery(item)}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
