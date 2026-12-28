import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIndex, stripNoise } from '../src/lsp/index.js';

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
`;

test('indexes functions, classes, methods, and variables', () => {
  const idx = createIndex();
  const symbols = idx.upsertDocument('a.js', FILE_A);
  const byName = Object.fromEntries(symbols.map((s) => [s.name, s.kind]));
  assert.equal(byName.computeTotal, 'function');
  assert.equal(byName.TAX_RATE, 'variable');
  assert.equal(byName.Cart, 'class');
  assert.equal(byName.checkout, 'method');
});

test('go-to-definition finds declarations across documents', () => {
  const idx = createIndex();
  idx.upsertDocument('a.js', FILE_A);
  idx.upsertDocument('b.js', FILE_B);
  const defs = idx.definition('computeTotal');
  assert.equal(defs.length, 1);
  assert.equal(defs[0].uri, 'a.js');
  assert.equal(defs[0].line, 1);
});

test('find-references spans documents and can exclude declarations', () => {
  const idx = createIndex();
  idx.upsertDocument('a.js', FILE_A);
  idx.upsertDocument('b.js', FILE_B);
  const all = idx.references('computeTotal');
  assert.ok(all.length >= 3, `expected >= 3 references, got ${all.length}`);
  const usesOnly = idx.references('computeTotal', { includeDeclaration: false });
  assert.equal(usesOnly.length, all.length - 1);
  assert.ok(usesOnly.every((r) => !(r.uri === 'a.js' && r.line === 1)));
});

test('workspace symbol search filters by substring', () => {
  const idx = createIndex();
  idx.upsertDocument('a.js', FILE_A);
  idx.upsertDocument('b.js', FILE_B);
  const hits = idx.workspaceSymbols('summ');
  assert.deepEqual(hits.map((h) => h.name), ['summarize']);
});

test('diagnostics flag duplicate declarations', () => {
  const idx = createIndex();
  idx.upsertDocument('dup.js', 'function f() {}\nfunction f() {}\nf();\n');
  const diags = idx.diagnostics('dup.js');
  assert.ok(diags.some((d) => d.code === 'duplicate-declaration' && d.severity === 'error'));
});

test('diagnostics flag unbalanced delimiters', () => {
  const idx = createIndex();
  idx.upsertDocument('bad.js', 'export function g(x) {\n  return x + 1;\n');
  const diags = idx.diagnostics('bad.js');
  assert.ok(diags.some((d) => d.code === 'unbalanced-delimiter'));
});

test('diagnostics hint at unused symbols but not exported ones', () => {
  const idx = createIndex();
  idx.upsertDocument('u.js', 'const unusedThing = 1;\nexport const usedThing = 2;\nconsole.log(usedThing);\n');
  const diags = idx.diagnostics('u.js');
  assert.ok(diags.some((d) => d.code === 'unused-symbol' && /unusedThing/.test(d.message)));
  assert.ok(!diags.some((d) => /\busedThing\b/.test(d.message) && d.code === 'unused-symbol'));
});

test('strings and comments do not create phantom symbols or delimiters', () => {
  const idx = createIndex();
  const src = 'const s = "function fake() {";\n// const alsoFake = 1;\nexport const real = () => s.length;\nconsole.log(real());\n';
  const symbols = idx.upsertDocument('s.js', src);
  assert.deepEqual(symbols.map((s) => s.name), ['s', 'real']);
  const diags = idx.diagnostics('s.js');
  assert.ok(!diags.some((d) => d.code === 'unbalanced-delimiter'));
});

test('stripNoise preserves length and newlines', () => {
  const src = 'a = "x\ny"; // tail\nb = 2;';
  const clean = stripNoise(src);
  assert.equal(clean.length, src.length);
  assert.equal(clean.split('\n').length, src.split('\n').length);
  assert.ok(!clean.includes('tail'));
});
