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

test('host-realm escape via an injected function constructor is blocked', async () => {
  // Regression: console/timers/readInput used to be host-realm
  // functions, so `fn.constructor('return process')()` minted a
  // host-realm function and escaped the vm completely (process,
  // require, child_process). Every injected global is now a vm-realm
  // function, so the same trick hits the codeGeneration ban.
  const ex = createExecutor();
  for (const leak of ['console.log', 'setTimeout', 'setInterval', 'readInput']) {
    const r = await ex.submit(`return ${leak}.constructor('return process')();`);
    assert.equal(r.status, 'error', `${leak}.constructor escape should fail, got ${r.status} ${r.returnValue}`);
    assert.match(r.error.message, /Code generation from strings disallowed/);
  }
  const viaTimer = await ex.submit(
    "const p = setTimeout.constructor('return process')(); return p.mainModule.require('node:fs') ? 'escaped' : 'no';",
  );
  assert.equal(viaTimer.status, 'error');
});

test('the host bridge is not reachable from submitted code', async () => {
  const ex = createExecutor();
  const r = await ex.submit('return [typeof __host, typeof h];');
  assert.equal(r.status, 'ok');
  assert.equal(r.returnValue, '["undefined","undefined"]');
});

test('timer handles handed to submitted code are plain numbers', async () => {
  // A host Timeout object would leak its host-realm constructor chain.
  const ex = createExecutor();
  const r = await ex.submit(
    'const id = setTimeout(() => {}, 1000); const t = typeof id; clearTimeout(id); return t;',
  );
  assert.equal(r.status, 'ok');
  assert.equal(r.returnValue, '"number"');
});

test('a worker does not outlive its job (scheduled intervals are killed)', async () => {
  // Regression: workers were left alive after reporting a result, so a
  // submission's setInterval kept a thread spinning forever and the
  // host process could never exit. The job resolves, and a follow-up
  // job on the same executor still runs promptly.
  const ex = createExecutor({ timeoutMs: 2000 });
  const r = await ex.submit('setInterval(() => {}, 1); return 1;');
  assert.equal(r.status, 'ok');
  assert.equal(r.returnValue, '1');
  const t0 = Date.now();
  const r2 = await ex.submit('return 2;');
  assert.equal(r2.status, 'ok');
  assert.equal(r2.returnValue, '2');
  assert.ok(Date.now() - t0 < 1500, 'follow-up job should not be starved by a leaked worker');
  assert.equal(ex.stats().running, 0);
});

test('non-JSON return values are tagged, not collapsed to null', async () => {
  // JSON.stringify(NaN) === 'null' once let NaN pass as null in judges.
  const ex = createExecutor();
  const nan = await ex.submit('return NaN;');
  assert.equal(nan.status, 'ok');
  assert.equal(nan.returnValue, '{"$sandbox":"number","value":"NaN"}');
  const big = await ex.submit('return 10n;');
  assert.equal(big.returnValue, '{"$sandbox":"bigint","value":"10"}');
  const inf = await ex.submit('return [Infinity, -Infinity];');
  assert.equal(inf.returnValue, '[{"$sandbox":"number","value":"Infinity"},{"$sandbox":"number","value":"-Infinity"}]');
  const realNull = await ex.submit('return null;');
  assert.equal(realNull.returnValue, 'null');
});

test('the execution timeout measures execution, not worker startup', async () => {
  // On a loaded host a worker can take most of a second to spawn; the
  // submission must not be charged for that. A trivial job with a
  // modest timeout succeeds even when several spawn at once.
  const ex = createExecutor({ timeoutMs: 800, concurrency: 4 });
  const rs = await Promise.all(Array.from({ length: 4 }, () => ex.submit('return 1;')));
  assert.ok(rs.every((r) => r.status === 'ok'), JSON.stringify(rs.map((r) => r.status)));
});
