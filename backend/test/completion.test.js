import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCompletionEngine } from '../src/lsp/completion.js';

const FILE_A = `
export function computeTotal(items) {
  return items.reduce((sum, i) => sum + i.price, 0);
}

const TAX_RATE = 0.08;

export class Cart {
  checkout() {
    return computeTotal(this.items) * (1 + TAX_RATE);
  }
}
`;

const FILE_B = `
import { computeTotal } from './a.js';

const helper = (x) => x * 2;

export function summarize(items) {
  return helper(computeTotal(items));
}

export function subtotal(items) {
  return computeTotal(items);
}
`;

function engine() {
  const e = createCompletionEngine();
  e.indexDocument('a.js', FILE_A);
  e.indexDocument('b.js', FILE_B);
  return e;
}

test('prefix completion returns only matching names', () => {
  const e = engine();
  const out = e.complete('comp');
  assert.deepEqual(out.map((c) => c.name), ['computeTotal']);
  assert.equal(out[0].kind, 'function');
  assert.equal(out[0].evidence.declared, true);
});

test('declared symbols outrank merely frequent tokens', () => {
  const e = engine();
  // 'items' is the most frequent token starting with 'i' after 'in'...
  // declared names with the same prefix win on the declared boost.
  const out = e.complete('s');
  const names = out.map((c) => c.name);
  assert.ok(names.includes('summarize') && names.includes('subtotal'));
  assert.ok(names.indexOf('summarize') < names.indexOf('sum'));
});

test('bigram evidence boosts what actually follows the preceding token', () => {
  const e = engine();
  // After 'return', the corpus has helper(...) and computeTotal(...);
  // both declared — the one that follows 'return' more often ranks up.
  const withCtx = e.complete('', { preceding: 'return', limit: 50 });
  const helper = withCtx.find((c) => c.name === 'helper');
  const tax = withCtx.find((c) => c.name === 'TAX_RATE');
  assert.ok(helper.evidence.afterPreceding > 0);
  assert.ok(helper.score > tax.score);
});

test('keywords complete when nothing in the corpus matches better', () => {
  const e = engine();
  const out = e.complete('retu');
  assert.deepEqual(out.map((c) => c.name), ['return']);
  assert.equal(out[0].kind, 'keyword');
});

test('member completion answers from real receiver usage', () => {
  const e = engine();
  const out = e.completeMember('items', 're');
  assert.deepEqual(out.map((c) => c.name), ['reduce']);
  assert.ok(out[0].evidence.onReceiver >= 1);
  // Unknown receiver: no invented members.
  assert.deepEqual(e.completeMember('mystery', ''), []);
});

test('member completion survives removing an unrelated document', () => {
  const e = engine();
  e.indexDocument('c.js', 'export const zebra = 1;');
  e.removeDocument('c.js');
  const out = e.completeMember('items', 're');
  assert.deepEqual(out.map((c) => c.name), ['reduce']);
  // And the removed document's symbols leave the vocabulary.
  assert.deepEqual(e.complete('zeb'), []);
});

test('identifiers inside strings and comments are not learned', () => {
  const e = createCompletionEngine();
  e.indexDocument('s.js', 'const real = 1; // commentWord here\nconst s = "stringWord";\n');
  assert.deepEqual(e.complete('commentW'), []);
  assert.deepEqual(e.complete('stringW'), []);
  assert.deepEqual(e.complete('rea').map((c) => c.name), ['real']);
});

test('ranking is deterministic across identical engines', () => {
  const a = engine().complete('c', { limit: 20 });
  const b = engine().complete('c', { limit: 20 });
  assert.deepEqual(a, b);
});

test('stats describe the indexed corpus', () => {
  const e = engine();
  const s = e.stats();
  assert.equal(s.documents, 2);
  assert.ok(s.vocabulary > 10 && s.declaredSymbols >= 5);
});
