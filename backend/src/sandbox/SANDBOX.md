# Sandbox execution service

`executor.js` runs untrusted JavaScript submitted through `POST /sandbox/run`
(auth required). It exists so the problem-set engine and the in-browser
"Run" button never execute learner code in the API process.

## Layers

1. **Worker thread isolation** — every job runs in a fresh
   `node:worker_threads` worker, terminated the moment its job settles
   (result, error, or timeout), so timers/intervals a submission
   scheduled cannot outlive the job. The execution timeout starts when
   the worker signals it is about to run the submission, so worker
   startup time on a loaded host is not charged to the submission (a
   separate, generous spawn deadline bounds startup itself).
2. **Hard resource limits** — wall-clock execution timeout (default
   2 s), V8 heap cap via `resourceLimits` (default 64 MB
   old-generation), captured output truncated at 64 KB.
3. **Fresh `node:vm` context with realm discipline** — submitted code
   sees only a capturing `console`, `readInput()`/`input`, and timers,
   all built *inside* the vm by a bootstrap that closes over a host
   bridge and then deletes it. No host-realm function or object
   (including timer handles, which wrappers replace with plain number
   ids) is ever exposed: a host function's `.constructor` is the host
   `Function`, which would let submitted code mint host code
   (`fn.constructor("return process")()`) and escape the vm despite the
   `codeGeneration.strings` ban. There is no `require`, `process`, or
   `module` in the context.
4b. **Faithful return values** — results are JSON-serialized with a
   replacer that tags values JSON cannot represent (NaN, ±Infinity,
   BigInt) as `{"$sandbox": ..., "value": ...}` instead of silently
   collapsing them to `null`/`"…"`; judges therefore never mistake a
   NaN return for an expected `null`.
4. **Bounded queue with backpressure** — a fixed concurrency pool (default
   2) plus a bounded wait queue (default 32). Overflow is rejected with
   `QueueFullError` (HTTP 429) instead of growing memory.
5. **Structured results** — `{ status: ok|error|timeout|oom, stdout,
   stderr, error, returnValue, durationMs }`; learner errors are data,
   never thrown into the API process.

## Honest limits

`node:vm` is not a formal security boundary and worker threads share the
host process. This stack is defense-in-depth for a coding-practice product.
The production path is one container (or gVisor/Firecracker microVM) per
job with seccomp, a read-only rootfs, no network egress, and cgroup CPU/RAM
limits; the executor's job/queue/stats interface is shaped so that backend
can replace the worker transport without changing callers.

## Tuning

`createExecutor({ concurrency, timeoutMs, memoryMb, maxQueue,
maxOutputChars })`. The app uses `defaultExecutor` with the defaults above;
`GET /sandbox/stats` exposes live counters.
