import { useState, useCallback } from 'react';
import Dashboard from './components/Dashboard';
import './App.css';

function App() {
  const [alertGroups, setAlertGroups] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const handleAnalyze = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAlertGroups([]);
    setSummary(null);

    try {
      const res = await fetch('/api/analyze', { method: 'POST' });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server error: ${res.status}`);
      }
      const data = await res.json();
      setAlertGroups(data.alertGroups);
      setSummary(data.summary);
      addToast(`Analysis complete — ${data.alertGroups.length} alert groups processed`);
    } catch (err) {
      setError(err.message);
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const handleSaveRule = useCallback(async (alertName, suppressionSpl) => {
    try {
      const res = await fetch('/api/save-rule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          saved_search_name: alertName,
          suppression_spl: suppressionSpl,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server error: ${res.status}`);
      }

      const data = await res.json();
      addToast(data.message);
    } catch (err) {
      addToast(`Failed to save rule: ${err.message}`, 'error');
    }
  }, [addToast]);

  return (
    <div className="app">
      <Dashboard
        alertGroups={alertGroups}
        summary={summary}
        loading={loading}
        error={error}
        onAnalyze={handleAnalyze}
        onSaveRule={handleSaveRule}
      />

      {/* Toast notifications */}
      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map(toast => (
            <div key={toast.id} className={`toast toast--${toast.type}`}>
              {toast.type === 'success' ? '✓' : '✕'} {toast.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
