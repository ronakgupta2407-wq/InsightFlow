import React from 'react';
import {
  BarChart3,
  Clock,
  Cloud,
  Database,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import type { ActiveTab, QueryHistoryItem, ThemeMode } from '../types';

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  documentCount: number;
  history: QueryHistoryItem[];
  onSelectHistory: (item: QueryHistoryItem) => void;
  onClearHistory: () => void;
  snowflakeConnected: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  documentCount,
  history,
  onSelectHistory,
  onClearHistory,
  snowflakeConnected,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleNav = (tab: ActiveTab) => {
    onTabChange(tab);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && <div className="mobile-backdrop" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Zap size={18} strokeWidth={2.5} />
          </div>
          <div>
            <div className="brand-title">InsightFlow</div>
            <div className="brand-subtitle">Snowflake RAG</div>
          </div>
        </div>

        <nav className="nav-group" aria-label="Primary navigation">
          <div className="section-label">Menu</div>
          <button
            type="button"
            className={`nav-item ${activeTab === 'ask' ? 'active' : ''}`}
            onClick={() => handleNav('ask')}
          >
            <Sparkles size={16} />
            <span>Ask Assistant</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'knowledge' ? 'active' : ''}`}
            onClick={() => handleNav('knowledge')}
          >
            <Database size={16} />
            <span>Knowledge Base</span>
            <span className="nav-badge">{documentCount}</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => handleNav('analytics')}
          >
            <BarChart3 size={16} />
            <span>Analytics</span>
            <span className="nav-badge">{history.length}</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'snowflake' ? 'active' : ''}`}
            onClick={() => handleNav('snowflake')}
          >
            <Cloud size={16} />
            <span>Snowflake DB</span>
            {snowflakeConnected && (
              <span className="live-dot-mini" aria-label="Connected" />
            )}
          </button>
        </nav>

        <div className="nav-group" style={{ flex: 1, minHeight: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingRight: 6,
            }}
          >
            <div className="section-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Clock size={11} />
              History
            </div>
            {history.length > 0 && (
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                title="Clear history"
                onClick={onClearHistory}
                style={{ padding: '2px 6px' }}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div style={{ padding: '8px 10px', fontSize: 12, color: 'var(--text-dim)' }}>
              Recent Snowflake chats appear here.
            </div>
          ) : (
            <div className="history-list">
              {history.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="history-btn"
                  onClick={() => {
                    onSelectHistory(item);
                    onCloseMobile();
                  }}
                >
                  <span className="history-q">{item.question}</span>
                  <span className="history-meta">
                    <span>{item.tone}</span>
                    <span>{Math.round(item.avg_similarity * 100)}%</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sf-mini-card"
            onClick={() => handleNav('snowflake')}
          >
            <div className="sf-mini-icon">
              <Cloud size={15} />
            </div>
            <div className="sf-mini-text">
              <strong>Snowflake Warehouse</strong>
              <span>INSIGHTFLOW_DB</span>
            </div>
            <span className={`sf-dot ${snowflakeConnected ? 'on' : ''}`} />
          </button>

          <button type="button" className="btn theme-btn" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Black'}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
