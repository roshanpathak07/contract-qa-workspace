// Simple keyword retrieval (BM25) over chunks of one document's text.
// No embeddings and no AI calls, so it is fast, free and easy to test.

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for', 'from',
  'has', 'have', 'how', 'if', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the',
  'this', 'to', 'was', 'what', 'when', 'where', 'which', 'who', 'will', 'with', 'would',
]);

const FULL_TEXT_LIMIT = 12000; // documents this short are sent whole
const K1 = 1.5;
const B = 0.75;

export function tokenize(text) {
  const words = String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
  return words
    .filter((w) => !STOPWORDS.has(w) && (w.length > 1 || /\d/.test(w)))
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)); // renewals -> renewal
}

// Overlapping windows, preferring to cut at a line break or sentence end
export function chunkText(text, size = 1200, overlap = 200) {
  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      const windowText = text.slice(start, end);
      const cut = Math.max(windowText.lastIndexOf('\n'), windowText.lastIndexOf('. '));
      if (cut > size * 0.5) end = start + cut + 1;
    }

    const piece = text.slice(start, end).trim();
    if (piece) chunks.push({ index: chunks.length, text: piece });

    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1); // always moves forward
  }
  return chunks;
}

// Returns up to topK chunks with a positive score, best first
export function rankChunks(chunks, query, topK = 5) {
  const queryTerms = [...new Set(tokenize(query))];
  if (queryTerms.length === 0 || chunks.length === 0) return [];

  const tokenized = chunks.map((c) => tokenize(c.text));
  const avgLen = tokenized.reduce((sum, t) => sum + t.length, 0) / chunks.length || 1;

  const docFreq = {};
  for (const term of queryTerms) {
    docFreq[term] = tokenized.filter((tokens) => tokens.includes(term)).length;
  }

  const scored = chunks.map((chunk, i) => {
    const tokens = tokenized[i];
    let score = 0;
    for (const term of queryTerms) {
      const tf = tokens.filter((t) => t === term).length;
      if (tf === 0) continue;
      const idf = Math.log(1 + (chunks.length - docFreq[term] + 0.5) / (docFreq[term] + 0.5));
      score += idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + B * (tokens.length / avgLen))));
    }
    return { chunk, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((s) => s.chunk);
}

// What the chat sends to the model: the whole text if short, otherwise the best chunks
export function retrieveContext(documentText, question, topK = 5) {
  if (documentText.length <= FULL_TEXT_LIMIT) {
    return [{ index: 0, text: documentText }];
  }
  const chunks = chunkText(documentText);
  const best = rankChunks(chunks, question, topK);
  const selected = best.length > 0 ? best : chunks.slice(0, 3); // fallback: document start
  return selected.sort((a, b) => a.index - b.index); // reading order
}
