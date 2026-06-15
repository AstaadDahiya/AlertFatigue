import { useState, useMemo } from 'react';

export default function AlertTable({ alertGroups }) {
  const [sortField, setSortField] = useState('count');
  const [sortDir, setSortDir] = useState('desc');

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const sortedGroups = useMemo(() => {
    const sorted = [...alertGroups].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (sortField === 'count' || sortField === 'confidence') {
        aVal = Number(aVal) || 0;
        bVal = Number(bVal) || 0;
      } else {
        aVal = String(aVal || '').toLowerCase();
        bVal = String(bVal || '').toLowerCase();
      }

      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [alertGroups, sortField, sortDir]);

  if (!alertGroups.length) return null;

  const columns = [
    { key: 'alertName', label: 'Alert Name' },
    { key: 'count', label: 'Trigger Count' },
    { key: 'srcIps', label: 'Top Source IP' },
    { key: 'timePattern', label: 'Time Pattern' },
    { key: 'classification', label: 'AI Classification' },
    { key: 'confidence', label: 'Confidence' },
  ];

  const getRowClass = (classification) => {
    switch (classification) {
      case 'FALSE_POSITIVE': return 'row row--fp';
      case 'TRUE_POSITIVE': return 'row row--tp';
      case 'REVIEW_NEEDED': return 'row row--review';
      default: return 'row';
    }
  };

  const getBadgeClass = (classification) => {
    switch (classification) {
      case 'FALSE_POSITIVE': return 'badge badge--fp';
      case 'TRUE_POSITIVE': return 'badge badge--tp';
      case 'REVIEW_NEEDED': return 'badge badge--review';
      default: return 'badge';
    }
  };

  const formatClassification = (c) => {
    switch (c) {
      case 'FALSE_POSITIVE': return '✓ False Positive';
      case 'TRUE_POSITIVE': return '⚠ True Positive';
      case 'REVIEW_NEEDED': return '◉ Review Needed';
      default: return c;
    }
  };

  const getConfidenceColor = (c) => {
    if (c >= 0.8) return 'high';
    if (c >= 0.5) return 'mid';
    return 'low';
  };

  return (
    <div className="table-section glass-card">
      <div className="table-section__header">
        <h2 className="table-section__title">Alert Group Analysis</h2>
        <span className="table-section__count">{alertGroups.length} groups</span>
      </div>
      <div className="table-wrapper">
        <table className="alert-table" id="alert-analysis-table">
          <thead>
            <tr>
              {columns.map(col => (
                <th key={col.key} onClick={() => handleSort(col.key)}>
                  {col.label}
                  <span className={`sort-icon ${sortField === col.key ? 'sort-icon--active' : ''}`}>
                    {sortField === col.key ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedGroups.map((group, i) => (
              <tr
                key={group.alertName}
                className={getRowClass(group.classification)}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <td>
                  <span className="alert-name">{group.alertName}</span>
                </td>
                <td>
                  <strong>{group.count.toLocaleString()}</strong>
                </td>
                <td>
                  <span className="ip-list" title={group.srcIps?.join(', ')}>
                    {group.srcIps?.[0] || 'N/A'}
                    {group.srcIps?.length > 1 && ` +${group.srcIps.length - 1}`}
                  </span>
                </td>
                <td>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                    {group.timePattern}
                  </span>
                </td>
                <td>
                  <span className={getBadgeClass(group.classification)}>
                    {formatClassification(group.classification)}
                  </span>
                </td>
                <td>
                  <div className="confidence-bar">
                    <div className="confidence-bar__track">
                      <div
                        className={`confidence-bar__fill confidence-bar__fill--${getConfidenceColor(group.confidence)}`}
                        style={{ width: `${group.confidence * 100}%` }}
                      />
                    </div>
                    <span className="confidence-bar__value">
                      {Math.round(group.confidence * 100)}%
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
