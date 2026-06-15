import { useState, useEffect } from 'react';

export default function StatusIndicator({ loading }) {
  if (!loading) return null;

  const steps = [
    { label: 'Querying Splunk for notable events...', delay: 0 },
    { label: 'Analyzing time distribution patterns...', delay: 800 },
    { label: 'Classifying alert groups with AI...', delay: 1600 },
  ];

  return (
    <div className="status-indicator">
      {steps.map((step, i) => (
        <StatusStep key={i} label={step.label} delay={step.delay} />
      ))}
    </div>
  );
}

function StatusStep({ label, delay }) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setActive(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div className={`status-step ${active ? 'status-step--active' : ''}`}>
      <span className={`status-dot ${active ? 'status-dot--active' : ''}`} />
      {label}
    </div>
  );
}
