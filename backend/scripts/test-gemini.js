import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

const model = process.argv[2] || process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

console.log(`Testing model "${model}"...`);
const start = Date.now();

try {
  const res = await ai.models.generateContent({
    model,
    contents: 'Reply with exactly: OK',
    config: { httpOptions: { timeout: 30000 } }, // give up after 30 seconds
  });
  console.log(`Success in ${Date.now() - start} ms. Reply:`, res.text);
} catch (err) {
  console.error(`Failed after ${Date.now() - start} ms.`);
  console.error('status:', err.status);
  console.error('message:', String(err.message).slice(0, 500));
  process.exit(1);
}
