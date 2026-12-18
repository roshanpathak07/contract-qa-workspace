import { useRef } from 'react';

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

function statusInfo(doc, busy) {
  if (busy) return { label: 'Analyzing…', cls: 'busy' };
  if (doc.status === 'ready') return { label: 'Ready', cls: 'ok' };
  if (doc.status === 'failed') return { label: 'Failed', cls: 'bad' };
  return { label: 'Not analyzed', cls: '' };
}

export default function DocumentList({
  documents,
  listState,
  activeId,
  generating,
  uploading,
  notice,
  onDismissNotice,
  onSelect,
  onUpload,
  onRetry,
  onReload,
  onDelete,
}) {
  const inputRef = useRef(null);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = ''; // lets the same file be chosen again later
    if (file) onUpload(file);
  }

  return (
    <section className="panel">
      <div className="panel-header">Documents</div>

      <div className="upload-box">
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          onChange={handleFileChange}
          hidden
        />
        <button
          type="button"
          className="btn primary"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? 'Uploading…' : 'Upload agreement'}
        </button>
        <p className="hint">PDF or TXT, up to 10 MB</p>
      </div>

      {notice && (
        <div className="notice" role="alert">
          <span>{notice}</span>
          <button type="button" className="link" onClick={onDismissNotice}>
            Dismiss
          </button>
        </div>
      )}

      <div className="panel-body doc-list">
        {listState === 'loading' && <p className="placeholder">Loading documents…</p>}

        {listState === 'error' && (
          <p className="placeholder">
            Could not load documents.{' '}
            <button type="button" className="link" onClick={onReload}>
              Try again
            </button>
          </p>
        )}

        {listState === 'ok' && documents.length === 0 && (
          <p className="placeholder">No documents yet. Upload an agreement to get started.</p>
        )}

        <ul>
          {documents.map((doc) => {
            const busy = generating.has(doc.id);
            const status = statusInfo(doc, busy);
            const needsOverview = !busy && doc.status !== 'ready';
            return (
              <li key={doc.id} className={doc.id === activeId ? 'doc active' : 'doc'}>
                <button type="button" className="doc-main" onClick={() => onSelect(doc.id)}>
                  <span className="doc-name" title={doc.original_name}>
                    {doc.original_name}
                  </span>
                  <span className="doc-meta">
                    {formatSize(doc.size_bytes)} · {formatDate(doc.created_at)}
                  </span>
                  <span className={`badge ${status.cls}`}>{status.label}</span>
                </button>
                <div className="doc-actions">
                  {needsOverview && doc.status === 'failed' && doc.error_message && (
                    <span className="doc-error">{doc.error_message}</span>
                  )}
                  <div className="doc-links">
                    {needsOverview && (
                      <button type="button" className="link" onClick={() => onRetry(doc.id)}>
                        Generate overview
                      </button>
                    )}
                    <button
                      type="button"
                      className="link danger"
                      disabled={busy}
                      onClick={() => onDelete(doc.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
