// The OpenAI call must be time-bounded: a hung upstream used to hold
// the request open forever because fetch was called with no signal.
// global fetch is stubbed, so no network is touched.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const realFetch = globalThis.fetch;

before(() => {
  process.env.OPENAI_API_KEY = "test-key-not-real";
});

after(() => {
  globalThis.fetch = realFetch;
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_TIMEOUT_MS;
});

const { explainCodeWithAI } = await import("../src/utils/openai.js");

test("the OpenAI fetch receives an AbortSignal and returns content on success", async () => {
  let seenOptions;
  globalThis.fetch = async (url, options) => {
    seenOptions = options;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "explained" } }] }),
    };
  };
  const out = await explainCodeWithAI("const x = 1;");
  assert.equal(out, "explained");
  assert.ok(seenOptions.signal instanceof AbortSignal, "fetch must be given an abort signal");
});

test("a hung OpenAI upstream is aborted at the configured timeout", async () => {
  process.env.OPENAI_TIMEOUT_MS = "25";
  globalThis.fetch = (url, options) =>
    new Promise((resolve, reject) => {
      if (!options?.signal) {
        // No timeout wired up: answer slowly-but-eventually so this
        // test fails on the assertion below instead of hanging.
        setTimeout(
          () => resolve({ ok: true, json: async () => ({ choices: [{ message: { content: "late" } }] }) }),
          100
        );
        return;
      }
      options.signal.addEventListener("abort", () => reject(options.signal.reason));
    });
  const started = Date.now();
  await assert.rejects(
    () => explainCodeWithAI("const x = 1;"),
    (err) => err && (err.name === "TimeoutError" || err.name === "AbortError")
  );
  assert.ok(Date.now() - started < 5000, "must give up promptly, not hang");
  delete process.env.OPENAI_TIMEOUT_MS;
});
