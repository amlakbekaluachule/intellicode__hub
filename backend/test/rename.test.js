import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIndex } from '../src/lsp/index.js';
import { planRename, applyEdits, renameInDocuments } from '../src/lsp/rename.js';

const FILE_A = `
export function computeTotal(items) {
  return items.reduce((sum, i) => sum + i.price, 0);
}
`;

const FILE_B = `
import { computeTotal } from './a.js';

// computeTotal is mentioned in this comment and must not change.
const label = "computeTotal(items) as a string must not change";
const computeTotalExtra = 1;

export function summarize(items) {
  return computeTotal(items) + computeTotalExtra;
}
`;

function setup() {
  const idx = createIndex();
  idx.upsertDocument('a.js', FILE_A);
  idx.upsertDocument('b.js', FILE_B);
  return idx;
}

test('rename rewrites the declaration and every call site across files', () => {
  const idx = setup();
  const texts = new Map([['a.js', FILE_A], ['b.js', FILE_B]]);
  const result = renameInDocuments(idx, texts, 'computeTotal', 'calculateTotal');
  assert.equal(result.ok, true);
  assert.equal(result.filesChanged, 2);
  // a.js: the declaration. b.js: the import + the call in summarize.
  assert.equal(result.occurrences, 3);
  assert.match(result.documents.get('a.js'), /function calculateTotal\(items\)/);
  assert.match(result.documents.get('b.js'), /import \{ calculateTotal \}/);
  assert.match(result.documents.get('b.js'), /return calculateTotal\(items\)/);
});

test('rename never touches strings, comments, or longer identifiers', () => {
  const idx = setup();
  const texts = new Map([['a.js', FILE_A], ['b.js', FILE_B]]);
  const result = renameInDocuments(idx, texts, 'computeTotal', 'calculateTotal');
  const b = result.documents.get('b.js');
  assert.match(b, /computeTotal is mentioned in this comment/);
  assert.match(b, /"computeTotal\(items\) as a string must not change"/);
  assert.match(b, /const computeTotalExtra = 1;/);
  assert.match(b, /\+ computeTotalExtra;/);
});

test('rename refuses a name that is already declared', () => {
  const idx = setup();
  const plan = planRename(idx, 'computeTotal', 'summarize');
  assert.equal(plan.ok, false);
  assert.equal(plan.reason, 'name-collision');
});

test('rename refuses to shadow a builtin', () => {
  const idx = setup();
  const plan = planRename(idx, 'computeTotal', 'Map');
  assert.equal(plan.ok, false);
  assert.equal(plan.reason, 'name-collision');
});

test('rename refuses invalid identifiers and keywords', () => {
  const idx = setup();
  assert.equal(planRename(idx, 'computeTotal', '123abc').reason, 'invalid-name');
  assert.equal(planRename(idx, 'computeTotal', 'has space').reason, 'invalid-name');
  assert.equal(planRename(idx, 'computeTotal', 'class').reason, 'invalid-name');
  assert.equal(planRename(idx, 'computeTotal', 'computeTotal').reason, 'same-name');
});

test('rename refuses a symbol that is not declared', () => {
  const idx = setup();
  const plan = planRename(idx, 'neverDeclared', 'fine');
  assert.equal(plan.ok, false);
  assert.equal(plan.reason, 'not-declared');
  // Builtins are not declared in the workspace, so they land here too.
  assert.equal(planRename(idx, 'console', 'logger').reason, 'not-declared');
});

test('applyEdits fails loudly when the document changed since planning', () => {
  const idx = setup();
  const plan = planRename(idx, 'computeTotal', 'calculateTotal');
  const editsA = plan.edits.filter((e) => e.uri === 'a.js');
  const changed = FILE_A.replace('computeTotal', 'computeSum');
  assert.throws(() => applyEdits(changed, editsA), /does not match the document/);
});

test('rename rewrites uses inside template interpolations', () => {
  // Regression: interpolations were invisible to the scanner, so a
  // rename left `${count}` pointing at a name that no longer exists —
  // the "refactored" code threw ReferenceError at runtime.
  const idx = createIndex();
  const text = 'const count = 1;\nconst msg = `n=${count}`;\nconsole.log(count);\n';
  idx.upsertDocument('a.js', text);
  const result = renameInDocuments(idx, new Map([['a.js', text]]), 'count', 'total');
  assert.equal(result.ok, true);
  assert.equal(
    result.documents.get('a.js'),
    'const total = 1;\nconst msg = `n=${total}`;\nconsole.log(total);\n',
  );
});

test('the renamed workspace re-indexes under the new name', () => {
  const idx = setup();
  const texts = new Map([['a.js', FILE_A], ['b.js', FILE_B]]);
  const result = renameInDocuments(idx, texts, 'computeTotal', 'calculateTotal');
  const idx2 = createIndex();
  for (const [uri, text] of result.documents) idx2.upsertDocument(uri, text);
  assert.equal(idx2.definition('calculateTotal').length, 1);
  assert.equal(idx2.definition('computeTotal').length, 0);
  assert.equal(idx2.references('calculateTotal').length, 3);
});
