import { useCallback, useEffect, useState } from 'react';
import DocumentList from './components/DocumentList.jsx';
import OverviewPanel from './components/OverviewPanel.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import { deleteDocument, generateOverview, listDocuments, uploadDocument } from './api.js';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const SELECTED_KEY = 'selectedDocumentId';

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

function readSavedSelection() {
  try {
    const value = Number(localStorage.getItem(SELECTED_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export default function App() {
  const health = useHealth();

  const [documents, setDocuments] = useState([]);
  const [listState, setListState] = useState('loading'); // loading | ok | error
  const [selectedId, setSelectedId] = useState(readSavedSelection);
  const [generating, setGenerating] = useState(() => new Set());
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);

  const reload = useCallback(async () => {
    try {
      setDocuments(await listDocuments());
      setListState('ok');
    } catch {
      setListState('error');
    }
  }, []);

  // Initial load. State is set only after the request finishes, and ignored if we unmounted.
  useEffect(() => {
    let cancelled = false;
    listDocuments()
      .then((docs) => {
        if (cancelled) return;
        setDocuments(docs);
        setListState("ok");
      })
      .catch(() => {
        if (!cancelled) setListState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // The saved choice may point at a document that no longer exists, so fall back to the newest
  const activeDoc = documents.find((d) => d.id === selectedId) || documents[0] || null;

  function selectDocument(id) {
    setSelectedId(id);
    try {
      localStorage.setItem(SELECTED_KEY, String(id));
    } catch {
      /* storage unavailable, selection just won't survive a refresh */
    }
  }

  async function runOverview(id, name) {
    setGenerating((prev) => new Set(prev).add(id));
    try {
      await generateOverview(id);
    } catch (err) {
      setNotice(`Could not analyze "${name}": ${err.message}`);
    } finally {
      setGenerating((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      await reload();
    }
  }

  async function handleUpload(file) {
    setNotice(null);

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.txt')) {
      setNotice('Only PDF or TXT files are allowed.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setNotice('File is too large. Maximum size is 10 MB.');
      return;
    }

    setUploading(true);
    try {
      const doc = await uploadDocument(file);
      await reload();
      selectDocument(doc.id);
      runOverview(doc.id, doc.original_name); // runs in the background; the badge shows progress
    } catch (err) {
      setNotice(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id) {
    const doc = documents.find((d) => d.id === id);
    const name = doc ? doc.original_name : "this document";
    if (!window.confirm(`Delete "${name}" with its overview and chat? This cannot be undone.`)) return;

    setNotice(null);
    try {
      await deleteDocument(id);
      if (selectedId === id) {
        setSelectedId(null);
        try {
          localStorage.removeItem(SELECTED_KEY);
        } catch {
          /* storage unavailable, nothing to clear */
        }
      }
      await reload();
    } catch (err) {
      setNotice(err.message);
    }
  }

  function handleRetry(id) {
    const doc = documents.find((d) => d.id === id);
    setNotice(null);
    runOverview(id, doc ? doc.original_name : `document ${id}`);
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Contract Q&amp;A Workspace</h1>
        <div className="status">
          <StatusBadges health={health} />
        </div>
      </header>

      <main className="workspace">
        <DocumentList
          documents={documents}
          listState={listState}
          activeId={activeDoc ? activeDoc.id : null}
          generating={generating}
          uploading={uploading}
          notice={notice}
          onDismissNotice={() => setNotice(null)}
          onSelect={selectDocument}
          onUpload={handleUpload}
          onRetry={handleRetry}
          onDelete={handleDelete}
          onReload={reload}
        />
        <OverviewPanel
          document={activeDoc}
          analyzing={activeDoc ? generating.has(activeDoc.id) : false}
          onChanged={reload}
        />
        <ChatPanel document={activeDoc} />
      </main>
    </div>
  );
}
