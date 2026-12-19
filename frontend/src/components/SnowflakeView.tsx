import React from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  KeyRound,
  RefreshCw,
  Server,
  Table2,
  User,
} from 'lucide-react';
import type { SnowflakeStatusResponse } from '../types';

interface SnowflakeViewProps {
  status: SnowflakeStatusResponse | null;
  loading: boolean;
  onTestConnection: () => void;
  onCopy: (text: string, key: string) => void;
  copiedKey: string | null;
}

const PUBLIC_KEY_SQL = `USE ROLE ACCOUNTADMIN;
ALTER USER ronakgupta2407 SET RSA_PUBLIC_KEY = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAusw486AMEzIT1HAq7i02q9lRrESXoD76U+fweT3s2NGdC6Yo8Uyin+jau/unM9dp6iQz1LQgqAJej0on8XS4W4pn0Ajsfz6QhudFJ23gkCOmMLkYKuV7PXkrnvqOOxlsHaXqPl9dA6iTHBcjpmPa/eBgX1bGINw8jcqtkAlywka8lHsvYo8V1H7ZMpd6PTjZjMhSJioTEj4Mdn56eZf1I5qiMC0Ep7Tv2QCnyhmuO0Wx42gETfcqQgoFZ19isLtOD0ANN1WODnwAH8BQajQG3e+FCMmCTtjcp00AHd0o6hkKmJ7dKCn+l8ILFvRmjlqihYhyYVur/sOjkPTOLqfBrwIDAQAB';`;

export const SnowflakeView: React.FC<SnowflakeViewProps> = ({
  status,
  loading,
  onTestConnection,
  onCopy,
  copiedKey,
}) => {
  const connected = Boolean(status?.connected);
  const cfg = status?.config;
  const info = status?.info;

  return (
    <div className="view-container">
      <div className="card">
        <div className="card-title-row">
          <div className="card-title">
            <Database size={18} style={{ color: 'var(--cyan)' }} />
            <span>Snowflake Warehouse Connection</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className={`status-pill ${connected ? 'live' : 'demo'}`}>
              <span className="status-dot" />
              {connected ? 'Connected' : status ? 'Action Needed' : 'Not Tested'}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onTestConnection}
              disabled={loading}
            >
              <RefreshCw size={13} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Testing...' : 'Test Connection'}</span>
            </button>
          </div>
        </div>

        <div className="kpi-grid" style={{ marginTop: 8 }}>
          <div className="kpi-card">
            <div className="kpi-top">
              <span>Account Identifier</span>
              <Server size={15} style={{ color: 'var(--accent)' }} />
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 15, fontWeight: 600 }}>
              {info?.account || cfg?.account || 'VZSRJCL-FL81592'}
            </div>
            <div className="kpi-sub">Configured in backend/.env</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span>Username</span>
              <User size={15} style={{ color: 'var(--cyan)' }} />
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 15, fontWeight: 600 }}>
              {info?.user || cfg?.user || 'ronakgupta2407'}
            </div>
            <div className="kpi-sub">Role: {info?.role || 'Default'}</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span>Database / Schema</span>
              <Database size={15} style={{ color: 'var(--emerald)' }} />
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 14, fontWeight: 600 }}>
              {info?.database_name || cfg?.database || 'INSIGHTFLOW_DB'}
            </div>
            <div className="kpi-sub">
              Schema: {info?.schema_name || cfg?.schema || 'SUPPORT_SCHEMA'}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span>Auth Mode</span>
              <KeyRound size={15} style={{ color: 'var(--amber)' }} />
            </div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>
              {cfg?.auth_mode === 'password' ? 'Password' : 'RSA Key Pair'}
            </div>
            <div className="kpi-sub">
              {cfg?.private_key_found ? 'keys/rsa_key.p8 detected' : 'Public/private key ready'}
            </div>
          </div>
        </div>
      </div>

      {status && !connected && status.error && (
        <div className="alert-banner info" style={{ flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Connection error:</strong> {status.error}
            </div>
          </div>
          {status.error.includes('JWT') && (
            <div className="card" style={{ width: '100%', padding: 14 }}>
              <div className="card-title-row" style={{ marginBottom: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Run this once in Snowsight SQL Worksheet to authorize your RSA public key:
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onCopy(PUBLIC_KEY_SQL, 'sf-sql')}
                >
                  {copiedKey === 'sf-sql' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedKey === 'sf-sql' ? 'Copied' : 'Copy SQL'}</span>
                </button>
              </div>
              <pre className="code-block">{PUBLIC_KEY_SQL}</pre>
            </div>
          )}
        </div>
      )}

      {connected && (
        <div className="card">
          <div className="card-title-row">
            <div className="card-title">
              <Table2 size={17} style={{ color: 'var(--emerald)' }} />
              <span>Available Tables ({status?.tables?.length ?? 0})</span>
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <CheckCircle2 size={14} style={{ color: 'var(--emerald)' }} />
              Warehouse: {info?.warehouse || cfg?.warehouse}
            </span>
          </div>

          {!status?.tables || status.tables.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Connected cleanly! No tables found yet in{' '}
              <code>
                {info?.database_name}.{info?.schema_name}
              </code>
              .
            </div>
          ) : (
            <div className="filter-pills">
              {status.tables.map((t) => (
                <span key={t} className="source-tag">
                  <Table2 size={12} />
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
