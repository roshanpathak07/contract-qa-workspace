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

export default router;
