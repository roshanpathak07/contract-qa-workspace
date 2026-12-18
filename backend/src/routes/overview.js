import { Router } from 'express';
import { getPool } from '../db/pool.js';
import { extractOverview } from '../services/overviewService.js';

// mergeParams lets this router see :id from the path it is mounted on
const router = Router({ mergeParams: true });

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw httpError('Invalid document id.', 400);
  return id;
}

const OVERVIEW_COLUMNS = `parties, effective_date, end_date, base_monthly_cost, currency,
  annual_escalation_percent, renewal_terms, summary, is_edited, updated_at`;

// GET /api/documents/:id/overview
router.get('/', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const [rows] = await getPool().query(
      `SELECT ${OVERVIEW_COLUMNS} FROM overviews WHERE document_id = ?`,
      [id]
    );
    if (rows.length === 0) throw httpError('No overview has been generated for this document yet.', 404);
    res.json({ overview: rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/documents/:id/overview  (generate, or regenerate after a failure)
router.post('/', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const pool = getPool();

    const [docs] = await pool.query('SELECT extracted_text FROM documents WHERE id = ?', [id]);
    if (docs.length === 0) throw httpError('Document not found.', 404);

    await pool.query(
      "UPDATE documents SET status = 'processing', error_message = NULL WHERE id = ?",
      [id]
    );

    let data;
    try {
      data = await extractOverview(docs[0].extracted_text);
    } catch (err) {
      // Remember the failure so the UI can show it and offer a retry
      await pool.query(
        "UPDATE documents SET status = 'failed', error_message = ? WHERE id = ?",
        [String(err.message).slice(0, 500), id]
      );
      throw err;
    }

    // document_id is UNIQUE, so this inserts the first time and updates after that
    await pool.query(
      `INSERT INTO overviews
         (document_id, parties, effective_date, end_date, base_monthly_cost, currency,
          annual_escalation_percent, renewal_terms, summary, is_edited)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE
         parties = VALUES(parties),
         effective_date = VALUES(effective_date),
         end_date = VALUES(end_date),
         base_monthly_cost = VALUES(base_monthly_cost),
         currency = VALUES(currency),
         annual_escalation_percent = VALUES(annual_escalation_percent),
         renewal_terms = VALUES(renewal_terms),
         summary = VALUES(summary),
         is_edited = 0`,
      [
        id,
        data.parties,
        data.effective_date,
        data.end_date,
        data.base_monthly_cost,
        data.currency,
        data.annual_escalation_percent,
        data.renewal_terms,
        data.summary,
      ]
    );

    await pool.query(
      "UPDATE documents SET status = 'ready', error_message = NULL WHERE id = ?",
      [id]
    );

    const [rows] = await pool.query(
      `SELECT ${OVERVIEW_COLUMNS} FROM overviews WHERE document_id = ?`,
      [id]
    );
    res.json({ overview: rows[0] });
  } catch (err) {
    next(err);
  }
});


// ---------- Editing ----------

const EDITABLE_FIELDS = [
  'parties',
  'effective_date',
  'end_date',
  'base_monthly_cost',
  'currency',
  'annual_escalation_percent',
  'renewal_terms',
  'summary',
];

function validationError(message) {
  return httpError(message, 400);
}

function textField(name, value, max) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') throw validationError(`${name} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw validationError(`${name} is too long (max ${max} characters).`);
  }
  return trimmed || null;
}

// Accepts free text (the AI may keep dates as written) but checks real ISO dates
function dateField(name, value) {
  const text = textField(name, value, 50);
  if (text && /^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const parsed = new Date(`${text}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
      throw validationError(`${name} is not a valid date.`);
    }
  }
  return text;
}

function numberField(name, value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'string' ? Number(value.trim()) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    throw validationError(`${name} must be a number.`);
  }
  if (n < min || n > max) {
    throw validationError(`${name} must be between ${min} and ${max}.`);
  }
  return Math.round(n * 100) / 100;
}

// PUT /api/documents/:id/overview  (save the user's corrections)
router.put('/', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw validationError('Request body must be a JSON object.');
    }
    for (const field of EDITABLE_FIELDS) {
      if (!(field in body)) throw validationError(`Missing field: ${field}`);
    }

    const currency = textField('currency', body.currency, 10);
    const values = {
      parties: textField('parties', body.parties, 2000),
      effective_date: dateField('effective_date', body.effective_date),
      end_date: dateField('end_date', body.end_date),
      base_monthly_cost: numberField('base_monthly_cost', body.base_monthly_cost, 0, 999999999999),
      currency: currency ? currency.toUpperCase() : null,
      annual_escalation_percent: numberField(
        'annual_escalation_percent',
        body.annual_escalation_percent,
        0,
        100
      ),
      renewal_terms: textField('renewal_terms', body.renewal_terms, 5000),
      summary: textField('summary', body.summary, 5000),
    };

    const pool = getPool();
    const [docs] = await pool.query('SELECT id FROM documents WHERE id = ?', [id]);
    if (docs.length === 0) throw httpError('Document not found.', 404);

    await pool.query(
      `INSERT INTO overviews
         (document_id, parties, effective_date, end_date, base_monthly_cost, currency,
          annual_escalation_percent, renewal_terms, summary, is_edited)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         parties = VALUES(parties),
         effective_date = VALUES(effective_date),
         end_date = VALUES(end_date),
         base_monthly_cost = VALUES(base_monthly_cost),
         currency = VALUES(currency),
         annual_escalation_percent = VALUES(annual_escalation_percent),
         renewal_terms = VALUES(renewal_terms),
         summary = VALUES(summary),
         is_edited = 1`,
      [
        id,
        values.parties,
        values.effective_date,
        values.end_date,
        values.base_monthly_cost,
        values.currency,
        values.annual_escalation_percent,
        values.renewal_terms,
        values.summary,
      ]
    );

    // If the AI had failed, a manually completed overview makes the document usable
    await pool.query(
      "UPDATE documents SET status = 'ready', error_message = NULL WHERE id = ?",
      [id]
    );

    const [rows] = await pool.query(
      `SELECT ${OVERVIEW_COLUMNS} FROM overviews WHERE document_id = ?`,
      [id]
    );
    res.json({ overview: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
