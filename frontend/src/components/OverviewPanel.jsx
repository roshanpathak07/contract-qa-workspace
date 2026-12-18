export default function OverviewPanel({ document }) {
  return (
    <section className="panel">
      <div className="panel-header">Overview</div>
      <div className="panel-body">
        {document ? (
          <p>
            Selected: <strong>{document.original_name}</strong> (id {document.id})
          </p>
        ) : (
          <p className="placeholder">Select or upload a document.</p>
        )}
        <p className="placeholder">The editable AI overview and preview come in Step 10.</p>
      </div>
    </section>
  );
}
