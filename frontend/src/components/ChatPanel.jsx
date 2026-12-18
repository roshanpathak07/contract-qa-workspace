import { useEffect, useRef, useState } from 'react';
import { clearChat, getChat, sendChatMessage } from '../api.js';

const MAX_CHARS = 2000;

const SUGGESTIONS = [
  'What is the security deposit?',
  'What is the total base rent over the full term?',
  'How do I renew this lease?',
];

export default function ChatPanel({ document }) {
  const documentId = document ? document.id : null;

  const [loaded, setLoaded] = useState({ id: null, error: null }); // which document's history is shown
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState(null);
  const [usedTool, setUsedTool] = useState(() => new Set()); // ids of answers that used the calculator
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);

  // Load saved messages when the selected document changes
  useEffect(() => {
    if (documentId === null) return undefined;
    let cancelled = false;

    getChat(documentId)
      .then((history) => {
        if (cancelled) return;
        setMessages(history);
        setLoaded({ id: documentId, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setMessages([]);
        setLoaded({ id: documentId, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [documentId]);

  // Keep the newest message in view
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending, documentId]);

  if (!document) {
    return (
      <section className="panel">
        <div className="panel-header">Chat</div>
        <div className="panel-body">
          <p className="placeholder">Select or upload a document to ask questions about it.</p>
        </div>
      </section>
    );
  }

  const loading = loaded.id !== documentId;
  const noOverviewYet = document.status !== 'ready';

  async function ask(text) {
    const question = text.trim();
    if (!question || sending || loading) return;
    if (question.length > MAX_CHARS) {
      setError(`Please keep questions under ${MAX_CHARS} characters.`);
      return;
    }

    const askedFor = document.id;
    setSending(true);
    setError(null);
    setPendingQuestion(question);
    setInput('');

    try {
      const result = await sendChatMessage(askedFor, question);
      if (askedFor !== documentId) return; // the user switched documents while waiting
      setMessages((prev) => [...prev, ...result.messages]);
      const answer = result.messages.find((m) => m.role === 'assistant');
      if (answer && result.toolCalls?.length > 0) {
        setUsedTool((prev) => new Set(prev).add(answer.id));
      }
    } catch (err) {
      if (askedFor === documentId) {
        setError(err.message);
        setInput(question); // give the question back so it can be retried
      }
    } finally {
      setSending(false);
      setPendingQuestion(null);
    }
  }

  async function handleClear() {
    if (!window.confirm('Delete all saved messages for this document?')) return;
    setError(null);
    try {
      await clearChat(document.id);
      setMessages([]);
      setUsedTool(new Set());
    } catch (err) {
      setError(err.message);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask(input);
    }
  }

  return (
    <section className="panel">
      <div className="panel-header chat-header">
        <span>Chat</span>
        {messages.length > 0 && (
          <button type="button" className="link" onClick={handleClear} disabled={sending}>
            Clear chat
          </button>
        )}
      </div>

      <div className="panel-body chat-body">
        {loading && <p className="placeholder">Loading chat…</p>}

        {!loading && loaded.error && <p className="placeholder">{loaded.error}</p>}

        {!loading && !loaded.error && messages.length === 0 && !pendingQuestion && (
          <div className="chat-empty">
            <p className="placeholder">
              Ask about clauses, obligations or multi-year costs in{' '}
              <strong>{document.original_name}</strong>.
            </p>
            {noOverviewYet && (
              <p className="placeholder">
                Tip: this document has no overview yet. Chat works, but saved details help the answers.
              </p>
            )}
            <div className="suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => ask(s)} disabled={sending}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {!loading &&
          messages.map((m) => (
            <div key={m.id} className={`bubble ${m.role}`}>
              <div className="bubble-text">{m.content}</div>
              {m.role === 'assistant' && usedTool.has(m.id) && (
                <div className="bubble-tag">Calculated with rent tool</div>
              )}
            </div>
          ))}

        {pendingQuestion && (
          <>
            <div className="bubble user">
              <div className="bubble-text">{pendingQuestion}</div>
            </div>
            <div className="bubble assistant">
              <div className="bubble-text muted">Thinking…</div>
            </div>
          </>
        )}

        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="notice" role="alert">
          <span>{error}</span>
          <button type="button" className="link" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="chat-input">
        <textarea
          rows={2}
          placeholder="Ask a question about this agreement…"
          value={input}
          maxLength={MAX_CHARS}
          disabled={sending || loading}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          type="button"
          className="btn primary"
          disabled={sending || loading || input.trim() === ''}
          onClick={() => ask(input)}
        >
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </section>
  );
}
