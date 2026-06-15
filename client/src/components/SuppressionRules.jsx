import { useState, useCallback } from 'react';

export default function SuppressionRules({ alertGroups, onSaveRule }) {
  const falsePositives = alertGroups.filter(g => g.classification === 'FALSE_POSITIVE' && g.suppressionSpl);

  if (!falsePositives.length) return null;

  return (
    <div className="rules-section glass-card">
      <div className="rules-section__header">
        <h2 className="rules-section__title">Generated Suppression Rules</h2>
        <span className="table-section__count">{falsePositives.length} rules</span>
      </div>
      <div className="rules-list">
        {falsePositives.map((group, i) => (
          <RuleCard
            key={group.alertName}
            group={group}
            index={i}
            onSaveRule={onSaveRule}
          />
        ))}
      </div>
    </div>
  );
}

function RuleCard({ group, index, onSaveRule }) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(group.suppressionSpl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = group.suppressionSpl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [group.suppressionSpl]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      await onSaveRule(group.alertName, group.suppressionSpl);
      setSaved(true);
    } catch {
      // Error handled by parent
    } finally {
      setSaving(false);
    }
  }, [group.alertName, group.suppressionSpl, onSaveRule]);

  const splTokens = (spl) => {
    // Tokenize SPL for safe highlighting without dangerouslySetInnerHTML
    const tokens = [];
    const regex = /("(?:[^"\\]|\\.)*")|(\b(?:NOT|AND|OR|IN|WHERE)\b)|(\b(?:src_ip|alert_name|index|count|values|stats|timechart)\b)|(=)|([^"=\s]+|\s+)/g;
    let match;
    while ((match = regex.exec(spl)) !== null) {
      if (match[1]) tokens.push({ type: 'str', text: match[1] });
      else if (match[2]) tokens.push({ type: 'kw', text: match[2] });
      else if (match[3]) tokens.push({ type: 'fn', text: match[3] });
      else if (match[4]) tokens.push({ type: 'op', text: match[4] });
      else tokens.push({ type: 'text', text: match[0] });
    }
    return tokens;
  };

  return (
    <div className="rule-card" style={{ animationDelay: `${index * 100}ms` }}>
      <div className="rule-card__header">
        <span className="rule-card__name">⊘ {group.alertName}</span>
        <span className="rule-card__confidence">
          Confidence: {Math.round(group.confidence * 100)}%
        </span>
      </div>

      <p className="rule-card__reason">{group.reason}</p>

      <div className="code-block" style={{ position: 'relative' }}>
        <code>
          {splTokens(group.suppressionSpl).map((tok, i) => (
            tok.type === 'text'
              ? <span key={i}>{tok.text}</span>
              : <span key={i} className={tok.type}>{tok.text}</span>
          ))}
        </code>
      </div>

      <div className="rule-card__actions">
        <button
          className="btn btn--ghost btn--sm"
          onClick={handleCopy}
          id={`copy-rule-${index}`}
        >
          {copied ? '✓ Copied!' : '⧉ Copy SPL'}
        </button>

        <button
          className={`btn btn--sm ${saved ? 'btn--ghost' : 'btn--success'}`}
          onClick={handleSave}
          disabled={saving || saved}
          id={`save-rule-${index}`}
        >
          {saving && (
            <span className="analyze-btn__spinner" style={{ width: 14, height: 14, borderWidth: 1.5 }} />
          )}
          {saved ? '✓ Saved to Splunk' : saving ? 'Saving...' : '⬆ Save to Splunk'}
        </button>
      </div>
    </div>
  );
}
