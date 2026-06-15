import { useState, useEffect } from 'react';
import StatusIndicator from './StatusIndicator';
import SummaryBanner from './SummaryBanner';
import AlertTable from './AlertTable';
import SuppressionRules from './SuppressionRules';

export default function Dashboard({ alertGroups, summary, loading, error, onAnalyze, onSaveRule }) {
  const [mode, setMode] = useState('demo');

  useEffect(() => {
    fetch('/api/health')
      .then(r => r.json())
      .then(data => setMode(data.mode || 'demo'))
      .catch(() => setMode('unknown'));
  }, []);

  return (
    <>
      {/* ── Header ── */}
      <header className="header">
        <div className="header__brand">
          <div className="header__logo" aria-hidden="true">
            <div className="header__logo-ring header__logo-ring--outer" />
            <div className="header__logo-ring" />
            <div className="header__logo-sweep" />
            <div className="header__logo-dot" />
          </div>
          <div>
            <h1 className="header__title">AlertFatigue</h1>
            <p className="header__subtitle">Intelligent Alert Triage & Suppression</p>
          </div>
        </div>
        <div className="header__mode">
          <span className={`header__mode-dot ${mode === 'live' ? 'header__mode-dot--live' : ''}`} />
          {mode === 'live' ? 'Splunk Connected' : mode === 'demo' ? 'Demo Mode' : 'Connecting...'}
        </div>
      </header>

      {/* ── Analyze Section ── */}
      <section className="analyze-section" aria-label="Alert analysis controls">
        <div className="analyze-card glass-card">
          <div className="analyze-card__info">
            <h2 className="analyze-card__title">Analyze My Alerts</h2>
            <p className="analyze-card__desc">
              Query Splunk notable events, analyze patterns, and classify with Foundation-Sec AI
            </p>
          </div>
          <button
            className={`btn btn--primary analyze-btn ${loading ? 'analyze-btn--loading' : ''}`}
            onClick={onAnalyze}
            disabled={loading}
            id="analyze-button"
          >
            {loading ? (
              <>
                <span className="analyze-btn__spinner" />
                Analyzing...
              </>
            ) : (
              <>
                <span className="btn-icon">⚡</span>
                Run Analysis
              </>
            )}
          </button>
        </div>

        {loading && <StatusIndicator loading={loading} />}
      </section>

      {/* ── Error State ── */}
      {error && (
        <div className="error-card">
          <span className="error-card__icon">⚠</span>
          <div className="error-card__content">
            <div className="error-card__title">Analysis Failed</div>
            <div className="error-card__message">{error}</div>
          </div>
        </div>
      )}

      {/* ── Summary Banner ── */}
      <SummaryBanner summary={summary} />

      {/* ── Loading Skeleton ── */}
      {loading && (
        <div className="table-section glass-card" style={{ marginBottom: 'var(--space-xl)' }}>
          <div className="table-section__header">
            <h2 className="table-section__title">Analyzing Alert Groups...</h2>
          </div>
          <div style={{ padding: '0 var(--space-md) var(--space-md)' }}>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton-row" style={{ animationDelay: `${i * 100}ms` }}>
                {Array.from({ length: 6 }, (_, j) => (
                  <div key={j} className="skeleton skeleton-cell" style={{ opacity: 1 - i * 0.1 }} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Alert Table ── */}
      <AlertTable alertGroups={alertGroups} />

      {/* ── Suppression Rules ── */}
      <SuppressionRules alertGroups={alertGroups} onSaveRule={onSaveRule} />

      {/* ── Empty State ── */}
      {!loading && !error && !alertGroups.length && (
        <div className="empty-state">
          <div className="empty-state__icon">🛡</div>
          <h3 className="empty-state__title">Ready to Analyze</h3>
          <p className="empty-state__desc">
            Click "Run Analysis" to query your Splunk notable events and classify alert patterns using Foundation-Sec AI.
          </p>
        </div>
      )}
    </>
  );
}
