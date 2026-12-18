import { useEffect, useState } from 'react';
import { generateOverview, getDocumentText, getOverview, saveOverview } from '../api.js';

const EMPTY_FORM = {
  parties: '',
  effective_date: '',
  end_date: '',
  base_monthly_cost: '',
  currency: '',
  annual_escalation_percent: '',
  renewal_terms: '',
  summary: '',
};

// Database values -> text for the inputs
function toForm(overview) {
  if (!overview) return { ...EMPTY_FORM };
  const form = {};
  for (const key of Object.keys(EMPTY_FORM)) {
    const value = overview[key];
    form[key] = value === null || value === undefined ? '' : String(value);
  }
  return form;
}

// Form text -> values for the API (empty text becomes null)
function toPayload(form) {
  const text = (v) => (v.trim() === '' ? null : v.trim());
  const num = (v) => (v.trim() === '' ? null : Number(v));
  return {
    parties: text(form.parties),
    effective_date: text(form.effective_date),
    end_date: text(form.end_date),
    base_monthly_cost: num(form.base_monthly_cost),
    currency: text(form.currency),
    annual_escalation_percent: num(form.annual_escalation_percent),
    renewal_terms: text(form.renewal_terms),
    summary: text(form.summary),
  };
}

// Checks done in the browser for quick feedback. The server validates again.
function validate(form) {
  const errors = {};
  for (const key of ['base_monthly_cost', 'annual_escalation_percent']) {
    const v = form[key].trim();
    if (v !== '' && !Number.isFinite(Number(v))) errors[key] = 'Enter a number.';
  }
  if (!errors.base_monthly_cost && Number(form.base_monthly_cost) < 0) {
    errors.base_monthly_cost = 'Cannot be negative.';
  }
  const pct = form.annual_escalation_percent.trim();
  if (!errors.annual_escalation_percent && pct !== '' && (Number(pct) < 0 || Number(pct) > 100)) {
    errors.annual_escalation_percent = 'Must be between 0 and 100.';
  }
  for (const key of ['effective_date', 'end_date']) {
    const v = form[key].trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const d = new Date(`${v}T00:00:00Z`);
      if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
        errors[key] = 'Not a real date.';
      }
    }
  }
  return errors;
}

function Field({ label, error, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

function Preview({ document }) {
  const isPdf = document.mime_type === 'application/pdf';
  const [text, setText] = useState({ id: null, value: '', error: null });

  useEffect(() => {
    if (isPdf) return undefined;
    let cancelled = false;
    getDocumentText(document.id)
      .then((value) => {
        if (!cancelled) setText({ id: document.id, value, error: null });
      })
      .catch((err) => {
        if (!cancelled) setText({ id: document.id, value: '', error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [document.id, isPdf]);

  if (isPdf) {
    return (
      <iframe
        key={document.id}
        className="preview-frame"
        title={`Preview of ${document.original_name}`}
        src={`/api/documents/${document.id}/file`}
      />
    );
  }
  if (text.id !== document.id) return <p className="placeholder">Loading preview…</p>;
  if (text.error) return <p className="placeholder">{text.error}</p>;
  return <pre className="preview-text">{text.value}</pre>;
}

export default function OverviewPanel({ document, analyzing, onChanged }) {
  const [tab, setTab] = useState('overview'); // overview | preview
  const [state, setState] = useState({ id: null, status: 'loading' }); // loading | ready | missing | error
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null); // { type: 'ok' | 'error', text }
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const documentId = document ? document.id : null;
  const documentStatus = document ? document.status : null;

  // Load the saved overview whenever the selected document (or its analysis state) changes
  useEffect(() => {
    if (documentId === null) return undefined;
    let cancelled = false;

    getOverview(documentId)
      .then((overview) => {
        if (cancelled) return;
        setSaved(overview);
        setForm(toForm(overview));
        setErrors({});
        setMessage(null);
        setState({ id: documentId, status: overview ? 'ready' : 'missing' });
      })
      .catch((err) => {
        if (cancelled) return;
        setMessage({ type: 'error', text: err.message });
        setState({ id: documentId, status: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [documentId, documentStatus, analyzing]);

  if (!document) {
    return (
      <section className="panel">
        <div className="panel-header">Overview</div>
        <div className="panel-body">
          <p className="placeholder">Select or upload a document.</p>
        </div>
      </section>
    );
  }

  const loading = state.id !== documentId || state.status === 'loading';
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(saved));

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setMessage(null);
  }

  async function handleSave() {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage({ type: 'error', text: 'Please fix the highlighted fields.' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const overview = await saveOverview(document.id, toPayload(form));
      setSaved(overview);
      setForm(toForm(overview));
      setState({ id: document.id, status: 'ready' });
      setMessage({ type: 'ok', text: 'Saved.' });
      onChanged();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleRegenerate() {
    const warning = saved?.is_edited
      ? 'Regenerating replaces your corrections with a fresh AI reading. Continue?'
      : 'Run the AI analysis again?';
    if (!window.confirm(warning)) return;

    setRegenerating(true);
    setMessage(null);
    try {
      const overview = await generateOverview(document.id);
      setSaved(overview);
      setForm(toForm(overview));
      setErrors({});
      setState({ id: document.id, status: 'ready' });
      setMessage({ type: 'ok', text: 'Overview regenerated.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setRegenerating(false);
      onChanged();
    }
  }

  const busy = analyzing || regenerating;

  return (
    <section className="panel">
      <div className="panel-header overview-header">
        <span className="doc-title" title={document.original_name}>
          {document.original_name}
        </span>
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            className={tab === 'overview' ? 'tab active' : 'tab'}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'preview'}
            className={tab === 'preview' ? 'tab active' : 'tab'}
            onClick={() => setTab('preview')}
          >
            Preview
          </button>
        </div>
      </div>

      {tab === 'preview' ? (
        <div className="panel-body preview-body">
          <Preview document={document} />
        </div>
      ) : (
        <div className="panel-body">
          {busy && <p className="info">The AI is analyzing this document. This can take up to a minute.</p>}

          {!busy && loading && <p className="placeholder">Loading overview…</p>}

          {!busy && !loading && state.status === 'missing' && (
            <p className="info">
              No overview yet. Use <strong>Generate overview</strong> in the document list, or fill the
              fields below by hand and save.
            </p>
          )}

          {!busy && !loading && state.status === 'error' && (
            <p className="placeholder">Could not load the overview.</p>
          )}

          {!busy && !loading && state.status !== 'error' && (
            <form
              className="overview-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSave();
              }}
            >
              <div className="form-top">
                {saved?.is_edited ? (
                  <span className="badge ok">Corrected by you</span>
                ) : saved ? (
                  <span className="badge">AI-generated</span>
                ) : null}
                {dirty && <span className="badge busy">Unsaved changes</span>}
              </div>

              <Field label="Parties" hint="One per line">
                <textarea
                  rows={3}
                  value={form.parties}
                  onChange={(e) => update('parties', e.target.value)}
                />
              </Field>

              <div className="row">
                <Field label="Effective date" error={errors.effective_date} hint="YYYY-MM-DD">
                  <input
                    value={form.effective_date}
                    onChange={(e) => update('effective_date', e.target.value)}
                  />
                </Field>
                <Field label="End date" error={errors.end_date} hint="YYYY-MM-DD">
                  <input value={form.end_date} onChange={(e) => update('end_date', e.target.value)} />
                </Field>
              </div>

              <div className="row">
                <Field label="Base monthly rent" error={errors.base_monthly_cost} hint="Year 1">
                  <input
                    inputMode="decimal"
                    value={form.base_monthly_cost}
                    onChange={(e) => update('base_monthly_cost', e.target.value)}
                  />
                </Field>
                <Field label="Currency" hint="e.g. USD">
                  <input
                    maxLength={10}
                    value={form.currency}
                    onChange={(e) => update('currency', e.target.value)}
                  />
                </Field>
                <Field label="Annual escalation %" error={errors.annual_escalation_percent}>
                  <input
                    inputMode="decimal"
                    value={form.annual_escalation_percent}
                    onChange={(e) => update('annual_escalation_percent', e.target.value)}
                  />
                </Field>
              </div>

              <Field label="Renewal terms">
                <textarea
                  rows={3}
                  value={form.renewal_terms}
                  onChange={(e) => update('renewal_terms', e.target.value)}
                />
              </Field>

              <Field label="Summary">
                <textarea
                  rows={5}
                  value={form.summary}
                  onChange={(e) => update('summary', e.target.value)}
                />
              </Field>

              {message && (
                <p className={message.type === 'ok' ? 'form-msg ok' : 'form-msg bad'} role="status">
                  {message.text}
                </p>
              )}

              <div className="form-actions">
                <button type="submit" className="btn primary" disabled={!dirty || saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
                {dirty && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setForm(toForm(saved));
                      setErrors({});
                      setMessage(null);
                    }}
                  >
                    Discard changes
                  </button>
                )}
                <button type="button" className="btn" onClick={handleRegenerate} disabled={saving}>
                  Regenerate with AI
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
