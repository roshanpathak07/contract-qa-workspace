import { useEffect, useState } from 'react';
import DocumentList from './components/DocumentList.jsx';
import OverviewPanel from './components/OverviewPanel.jsx';
import ChatPanel from './components/ChatPanel.jsx';

// Shows whether the backend, database and AI key are reachable
function useHealth() {
  const [health, setHealth] = useState({ state: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setHealth({ state: 'ok', data }))
      .catch((err) => {
        if (err.name !== 'AbortError') setHealth({ state: 'error' });
      });

    return () => controller.abort();
  }, []);

  return health;
}

function StatusBadges({ health }) {
  if (health.state === 'loading') {
    return <span className="badge">Checking server…</span>;
  }
  if (health.state === 'error') {
    return <span className="badge bad">Server unreachable. Is the backend running?</span>;
  }
  const { database, geminiKeyConfigured } = health.data;
  return (
    <>
      <span className="badge ok">Server connected</span>
      <span className={`badge ${database === 'ok' ? 'ok' : 'bad'}`}>
        Database {database === 'ok' ? 'ok' : 'error'}
      </span>
      <span className={`badge ${geminiKeyConfigured ? 'ok' : 'bad'}`}>
        AI key {geminiKeyConfigured ? 'set' : 'missing'}
      </span>
    </>
  );
}

export default function App() {
  const health = useHealth();

  return (
    <div className="app">
      <header className="app-header">
        <h1>Contract Q&amp;A Workspace</h1>
        <div className="status">
          <StatusBadges health={health} />
        </div>
      </header>

      <main className="workspace">
        <DocumentList />
        <OverviewPanel />
        <ChatPanel />
      </main>
    </div>
  );
}
