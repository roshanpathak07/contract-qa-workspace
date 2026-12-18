import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, rankChunks, retrieveContext } from '../src/services/retrieval.js';

const filler = 'The parties agree to general terms and conditions. '.repeat(45);
const longText = [
  filler,
  'The security deposit is nine thousand dollars and is refundable after the term.',
  filler,
  'Renewal requires one hundred eighty days written notice.',
  filler,
].join('\n\n');

test('chunkText splits long text into bounded chunks', () => {
  const chunks = chunkText(longText);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.text.length <= 1200));
  assert.ok(chunks[0].text.startsWith('The parties agree'));
});

test('rankChunks puts the relevant chunk first', () => {
  const results = rankChunks(chunkText(longText), 'What is the security deposit?', 3);
  assert.ok(results.length > 0);
  assert.match(results[0].text, /security deposit/);
});

test('rankChunks returns nothing when no term matches', () => {
  assert.deepEqual(rankChunks(chunkText(longText), 'zebra elephant'), []);
});

test('retrieveContext sends short documents whole', () => {
  const result = retrieveContext('A short agreement text.', 'anything');
  assert.equal(result.length, 1);
  assert.equal(result[0].text, 'A short agreement text.');
});

test('retrieveContext finds the renewal clause in a long document', () => {
  const result = retrieveContext(longText, 'renewal notice period');
  assert.ok(result.some((c) => /Renewal requires/.test(c.text)));
});
