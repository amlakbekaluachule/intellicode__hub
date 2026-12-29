import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExecutor } from '../src/sandbox/executor.js';

// Console fidelity and return-value serialization: learners judge
// their programs by what the console prints, and judges judge them by
// the serialized return value. Both used to be lossy in ways these
// tests pin down (undefined printed as an empty string, missing
// console methods, circular returns collapsing to "[object Object]").

test('console.info and console.debug write to stdout, warn to stderr', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('console.info("i"); console.debug("d"); console.warn("w");');
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, 'i\nd\n');
  assert.equal(r.stderr, 'w\n');
});

test('console.log prints undefined, null and nested values readably', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('console.log(undefined, null); console.log({ a: { b: [1, "x"] } });');
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, "undefined null\n{ a: { b: [ 1, 'x' ] } }\n");
});

test('console.log substitutes printf-style placeholders', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('console.log("%s=%d (%j) %%", "x", 42.9, { a: 1 }); console.log("%i/%f", "7.9", "2.5");');
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, 'x=42.9 ({"a":1}) %\n7/2.5\n');
});

test('console formatting covers bigint, symbols, functions and circular values', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit(
    'function named() {} const o = { n: 10n, s: Symbol("sym"), f: named }; o.self = o; console.log(o);',
  );
  assert.equal(r.status, 'ok');
  assert.match(r.stdout, /n: 10n/);
  assert.match(r.stdout, /s: Symbol\(sym\)/);
  assert.match(r.stdout, /f: \[Function: named\]/);
  assert.match(r.stdout, /self: \[Circular\]/);
});

test('console.assert only reports failures, with the message', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('console.assert(1 === 1, "hidden"); console.assert(1 === 2, "bad math"); console.assert(false);');
  assert.equal(r.status, 'ok');
  assert.match(r.stderr, /Assertion failed: bad math/);
  assert.match(r.stderr, /Assertion failed\n/);
  assert.ok(!r.stderr.includes('hidden'));
});

test('console.count tallies per label and countReset restarts it', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('console.count("x"); console.count("x"); console.count(); console.countReset("x"); console.count("x");');
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, 'x: 1\nx: 2\ndefault: 1\nx: 1\n');
});

test('a circular return value is tagged, not collapsed to "[object Object]"', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('const o = { a: 1 }; o.self = o; return o;');
  assert.equal(r.status, 'ok');
  assert.notEqual(r.returnValue, '[object Object]');
  const parsed = JSON.parse(r.returnValue);
  assert.equal(parsed.a, 1);
  assert.deepEqual(parsed.self, { $sandbox: 'circular' });
});

test('a shared (acyclic) reference is not mistaken for a circular one', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const r = await ex.submit('const shared = { x: 1 }; return [shared, shared, { again: shared }];');
  assert.equal(r.status, 'ok');
  assert.equal(r.returnValue, '[{"x":1},{"x":1},{"again":{"x":1}}]');
});

test('function, symbol and nested-undefined returns are tagged, not dropped', async () => {
  const ex = createExecutor({ timeoutMs: 3000 });
  const fn = await ex.submit('return function greet() {};');
  assert.deepEqual(JSON.parse(fn.returnValue), { $sandbox: 'function', value: 'greet' });
  const arr = await ex.submit('return [undefined, Symbol("s")];');
  const parsed = JSON.parse(arr.returnValue);
  assert.deepEqual(parsed[0], { $sandbox: 'undefined' });
  assert.deepEqual(parsed[1], { $sandbox: 'symbol', value: 'Symbol(s)' });
});

test('output past the cap is marked as truncated instead of silently cut', async () => {
  const ex = createExecutor({ timeoutMs: 3000, maxOutputChars: 40 });
  const r = await ex.submit('console.log("x".repeat(500));');
  assert.equal(r.status, 'ok');
  assert.ok(r.stdout.includes('[output truncated]'), r.stdout);
  assert.ok(r.stdout.length < 100, `stdout should stay bounded, got ${r.stdout.length} chars`);
});
