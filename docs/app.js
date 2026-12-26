"use strict";
/* Intellicode Hub — live demo engine.
   Everything runs locally in the browser: a small static-analysis engine
   (complexity, nesting, call graph, smells) mirroring the backend's local
   fallback, plus an optional connection to a deployed API for /ai/*. */

const SAMPLES = [
  {
    id: "graph",
    label: "🕸️ Graph engine (JS)",
    language: "javascript",
    code: `import { MinHeap } from "./heap.js";
import { normalizeWeights } from "./weights.js";

// Dijkstra over a weighted graph, with path reconstruction.
export function shortestPath(graph, start, goal) {
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const visited = new Set();
  const queue = new MinHeap();
  queue.push(start, 0);

  while (!queue.isEmpty()) {
    const node = queue.pop();
    if (visited.has(node)) continue;
    visited.add(node);
    if (node === goal) break;
    for (const edge of graph.neighbors(node)) {
      const candidate = dist.get(node) + edge.weight;
      if (candidate < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, candidate);
        prev.set(edge.to, node);
        queue.push(edge.to, candidate);
      }
    }
  }
  return reconstructPath(prev, start, goal, dist);
}

function reconstructPath(prev, start, goal, dist) {
  if (!dist.has(goal)) return { path: [], cost: Infinity };
  const path = [goal];
  let cursor = goal;
  while (cursor !== start) {
    cursor = prev.get(cursor);
    path.unshift(cursor);
  }
  return { path, cost: dist.get(goal) };
}

export function allPairs(graph) {
  const result = new Map();
  for (const node of graph.nodes()) {
    result.set(node, shortestPath(graph, node, node));
  }
  return result;
}

export const prepare = (raw) => normalizeWeights(raw);
`,
  },
  {
    id: "api",
    label: "🚀 API service (JS)",
    language: "javascript",
    code: `import express from "express";
import { requireAuth } from "./auth.js";
import { db } from "./db.js";
import { cache } from "./cache.js";

const router = express.Router();

router.get("/projects", requireAuth, async (req, res) => {
  const limit = Math.min(100, Number(req.query.limit) || 50);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const cached = await cache.get(cacheKey(req.user.id, limit, offset));
  if (cached) return res.json(cached);
  const projects = await db.projects.list(req.user.id, { limit, offset });
  await cache.set(cacheKey(req.user.id, limit, offset), projects, 30);
  return res.json(projects);
});

router.post("/projects", requireAuth, async (req, res) => {
  const name = req.body?.name?.trim();
  if (!name) return res.status(400).json({ error: "name required" });
  const project = await db.projects.create({ name, ownerId: req.user.id });
  await cache.invalidateUser(req.user.id);
  return res.status(201).json({ project });
});

function cacheKey(userId, limit, offset) {
  return \`projects:\${userId}:\${limit}:\${offset}\`;
}

export function healthScore(project) {
  let score = 100;
  if (!project.description) score -= 15;
  if (project.files.length === 0) score -= 40;
  if (!project.published) score -= 10;
  return Math.max(0, score);
}

export default router;
`,
  },
  {
    id: "legacy",
    label: "🧟 Legacy mess (JS)",
    language: "javascript",
    code: `var data = [];
function processOrders(orders, user, flag) {
  var total = 0;
  for (var i = 0; i < orders.length; i++) {
    if (orders[i].status == "paid") {
      if (orders[i].items) {
        for (var j = 0; j < orders[i].items.length; j++) {
          if (orders[i].items[j].price > 100) {
            if (user && user.vip) {
              total += orders[i].items[j].price * 0.85;
            } else if (flag) {
              total += orders[i].items[j].price * 0.95;
            } else {
              total += orders[i].items[j].price;
            }
          } else {
            total += orders[i].items[j].price;
          }
        }
      }
    } else if (orders[i].status == "pending") {
      console.log("pending order", orders[i].id);
      // TODO: handle pending orders properly
    }
  }
  if (total > 10000) {
    console.log("big spender!!");
    try { sendEmail(user.email, total); } catch (e) {}
  }
  return total;
}
function sendEmail(to, total) { eval("send('" + to + "', " + total + ")"); }
function unusedHelper(x) { return x * 42 + 1337; }
`,
  },
  {
    id: "pipeline",
    label: "🐍 Data pipeline (Python)",
    language: "python",
    code: `import csv
import statistics
from collections import defaultdict
from dataclasses import dataclass


@dataclass
class Reading:
    sensor: str
    value: float
    ok: bool = True


def load_readings(path):
    """Yield Reading rows, skipping malformed lines."""
    with open(path, newline="") as handle:
        for row in csv.DictReader(handle):
            try:
                yield Reading(row["sensor"], float(row["value"]))
            except (KeyError, ValueError):
                continue


def flag_outliers(readings, z_limit=3.0):
    by_sensor = defaultdict(list)
    for reading in readings:
        by_sensor[reading.sensor].append(reading)
    for sensor, group in by_sensor.items():
        values = [r.value for r in group]
        if len(values) < 4:
            continue
        mean = statistics.mean(values)
        stdev = statistics.pstdev(values) or 1.0
        for reading in group:
            if abs(reading.value - mean) / stdev > z_limit:
                reading.ok = False
    return by_sensor


def summarise(by_sensor):
    summary = {}
    for sensor, group in by_sensor.items():
        clean = [r.value for r in group if r.ok]
        summary[sensor] = {
            "count": len(group),
            "outliers": len(group) - len(clean),
            "mean": round(statistics.mean(clean), 3) if clean else None,
        }
    return summary


if __name__ == "__main__":
    print(summarise(flag_outliers(load_readings("readings.csv"))))
`,
  },
];

const $ = (id) => document.getElementById(id);
const editor = $("editor");
const highlightCode = $("highlight-code");
const gutter = $("gutter");
let analysis = null;
let apiBase = "";
let apiToken = "";
let aiTimer = null;

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------------- syntax highlighting (hand-rolled, no CDN) ------------- */
const KEYWORDS = {
  javascript: "import|from|export|default|function|return|const|let|var|if|else|for|while|do|new|class|extends|async|await|try|catch|finally|throw|switch|case|break|continue|typeof|instanceof|in|of|this|null|undefined|true|false|yield|static|get|set",
  python: "import|from|def|return|class|if|elif|else|for|while|with|as|try|except|finally|raise|lambda|yield|pass|break|continue|and|or|not|in|is|None|True|False|global|nonlocal|assert|del|async|await",
};

function highlight(code, language) {
  const kw = KEYWORDS[language] || KEYWORDS.javascript;
  const pattern = new RegExp(
    [
      "(\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)", // comments
      "(`(?:\\\\.|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')", // strings
      "\\b(\\d[\\d_]*(?:\\.\\d+)?)\\b", // numbers
      `\\b(${kw})\\b`, // keywords
      "\\b([A-Z][A-Za-z0-9_]*)\\b", // types / classes
      "\\b([A-Za-z_$][\\w$]*)(?=\\s*\\()", // function calls
    ].join("|"),
    "g"
  );
  let out = "";
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    out += escapeHtml(code.slice(last, match.index));
    const [whole, comment, str, num, keyword, type, fn] = match;
    const cls = comment ? "tok-com" : str ? "tok-str" : num ? "tok-num"
      : keyword ? "tok-kw" : type ? "tok-type" : "tok-fn";
    out += `<span class="${cls}">${escapeHtml(whole)}</span>`;
    last = match.index + whole.length;
  }
  out += escapeHtml(code.slice(last));
  return out + "\n"; // trailing newline keeps overlay height in sync
}

/* --------------------------- analysis engine ---------------------------- */
function detectLanguage(code) {
  const py = (code.match(/^\s*(def |class |import |from \w+ import|print\()/gm) || []).length
    + (code.match(/:\s*$/gm) || []).length;
  const js = (code.match(/\b(const|let|var|function|=>|require\()\b/g) || []).length
    + (code.match(/[{};]/g) || []).length / 4;
  return py > js ? "python" : "javascript";
}

const BRANCH = {
  javascript: /\b(if|else if|for|while|case|catch)\b|&&|\|\||\?[^?.:]/g,
  python: /\b(if|elif|for|while|except|and|or)\b/g,
};

function findFunctions(lines, language) {
  const functions = [];
  const defs = [];
  lines.forEach((line, i) => {
    let m;
    if (language === "python") {
      m = line.match(/^(\s*)(?:async\s+)?def\s+(\w+)\s*\(([^)]*)\)/);
      if (m) defs.push({ name: m[2], line: i, indent: m[1].length, params: m[3] });
    } else {
      m = line.match(/(?:function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|(\w+)\s*\([^)]*\)\s*\{)/);
      const name = m && (m[1] || m[2] || m[3]);
      if (name && !["if", "for", "while", "switch", "catch"].includes(name)) {
        defs.push({ name, line: i, indent: line.match(/^\s*/)[0].length, params: "" });
      }
    }
  });

  for (const def of defs) {
    let end = def.line;
    if (language === "python") {
      for (let i = def.line + 1; i < lines.length; i += 1) {
        if (lines[i].trim() && lines[i].match(/^\s*/)[0].length <= def.indent) break;
        end = i;
      }
    } else {
      let depth = 0;
      let started = false;
      for (let i = def.line; i < lines.length; i += 1) {
        for (const ch of lines[i]) {
          if (ch === "{") { depth += 1; started = true; }
          if (ch === "}") depth -= 1;
        }
        end = i;
        if (started && depth <= 0) break;
      }
    }
    const body = lines.slice(def.line, end + 1).join("\n");
    const branches = (body.match(BRANCH[language]) || []).length;
    functions.push({
      ...def,
      endLine: end,
      length: end - def.line + 1,
      complexity: 1 + branches,
      body,
    });
  }
  return functions;
}

function nestingDepth(lines, language) {
  let max = 0;
  let depth = 0;
  for (const line of lines) {
    if (language === "python") {
      if (!line.trim()) continue;
      depth = Math.floor(line.match(/^\s*/)[0].length / 4);
      max = Math.max(max, depth);
    } else {
      const opens = (line.match(/\{/g) || []).length;
      const closes = (line.match(/\}/g) || []).length;
      depth = Math.max(0, depth + opens - closes);
      max = Math.max(max, depth);
    }
  }
  return max;
}

function findImports(lines, language) {
  const imports = [];
  lines.forEach((line, i) => {
    let m;
    if (language === "python") {
      m = line.match(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/);
      if (m) imports.push({ name: (m[1] || m[2]).split(".")[0], line: i });
    } else {
      m = line.match(/^\s*import\s+(?:.*?\s+from\s+)?["']([^"']+)["']/)
        || line.match(/require\(["']([^"']+)["']\)/);
      if (m) imports.push({ name: m[1].replace(/^\.\//, "").replace(/\.(js|jsx|ts|tsx)$/, ""), line: i });
    }
  });
  return imports;
}

function findSmells(lines, functions, language) {
  const smells = [];
  const add = (line, severity, title, detail) =>
    smells.push({ line, severity, title, detail });

  for (const fn of functions) {
    if (fn.length > 40) add(fn.line, "high", `Long function: ${fn.name} (${fn.length} lines)`,
      "Split it into focused helpers — long functions hide bugs and resist testing.");
    else if (fn.length > 25) add(fn.line, "medium", `Growing function: ${fn.name} (${fn.length} lines)`,
      "Consider extracting a helper before it grows further.");
    if (fn.complexity > 12) add(fn.line, "high", `High complexity: ${fn.name} (cyclomatic ${fn.complexity})`,
      "Many paths through this function — each one needs a test. Extract branches or use a lookup table.");
    else if (fn.complexity > 7) add(fn.line, "medium", `Moderate complexity: ${fn.name} (cyclomatic ${fn.complexity})`,
      "Watch this one; guard clauses can flatten it.");
  }

  const seen = new Map();
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (line.length > 110) add(i, "low", "Very long line", `${line.length} characters — hard to review side-by-side.`);
    if (/\bTODO\b|\bFIXME\b/.test(line)) add(i, "low", "TODO/FIXME left in code", "Track it in an issue so it does not get forgotten.");
    if (language === "javascript") {
      if (/\bvar\s+/.test(line)) add(i, "medium", "`var` declaration", "Prefer const/let — var hoists and leaks scope.");
      if (/[^=!<>]==[^=]/.test(line)) add(i, "medium", "Loose equality `==`", "Use === to avoid type-coercion surprises.");
      if (/\beval\s*\(/.test(line)) add(i, "high", "`eval()` call", "Arbitrary code execution risk — replace with a safe parser/dispatch.");
      if (/console\.log/.test(line)) add(i, "low", "console.log in code", "Use structured logging with levels in production.");
      if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(line)) add(i, "high", "Empty catch block", "Swallowed errors make failures invisible — log or rethrow.");
    } else {
      if (/^\s*print\(/.test(line) && !/if __name__/.test(lines[i - 1] || "")) {
        add(i, "low", "print() debugging", "Use the logging module so output can be levelled/filtered.");
      }
      if (/except\s*:/.test(line)) add(i, "medium", "Bare except:", "Catches KeyboardInterrupt/SystemExit too — name the exception.");
    }
    const magic = trimmed.match(/(?<![\w.])(\d{3,})(?![\w.])/);
    if (magic && !/^\s*(\/\/|#)/.test(line) && !/const|let|[A-Z_]{3,}\s*=/.test(line)) {
      add(i, "low", `Magic number ${magic[1]}`, "Name it as a constant so its meaning survives.");
    }
    if (trimmed.length > 24) {
      if (seen.has(trimmed)) {
        add(i, "low", "Duplicated line", `Same as line ${seen.get(trimmed) + 1} — extract a helper or loop.`);
      } else seen.set(trimmed, i);
    }
  });

  const called = new Set();
  const whole = lines.join("\n");
  for (const fn of functions) {
    const uses = (whole.match(new RegExp(`\\b${fn.name}\\s*\\(`, "g")) || []).length;
    if (uses > 1) called.add(fn.name);
  }
  for (const fn of functions) {
    if (!called.has(fn.name) && !/^(main|__main__)$/.test(fn.name)
        && !new RegExp(`export[^\\n]*\\b${fn.name}\\b`).test(whole)) {
      add(fn.line, "low", `Possibly unused: ${fn.name}`,
        "Defined here but never called in this snippet (may be an entry point).");
    }
  }
  return smells.sort((a, b) => a.line - b.line);
}

function analyse(code, language) {
  const lines = code.split("\n");
  const nonEmpty = lines.filter((l) => l.trim());
  const comments = lines.filter((l) => /^\s*(\/\/|#|\/\*|\*)/.test(l));
  const functions = findFunctions(lines, language);
  const imports = findImports(lines, language);
  const smells = findSmells(lines, functions, language);
  const nesting = nestingDepth(lines, language);
  const totalComplexity = functions.reduce((s, f) => s + f.complexity, 0);
  const avgComplexity = functions.length ? totalComplexity / functions.length : 1;
  const maxComplexity = functions.reduce((m, f) => Math.max(m, f.complexity), 0);
  const avgFnLength = functions.length
    ? functions.reduce((s, f) => s + f.length, 0) / functions.length : 0;
  const commentRatio = nonEmpty.length ? comments.length / nonEmpty.length : 0;

  // Call graph edges: function A -> function B if B is invoked in A's body.
  const edges = [];
  for (const fn of functions) {
    for (const other of functions) {
      if (other.name === fn.name) continue;
      if (new RegExp(`\\b${other.name}\\s*\\(`).test(fn.body)) {
        edges.push({ from: fn.name, to: other.name, kind: "call" });
      }
    }
    for (const imp of imports) {
      const base = imp.name.split("/").pop();
      if (new RegExp(`\\b${base}\\b`).test(fn.body)) {
        edges.push({ from: fn.name, to: `📦 ${imp.name}`, kind: "dep" });
      }
    }
  }

  // Scores (0-100). Deliberately transparent heuristics, like the backend's
  // local fallback — the point is a consistent signal, not false precision.
  const smellPenalty = smells.reduce(
    (s, x) => s + (x.severity === "high" ? 9 : x.severity === "medium" ? 4 : 1.5), 0);
  const complexityScore = clamp(100 - (avgComplexity - 1) * 9 - Math.max(0, maxComplexity - 10) * 3);
  const maintainability = clamp(
    100 - smellPenalty - Math.max(0, avgFnLength - 18) * 1.2
    - Math.max(0, nesting - 3) * 6 + Math.min(8, commentRatio * 40));
  const risk = clamp(100 - maintainability * 0.55 - complexityScore * 0.45);
  const health = clamp((maintainability + complexityScore + (100 - risk)) / 3);

  return {
    language, lines, loc: nonEmpty.length, totalLines: lines.length,
    comments: comments.length, commentRatio, functions, imports, smells,
    nesting, totalComplexity, avgComplexity, maxComplexity, avgFnLength, edges,
    scores: { health, maintainability, complexity: complexityScore, risk },
  };
}
const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));

/* ------------------------------ rendering ------------------------------- */
const scoreColor = (v, invert = false) => {
  const good = invert ? v < 35 : v >= 70;
  const mid = invert ? v < 60 : v >= 45;
  return good ? "var(--green)" : mid ? "var(--amber)" : "var(--red)";
};

function gauge(label, value, invert = false) {
  const r = 42;
  const arc = Math.PI * r; // semicircle
  const filled = (value / 100) * arc;
  return `<div class="gauge">
    <svg viewBox="0 0 104 64" role="img" aria-label="${label}: ${value} of 100">
      <path class="track" d="M10 58 A42 42 0 0 1 94 58" fill="none" stroke-width="9" stroke-linecap="round"/>
      <path class="value-arc" d="M10 58 A42 42 0 0 1 94 58" fill="none" stroke-width="9"
        stroke-linecap="round" stroke="${scoreColor(value, invert)}"
        stroke-dasharray="${arc}" stroke-dashoffset="${arc - filled}"/>
    </svg>
    <div class="gauge-num">${value}</div>
    <div class="gauge-label">${label}</div>
  </div>`;
}

function simulatedScores(a) {
  // What-if toggles: estimate the score if the chosen refactor happened.
  let { health, maintainability, complexity, risk } = a.scores;
  const notes = [];
  if ($("whatif-split").checked) {
    const long = a.functions.filter((f) => f.length > 25).length;
    if (long) {
      maintainability = clamp(maintainability + long * 6);
      complexity = clamp(complexity + long * 4);
      notes.push(`Splitting ${long} long function(s) lifts maintainability.`);
    } else notes.push("No long functions to split — already tidy.");
  }
  if ($("whatif-nesting").checked) {
    if (a.nesting > 3) {
      maintainability = clamp(maintainability + (a.nesting - 3) * 6);
      risk = clamp(risk - (a.nesting - 3) * 4);
      notes.push(`Flattening nesting from ${a.nesting} levels cuts risk.`);
    } else notes.push("Nesting is already shallow.");
  }
  health = clamp((maintainability + complexity + (100 - risk)) / 3);
  $("whatif-note").textContent = notes.join(" ");
  return { health, maintainability, complexity, risk };
}

function render(a) {
  const scores = simulatedScores(a);
  $("gauges").innerHTML =
    gauge("Health", scores.health)
    + gauge("Maintainability", scores.maintainability)
    + gauge("Simplicity", scores.complexity)
    + gauge("Risk", scores.risk, true);

  $("hero-stats").innerHTML = [
    `${a.loc} lines of code`,
    `${a.functions.length} functions`,
    `avg complexity ${a.avgComplexity.toFixed(1)}`,
    `${a.smells.length} smells`,
    `health ${a.scores.health}/100`,
  ].map((s) => `<span>${s}</span>`).join("");

  const rows = [
    ["Language", a.language],
    ["Lines (code / total)", `${a.loc} / ${a.totalLines}`],
    ["Comment ratio", `${Math.round(a.commentRatio * 100)}%`],
    ["Functions", a.functions.length],
    ["Avg function length", a.functions.length ? `${a.avgFnLength.toFixed(1)} lines` : "—"],
    ["Cyclomatic complexity (avg / max)", `${a.avgComplexity.toFixed(1)} / ${a.maxComplexity}`],
    ["Max nesting depth", a.nesting],
    ["Imports", a.imports.length],
    ["Call-graph edges", a.edges.length],
  ];
  $("metrics").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");

  const chart = [...a.functions].sort((x, y) => y.complexity - x.complexity).slice(0, 8);
  $("complexity-chart").innerHTML = chart.length ? chart.map((f) => {
    const pct = Math.min(100, (f.complexity / Math.max(10, a.maxComplexity)) * 100);
    const cls = f.complexity > 12 ? "bad" : f.complexity > 7 ? "warn" : "";
    return `<div class="chart-row"><span class="name" title="${f.name}">${f.name}</span>
      <span class="chart-bar"><i class="${cls}" style="width:${pct}%"></i></span>
      <span>${f.complexity}</span></div>`;
  }).join("") : `<p class="hint">No functions detected yet.</p>`;

  renderGraph(a);
  renderSmells(a);
  renderReport(a);
  renderGutter(a);
}

function renderGutter(a) {
  const byLine = new Map();
  for (const s of a.smells) {
    const prev = byLine.get(s.line);
    if (!prev || s.severity === "high") byLine.set(s.line, s.severity);
  }
  gutter.innerHTML = a.lines.map((_, i) => {
    const sev = byLine.get(i);
    const cls = sev === "high" ? "has-error" : sev ? "has-smell" : "";
    return `<div class="${cls}">${i + 1}</div>`;
  }).join("");
  gutter.scrollTop = editor.scrollTop;
}

function renderSmells(a) {
  $("smell-count").textContent = a.smells.length ? `${a.smells.length} found` : "clean";
  $("smells").innerHTML = a.smells.length ? a.smells.map((s) => `
    <li data-line="${s.line}" title="Jump to line ${s.line + 1}">
      <span class="smell-line">L${s.line + 1}</span>
      <span><span class="smell-title">${escapeHtml(s.title)}
        <span class="sev sev-${s.severity}">${s.severity}</span></span><br/>
      <span class="smell-detail">${escapeHtml(s.detail)}</span></span>
    </li>`).join("")
    : `<li class="clean">✨ No smells detected. Ship it.</li>`;
  for (const li of $("smells").querySelectorAll("li[data-line]")) {
    li.addEventListener("click", () => jumpToLine(Number(li.dataset.line)));
  }
}

function renderGraph(a) {
  const fnNodes = a.functions.map((f) => ({
    id: f.name, label: f.name, line: f.line, kind: "fn",
    r: 16 + Math.min(20, f.complexity * 1.6),
    color: f.complexity > 12 ? "var(--red)" : f.complexity > 7 ? "var(--amber)" : "var(--green)",
  }));
  const depNodes = [...new Map(a.imports.map((i) => [i.name, i])).values()].map((i) => ({
    id: `📦 ${i.name}`, label: i.name, line: i.line, kind: "dep", r: 13, color: "var(--cyan)",
  }));
  const nodes = [...fnNodes, ...depNodes];
  if (!nodes.length) {
    $("graph").innerHTML = `<p class="hint">Define a function or import something and the graph appears here.</p>`;
    return;
  }
  const W = 640; const H = 380; const cx = W / 2; const cy = H / 2;
  const ring = Math.min(cx, cy) - 70;
  nodes.forEach((n, i) => {
    const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
    n.x = nodes.length === 1 ? cx : cx + Math.cos(angle) * ring;
    n.y = nodes.length === 1 ? cy : cy + Math.sin(angle) * ring;
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edgeSvg = a.edges.filter((e) => byId.has(e.from) && byId.has(e.to)).map((e) => {
    const s = byId.get(e.from); const t = byId.get(e.to);
    const mx = (s.x + t.x) / 2; const my = (s.y + t.y) / 2 - 26;
    return `<path class="edge ${e.kind === "dep" ? "dep" : ""}" fill="none"
      d="M${s.x},${s.y} Q${mx},${my} ${t.x},${t.y}" marker-end="url(#arrow)"/>`;
  }).join("");
  const nodeSvg = nodes.map((n) => `
    <g class="node" data-line="${n.line}" transform="translate(${n.x},${n.y})">
      <circle r="${n.r}" fill="${n.color}" fill-opacity="0.28"></circle>
      <text y="${n.r + 15}">${escapeHtml(n.label)}</text>
    </g>`).join("");
  $("graph").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Call graph with ${nodes.length} nodes">
    <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" fill="rgba(167,139,250,0.8)"/></marker></defs>
    ${edgeSvg}${nodeSvg}</svg>`;
  for (const g of $("graph").querySelectorAll(".node")) {
    g.addEventListener("click", () => jumpToLine(Number(g.dataset.line)));
  }
}

function reportObject(a) {
  return {
    tool: "intellicode-hub-demo",
    language: a.language,
    loc: a.loc,
    scores: a.scores,
    metrics: {
      functions: a.functions.length,
      avgComplexity: Number(a.avgComplexity.toFixed(2)),
      maxComplexity: a.maxComplexity,
      maxNesting: a.nesting,
      imports: a.imports.map((i) => i.name),
    },
    functions: a.functions.map((f) => ({
      name: f.name, line: f.line + 1, length: f.length, complexity: f.complexity,
    })),
    smells: a.smells.map((s) => ({ line: s.line + 1, severity: s.severity, title: s.title })),
  };
}

function renderReport(a) {
  $("report-preview").textContent = JSON.stringify(reportObject(a), null, 2);
}

function jumpToLine(line) {
  const lines = editor.value.split("\n");
  const pos = lines.slice(0, line).reduce((s, l) => s + l.length + 1, 0);
  editor.focus();
  editor.setSelectionRange(pos, pos + (lines[line]?.length || 0));
  editor.scrollTop = Math.max(0, line * 21 - 120);
  syncScroll();
  updateCursor();
}

/* ------------------------- local AI-style engine ------------------------ */
function localAi(kind, a) {
  const top = [...a.functions].sort((x, y) => y.complexity - x.complexity)[0];
  const fnList = a.functions.map((f) => `${f.name} (L${f.line + 1}, complexity ${f.complexity})`).join(", ");
  if (kind === "explain") {
    return [
      `This ${a.language} snippet is ${a.loc} lines with ${a.functions.length} function(s)`
        + (a.imports.length ? `, importing ${a.imports.map((i) => i.name).join(", ")}` : "") + ".",
      a.functions.length ? `Functions: ${fnList}.` : "No functions detected — this reads as top-level script code.",
      top ? `The centre of gravity is ${top.name}: ${top.length} lines, cyclomatic complexity ${top.complexity}, `
        + `called from ${a.edges.filter((e) => e.to === top.name).length} place(s) in this snippet.` : "",
      `Health ${a.scores.health}/100, maintainability ${a.scores.maintainability}/100, risk ${a.scores.risk}/100. `
        + (a.smells.length
          ? `Top issue: ${a.smells[0].title} (line ${a.smells[0].line + 1}).`
          : "No smells flagged — structure looks clean."),
      "",
      "— local demo engine. Connect a backend for full model explanations.",
    ].filter(Boolean).join("\n");
  }
  if (kind === "complete") {
    const lastFn = a.functions[a.functions.length - 1];
    const stub = a.language === "python"
      ? `\n\ndef ${lastFn ? lastFn.name + "_tests" : "main"}():\n    # TODO: cover the happy path and one failure path\n    assert True\n`
      : `\n\n// Suggested next step: guard the inputs, then cover ${top ? top.name : "the main flow"} with a test.\n`
        + `export function validateInput(input) {\n  if (input == null) throw new TypeError("input is required");\n  return input;\n}\n`;
    return `Suggested continuation (local heuristic):${stub}`;
  }
  if (kind === "refactor") {
    const steps = [];
    for (const f of a.functions.filter((x) => x.length > 25)) {
      steps.push(`1. Split ${f.name} (${f.length} lines) — extract its branches into named helpers.`);
    }
    if (a.nesting > 3) steps.push(`${steps.length + 1}. Flatten nesting (currently ${a.nesting} levels) with guard clauses / early returns.`);
    for (const s of a.smells.filter((x) => x.severity === "high").slice(0, 3)) {
      steps.push(`${steps.length + 1}. Fix line ${s.line + 1}: ${s.title}. ${s.detail}`);
    }
    if (!steps.length) steps.push("Nothing urgent — structure is healthy. Next lever: tests around the highest-complexity function.");
    return `Refactor plan, in impact order:\n${steps.join("\n")}`;
  }
  // tests
  const ideas = a.functions.slice(0, 5).flatMap((f) => [
    `• ${f.name}: happy path with typical input`,
    `• ${f.name}: empty / boundary input`,
    ...(f.complexity > 7 ? [`• ${f.name}: one test per branch (complexity ${f.complexity})`] : []),
  ]);
  return `Test ideas generated from the call graph:\n${ideas.join("\n") || "• Add a smoke test for the entry point."}`;
}

async function runAi(kind) {
  const out = $("ai-output");
  out.innerHTML = `<span class="caret">Thinking</span>`;
  let text = null;
  let mode = "local demo engine";

  if (apiBase) {
    try {
      const endpoint = kind === "complete" ? "/ai/complete" : "/ai/explain";
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${apiBase}${endpoint}`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(apiToken ? { Authorization: `Bearer ${apiToken}` } : {}),
        },
        body: JSON.stringify({ code: editor.value }),
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`backend ${res.status}`);
      const data = await res.json();
      text = data.explanation || data.completion || data.result || JSON.stringify(data, null, 2);
      mode = "live backend";
    } catch {
      text = null; // graceful fallback below
    }
  }
  if (!text) text = localAi(kind, analysis);
  $("ai-mode").textContent = mode === "live backend" ? "live backend" : "demo mode · local engine";
  $("ai-mode").className = `pill ${mode === "live backend" ? "pill-live" : "pill-local"}`;

  // Typewriter render (respecting reduced-motion).
  clearInterval(aiTimer);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    out.textContent = text;
    return;
  }
  let i = 0;
  out.innerHTML = `<span class="caret"></span>`;
  const span = out.querySelector(".caret");
  aiTimer = setInterval(() => {
    i = Math.min(text.length, i + 14);
    span.textContent = text.slice(0, i);
    if (i >= text.length) { clearInterval(aiTimer); span.classList.remove("caret"); }
  }, 16);
}

/* ------------------------------ wiring ---------------------------------- */
function currentLanguage() {
  const chosen = $("language").value;
  return chosen === "auto" ? detectLanguage(editor.value) : chosen;
}

let debounce = null;
function refresh() {
  const language = currentLanguage();
  $("detected-lang").textContent = `detected: ${language}`;
  highlightCode.innerHTML = highlight(editor.value, language);
  analysis = analyse(editor.value, language);
  render(analysis);
  syncScroll();
}

function syncScroll() {
  const pre = highlightCode.parentElement;
  pre.scrollTop = editor.scrollTop;
  pre.scrollLeft = editor.scrollLeft;
  gutter.scrollTop = editor.scrollTop;
}

function updateCursor() {
  const upTo = editor.value.slice(0, editor.selectionStart);
  const line = upTo.split("\n").length;
  const col = upTo.length - upTo.lastIndexOf("\n");
  $("cursor-pos").textContent = `Ln ${line}, Col ${col}`;
}

function loadSample(sample) {
  editor.value = sample.code;
  for (const btn of $("samples").children) {
    btn.classList.toggle("active", btn.dataset.id === sample.id);
  }
  refresh();
  updateCursor();
}

function init() {
  $("samples").innerHTML = SAMPLES.map((s) =>
    `<button type="button" class="sample-btn" data-id="${s.id}" role="tab">${s.label}</button>`).join("");
  for (const btn of $("samples").children) {
    btn.addEventListener("click", () =>
      loadSample(SAMPLES.find((s) => s.id === btn.dataset.id)));
  }

  editor.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(refresh, 140);
    // Highlight immediately so typing never feels laggy; analysis debounces.
    highlightCode.innerHTML = highlight(editor.value, currentLanguage());
    syncScroll();
    updateCursor();
  });
  editor.addEventListener("scroll", syncScroll);
  editor.addEventListener("click", updateCursor);
  editor.addEventListener("keyup", updateCursor);
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const { selectionStart: s, selectionEnd: e } = editor;
      editor.setRangeText("  ", s, e, "end");
      editor.dispatchEvent(new Event("input"));
    }
  });

  $("language").addEventListener("change", refresh);
  $("whatif-split").addEventListener("change", () => render(analysis));
  $("whatif-nesting").addEventListener("change", () => render(analysis));
  $("format-btn").addEventListener("click", () => {
    editor.value = editor.value
      .split("\n").map((l) => l.replace(/\s+$/, "")).join("\n")
      .replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
    refresh();
  });
  $("copy-btn").addEventListener("click", async (event) => {
    await navigator.clipboard.writeText(editor.value).catch(() => {});
    event.target.textContent = "Copied ✓";
    setTimeout(() => { event.target.textContent = "Copy code"; }, 1400);
  });

  for (const btn of document.querySelectorAll("[data-ai]")) {
    btn.addEventListener("click", () => runAi(btn.dataset.ai));
  }

  $("export-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(reportObject(analysis), null, 2)],
      { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "intellicode-analysis.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $("export-md").addEventListener("click", async (event) => {
    const a = analysis;
    const md = [
      `## Intellicode Hub analysis (${a.language})`,
      `- Health **${a.scores.health}/100** · Maintainability ${a.scores.maintainability} · Risk ${a.scores.risk}`,
      `- ${a.loc} LOC · ${a.functions.length} functions · avg complexity ${a.avgComplexity.toFixed(1)} · max nesting ${a.nesting}`,
      ...a.smells.slice(0, 8).map((s) => `- L${s.line + 1} [${s.severity}] ${s.title}`),
    ].join("\n");
    await navigator.clipboard.writeText(md).catch(() => {});
    event.target.textContent = "Copied ✓";
    setTimeout(() => { event.target.textContent = "Copy Markdown summary"; }, 1400);
  });

  $("backend-toggle").addEventListener("click", () => {
    const panel = $("backend-panel");
    panel.hidden = !panel.hidden;
  });
  $("api-connect").addEventListener("click", async () => {
    apiBase = $("api-base").value.trim().replace(/\/$/, "");
    apiToken = $("api-token").value.trim();
    const status = $("backend-status");
    const result = $("api-result");
    if (!apiBase) {
      status.textContent = "● demo engine";
      status.className = "pill pill-local";
      result.textContent = "Local demo engine active.";
      return;
    }
    result.textContent = "Pinging /health…";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(`${apiBase}/health`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(String(res.status));
      const health = await res.json();
      status.textContent = "● backend live";
      status.className = "pill pill-live";
      result.textContent = `Connected — database: ${health.database}, AI: ${health.ai}.`;
    } catch {
      status.textContent = "● backend unreachable";
      status.className = "pill pill-down";
      result.textContent = "Could not reach that API — demo engine stays active as fallback.";
      apiBase = "";
    }
  });

  loadSample(SAMPLES[0]);
}

document.addEventListener("DOMContentLoaded", init);
