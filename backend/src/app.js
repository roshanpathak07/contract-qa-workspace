import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health.js';
import documentsRouter from './routes/documents.js';
import overviewRouter from './routes/overview.js';
import chatRouter from './routes/chat.js';

const app = express();

// Allow the Vite dev server (React frontend) to call this API
app.use(cors({ origin: ['http://localhost:5173'] }));
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/api/health', healthRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/documents/:id/overview', overviewRouter);
app.use('/api/documents/:id/chat', chatRouter);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Central error handler: the app returns JSON errors instead of crashing
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error('Unhandled error:', err);
  res.status(status).json({
    error: status === 500 ? 'Something went wrong on the server.' : err.message,
  });
});

export default app;
