import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExecutor } from '../src/sandbox/executor.js';
import { createTestRunner, deepEqual } from '../src/sandbox/testrunner.js';

const ADD = 'function add(a, b) { return a + b; }';

function runner(opts = {}) {
  return createTestRunner(createExecutor({ timeoutMs: 800, ...opts }));
}

test('all passing cases report passed with a clean summary', async () => {
  const summary = await runner().runTests({
    code: ADD,
    functionName: 'add',
    cases: [
      { args: [1, 2], expected: 3 },
      { args: [-1, 1], expected: 0 },
      { args: [0, 0], expected: 0 },
    ],
  });
  assert.equal(summary.total, 3);
  assert.equal(summary.passed, 3);
  assert.equal(summary.failed, 0);
  assert.ok(summary.results.every((r) => r.status === 'passed'));
});

test('a wrong answer is failed, with expected and actual shown', async () => {
  const summary = await runner().runTests({
    code: ADD,
    functionName: 'add',
    cases: [{ args: [2, 2], expected: 5 }],
  });
  assert.equal(summary.passed, 0);
  assert.equal(summary.failed, 1);
  assert.equal(summary.results[0].status, 'failed');
  assert.equal(summary.results[0].actual, 4);
  assert.equal(summary.results[0].expected, 5);
});

test('deep equality covers nested arrays and objects, key order aside', async () => {
  const code = 'function build() { return { b: [1, { c: 2 }], a: "x" }; }';
  const summary = await runner().runTests({
    code,
    functionName: 'build',
    cases: [{ args: [], expected: { a: 'x', b: [1, { c: 2 }] } }],
  });
  assert.equal(summary.passed, 1);
  assert.equal(deepEqual([1, [2]], [1, [2]]), true);
  assert.equal(deepEqual([1, 2], [2, 1]), false);
  assert.equal(deepEqual({ a: 1 }, { a: 1, b: 2 }), false);
});

test('a throwing submission errors per case and does not poison others', async () => {
  const code = 'function f(x) { if (x < 0) throw new Error("neg"); return x; }';
  const summary = await runner().runTests({
    code,
    functionName: 'f',
    cases: [
      { args: [3], expected: 3 },
      { args: [-1], expected: -1 },
    ],
  });
  assert.equal(summary.results[0].status, 'passed');
  assert.equal(summary.results[1].status, 'error');
  assert.match(summary.results[1].error, /neg/);
  assert.equal(summary.errored, 1);
});

test('a missing function is an error, not a pass', async () => {
  const summary = await runner().runTests({
    code: ADD,
    functionName: 'subtract',
    cases: [{ args: [1, 2], expected: -1 }],
  });
  assert.equal(summary.results[0].status, 'error');
  assert.match(summary.results[0].error, /subtract/);
});

test('an infinite loop times out per case while other cases still judge', async () => {
  const code = 'function f(x) { if (x === 0) { for (;;) {} } return x; }';
  const summary = await runner().runTests({
    code,
    functionName: 'f',
    cases: [
      { args: [7], expected: 7 },
      { args: [0], expected: 0 },
    ],
  });
  assert.equal(summary.results[0].status, 'passed');
  assert.equal(summary.results[1].status, 'timeout');
  assert.equal(summary.timedOut, 1);
});

test('async functions are awaited', async () => {
  const code = 'async function fetchish(x) { return x * 3; }';
  const summary = await runner().runTests({
    code,
    functionName: 'fetchish',
    cases: [{ args: [4], expected: 12 }],
  });
  assert.equal(summary.passed, 1);
});

test('the submission cannot fake a verdict by printing one', async () => {
  // The driver returns the function's value and the runner compares;
  // console output is never consulted.
  const code = 'function f() { console.log(JSON.stringify({ status: "passed" })); return 1; }';
  const summary = await runner().runTests({
    code,
    functionName: 'f',
    cases: [{ args: [], expected: 2 }],
  });
  assert.equal(summary.results[0].status, 'failed');
  assert.equal(summary.results[0].actual, 1);
});

test('a NaN result is failed against an expected null, not passed', async () => {
  const summary = await runner().runTests({
    code: 'function f() { return 0 / 0; }',
    functionName: 'f',
    cases: [{ args: [], expected: null }],
  });
  assert.equal(summary.results[0].status, 'failed');
  assert.equal(summary.passed, 0);
});

test('malformed requests are rejected before any job runs', async () => {
  const r = runner();
  await assert.rejects(() => r.runTests({ code: ADD, functionName: 'not a name', cases: [{ args: [], expected: 1 }] }), TypeError);
  await assert.rejects(() => r.runTests({ code: ADD, functionName: 'add', cases: [] }), TypeError);
  await assert.rejects(() => r.runTests({ code: ADD, functionName: 'add', cases: [{ expected: 1 }] }), TypeError);
  await assert.rejects(() => r.runTests({ code: '  ', functionName: 'add', cases: [{ args: [], expected: 1 }] }), TypeError);
});
