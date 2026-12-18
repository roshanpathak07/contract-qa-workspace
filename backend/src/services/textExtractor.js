import fs from 'fs/promises';
// Import the inner file: the package's index.js runs debug code when loaded as ESM
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

function cleanText(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n') // trailing spaces
    .replace(/\n{3,}/g, '\n\n') // collapse big blank gaps
    .trim();
}

export async function extractText(filePath, ext) {
  const buffer = await fs.readFile(filePath);

  if (ext === '.pdf') {
    const data = await pdfParse(buffer);
    return cleanText(data.text || '');
  }

  return cleanText(buffer.toString('utf8'));
}
