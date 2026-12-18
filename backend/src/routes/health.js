import { Router } from 'express';
import { getPool } from '../db/pool.js';

const router = Router();

router.get('/', async (req, res) => {
  let database = 'ok';
  try {
    await getPool().query('SELECT 1');
  } catch (err) {
    database = `error: ${err.code || err.message}`;
  }

  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    // Only reports whether the key is set, never the key itself
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    database,
  });
});

export default router;
