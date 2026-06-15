import { useEffect, useState } from 'react';

export default function SummaryBanner({ summary }) {
  if (!summary) return null;

  const stats = [
    { value: summary.totalAnalyzed, label: 'Alert Types Analyzed', color: 'primary' },
    { value: summary.suppressible, label: 'Suppressible', color: 'success' },
    { value: summary.truePositives, label: 'True Positives', color: 'danger' },
    { value: summary.reviewNeeded, label: 'Review Needed', color: 'warning' },
    { value: `${summary.volumeReduction}%`, label: 'Volume Reduction', color: 'success' },
  ];

  return (
    <div className="summary-banner glass-card">
      <div className="summary-grid">
        {stats.map((stat, i) => (
          <AnimatedStat key={i} {...stat} delay={i * 100} />
        ))}
      </div>
    </div>
  );
}

function AnimatedStat({ value, label, color, delay }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div className="summary-stat" style={{ animationDelay: `${delay}ms` }}>
      <div
        className={`summary-stat__value summary-stat__value--${color}`}
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? 'scale(1)' : 'scale(0.8)',
          transition: 'all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        {value}
      </div>
      <div className="summary-stat__label">{label}</div>
    </div>
  );
}
