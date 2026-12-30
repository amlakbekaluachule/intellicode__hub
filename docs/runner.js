"use strict";
/* Intellicode Hub — sandboxed code runner for the browser demo.
 *
 * Loaded as a classic script before app.js; exposes a single global,
 * `ICHRunner`. No dependencies, no build step.
 *
 * Security model
 * --------------
 * User code NEVER runs in this page's realm. Every run creates a fresh
 * <iframe sandbox="allow-scripts"> (deliberately WITHOUT allow-same-origin,
 * so the frame gets an opaque origin and cannot touch the parent DOM,
 * cookies, or storage). The harness inside the frame is installed first and
 * talks to this page only through postMessage, tagged with a random
 * per-run id. The parent additionally checks `event.source` is exactly
 * that frame's contentWindow, and the harness script removes itself from
 * the frame's DOM before user code runs, so a submission cannot read the
 * run id out of the page and forge a "done" message. Judge results are
 * computed here, in the parent, from the actual values the sandboxed code
 * returned (transported as a tagged, JSON-safe serialisation) — never
 * from anything the submission printed.
 *
 * The pure helpers (formatValue / deepEqual / serializeValue /
 * deserializeValue / formatError / previewValue) are deliberately
 * self-contained function declarations: their source is reused verbatim
 * inside the sandbox frame, and they are exported for Node tests through
 * the guarded CommonJS export at the bottom of this file.
 */

/* ─────────────────────── pure helpers ─────────────────────── */

/* Node util.inspect-lite: nested objects/arrays, strings quoted inside
 * structures, undefined / NaN / Infinity / -0 handled, circular refs
 * marked [Circular], depth capped so a huge value stays readable. */
function formatValue(value) {
  function inner(v, depth, seen) {
    if (v === null) return "null";
    var t = typeof v;
    if (t === "undefined") return "undefined";
    if (t === "string") return JSON.stringify(v);
    if (t === "number") return Object.is(v, -0) ? "-0" : String(v);
    if (t === "boolean") return String(v);
    if (t === "bigint") return String(v) + "n";
    if (t === "symbol") return String(v);
    if (t === "function") {
      var src = "";
      try { src = String(v).slice(0, 6); } catch (e) { /* ignore */ }
      var fname = v.name || "anonymous";
      return src === "class " ? "[class " + fname + "]" : "[Function: " + fname + "]";
    }
    if (v instanceof Date) return isNaN(v.getTime()) ? "Invalid Date" : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (v instanceof Error) return v.name + ": " + v.message;
    if (seen.has(v)) return "[Circular]";
    if (depth >= 5) return Array.isArray(v) ? "[Array]" : "[Object]";
    seen.add(v);
    try {
      var i, parts;
      if (Array.isArray(v)) {
        if (v.length === 0) return "[]";
        parts = [];
        for (i = 0; i < v.length && i < 100; i += 1) parts.push(inner(v[i], depth + 1, seen));
        if (v.length > 100) parts.push("... " + (v.length - 100) + " more items");
        return "[ " + parts.join(", ") + " ]";
      }
      if (v instanceof Map) {
        if (v.size === 0) return "Map(0) {}";
        parts = [];
        v.forEach(function (mv, mk) {
          if (parts.length < 50) parts.push(inner(mk, depth + 1, seen) + " => " + inner(mv, depth + 1, seen));
        });
        if (v.size > 50) parts.push("... " + (v.size - 50) + " more entries");
        return "Map(" + v.size + ") { " + parts.join(", ") + " }";
      }
      if (v instanceof Set) {
        if (v.size === 0) return "Set(0) {}";
        parts = [];
        v.forEach(function (sv) {
          if (parts.length < 50) parts.push(inner(sv, depth + 1, seen));
        });
        if (v.size > 50) parts.push("... " + (v.size - 50) + " more items");
        return "Set(" + v.size + ") { " + parts.join(", ") + " }";
      }
      var keys;
      try { keys = Object.keys(v); } catch (e) { return "[Object]"; }
      if (keys.length === 0) return "{}";
      var prefix = "";
      try {
        var cn = v.constructor && v.constructor.name;
        if (cn && cn !== "Object") prefix = cn + " ";
      } catch (e) { /* ignore */ }
      parts = keys.slice(0, 50).map(function (k) {
        var keyPart = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
        var pv;
        try { pv = v[k]; } catch (e) { return keyPart + ": [Thrown]"; }
        return keyPart + ": " + inner(pv, depth + 1, seen);
      });
      if (keys.length > 50) parts.push("... " + (keys.length - 50) + " more keys");
      return prefix + "{ " + parts.join(", ") + " }";
    } finally {
      seen.delete(v);
    }
  }
  return inner(value, 0, new Set());
}

function formatError(value) {
  if (value instanceof Error) return value.name + ": " + value.message;
  if (typeof value === "string") return value;
  return formatValue(value);
}

/* Deep equality: arrays/objects by structure (key order irrelevant),
 * NaN equals NaN, Dates/RegExps/Maps/Sets/typed arrays compared by value. */
function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number" && isNaN(a) && isNaN(b)) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  var i, k;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    return a instanceof RegExp && b instanceof RegExp && a.source === b.source && a.flags === b.flags;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (i = 0; i < a.length; i += 1) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) {
    if (!ArrayBuffer.isView(a) || !ArrayBuffer.isView(b) || a.length !== b.length) return false;
    for (i = 0; i < a.length; i += 1) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
    var bEntries = Array.from(b.entries());
    var used = bEntries.map(function () { return false; });
    var ok = true;
    a.forEach(function (av, ak) {
      var found = false;
      for (var j = 0; j < bEntries.length; j += 1) {
        if (!used[j] && deepEqual(ak, bEntries[j][0]) && deepEqual(av, bEntries[j][1])) {
          used[j] = true; found = true; break;
        }
      }
      if (!found) ok = false;
    });
    return ok;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size) return false;
    var bVals = Array.from(b.values());
    var usedS = bVals.map(function () { return false; });
    var okS = true;
    a.forEach(function (av) {
      var found = false;
      for (var j = 0; j < bVals.length; j += 1) {
        if (!usedS[j] && deepEqual(av, bVals[j])) { usedS[j] = true; found = true; break; }
      }
      if (!found) okS = false;
    });
    return okS;
  }
  var aKeys = Object.keys(a);
  var bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (i = 0; i < aKeys.length; i += 1) {
    k = aKeys[i];
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!deepEqual(a[k], b[k])) return false;
  }
  return true;
}

/* Tagged, JSON-safe serialisation so values can cross postMessage without
 * losing undefined / NaN / Infinity / -0 / BigInt / circular structure —
 * all of which structured clone or JSON would mangle or reject. */
function serializeValue(value) {
  function inner(v, depth, seen) {
    if (v === null) return { t: "null" };
    var t = typeof v;
    if (t === "undefined") return { t: "undefined" };
    if (t === "string") return { t: "string", v: v };
    if (t === "number") return { t: "number", v: Object.is(v, -0) ? "-0" : String(v) };
    if (t === "boolean") return { t: "boolean", v: v };
    if (t === "bigint") return { t: "bigint", v: String(v) };
    if (t === "symbol") return { t: "symbol", v: String(v) };
    if (t === "function") return { t: "function", v: formatValue(v) };
    if (v instanceof Date) return { t: "date", v: isNaN(v.getTime()) ? "Invalid Date" : v.toISOString() };
    if (v instanceof RegExp) return { t: "regexp", v: String(v), source: v.source, flags: v.flags };
    if (v instanceof Error) return { t: "error", v: v.name + ": " + v.message };
    if (seen.has(v)) return { t: "circular" };
    if (depth >= 10) return { t: "truncated", v: Array.isArray(v) ? "[Array]" : "[Object]" };
    seen.add(v);
    try {
      var i, items, entries;
      if (Array.isArray(v)) {
        items = [];
        for (i = 0; i < v.length; i += 1) items.push(inner(v[i], depth + 1, seen));
        return { t: "array", items: items };
      }
      if (v instanceof Map) {
        entries = [];
        v.forEach(function (mv, mk) { entries.push([inner(mk, depth + 1, seen), inner(mv, depth + 1, seen)]); });
        return { t: "map", entries: entries };
      }
      if (v instanceof Set) {
        items = [];
        v.forEach(function (sv) { items.push(inner(sv, depth + 1, seen)); });
        return { t: "set", items: items };
      }
      entries = Object.keys(v).map(function (k) {
        try { return [k, inner(v[k], depth + 1, seen)]; }
        catch (e) { return [k, { t: "thrown" }]; }
      });
      return { t: "object", entries: entries };
    } finally {
      seen.delete(v);
    }
  }
  return inner(value, 0, new Set());
}

function deserializeValue(node) {
  if (!node || typeof node !== "object" || typeof node.t !== "string") return null;
  switch (node.t) {
    case "null": return null;
    case "undefined": return undefined;
    case "string": case "boolean": return node.v;
    case "number": return Number(node.v);
    case "bigint":
      try { return BigInt(node.v); } catch (e) { return node.v; }
    case "date": return new Date(node.v);
    case "regexp":
      try { return new RegExp(node.source, node.flags); } catch (e) { return node.v; }
    case "array": return (node.items || []).map(deserializeValue);
    case "set": return new Set((node.items || []).map(deserializeValue));
    case "map":
      return new Map((node.entries || []).map(function (pair) {
        return [deserializeValue(pair[0]), deserializeValue(pair[1])];
      }));
    case "object": {
      var out = {};
      (node.entries || []).forEach(function (pair) { out[pair[0]] = deserializeValue(pair[1]); });
      return out;
    }
    case "circular": return "[Circular]";
    case "thrown": return "[Thrown]";
    default: return node.v !== undefined ? node.v : null; // function/symbol/error/truncated → text
  }
}

/* Short type/preview string for the Variables pane. */
function previewValue(value) {
  if (typeof value === "function") return "function " + (value.name || "(anonymous)");
  var text;
  try { text = formatValue(value); } catch (e) { text = String(value); }
  if (text.length > 60) text = text.slice(0, 57) + "...";
  return text;
}

/* ─────────────────── sandbox harness (runs in frame) ───────────────────
 * This function is stringified and executed inside the sandboxed iframe,
 * together with the pure helpers above. It must therefore reference only
 * its own parameters/locals and those helpers — never anything from the
 * parent page's scope. */
function ichChildMain(runId) {
  var parentWindow = window.parent;
  var started = false;
  var finished = false;
  var pendingError = null;

  function send(data) {
    var msg = { ich: runId };
    for (var k in data) msg[k] = data[k];
    try { parentWindow.postMessage(msg, "*"); } catch (e) { /* frame going away */ }
  }

  function formatLogArgs(args) {
    var parts = [];
    for (var i = 0; i < args.length; i += 1) {
      parts.push(typeof args[i] === "string" ? args[i] : formatValue(args[i]));
    }
    return parts.join(" ");
  }

  // Capture console.* before user code runs; stream each call to the
  // parent immediately, so logs survive even if the script later hangs.
  ["log", "info", "warn", "error", "debug"].forEach(function (level) {
    console[level] = function () {
      send({ kind: "log", log: { type: level, text: formatLogArgs(arguments) } });
    };
  });

  window.addEventListener("error", function (ev) {
    if (pendingError) return;
    var msg = ev.message || "Script error";
    if (ev.error && ev.error.message) msg = formatError(ev.error);
    else if (ev.lineno) msg += " (line " + ev.lineno + ")";
    pendingError = msg;
  });
  window.addEventListener("unhandledrejection", function (ev) {
    var msg = "Uncaught (in promise) " + formatError(ev.reason);
    send({ kind: "log", log: { type: "error", text: msg } });
    if (!pendingError) pendingError = msg;
  });

  var baseline = {};
  Object.getOwnPropertyNames(window).forEach(function (name) { baseline[name] = true; });

  function snapshotGlobals() {
    var out = {};
    Object.getOwnPropertyNames(window).forEach(function (name) {
      if (baseline[name] || name === "__ichCapture") return;
      try { out[name] = previewValue(window[name]); } catch (e) { out[name] = "[unreadable]"; }
    });
    return out;
  }

  function lineFromStack(err) {
    try {
      var m = err && err.stack && String(err.stack).match(/<anonymous>:(\d+):\d+/);
      return m ? " (line " + m[1] + ")" : "";
    } catch (e) { return ""; }
  }

  function finish(resultValue, hasValue, errorText) {
    if (finished) return;
    finished = true;
    if (!errorText && pendingError) errorText = pendingError;
    var ok = !errorText && hasValue;
    send({
      kind: "done",
      error: errorText || null,
      resultText: ok ? formatValue(resultValue) : null,
      hasValue: !!ok,
      valueSer: ok ? serializeValue(resultValue) : null,
      globals: snapshotGlobals(),
    });
  }

  function execute(task) {
    var resultValue;
    var hasValue = false;
    var errorText = null;
    try {
      if (task.mode === "eval") {
        // Indirect eval: runs in the frame's global scope and returns the
        // completion value of the last expression — what run(evalLast…)
        // needs. var/function declarations still land on the global.
        resultValue = (0, eval)(task.code); // eslint-disable-line no-eval
        hasValue = true;
      } else {
        // A separate <script> element: top-level let/const/class/function
        // declarations stay in scope for the follow-up expression script,
        // and line numbers in errors match the user's own source lines.
        var script = document.createElement("script");
        script.textContent = task.code;
        document.documentElement.appendChild(script);
        script.remove();
        if (pendingError) {
          errorText = pendingError;
        } else if (task.expression != null) {
          var captured = { has: false, value: undefined, error: null };
          window.__ichCapture = {
            set: function (v) { captured.has = true; captured.value = v; },
            fail: function (e) { captured.error = e; },
          };
          var exprScript = document.createElement("script");
          exprScript.textContent =
            "try { globalThis.__ichCapture.set((\n" + task.expression + "\n)); }" +
            " catch (__ichE) { globalThis.__ichCapture.fail(__ichE); }";
          document.documentElement.appendChild(exprScript);
          exprScript.remove();
          try { delete window.__ichCapture; } catch (e) { window.__ichCapture = undefined; }
          if (captured.error) errorText = formatError(captured.error);
          else { resultValue = captured.value; hasValue = true; }
        }
      }
    } catch (e) {
      errorText = formatError(e) + lineFromStack(e);
    }

    if (!errorText && hasValue && resultValue && typeof resultValue.then === "function") {
      // Await a promise completion value; the parent timeout still applies.
      resultValue.then(
        function (v) { finish(v, true, null); },
        function (e) { finish(undefined, false, formatError(e)); }
      );
      return;
    }
    // Small settle window so microtasks / 0ms timers can log before teardown.
    setTimeout(function () { finish(resultValue, hasValue, errorText); }, task.settleMs || 0);
  }

  window.addEventListener("message", function (ev) {
    var data = ev.data;
    if (started || !data || data.ich !== runId || data.kind !== "run") return;
    started = true;
    execute(data);
  });

  // The harness script removes itself from the DOM so user code cannot
  // read this source (or the run id embedded in its invocation) back.
  if (document.currentScript) document.currentScript.remove();
  send({ kind: "ready" });
}

function buildChildSource(runId) {
  var helpers = [formatValue, formatError, serializeValue, previewValue, ichChildMain]
    .map(function (fn) { return fn.toString(); })
    .join("\n");
  return "<!doctype html><html><head><meta charset=\"utf-8\"><script>\n" +
    helpers + "\n;ichChildMain(" + JSON.stringify(runId) + ");\n</" + "script></head><body></body></html>";
}

/* ─────────────────────── parent-side driver ─────────────────────── */

function randomRunId() {
  try {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  } catch (e) {
    return "ich-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }
}

function normalizeTimeout(options) {
  var t = options && options.timeoutMs;
  return typeof t === "number" && isFinite(t) && t > 0 ? Math.floor(t) : 3000;
}

/* One fresh sandboxed frame per call. Resolves (never rejects) with
 * { logs, error, resultText, hasValue, valueSer, globals, durationMs }. */
function runInSandbox(task, options) {
  var timeoutMs = normalizeTimeout(options);
  var startedAt = (typeof performance !== "undefined" ? performance.now() : Date.now());
  function elapsed() {
    return Math.max(0, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt));
  }
  if (typeof document === "undefined" || typeof window === "undefined") {
    return Promise.resolve({
      logs: [], error: "ICHRunner requires a browser DOM", resultText: null,
      hasValue: false, valueSer: null, globals: {}, durationMs: 0,
    });
  }
  return new Promise(function (resolve) {
    var runId = randomRunId();
    var logs = [];
    var settled = false;
    var iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts"); // NO allow-same-origin
    iframe.setAttribute("aria-hidden", "true");
    iframe.title = "Intellicode Hub sandbox";
    iframe.style.display = "none";

    var timer = setTimeout(function () {
      finish({
        error: "Timed out after " + timeoutMs + "ms",
        resultText: null, hasValue: false, valueSer: null, globals: {},
      });
    }, timeoutMs);

    function onMessage(ev) {
      if (ev.source !== iframe.contentWindow) return;
      var data = ev.data;
      if (!data || data.ich !== runId) return;
      if (data.kind === "log" && data.log) {
        logs.push({ type: data.log.type || "log", text: String(data.log.text) });
      } else if (data.kind === "ready") {
        try {
          iframe.contentWindow.postMessage({
            ich: runId, kind: "run",
            code: task.code, mode: task.mode,
            expression: task.expression != null ? task.expression : null,
            settleMs: typeof task.settleMs === "number" ? task.settleMs : 25,
          }, "*");
        } catch (e) { /* timeout will settle this run */ }
      } else if (data.kind === "done") {
        finish({
          error: data.error || null,
          resultText: data.resultText != null ? data.resultText : null,
          hasValue: !!data.hasValue,
          valueSer: data.valueSer || null,
          globals: data.globals || {},
        });
      }
    }

    function finish(partial) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      try { iframe.remove(); } catch (e) { /* already gone */ }
      resolve({
        logs: logs,
        error: partial.error,
        resultText: partial.resultText,
        hasValue: partial.hasValue,
        valueSer: partial.valueSer,
        globals: partial.globals || {},
        durationMs: elapsed(),
      });
    }

    window.addEventListener("message", onMessage);
    iframe.srcdoc = buildChildSource(runId);
    (document.body || document.documentElement).appendChild(iframe);
  });
}

/* ─────────────────────── public API ─────────────────────── */

var ICHRunner = {
  /**
   * run(code, options?) → Promise<{ logs: [{type, text}], error,
   *   resultText, durationMs, globals: {name: text} }>
   * options: { timeoutMs = 3000, evalLastExpression = false, settleMs }
   * With evalLastExpression, the code is evaluated for its completion
   * value (indirect eval in the sandbox) and resultText is that value,
   * formatted. Otherwise the code runs as a classic script in the
   * sandbox — so let/const/class persist exactly as in a real file —
   * and resultText is null.
   */
  run: function (code, options) {
    options = options || {};
    return runInSandbox({
      code: String(code == null ? "" : code),
      mode: options.evalLastExpression ? "eval" : "script",
      expression: null,
      settleMs: options.settleMs,
    }, options).then(function (r) {
      return {
        logs: r.logs,
        error: r.error,
        resultText: options.evalLastExpression ? r.resultText : null,
        durationMs: r.durationMs,
        globals: r.globals || {},
      };
    });
  },

  /**
   * evalExpression(code, expression, options?) → Promise<{valueText, error}>
   * Runs `code` as a script in a fresh sandbox, then evaluates
   * `expression` in that same scope (Debug Console / Watch).
   */
  evalExpression: function (code, expression, options) {
    options = options || {};
    return runInSandbox({
      code: String(code == null ? "" : code),
      mode: "script",
      expression: String(expression == null ? "" : expression),
      settleMs: options.settleMs,
    }, options).then(function (r) {
      return { valueText: r.error ? null : r.resultText, error: r.error };
    });
  },

  /**
   * judge(code, cases, options?) → Promise<{ results, passed, total, score }>
   * Each case { name, call, expected } gets its OWN fresh sandbox:
   * `code` runs, then the `call` expression is evaluated and its actual
   * return value is deep-compared against `expected` here in the parent.
   * A throwing / hanging / mutating case cannot affect the others.
   * score is passed/total (0 when there are no cases).
   */
  judge: function (code, cases, options) {
    options = options || {};
    var list = Array.isArray(cases) ? cases : [];
    var results = [];
    var chain = Promise.resolve();
    list.forEach(function (testCase, index) {
      chain = chain.then(function () {
        var name = testCase && testCase.name != null ? String(testCase.name) : "Case " + (index + 1);
        var call = testCase && testCase.call != null ? String(testCase.call) : "";
        return runInSandbox({
          code: String(code == null ? "" : code),
          mode: "script",
          expression: call,
          settleMs: options.settleMs,
        }, options).then(function (r) {
          var actual = r.hasValue ? deserializeValue(r.valueSer) : null;
          var pass = !r.error && r.hasValue && deepEqual(actual, testCase ? testCase.expected : undefined);
          results.push({
            name: name,
            pass: !!pass,
            actual: actual,
            expected: testCase ? testCase.expected : undefined,
            error: r.error || null,
          });
        }, function (err) {
          results.push({
            name: name, pass: false, actual: null,
            expected: testCase ? testCase.expected : undefined,
            error: formatError(err),
          });
        });
      });
    });
    return chain.then(function () {
      var passed = results.filter(function (r) { return r.pass; }).length;
      return {
        results: results,
        passed: passed,
        total: results.length,
        score: results.length ? passed / results.length : 0,
      };
    });
  },

  // Pure helpers, exposed for reuse/testing.
  formatValue: formatValue,
  deepEqual: deepEqual,
  serializeValue: serializeValue,
  deserializeValue: deserializeValue,
};

if (typeof window !== "undefined") window.ICHRunner = ICHRunner;
if (typeof globalThis !== "undefined") globalThis.ICHRunner = ICHRunner;

/* Guarded export for Node tests (runner.test.mjs loads this file with
 * createRequire). Browsers never see `module`, so nothing changes there. */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    ICHRunner: ICHRunner,
    formatValue: formatValue,
    deepEqual: deepEqual,
    serializeValue: serializeValue,
    deserializeValue: deserializeValue,
    formatError: formatError,
    previewValue: previewValue,
  };
}
