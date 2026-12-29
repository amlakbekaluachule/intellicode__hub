// In-sandbox test runner: judge a submission against test cases.
//
// Each case runs as its own sandbox job (the executor's worker pool
// supplies the isolation, timeout, and memory cap), with a small
// driver appended to the submission that calls the target function
// with the case's arguments and returns its result. Crucially, the
// *comparison happens here, in the runner* — the submission only ever
// produces a value, never a verdict, so submitted code cannot fake a
// pass by printing the right shape.
//
// Case arguments and expected values are JSON values (the same
// contract the problem engine uses for its examples): numbers,
// strings, booleans, null, arrays, and plain objects. A function that
// returns `undefined` is reported as returning null, matching the
// executor's serialization; problem setters should use null where
// "no value" is the expected answer.
//
// Per-case statuses: 'passed' (ran, value deep-equals expected),
// 'failed' (ran, wrong value), 'error' (the job itself failed —
// exception, syntax error, missing function), 'timeout' (the job hit
// the sandbox wall-clock limit). One bad case never poisons the rest:
// cases are independent jobs.

const IDENT_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const MAX_CASES = 100;

export function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
  }
  return false;
}

function driverFor(code, functionName, args) {
  return `${code}\n;\nreturn await ${functionName}(...${JSON.stringify(args)});`;
}

export function createTestRunner(executor) {
  if (!executor || typeof executor.submit !== 'function') {
    throw new TypeError('createTestRunner needs an executor with submit()');
  }

  async function runTests({ code, functionName, cases } = {}) {
    if (typeof code !== 'string' || code.trim() === '') {
      throw new TypeError('code must be a non-empty string');
    }
    if (!IDENT_RE.test(functionName ?? '')) {
      throw new TypeError(`functionName must be an identifier, got ${JSON.stringify(functionName)}`);
    }
    if (!Array.isArray(cases) || cases.length === 0) {
      throw new TypeError('cases must be a non-empty array');
    }
    if (cases.length > MAX_CASES) {
      throw new TypeError(`at most ${MAX_CASES} cases per run`);
    }
    cases.forEach((c, i) => {
      if (!c || !Array.isArray(c.args) || !('expected' in c)) {
        throw new TypeError(`case ${i} must be { args: [...], expected: <json> }`);
      }
    });

    const started = Date.now();
    const results = await Promise.all(cases.map(async (c, index) => {
      const job = await executor.submit(driverFor(code, functionName, c.args));
      if (job.status === 'timeout') {
        return { index, status: 'timeout', expected: c.expected, error: job.stderr || 'timeout' };
      }
      if (job.status !== 'ok') {
        return {
          index, status: 'error', expected: c.expected,
          error: job.error ? `${job.error.name}: ${job.error.message}` : (job.stderr || job.status),
        };
      }
      let actual = null;
      if (job.returnValue !== null && job.returnValue !== undefined) {
        try { actual = JSON.parse(job.returnValue); } catch { actual = job.returnValue; }
      }
      return {
        index,
        status: deepEqual(actual, c.expected) ? 'passed' : 'failed',
        expected: c.expected,
        actual,
      };
    }));

    const count = (s) => results.filter((r) => r.status === s).length;
    return {
      total: results.length,
      passed: count('passed'),
      failed: count('failed'),
      errored: count('error'),
      timedOut: count('timeout'),
      durationMs: Date.now() - started,
      results,
    };
  }

  return { runTests };
}
