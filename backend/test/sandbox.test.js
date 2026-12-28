import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExecutor, QueueFullError } from '../src/sandbox/executor.js';

test('runs code and captures stdout', async () => {
  const ex = createExecutor({ timeoutMs: 2000 });
  const r = await ex.submit('console.log("hello", 42);');
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, 'hello 42\n');
  assert.equal(r.error, null);
});

test('captures the return value of the last expression path', async () => {
  const ex = createExecutor();
  const r = await ex.submit('return [1, 2, 3].map(x => x * 2);');
  assert.equal(r.status, 'ok');
  assert.equal(r.returnValue, '[2,4,6]');
});

test('reads provided input', async () => {
  const ex = createExecutor();
  const r = await ex.submit('console.log(readInput().toUpperCase());', { input: 'abc' });
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, 'ABC\n');
});

test('syntax errors are reported, not thrown', async () => {
  const ex = createExecutor();
  const r = await ex.submit('const x = ;');
  assert.equal(r.status, 'error');
  assert.equal(r.error.name, 'SyntaxError');
});

test('runtime errors are reported with their message', async () => {
  const ex = createExecutor();
  const r = await ex.submit('throw new RangeError("boom");');
  assert.equal(r.status, 'error');
  assert.equal(r.error.name, 'RangeError');
  assert.match(r.error.message, /boom/);
});

test('infinite loops are killed by the timeout', async () => {
  const ex = createExecutor({ timeoutMs: 300 });
  const r = await ex.submit('while (true) {}');
  assert.equal(r.status, 'timeout');
  assert.match(r.stderr, /time limit/);
  assert.equal(ex.stats().timedOut, 1);
});

test('async code is awaited', async () => {
  const ex = createExecutor({ timeoutMs: 2000 });
  const r = await ex.submit('await new Promise(res => setTimeout(res, 20)); console.log("done");');
  assert.equal(r.status, 'ok');
  assert.equal(r.stdout, 'done\n');
});

test('empty submissions are rejected without a worker', async () => {
  const ex = createExecutor();
  const r = await ex.submit('   ');
  assert.equal(r.status, 'error');
  assert.equal(r.error.name, 'ValidationError');
});

test('memory bombs are stopped by the heap cap', async () => {
  const ex = createExecutor({ timeoutMs: 5000, memoryMb: 32 });
  const r = await ex.submit('const a = []; while (true) { a.push(new Array(100000).fill(1)); }');
  assert.ok(r.status === 'oom' || r.status === 'timeout' || r.status === 'error',
    `expected a limit stop, got ${r.status}`);
  assert.notEqual(r.status, 'ok');
});

test('concurrency is capped and the queue drains in order', async () => {
  const ex = createExecutor({ concurrency: 1, timeoutMs: 3000 });
  const order = [];
  const mk = (label, ms) => ex.submit(`await new Promise(r => setTimeout(r, ${ms})); console.log("${label}");`)
    .then((r) => { order.push(r.stdout.trim()); });
  await Promise.all([mk('a', 60), mk('b', 10), mk('c', 10)]);
  assert.deepEqual(order, ['a', 'b', 'c']);
  const s = ex.stats();
  assert.equal(s.completed, 3);
  assert.equal(s.running, 0);
  assert.equal(s.queued, 0);
});

test('queue backpressure rejects with QueueFullError', async () => {
  const ex = createExecutor({ concurrency: 1, maxQueue: 1, timeoutMs: 3000 });
  const slow = ex.submit('await new Promise(r => setTimeout(r, 250));');
  const queued = ex.submit('console.log("second");');
  await assert.rejects(ex.submit('console.log("third");'), QueueFullError);
  const [r1, r2] = await Promise.all([slow, queued]);
  assert.equal(r1.status, 'ok');
  assert.equal(r2.stdout, 'second\n');
});

test('sandboxed code cannot reach node builtins through the harness scope', async () => {
  const ex = createExecutor();
  const r = await ex.submit('return [typeof require, typeof process, typeof module];');
  assert.equal(r.status, 'ok');
  assert.equal(r.returnValue, '["undefined","undefined","undefined"]');
});

test('sandboxed code cannot generate code at runtime (no eval/Function)', async () => {
  const ex = createExecutor();
  const r = await ex.submit('return eval("1 + 1");');
  assert.equal(r.status, 'error');
});
