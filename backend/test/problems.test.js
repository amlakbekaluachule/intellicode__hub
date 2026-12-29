import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExecutor } from '../src/sandbox/executor.js';
import { createSeededEngine, valuesEqual } from '../src/problems/engine.js';

const fastExecutor = () => createExecutor({ timeoutMs: 3000, concurrency: 4 });

const TWO_SUM_OK = `
function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`;

test('a correct solution solves the problem with a perfect score', async () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  const r = await engine.submit('u1', 'two-sum', TWO_SUM_OK);
  assert.equal(r.solved, true);
  assert.equal(r.score, 1);
  assert.equal(r.attempts, 1);
  assert.ok(r.results.every((c) => c.passed));
});

test('partial credit is weighted by case weights', async () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  // Passes only the "basic" visible case (weight 1 of 6 total).
  const code = 'function twoSum(nums, target) { return nums[0] === 2 && target === 9 ? [0, 1] : []; }';
  const r = await engine.submit('u2', 'two-sum', code);
  assert.equal(r.solved, false);
  assert.ok(Math.abs(r.rawScore - 1 / 6) < 1e-9, `rawScore ${r.rawScore}`);
});

test('hidden cases decide solved state and never leak expectations', async () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  // Handles the visible cases but fails on duplicates (hidden).
  const code = `
function twoSum(nums, target) {
  for (let i = 0; i < nums.length; i++)
    for (let j = 0; j < nums.length; j++)
      if (nums[i] + nums[j] === target) return [Math.min(i,j), Math.max(i,j)];
  return [];
}`;
  const r = await engine.submit('u3', 'two-sum', code);
  const hidden = r.results.filter((c) => c.hidden);
  assert.ok(hidden.length >= 3);
  assert.ok(hidden.every((c) => !('expected' in c) && !('actual' in c)));
  const pub = engine.publicProblem('two-sum');
  assert.equal(pub.hiddenCaseCount, hidden.length);
  assert.ok(!JSON.stringify(pub).includes('-8'));
});

test('hints unlock progressively and penalize later submissions', async () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  const h1 = engine.unlockHint('u4', 'two-sum');
  assert.match(h1.hint, /hash map/);
  assert.equal(h1.penalty, 0.1);
  const h2 = engine.unlockHint('u4', 'two-sum');
  assert.equal(h2.hintsUnlocked, 2);
  const h3 = engine.unlockHint('u4', 'two-sum');
  assert.equal(h3.hint, null);
  const r = await engine.submit('u4', 'two-sum', TWO_SUM_OK);
  assert.equal(r.solved, true);
  assert.equal(r.score, 0.8); // perfect run, 2 hints x 10% penalty
  assert.equal(engine.getProgress('u4', 'two-sum').bestScore, 0.8);
});

test('attempts and best score are tracked per user', async () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  await engine.submit('u5', 'valid-brackets', 'function isValid(s) { return true; }');
  const r2 = await engine.submit('u5', 'valid-brackets',
    'function isValid(s) { const st = []; const m = { ")": "(", "]": "[", "}": "{" }; for (const ch of s) { if ("([{".includes(ch)) st.push(ch); else if (st.pop() !== m[ch]) return false; } return st.length === 0; }');
  assert.equal(r2.attempts, 2);
  assert.equal(r2.solved, true);
  const other = engine.getProgress('someone-else', 'valid-brackets');
  assert.equal(other.attempts, 0);
});

test('runtime errors in a submission fail cases instead of crashing', async () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  const r = await engine.submit('u6', 'max-profit', 'function maxProfit(prices) { throw new Error("nope"); }');
  assert.equal(r.solved, false);
  assert.equal(r.score, 0);
  assert.ok(r.results.every((c) => !c.passed));
});

test('a NaN return does not pass a case expecting null', async () => {
  // Regression: the executor serialized returns with bare
  // JSON.stringify, which turns NaN into null — a submission whose
  // computation degenerated to NaN was judged correct. The executor
  // now tags non-JSON values, so the judge sees the difference.
  const engine = createSeededEngine({ executor: fastExecutor() });
  engine.addProblem({
    id: 'maybe-value', title: 'Maybe Value', difficulty: 'easy',
    statement: 'Return null.', starterCode: 'function f() {}', hints: [],
    cases: [{ name: 'null case', call: 'f()', expected: null }],
  });
  const nan = await engine.submit('u7', 'maybe-value', 'function f() { return 0 / 0; }');
  assert.equal(nan.results[0].passed, false);
  assert.equal(nan.solved, false);
  const realNull = await engine.submit('u7', 'maybe-value', 'function f() { return null; }');
  assert.equal(realNull.results[0].passed, true);
  const big = await engine.submit('u7', 'maybe-value', 'function f() { return 10n; }');
  assert.equal(big.results[0].passed, false);
});

test('addProblem rejects malformed cases and weights', () => {
  const engine = createSeededEngine({ executor: fastExecutor() });
  const base = { id: 'bad', title: 'Bad', statement: '', starterCode: '', hints: [] };
  assert.throws(() => engine.addProblem({ ...base, cases: [{ call: 'f()', expected: 1, weight: -1 }] }), /invalid weight/);
  assert.throws(() => engine.addProblem({ ...base, cases: [{ call: 'f()', expected: 1, weight: NaN }] }), /invalid weight/);
  assert.throws(() => engine.addProblem({ ...base, cases: [{ call: 'f()', expected: 1, weight: 0 }] }), /invalid weight/);
  assert.throws(() => engine.addProblem({ ...base, cases: [{ call: 'f()' }] }), /expected/);
  assert.throws(() => engine.addProblem({ ...base, cases: [{ expected: 1 }] }), /call/);
});

test('valuesEqual compares structurally regardless of key order', () => {
  assert.equal(valuesEqual('{"b":1,"a":[1,2]}', { a: [1, 2], b: 1 }), true);
  assert.equal(valuesEqual('[0,1]', [0, 1]), true);
  assert.equal(valuesEqual('[0,1]', [1, 0]), false);
  assert.equal(valuesEqual('not json', 1), false);
});
