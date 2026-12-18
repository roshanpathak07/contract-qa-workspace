import { Router } from 'express';
import { getPool } from '../db/pool.js';
import { answerQuestion } from '../services/chatService.js';

// mergeParams lets this router see :id from the path it is mounted on
const router = Router({ mergeParams: true });

const MAX_MESSAGE_CHARS = 2000;
const HISTORY_LIMIT = 10; // recent messages sent to the model for context

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw httpError('Invalid document id.', 400);
  return id;
}

// GET /api/documents/:id/chat
router.get('/', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const pool = getPool();
    const [docs] = await pool.query('SELECT id FROM documents WHERE id = ?', [id]);
    if (docs.length === 0) throw httpError('Document not found.', 404);

    const [messages] = await pool.query(
      'SELECT id, role, content, created_at FROM chat_messages WHERE document_id = ? ORDER BY id ASC',
      [id]
    );
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

// POST /api/documents/:id/chat   body: { "message": "..." }
router.post('/', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) throw httpError('message is required.', 400);
    if (message.length > MAX_MESSAGE_CHARS) {
      throw httpError(`message is too long (max ${MAX_MESSAGE_CHARS} characters).`, 400);
    }

    const pool = getPool();
    const [docs] = await pool.query('SELECT extracted_text FROM documents WHERE id = ?', [id]);
    if (docs.length === 0) throw httpError('Document not found.', 404);

    const [overviews] = await pool.query(
      `SELECT parties, effective_date, end_date, base_monthly_cost, currency,
              annual_escalation_percent, renewal_terms
       FROM overviews WHERE document_id = ?`,
      [id]
    );

    const [recent] = await pool.query(
      'SELECT role, content FROM chat_messages WHERE document_id = ? ORDER BY id DESC LIMIT ?',
      [id, HISTORY_LIMIT]
    );
    const history = recent.reverse();
    while (history.length > 0 && history[0].role !== 'user') history.shift();

    // If this throws, nothing is saved, so a failed AI call leaves no half-finished chat
    const { answer, toolCalls } = await answerQuestion({
      question: message,
      history,
      overview: overviews[0] ?? null,
      documentText: docs[0].extracted_text ?? '',
    });

    const [result] = await pool.query(
      `INSERT INTO chat_messages (document_id, role, content)
       VALUES (?, 'user', ?), (?, 'assistant', ?)`,
      [id, message, id, answer]
    );

    const [saved] = await pool.query(
      `SELECT id, role, content, created_at FROM chat_messages
       WHERE document_id = ? AND id >= ? ORDER BY id ASC LIMIT 2`,
      [id, result.insertId]
    );

    res.json({ messages: saved, toolCalls });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/documents/:id/chat  (clear this document's chat)
router.delete('/', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const [result] = await getPool().query('DELETE FROM chat_messages WHERE document_id = ?', [id]);
    res.json({ deleted: result.affectedRows });
  } catch (err) {
    next(err);
  }
});

export default router;
