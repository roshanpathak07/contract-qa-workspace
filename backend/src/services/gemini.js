import { GoogleGenAI } from '@google/genai';

const REQUEST_TIMEOUT_MS = 60000; // give up on a single AI call after 60 seconds

function httpError(message, status) {
  return Object.assign(new Error(message), { status });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function getModel() {
  return process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
}

let client;
function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw httpError('The AI service is not configured on the server (missing API key).', 503);
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return client;
}

// Turn a raw SDK error into a short message that is safe to show the user
function toFriendlyError(err) {
  const code = Number(err?.status) || 0;
  const raw = String(err?.message || '');

  if (code === 429) {
    return httpError('The AI service is rate-limited right now. Please wait a minute and try again.', 429);
  }
  if (code === 504 || err?.name === 'AbortError' || /timed? ?out|aborted|deadline/i.test(raw)) {
    return httpError('The AI service took too long to respond. Please try again.', 504);
  }
  if (code === 500 || code === 503) {
    return httpError('The AI service is temporarily unavailable. Please try again shortly.', 503);
  }
  if (code === 401 || code === 403 || /api key/i.test(raw)) {
    return httpError('The AI service rejected the API key. Check GEMINI_API_KEY in backend/.env.', 502);
  }
  if (code === 404) {
    return httpError(`The AI model "${getModel()}" is not available. Check GEMINI_MODEL in backend/.env.`, 502);
  }
  return httpError('The AI request failed. Please try again.', 502);
}

// Calls Gemini, retrying briefly on rate limits and temporary outages
export async function generateWithRetry(params, { retries = 2 } = {}) {
  const ai = getClient();
  const { config, ...rest } = params;
  let attempt = 0;

  while (true) {
    try {
      return await ai.models.generateContent({
        model: getModel(),
        ...rest,
        config: { httpOptions: { timeout: REQUEST_TIMEOUT_MS }, ...config },
      });
    } catch (err) {
      const code = Number(err?.status) || 0;
      const retryable = code === 429 || code === 500 || code === 503;

      if (retryable && attempt < retries) {
        await sleep(1500 * 2 ** attempt); // 1.5s, then 3s
        attempt += 1;
        continue;
      }

      console.error('Gemini error:', code, String(err?.message || '').slice(0, 300));
      throw toFriendlyError(err);
    }
  }
}
