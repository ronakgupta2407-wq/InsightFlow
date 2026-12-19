import React, { useMemo, useState } from 'react';
import {
  Database,
  FilePlus2,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { DocumentChunk } from '../types';

interface KnowledgeBaseViewProps {
  documents: DocumentChunk[];
  loading: boolean;
  onRefresh: () => void;
  onAddDocument: (doc: DocumentChunk) => Promise<boolean>;
  onDeleteDocument: (chunkId: string) => Promise<void>;
  effectiveMode: 'live' | 'demo';
}

export const KnowledgeBaseView: React.FC<KnowledgeBaseViewProps> = ({
  documents,
  loading,
  onRefresh,
  onAddDocument,
  onDeleteDocument,
  effectiveMode,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSource, setSelectedSource] = useState<string>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [chunkId, setChunkId] = useState('');
  const [sourceFile, setSourceFile] = useState('');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const sources = useMemo(() => {
    const unique = Array.from(new Set(documents.map((d) => d.source_file))).sort();
    return unique;
  }, [documents]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return documents.filter((doc) => {
      const matchesSource = selectedSource === 'ALL' || doc.source_file === selectedSource;
      const matchesSearch =
        !q ||
        doc.chunk_id.toLowerCase().includes(q) ||
        doc.source_file.toLowerCase().includes(q) ||
        doc.text.toLowerCase().includes(q);
      return matchesSource && matchesSearch;
    });
  }, [documents, searchTerm, selectedSource]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const id = chunkId.trim() || `chunk_${Date.now()}`;
    const src = sourceFile.trim();
    const content = text.trim();

    if (!src || !content) {
      setFormError('Source file name and document text are required.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onAddDocument({
        chunk_id: id,
        source_file: src,
        text: content,
      });
      if (ok) {
        setChunkId('');
        setSourceFile('');
        setText('');
        setShowAddForm(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="view-container">
      <div className="kb-toolbar">
        <div className="search-input-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="text-input with-icon"
            placeholder="Filter chunks by ID, source file, or content..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? <X size={15} /> : <Plus size={15} />}
            <span>{showAddForm ? 'Cancel' : 'Add Chunk'}</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form className="card" onSubmit={handleCreate}>
          <div className="card-title-row">
            <div className="card-title">
              <FilePlus2 size={17} style={{ color: 'var(--accent)' }} />
              <span>Upsert Document Chunk ({effectiveMode ? 'INSIGHTFLOW_DB' : 'INSIGHTFLOW_DB'})</span>
            </div>
          </div>

          <div className="add-doc-form">
            <div className="form-field">
              <label className="form-label" htmlFor="doc-source">
                Source File *
              </label>
              <input
                id="doc-source"
                className="text-input"
                placeholder="e.g. warranty_policy.txt"
                value={sourceFile}
                onChange={(e) => setSourceFile(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="doc-id">
                Chunk ID (optional)
              </label>
              <input
                id="doc-id"
                className="text-input"
                placeholder="Auto-generated if left blank"
                value={chunkId}
                onChange={(e) => setChunkId(e.target.value)}
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="doc-text">
                Chunk Content *
              </label>
              <textarea
                id="doc-text"
                className="composer-textarea"
                placeholder="Enter policy text, FAQ answer, or knowledge snippet to embed..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          {formError && (
            <div style={{ color: 'var(--rose)', fontSize: 12.5, marginTop: 10 }}>
              {formError}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
            <button
              type="button"
              className="btn"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
              <span>{submitting ? 'Embedding...' : 'Save Chunk'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="filter-pills">
        <button
          type="button"
          className={`filter-pill ${selectedSource === 'ALL' ? 'active' : ''}`}
          onClick={() => setSelectedSource('ALL')}
        >
          All Sources ({documents.length})
        </button>
        {sources.map((src) => {
          const count = documents.filter((d) => d.source_file === src).length;
          return (
            <button
              key={src}
              type="button"
              className={`filter-pill ${selectedSource === src ? 'active' : ''}`}
              onClick={() => setSelectedSource(src)}
            >
              {src} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Database size={22} />
          </div>
          <div className="empty-title">No matching chunks found</div>
          <div className="empty-desc">
            Try clearing your search filter or add a new document chunk to index it for retrieval.
          </div>
        </div>
      ) : (
        <div className="results-grid">
          {filtered.map((doc) => (
            <article key={doc.chunk_id} className="result-card">
              <div className="result-top">
                <span className="source-tag" title={doc.source_file}>
                  <FileText size={12} />
                  {doc.source_file}
                </span>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  title={`Delete ${doc.chunk_id}`}
                  onClick={() => onDeleteDocument(doc.chunk_id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <p className="result-text">{doc.text}</p>
              <div className="result-footer">
                <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>
                  id: {doc.chunk_id}
                </span>
                <span>{doc.text.length} chars</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
