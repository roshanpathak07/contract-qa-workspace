export default function ChatPanel({ document }) {
  return (
    <section className="panel">
      <div className="panel-header">Chat</div>
      <div className="panel-body">
        {document ? (
          <p>
            Chat for: <strong>{document.original_name}</strong>
          </p>
        ) : (
          <p className="placeholder">Select or upload a document.</p>
        )}
        <p className="placeholder">The chat interface comes in Step 11.</p>
      </div>
    </section>
  );
}
