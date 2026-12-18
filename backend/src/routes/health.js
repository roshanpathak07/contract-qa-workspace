import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    // Only reports whether the key is set, never the key itself
    geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

export default router;
