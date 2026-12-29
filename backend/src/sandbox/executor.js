// Sandbox code execution service.
//
// Runs untrusted JavaScript in an isolated worker thread with hard limits:
//   - wall-clock execution timeout (worker is terminated)
//   - V8 heap cap (worker resourceLimits)
//   - bounded job queue with backpressure (QUEUE_FULL instead of unbounded growth)
//   - bounded concurrency (a fixed pool of job slots)
//   - captured stdout/stderr with truncation
//
// The submitted code runs inside a fresh node:vm context in the worker.
// Realm discipline is the security-critical part: NO host-realm function
// or object is ever exposed to submitted code. A host function's
// `.constructor` is the host `Function`, which would let submitted code
// mint host-realm functions (`fn.constructor('return process')()`) and
// escape the vm entirely, bypassing the codeGeneration ban. Instead the
// worker hands the context a single host bridge, runs a bootstrap
// *inside* the vm that builds `console`, the timers and `readInput`
// as vm-realm functions closing over the bridge, and deletes the bridge
// global before any submitted code runs. Timer handles are likewise
// never returned to submitted code (wrappers hand out plain numbers).
//
// Two clocks bound a job: a generous spawn deadline covers worker
// startup (slow on loaded hosts, and not the submission's fault), and
// the configured timeout starts only when the worker signals it is
// about to execute the submission, so `timeoutMs` means execution time.
//
// Workers are terminated as soon as a job settles. A worker left alive
// after reporting its result would keep any interval the submission
// scheduled spinning forever — a leaked thread burning CPU.
//
// Return values are JSON-serialized with a replacer that tags values
// JSON cannot represent (NaN, ±Infinity, BigInt, functions, symbols,
// nested `undefined`, circular references) instead of silently
// collapsing them (JSON.stringify turns NaN/Infinity into `null`, which
// once let a submission returning NaN "pass" a case expecting null, and
// turns a circular structure into a thrown TypeError whose fallback
// string "[object Object]" judges as opaque text). Tagged values look
// like {"$sandbox":"number","value":"NaN"}.
//
// The console is a vm-realm re-implementation of the Node console's
// core surface (log/info/debug/warn/error/assert/count/countReset/dir)
// with util.inspect-style formatting — `undefined` prints as
// "undefined" (not an empty string), nested values are expanded to a
// bounded depth, circular references print as [Circular], and
// printf-style %s/%d/%i/%f/%j/%o placeholders are substituted —
// because learners judge their programs by what the console shows.
// Captured output that exceeds the cap is marked "[output truncated]"
// instead of being silently cut.
//
// This is a defense-in-depth sandbox suitable for a coding-practice product,
// not a replacement for OS-level isolation (containers/seccomp) in
// production; see SANDBOX.md for the production path.

import { Worker } from 'node:worker_threads';

const HARNESS = `
'use strict';
const { parentPort, workerData } = require('node:worker_threads');
const vm = require('node:vm');

let out = '';
let err = '';
let outTruncated = false;
let errTruncated = false;
const MAX = workerData.maxOutputChars;
function push(target, s) {
  const cur = target === 'out' ? out : err;
  if (cur.length >= MAX) {
    if (target === 'out') outTruncated = true; else errTruncated = true;
    return;
  }
  const room = MAX - cur.length;
  if (s.length > room) {
    if (target === 'out') outTruncated = true; else errTruncated = true;
  }
  if (target === 'out') out = cur + s.slice(0, room); else err = cur + s.slice(0, room);
}
function finalOut() { return outTruncated ? out + '\\n[output truncated]\\n' : out; }
function finalErr() { return errTruncated ? err + '\\n[output truncated]\\n' : err; }

// The ONLY host-realm value the vm context ever touches, and only
// during bootstrap: the bootstrap IIFE captures it in vm-realm
// closures and deletes the global before submitted code runs.
const host = {
  push,
  input: workerData.input,
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (h) => clearInterval(h),
};

const context = vm.createContext(
  { __host: host },
  { codeGeneration: { strings: false, wasm: false } }
);

const BOOTSTRAP = \`
(function () {
  const h = globalThis.__host;
  delete globalThis.__host;
  // util.inspect-style formatting, bounded in depth and breadth so a
  // huge or circular structure cannot flood the captured output.
  const inspect = (v, depth, seen) => {
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    const t = typeof v;
    if (t === 'string') return depth > 0 ? "'" + v + "'" : v;
    if (t === 'number' || t === 'boolean') return String(v);
    if (t === 'bigint') return String(v) + 'n';
    if (t === 'symbol') return String(v);
    if (t === 'function') return '[Function: ' + (v.name || 'anonymous') + ']';
    if (v instanceof Date) return v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (v instanceof Error) return v.name + ': ' + v.message;
    if (seen.has(v)) return '[Circular]';
    if (depth >= 3) return Array.isArray(v) ? '[Array]' : '[Object]';
    seen.add(v);
    try {
      if (Array.isArray(v)) {
        if (v.length === 0) return '[]';
        const parts = v.slice(0, 20).map((x) => inspect(x, depth + 1, seen));
        if (v.length > 20) parts.push('... ' + (v.length - 20) + ' more items');
        return '[ ' + parts.join(', ') + ' ]';
      }
      const keys = Object.keys(v);
      if (keys.length === 0) return '{}';
      const parts = keys.slice(0, 20).map((k) => k + ': ' + inspect(v[k], depth + 1, seen));
      if (keys.length > 20) parts.push('... ' + (keys.length - 20) + ' more keys');
      return '{ ' + parts.join(', ') + ' }';
    } finally { seen.delete(v); }
  };
  const fmtOne = (a) => (typeof a === 'string' ? a : inspect(a, 0, new Set()));
  const fmt = (args) => {
    if (args.length === 0) return '';
    const first = args[0];
    if (typeof first !== 'string' || !/%[sdifjoO%]/.test(first)) return args.map(fmtOne).join(' ');
    let idx = 1;
    const head = first.replace(/%[sdifjoO%]/g, (tok) => {
      if (tok === '%%') return '%';
      if (idx >= args.length) return tok;
      const v = args[idx]; idx += 1;
      if (tok === '%s') return typeof v === 'object' && v !== null ? inspect(v, 0, new Set()) : String(v);
      if (tok === '%d') return String(Number(v));
      if (tok === '%i') return String(parseInt(v, 10));
      if (tok === '%f') return String(parseFloat(v));
      if (tok === '%j') { try { return JSON.stringify(v); } catch { return '[Circular]'; } }
      return inspect(v, 0, new Set());
    });
    const rest = args.slice(idx).map(fmtOne);
    return rest.length ? head + ' ' + rest.join(' ') : head;
  };
  const counts = new Map();
  const toOut = (...a) => h.push('out', fmt(a) + '\\\\n');
  const toErr = (...a) => h.push('err', fmt(a) + '\\\\n');
  globalThis.console = {
    log: toOut, info: toOut, debug: toOut,
    warn: toErr, error: toErr,
    dir: (v) => h.push('out', inspect(v, 0, new Set()) + '\\\\n'),
    assert: (cond, ...a) => {
      if (!cond) toErr(a.length ? 'Assertion failed: ' + fmt(a) : 'Assertion failed');
    },
    count: (label) => {
      const key = label === undefined ? 'default' : String(label);
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      toOut(key + ': ' + n);
    },
    countReset: (label) => {
      counts.delete(label === undefined ? 'default' : String(label));
    },
  };
  // Timer wrappers: host handles stay inside this closure; submitted
  // code only ever sees a plain number id.
  let nextId = 1;
  const timers = new Map();
  globalThis.setTimeout = (fn, ms, ...args) => {
    const id = nextId++;
    const handle = h.setTimeout(() => { timers.delete(id); fn(...args); }, ms);
    timers.set(id, handle);
    return id;
  };
  globalThis.setInterval = (fn, ms, ...args) => {
    const id = nextId++;
    timers.set(id, h.setInterval(() => fn(...args), ms));
    return id;
  };
  const clear = (id) => {
    const handle = timers.get(id);
    if (handle !== undefined) { h.clearTimeout(handle); h.clearInterval(handle); timers.delete(id); }
  };
  globalThis.clearTimeout = clear;
  globalThis.clearInterval = clear;
  globalThis.readInput = () => h.input;
  globalThis.input = h.input;
})();
\`;
new vm.Script(BOOTSTRAP, { filename: 'bootstrap.js' }).runInContext(context);

function serialize(value) {
  const stack = [];
  try {
    return JSON.stringify(value, function (k, v) {
      if (typeof v === 'bigint') return { $sandbox: 'bigint', value: String(v) };
      if (typeof v === 'number' && !Number.isFinite(v)) return { $sandbox: 'number', value: String(v) };
      if (typeof v === 'function') return { $sandbox: 'function', value: v.name || 'anonymous' };
      if (typeof v === 'symbol') return { $sandbox: 'symbol', value: String(v) };
      if (v === undefined && k !== '') return { $sandbox: 'undefined' };
      if (typeof v === 'object' && v !== null) {
        // Cycle detection along the current path only: the replacer's
        // holder (its this value) unwinds as stringification returns,
        // so a shared-but-acyclic reference is not mistaken for a cycle.
        while (stack.length > 0 && stack[stack.length - 1] !== this) stack.pop();
        if (stack.includes(v)) return { $sandbox: 'circular' };
        stack.push(v);
      }
      return v;
    });
  } catch { return String(value); }
}

let result = null;
let failure = null;
parentPort.postMessage({ ready: true });
try {
  const wrapped = '(async () => {\\n' + workerData.code + '\\n})()';
  result = new vm.Script(wrapped, { filename: 'submission.js' }).runInContext(context);
} catch (e) {
  failure = { name: e && e.name ? e.name : 'Error', message: e && e.message ? e.message : String(e) };
}

Promise.resolve(result).then(
  (value) => {
    let ret = null;
    if (value !== undefined) ret = serialize(value);
    parentPort.postMessage({ stdout: finalOut(), stderr: finalErr(), failure, returnValue: ret });
  },
  (e) => {
    parentPort.postMessage({
      stdout: finalOut(),
      stderr: finalErr(),
      failure: { name: e && e.name ? e.name : 'Error', message: e && e.message ? e.message : String(e) },
      returnValue: null,
    });
  }
);
`;

export class QueueFullError extends Error {
  constructor(limit) {
    super(`Sandbox queue is full (${limit} jobs waiting)`);
    this.name = 'QueueFullError';
    this.code = 'QUEUE_FULL';
  }
}

export function createExecutor(options = {}) {
  const concurrency = options.concurrency ?? 2;
  const timeoutMs = options.timeoutMs ?? 2000;
  const spawnTimeoutMs = options.spawnTimeoutMs ?? 15000;
  const memoryMb = options.memoryMb ?? 64;
  const maxQueue = options.maxQueue ?? 32;
  const maxOutputChars = options.maxOutputChars ?? 64 * 1024;

  let running = 0;
  let completed = 0;
  let timedOut = 0;
  let failed = 0;
  const queue = [];

  function stats() {
    return { running, queued: queue.length, completed, timedOut, failed, concurrency, maxQueue };
  }

  function runJob(job) {
    running += 1;
    const started = Date.now();
    const worker = new Worker(HARNESS, {
      eval: true,
      workerData: { code: job.code, input: job.input ?? '', maxOutputChars },
      resourceLimits: { maxOldGenerationSizeMb: memoryMb, maxYoungGenerationSizeMb: Math.max(8, Math.floor(memoryMb / 4)) },
    });

    let settled = false;
    let execTimer = null;

    function settle(payload, { isTimeout = false } = {}) {
      if (settled) return;
      settled = true;
      clearTimeout(spawnTimer);
      if (execTimer) clearTimeout(execTimer);
      if (isTimeout) timedOut += 1;
      running -= 1;
      // The job is done; nothing the submission scheduled may outlive
      // it. Terminate unconditionally (also the timeout path).
      worker.terminate().catch(() => {});
      job.resolve({ ...payload, durationMs: Date.now() - started });
      pump();
    }

    const timeoutPayload = () => ({
      status: 'timeout',
      stdout: '',
      stderr: `Execution exceeded the ${timeoutMs} ms time limit`,
      returnValue: null,
    });

    // Spawn deadline: bounds worker startup only. The execution clock
    // starts when the worker reports ready, just before running code.
    const spawnTimer = setTimeout(() => settle(timeoutPayload(), { isTimeout: true }), spawnTimeoutMs);

    worker.on('message', (msg) => {
      if (settled) return;
      if (msg && msg.ready) {
        clearTimeout(spawnTimer);
        execTimer = setTimeout(() => settle(timeoutPayload(), { isTimeout: true }), timeoutMs);
        return;
      }
      completed += 1;
      if (msg.failure) failed += 1;
      settle({
        status: msg.failure ? 'error' : 'ok',
        stdout: msg.stdout ?? '',
        stderr: msg.stderr ?? '',
        error: msg.failure ?? null,
        returnValue: msg.returnValue ?? null,
      });
    });

    worker.once('error', (e) => {
      if (settled) return;
      completed += 1;
      failed += 1;
      const isOom = /memory|heap|allocation/i.test(e.message || '');
      settle({
        status: isOom ? 'oom' : 'error',
        stdout: '',
        stderr: isOom ? `Execution exceeded the ${memoryMb} MB memory limit` : String(e.message || e),
        error: { name: e.name || 'Error', message: e.message || String(e) },
        returnValue: null,
      });
    });

    worker.once('exit', (code) => {
      if (settled) return;
      completed += 1;
      failed += 1;
      settle({
        status: 'error',
        stdout: '',
        stderr: `Sandbox worker exited unexpectedly (code ${code})`,
        error: { name: 'WorkerExitError', message: `Sandbox worker exited unexpectedly (code ${code})` },
        returnValue: null,
      });
    });
  }

  function pump() {
    while (running < concurrency && queue.length > 0) {
      runJob(queue.shift());
    }
  }

  function submit(code, opts = {}) {
    if (typeof code !== 'string' || code.trim() === '') {
      return Promise.resolve({
        status: 'error', stdout: '', stderr: 'Empty submission',
        error: { name: 'ValidationError', message: 'Code must be a non-empty string' },
        returnValue: null, durationMs: 0,
      });
    }
    if (queue.length >= maxQueue && running >= concurrency) {
      return Promise.reject(new QueueFullError(maxQueue));
    }
    return new Promise((resolve) => {
      queue.push({ code, input: opts.input ?? '', resolve });
      pump();
    });
  }

  return { submit, stats };
}

// Shared default executor for the app.
export const defaultExecutor = createExecutor();
