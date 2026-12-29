// Problem-set engine: graded coding problems with hidden cases, weighted
// partial credit, and progressive hints.
//
// A problem's cases are expressions evaluated after the learner's code in
// the sandbox (e.g. the learner defines `twoSum(...)`, a case calls
// `twoSum([2,7], 9)` and compares the returned value). Hidden cases are
// never exposed through the public problem view — neither their inputs
// nor their expected values.
//
// Scoring: a submission earns the weight share of the cases it passes.
// Each unlocked hint applies a multiplicative penalty (default 10% per
// hint, capped at 50%) to submissions made after the unlock. Attempts,
// hints, best score, and solved state are tracked per (user, problem).

import { defaultExecutor } from '../sandbox/executor.js';

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}

export function valuesEqual(actualJson, expected) {
  let actual;
  try { actual = JSON.parse(actualJson); } catch { return false; }
  return canonical(actual) === canonical(expected);
}

export function createProblemEngine({ executor = defaultExecutor, hintPenaltyPerHint = 0.1, maxHintPenalty = 0.5 } = {}) {
  const problems = new Map();
  const progress = new Map(); // `${userId}:${problemId}` -> record

  function key(userId, problemId) { return `${userId}:${problemId}`; }

  function record(userId, problemId) {
    const k = key(userId, problemId);
    if (!progress.has(k)) {
      progress.set(k, { userId, problemId, attempts: 0, hintsUnlocked: 0, bestScore: 0, solved: false });
    }
    return progress.get(k);
  }

  function addProblem(problem) {
    if (!problem?.id || !Array.isArray(problem.cases) || problem.cases.length === 0) {
      throw new Error('A problem needs an id and at least one test case');
    }
    // Validate cases up front: a malformed case used to surface only
    // as a corrupt score at submit time — a negative or NaN weight
    // makes totalWeight negative/NaN and every score garbage, and a
    // case without `expected` can never be judged honestly.
    problem.cases.forEach((c, i) => {
      if (!c || typeof c.call !== 'string' || c.call.trim() === '' || !('expected' in c)) {
        throw new Error(`Problem ${problem.id} case ${i} needs a call string and an expected value`);
      }
      const w = c.weight ?? 1;
      if (typeof w !== 'number' || !Number.isFinite(w) || w <= 0) {
        throw new Error(`Problem ${problem.id} case ${i} has an invalid weight: ${c.weight}`);
      }
    });
    const totalWeight = problem.cases.reduce((s, c) => s + (c.weight ?? 1), 0);
    problems.set(problem.id, { ...problem, totalWeight });
    return publicProblem(problem.id);
  }

  // What learners may see: statement, starter, visible case descriptions.
  // Hidden cases contribute only their count — never inputs or expecteds.
  function publicProblem(problemId) {
    const p = problems.get(problemId);
    if (!p) return null;
    return {
      id: p.id,
      title: p.title,
      difficulty: p.difficulty ?? 'easy',
      statement: p.statement,
      starterCode: p.starterCode ?? '',
      hintCount: (p.hints ?? []).length,
      visibleCases: p.cases.filter((c) => !c.hidden).map((c) => ({ name: c.name, call: c.call })),
      hiddenCaseCount: p.cases.filter((c) => c.hidden).length,
    };
  }

  function unlockHint(userId, problemId) {
    const p = problems.get(problemId);
    if (!p) throw new Error(`Unknown problem: ${problemId}`);
    const rec = record(userId, problemId);
    const hints = p.hints ?? [];
    if (rec.hintsUnlocked >= hints.length) {
      return { hint: null, hintsUnlocked: rec.hintsUnlocked, penalty: penaltyFor(rec.hintsUnlocked) };
    }
    const hint = hints[rec.hintsUnlocked];
    rec.hintsUnlocked += 1;
    return { hint, hintsUnlocked: rec.hintsUnlocked, penalty: penaltyFor(rec.hintsUnlocked) };
  }

  function penaltyFor(hintsUnlocked) {
    return Math.min(maxHintPenalty, hintsUnlocked * hintPenaltyPerHint);
  }

  async function submit(userId, problemId, code) {
    const p = problems.get(problemId);
    if (!p) throw new Error(`Unknown problem: ${problemId}`);
    const rec = record(userId, problemId);
    rec.attempts += 1;

    const results = [];
    let passedWeight = 0;
    for (const c of p.cases) {
      const program = `${code}\nreturn (${c.call});`;
      const run = await executor.submit(program);
      const passed = run.status === 'ok' && valuesEqual(run.returnValue, c.expected);
      if (passed) passedWeight += c.weight ?? 1;
      results.push({
        name: c.name,
        hidden: Boolean(c.hidden),
        passed,
        // For hidden cases the learner learns pass/fail only — never the
        // expected value or the produced value.
        ...(c.hidden ? {} : {
          expected: c.expected,
          actual: run.status === 'ok' ? safeParse(run.returnValue) : null,
          error: run.status === 'ok' ? null : (run.error?.message ?? run.stderr ?? run.status),
        }),
      });
    }

    const rawScore = passedWeight / p.totalWeight;
    const penalty = penaltyFor(rec.hintsUnlocked);
    const score = Math.round(rawScore * (1 - penalty) * 10000) / 10000;
    const solved = rawScore === 1;
    rec.solved = rec.solved || solved;
    rec.bestScore = Math.max(rec.bestScore, score);

    return {
      problemId, attempts: rec.attempts, results,
      rawScore, hintPenalty: penalty, score,
      solved, bestScore: rec.bestScore,
    };
  }

  function getProgress(userId, problemId) {
    return { ...record(userId, problemId) };
  }

  function safeParse(json) {
    try { return JSON.parse(json); } catch { return null; }
  }

  return { addProblem, publicProblem, unlockHint, submit, getProgress, penaltyFor };
}

// Seed problems shipped with the product.
export const SEED_PROBLEMS = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    difficulty: 'easy',
    statement: 'Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`. Exactly one solution exists; return the indices in ascending order.',
    starterCode: 'function twoSum(nums, target) {\n  // your code here\n}',
    hints: [
      'A single pass with a hash map avoids the O(n^2) double loop.',
      'Store each value\'s index as you go; for x, check whether target - x was already seen.',
    ],
    cases: [
      { name: 'basic', call: 'twoSum([2, 7, 11, 15], 9)', expected: [0, 1] },
      { name: 'later pair', call: 'twoSum([3, 2, 4], 6)', expected: [1, 2] },
      { name: 'duplicates', call: 'twoSum([3, 3], 6)', expected: [0, 1], hidden: true },
      { name: 'negatives', call: 'twoSum([-1, -2, -3, -4, -5], -8)', expected: [2, 4], hidden: true },
      { name: 'large values', call: 'twoSum([1000000, 5, 999999], 1999999)', expected: [0, 2], hidden: true, weight: 2 },
    ],
  },
  {
    id: 'valid-brackets',
    title: 'Valid Brackets',
    difficulty: 'easy',
    statement: 'Given a string `s` containing only () [] {}, return true if the brackets are balanced and correctly nested, false otherwise.',
    starterCode: 'function isValid(s) {\n  // your code here\n}',
    hints: ['A stack matches each closing bracket against the most recent opener.'],
    cases: [
      { name: 'simple pair', call: 'isValid("()")', expected: true },
      { name: 'nested', call: 'isValid("({[]})")', expected: true },
      { name: 'mismatched', call: 'isValid("(]")', expected: false },
      { name: 'unclosed', call: 'isValid("(((")', expected: false, hidden: true },
      { name: 'empty string', call: 'isValid("")', expected: true, hidden: true },
      { name: 'interleaved wrong order', call: 'isValid("([)]")', expected: false, hidden: true },
    ],
  },
  {
    id: 'max-profit',
    title: 'Best Time to Buy and Sell Stock',
    difficulty: 'medium',
    statement: 'Given `prices` where prices[i] is the price on day i, return the maximum profit from one buy followed by one sell. Return 0 if no profit is possible.',
    starterCode: 'function maxProfit(prices) {\n  // your code here\n}',
    hints: [
      'Track the minimum price seen so far.',
      'At each day, the best sell profit is price minus the running minimum.',
    ],
    cases: [
      { name: 'classic', call: 'maxProfit([7, 1, 5, 3, 6, 4])', expected: 5 },
      { name: 'falling market', call: 'maxProfit([7, 6, 4, 3, 1])', expected: 0 },
      { name: 'single day', call: 'maxProfit([5])', expected: 0, hidden: true },
      { name: 'buy at the dip', call: 'maxProfit([2, 4, 1, 7])', expected: 6, hidden: true },
      { name: 'late rally', call: 'maxProfit([3, 3, 5, 0, 0, 3, 1, 4])', expected: 4, hidden: true, weight: 2 },
    ],
  },
];

export function createSeededEngine(options) {
  const engine = createProblemEngine(options);
  for (const p of SEED_PROBLEMS) engine.addProblem(p);
  return engine;
}
