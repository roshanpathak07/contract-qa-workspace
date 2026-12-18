import 'dotenv/config'; // must stay the first import so env vars load before anything else
import app from './app.js';

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the other process or change PORT in backend/.env.`);
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});

// A forgotten promise error should be logged, not silently kill the server
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});
