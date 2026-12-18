import fs from 'fs/promises';
import { PDFParse } from 'pdf-parse';

function cleanText(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/^-- \d+ of \d+ --$/gm, '') // page markers added by the parser
    .replace(/[ \t]+\n/g, '\n') // trailing spaces
    .replace(/\n{3,}/g, '\n\n') // collapse big blank gaps
    .trim();
}

async function extractPdfText(buffer) {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    return result.text || '';
  } finally {
    await parser.destroy();
  }
}

export async function extractText(filePath, ext) {
  const buffer = await fs.readFile(filePath);

  if (ext === '.pdf') {
    return cleanText(await extractPdfText(buffer));
  }

  return cleanText(buffer.toString('utf8'));
}
