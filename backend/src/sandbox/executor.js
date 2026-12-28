// Sandbox code execution service.
//
// Runs untrusted JavaScript in an isolated worker thread with hard limits:
//   - wall-clock timeout (worker is terminated)
//   - V8 heap cap (worker resourceLimits)
//   - bounded job queue with backpressure (QUEUE_FULL instead of unbounded growth)
//   - bounded concurrency (a fixed pool of job slots)
//   - captured stdout/stderr with truncation
//
// The submitted code runs inside a fresh node:vm context in the worker.
// The context global contains only a capturing `console`, `readInput()` and
// `input`; there is no `require`, `process`, or dynamic code generation
// (vm codeGeneration.strings is disabled, so eval/Function are unavailable
// to submitted code). The worker itself supplies the hard limits above.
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
const MAX = workerData.maxOutputChars;
function push(target, chunk) {
  const s = typeof chunk === 'string' ? chunk : String(chunk);
  if (target === 'out') { if (out.length < MAX) out += s.slice(0, MAX - out.length); }
  else { if (err.length < MAX) err += s.slice(0, MAX - err.length); }
}
const fmt = (args) => args.map(a => {
  if (typeof a === 'string') return a;
  try { return JSON.stringify(a); } catch { return String(a); }
}).join(' ');

const sandboxConsole = {
  log: (...a) => push('out', fmt(a) + '\\n'),
  error: (...a) => push('err', fmt(a) + '\\n'),
  warn: (...a) => push('err', fmt(a) + '\\n'),
};

const context = vm.createContext(
  {
    console: sandboxConsole,
    readInput: () => workerData.input,
    input: workerData.input,
    setTimeout, clearTimeout, setInterval, clearInterval,
  },
  { codeGeneration: { strings: false, wasm: false } }
);

let result = null;
let failure = null;
try {
  const wrapped = '(async () => {\\n' + workerData.code + '\\n})()';
  result = new vm.Script(wrapped, { filename: 'submission.js' }).runInContext(context);
} catch (e) {
  failure = { name: e && e.name ? e.name : 'Error', message: e && e.message ? e.message : String(e) };
}

Promise.resolve(result).then(
  (value) => {
    let ret = null;
    if (value !== undefined) {
      try { ret = JSON.stringify(value); } catch { ret = String(value); }
    }
    parentPort.postMessage({ stdout: out, stderr: err, failure, returnValue: ret });
  },
  (e) => {
    parentPort.postMessage({
      stdout: out,
      stderr: err,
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
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      timedOut += 1;
      worker.terminate().finally(() => {
        running -= 1;
        job.resolve({
          status: 'timeout',
          stdout: '',
          stderr: `Execution exceeded the ${timeoutMs} ms time limit`,
          returnValue: null,
          durationMs: Date.now() - started,
        });
        pump();
      });
    }, timeoutMs);

    worker.once('message', (msg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      running -= 1;
      completed += 1;
      if (msg.failure) failed += 1;
      job.resolve({
        status: msg.failure ? 'error' : 'ok',
        stdout: msg.stdout ?? '',
        stderr: msg.stderr ?? '',
        error: msg.failure ?? null,
        returnValue: msg.returnValue ?? null,
        durationMs: Date.now() - started,
      });
      pump();
    });

    worker.once('error', (e) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      running -= 1;
      completed += 1;
      failed += 1;
      const isOom = /memory|heap|allocation/i.test(e.message || '');
      job.resolve({
        status: isOom ? 'oom' : 'error',
        stdout: '',
        stderr: isOom ? `Execution exceeded the ${memoryMb} MB memory limit` : String(e.message || e),
        error: { name: e.name || 'Error', message: e.message || String(e) },
        returnValue: null,
        durationMs: Date.now() - started,
      });
      pump();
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
