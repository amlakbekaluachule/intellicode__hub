import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIndex, extractSymbols } from '../src/lsp/index.js';
import { planRename } from '../src/lsp/rename.js';

// Symbol-extraction completeness: the index used to (a) index control
// keywords as "methods", and (b) miss whole declaration forms —
// generators, multiple declarators, bare declarations, destructuring,
// object-literal methods. Every miss is a broken go-to-definition, a
// wrong reference count, or a lost rename; every false positive is
// worse (rename could target a keyword).

const names = (code) => extractSymbols('f.js', code).map((s) => s.name);

test('control-flow keywords are never indexed as declarations', () => {
  const code = [
    'function f(x) {',
    '  if (x) {',
    '    while (x) { break; }',
    '  }',
    '  for (let i = 0; i < 3; i++) {',
    '    try { g(); } catch (e) {',
    '    }',
    '  }',
    '  switch (x) {',
    '    case 1: break;',
    '  }',
    '  return x;',
    '}',
  ].join('\n');
  const found = names(code);
  for (const kw of ['if', 'while', 'for', 'catch', 'switch']) {
    assert.ok(!found.includes(kw), `'${kw}' must not be a symbol, got ${JSON.stringify(found)}`);
  }
  assert.ok(found.includes('f'));
  const idx = createIndex();
  idx.upsertDocument('f.js', code);
  assert.deepEqual(idx.definition('if'), []);
  assert.ok(!idx.diagnostics('f.js').some((d) => d.code === 'unused-symbol' && ["'if'", "'while'", "'for'"].includes(d.message.split(' ')[0])));
  assert.equal(planRename(idx, 'if', 'when').ok, false);
});

test('generator and async-generator functions are indexed', () => {
  const found = names('function* gen() { yield 1; }\nasync function* agen() { yield 1; }\nconst g2 = function* () {};');
  assert.ok(found.includes('gen'), JSON.stringify(found));
  assert.ok(found.includes('agen'), JSON.stringify(found));
});

test('multiple declarators and bare declarations are all indexed', () => {
  const syms = extractSymbols('f.js', 'const a = 1, b = 2;\nlet lone;\nvar c, d = 4;');
  const byName = Object.fromEntries(syms.map((s) => [s.name, s]));
  for (const n of ['a', 'b', 'c', 'd', 'lone']) assert.ok(byName[n], `missing ${n}: ${JSON.stringify(syms)}`);
  assert.equal(byName.a.character, 6);
  assert.equal(byName.b.character, 13);
  assert.equal(byName.b.kind, 'variable');
});

test('object destructuring indexes bindings, not property keys', () => {
  const found = names('const { x, y: renamed, z = 3, ...rest } = obj;');
  assert.deepEqual([...found].sort(), ['renamed', 'rest', 'x', 'z']);
});

test('array and nested destructuring are indexed', () => {
  const found = names('const [p, , q] = arr;\nconst { nested: { inner }, list: [first] } = o;');
  for (const n of ['p', 'q', 'inner', 'first']) assert.ok(found.includes(n), `missing ${n}: ${JSON.stringify(found)}`);
  assert.ok(!found.includes('nested'));
  assert.ok(!found.includes('list'));
});

test('destructured names are findable as references and definitions', () => {
  const idx = createIndex();
  idx.upsertDocument('f.js', 'const { renamed } = obj;\nconsole.log(renamed);');
  assert.equal(idx.definition('renamed').length, 1);
  assert.equal(idx.references('renamed').length, 2);
});

test('object-literal methods are indexed, at any position on the line', () => {
  const code = 'const api = { fetchAll() { return 1; }, async save() { return 2; } };\napi.fetchAll();';
  const syms = extractSymbols('f.js', code);
  const methods = syms.filter((s) => s.kind === 'method').map((s) => s.name);
  assert.ok(methods.includes('fetchAll'), JSON.stringify(syms));
  assert.ok(methods.includes('save'), JSON.stringify(syms));
  assert.ok(syms.some((s) => s.name === 'api' && s.kind === 'variable'));
});

test('calls with function arguments are not mistaken for methods', () => {
  const code = "function boot() {\n  registerHandler('click', function () { return 1; });\n  onReady(() => { start(); });\n}";
  const found = names(code);
  assert.ok(!found.includes('registerHandler'), JSON.stringify(found));
  assert.ok(!found.includes('onReady'), JSON.stringify(found));
  assert.ok(found.includes('boot'));
});

test('type-annotated declarations are indexed', () => {
  const found = names('const count: number = 0;\nlet label: string;');
  assert.ok(found.includes('count'), JSON.stringify(found));
  assert.ok(found.includes('label'), JSON.stringify(found));
});
