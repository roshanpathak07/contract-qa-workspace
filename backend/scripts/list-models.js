import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY is not set in backend/.env');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });

try {
  const pager = await ai.models.list();
  console.log('Models your key can use for generateContent:');
  for await (const m of pager) {
    const actions = m.supportedActions;
    if (!actions || actions.includes('generateContent')) {
      console.log(' -', m.name.replace('models/', ''));
    }
  }
} catch (err) {
  console.error('Could not list models:', err.status, String(err.message).slice(0, 300));
  process.exit(1);
}
