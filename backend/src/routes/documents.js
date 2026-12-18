import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { getPool } from '../db/pool.js';
import { uploadSingle, UPLOAD_DIR } from '../middleware/upload.js';
import { extractText } from '../services/textExtractor.js';

const router = Router();

const MIN_TEXT_LENGTH = 50; // less than this probably means a scanned/image-only file

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

async function removeFileQuietly(filePath) {
  try {
    await fs.unlink(filePath);
  } catch {
    /* file already gone, ignore */
  }
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw httpError('Invalid document id.', 400);
  return id;
}

// Columns safe to send to the browser (never the full extracted text)
const LIST_COLUMNS = `id, original_name, mime_type, size_bytes, status, error_message, created_at`;

// POST /api/documents  (multipart form, field name: "file")
router.post('/', uploadSingle, async (req, res, next) => {
  const file = req.file;
  try {
    if (!file) {
      throw httpError('No file uploaded. Send it as form field "file".', 400);
    }

    const ext = path.extname(file.filename).toLowerCase();

    let text;
    try {
      text = await extractText(file.path, ext);
    } catch (err) {
      console.error('Text extraction failed:', err.message);
      throw httpError('Could not read this file. It may be corrupted or password-protected.', 422);
    }

    if (text.length < MIN_TEXT_LENGTH) {
      throw httpError(
        'No readable text found. Scanned or image-only PDFs are not supported.',
        422
      );
    }

    const mimeType = ext === '.pdf' ? 'application/pdf' : 'text/plain';

    // Status stays "processing" until the overview is generated in the next step
    const [result] = await getPool().query(
      `INSERT INTO documents (original_name, stored_name, mime_type, size_bytes, extracted_text, status)
       VALUES (?, ?, ?, ?, ?, 'processing')`,
      [file.originalname, file.filename, mimeType, file.size, text]
    );

    const [rows] = await getPool().query(
      `SELECT ${LIST_COLUMNS} FROM documents WHERE id = ?`,
      [result.insertId]
    );

    res.status(201).json({ document: rows[0], textLength: text.length });
  } catch (err) {
    // If anything failed after the file was saved, don't leave it on disk
    if (file) await removeFileQuietly(file.path);
    next(err);
  }
});

// GET /api/documents
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await getPool().query(
      `SELECT ${LIST_COLUMNS} FROM documents ORDER BY id DESC`
    );
    res.json({ documents: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/documents/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const [rows] = await getPool().query(
      `SELECT ${LIST_COLUMNS}, CHAR_LENGTH(extracted_text) AS text_length
       FROM documents WHERE id = ?`,
      [id]
    );
    if (rows.length === 0) throw httpError('Document not found.', 404);
    res.json({ document: rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/documents/:id/file  (original file, for the preview panel)
router.get('/:id/file', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const [rows] = await getPool().query(
      'SELECT stored_name, original_name, mime_type FROM documents WHERE id = ?',
      [id]
    );
    if (rows.length === 0) throw httpError('Document not found.', 404);

    const { stored_name, original_name, mime_type } = rows[0];
    const filePath = path.join(UPLOAD_DIR, stored_name);

    try {
      await fs.access(filePath);
    } catch {
      throw httpError('The stored file is missing from disk.', 404);
    }

    res.setHeader('Content-Type', mime_type);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(original_name)}"`
    );
    res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
});


// DELETE /api/documents/:id  (also removes its overview and chat via ON DELETE CASCADE)
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const pool = getPool();

    const [rows] = await pool.query('SELECT stored_name FROM documents WHERE id = ?', [id]);
    if (rows.length === 0) throw httpError('Document not found.', 404);

    await pool.query('DELETE FROM documents WHERE id = ?', [id]);
    await removeFileQuietly(path.join(UPLOAD_DIR, rows[0].stored_name));

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
