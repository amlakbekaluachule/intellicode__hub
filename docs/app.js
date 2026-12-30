"use strict";
/* Intellicode Hub — VS Code workbench replica + live code-intelligence engine.
   Static, no build step. Analysis runs locally (mirrors the backend's local
   fallback); an optional deployed API can be connected for /ai/* actions.
   Accounts are a local demo store in localStorage — no data leaves the browser. */

const $ = (id) => document.getElementById(id);
const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));

/* ───────────────────────── icons (codicon-style) ───────────────────────── */
const ICON_PATHS = {
  files: '<path d="M7 3h7l4 4v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M14 3v4h4"/><path d="M3 7v13a1 1 0 0 0 1 1h1"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  "source-control": '<circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="7" r="2.4"/><path d="M6 7.4v9.2M18 9.4c0 5-6 3.4-9.4 6"/>',
  "run-debug": '<path d="M6 4.5v15l13-7.5Z"/><path d="M17.5 15.5a4 4 0 1 0 4 4"/>',
  beaker: '<path d="M9.5 3h5M10.5 3v5.2L4.8 18a2.1 2.1 0 0 0 1.9 3.1h10.6A2.1 2.1 0 0 0 19.2 18L13.5 8.2V3"/><path d="M7.2 15h9.6"/>',
  extensions: '<path d="M9 3h6v6H9zM3 9h6v6H3zM15 9h6v6h-6zM9 15h6v6H9z"/>',
  graph: '<circle cx="6" cy="6" r="2.6"/><circle cx="18" cy="8" r="2.6"/><circle cx="11" cy="18" r="2.6"/><path d="m8.3 7 7 .7M7.3 8.4l2.4 7M16.4 10.2l-3.8 5.6"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  split: '<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><path d="M12 4.5v15"/>',
  ellipsis: '<circle class="fill" cx="5" cy="12" r="1.6"/><circle class="fill" cx="12" cy="12" r="1.6"/><circle class="fill" cx="19" cy="12" r="1.6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.8v4h-4"/>',
  collapse: '<path d="m8 5 7 7-7 7M3 5l7 7-7 7"/>',
  "chevron-down": '<path d="m6 9.5 6 6 6-6"/>',
  "chevron-up": '<path d="m6 14.5 6-6 6 6"/>',
  "chevron-right": '<path d="m9.5 6 6 6-6 6"/>',
  "clear-all": '<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
  send: '<path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8Z"/>',
  sparkle: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4Z"/><path d="M19 15.5l.8 2.2 2.2.8-2.2.8L19 21.5l-.8-2.2-2.2-.8 2.2-.8Z"/>',
  layout: '<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><path d="M8.5 4.5v15M3.5 15h17"/>',
  "layout-sidebar": '<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><path d="M9 4.5v15"/>',
  "layout-panel": '<rect x="3.5" y="4.5" width="17" height="15" rx="1"/><path d="M3.5 15h17"/>',
  error: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  warning: '<path d="M12 4 21 20H3Z"/><path d="M12 10v4.5"/><circle class="fill" cx="12" cy="17.2" r=".9"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle class="fill" cx="12" cy="8" r=".9"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  branch: '<circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/><circle cx="18" cy="7" r="2.4"/><path d="M6 7.4v9.2M18 9.4c0 5-6 3.4-9.4 6"/>',
  sync: '<path d="M20 12a8 8 0 0 1-13.6 5.7M4 12a8 8 0 0 1 13.6-5.7M18 3v4h-4M6 21v-4h4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  "eye-closed": '<path d="M4 4l16 16M9.9 6.2A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.5M6 8A16.6 16.6 0 0 0 2.5 12S6 18 12 18c1.2 0 2.3-.2 3.3-.6"/>',
  play: '<path d="M7 4.5v15l12-7.5Z"/>',
  debug: '<path d="M8 8a4.5 4.5 0 0 1 8 0M6 13a6 6 0 0 1 12 0v3a6 6 0 0 1-12 0Z"/><path d="M12 8v13M3 13h3M18 13h3M5 6l3 2.5M19 6l-3 2.5M5 20l3-2.5M19 20l-3-2.5"/>',
  file: '<path d="M7 3h7l4 4v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M14 3v4h4"/>',
  save: '<path d="M5 3h11l5 5v13H5Z"/><path d="M8 3v5h8V3M8 21v-7h8v7"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M4.5 20h15"/>',
  signout: '<path d="M14 4h5v16h-5M3 12h11M10.5 7 15.5 12l-5 5"/>',
};
const icon = (name, cls = "") => `<span class="icon ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24">${ICON_PATHS[name] || ""}</svg></span>`;
function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
}

/* ───────────────────────── workspace files ───────────────────────── */
const FILES = [
  { path: "src/graph.js", language: "javascript", code: `import { MinHeap } from "./heap.js";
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
` },
  { path: "src/heap.js", language: "javascript", code: `// Binary min-heap keyed by priority. Used by the graph engine.
export class MinHeap {
  #items = [];

  get size() { return this.#items.length; }
  isEmpty() { return this.#items.length === 0; }

  push(value, priority) {
    this.#items.push({ value, priority });
    this.#bubbleUp(this.#items.length - 1);
  }

  pop() {
    const top = this.#items[0];
    const last = this.#items.pop();
    if (this.#items.length > 0) {
      this.#items[0] = last;
      this.#sinkDown(0);
    }
    return top?.value;
  }

  #bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.#items[parent].priority <= this.#items[index].priority) break;
      [this.#items[parent], this.#items[index]] =
        [this.#items[index], this.#items[parent]];
      index = parent;
    }
  }

  #sinkDown(index) {
    const n = this.#items.length;
    for (;;) {
      const left = 2 * index + 1;
      const right = left + 1;
      let smallest = index;
      if (left < n && this.#items[left].priority < this.#items[smallest].priority) smallest = left;
      if (right < n && this.#items[right].priority < this.#items[smallest].priority) smallest = right;
      if (smallest === index) break;
      [this.#items[smallest], this.#items[index]] =
        [this.#items[index], this.#items[smallest]];
      index = smallest;
    }
  }
}
` },
  { path: "src/weights.js", language: "javascript", code: `// Normalise raw edge weights into a graph the engine can traverse.
export function normalizeWeights(raw) {
  const adjacency = new Map();
  for (const [from, to, weight] of raw) {
    if (!Number.isFinite(weight) || weight < 0) {
      throw new RangeError("edge weights must be finite and non-negative");
    }
    if (!adjacency.has(from)) adjacency.set(from, []);
    if (!adjacency.has(to)) adjacency.set(to, []);
    adjacency.get(from).push({ to, weight });
    adjacency.get(to).push({ to: from, weight });
  }
  return {
    nodes: () => [...adjacency.keys()],
    neighbors: (node) => adjacency.get(node) ?? [],
  };
}

export function totalWeight(graph) {
  let sum = 0;
  for (const node of graph.nodes()) {
    for (const edge of graph.neighbors(node)) sum += edge.weight;
  }
  return sum / 2;
}
` },
  { path: "src/api/projects.js", language: "javascript", code: `import express from "express";
import { requireAuth } from "../auth.js";
import { db } from "../db.js";
import { cache } from "../cache.js";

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
` },
  { path: "src/legacy/orders.js", language: "javascript", code: `var data = [];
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
` },
  { path: "pipeline/readings.py", language: "python", code: `import csv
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
` },
  { path: "README.md", language: "markdown", code: `# intellicode-hub

Code intelligence, in the editor.

## What it does

- Live complexity, nesting and smell diagnostics as you type
- Call-graph mapping sized by complexity, coloured by risk
- Health scores with what-if refactor simulation
- Chat actions: explain, refactor, complete, write tests

## Run the real thing

    npm install
    npm run dev

The backend is stateless (JWT), pools Postgres, and rate-limits
per tier. See docs/SCALING.md for the horizontal-scaling story.
` },
  { path: "package.json", language: "json", code: `{
  "name": "intellicode-hub",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "node --test backend/test/"
  },
  "dependencies": {
    "express": "^4.19.2",
    "pg": "^8.12.0",
    "react": "^18.3.1"
  }
}
` },
];
FILES.forEach((f) => {
  f.name = f.path.split("/").pop();
  f.dirty = false;
  f.savedCode = f.code;
});
const fileByPath = (path) => FILES.find((f) => f.path === path);
const LANG_LABEL = { javascript: "JavaScript", python: "Python", markdown: "Markdown", json: "JSON" };
const FILE_ICON = {
  javascript: ["JS", "#e8d44d"], python: ["Py", "#4b8bbe"],
  markdown: ["M↓", "#519aba"], json: ["{}", "#cbcb41"],
};
const fileIcon = (f) => {
  const [label, color] = FILE_ICON[f.language] || ["<>", "#a074c4"];
  return `<span class="file-ico" style="color:${color}">${label}</span>`;
};

/* ───────────────────────── account + settings store ───────────────────────── */
const LS = { users: "ic.users.v1", session: "ic.session.v1", prefs: "ic.prefs.v1" };
const store = {
  read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
};
const AVATAR_COLORS = ["#0078d4", "#8764b8", "#107c10", "#ca5010", "#a4262c", "#038387", "#986f0b", "#5c2e91"];
const DEFAULT_PREFS = {
  theme: "dark", fontSize: 13.5, tabSize: 2, minimap: true,
  wordWrap: false, lineNumbers: true, panelOpen: true, chatOpen: false,
};
const hashPw = (s) => { // demo-only obfuscation, never a real credential store
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `demo$${h.toString(36)}`;
};
const initialsOf = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";

const state = {
  view: "explorer",
  openTabs: ["src/graph.js", "src/legacy/orders.js"],
  activePath: "src/graph.js",
  specialTab: null, // "settings" | "auth-signin" | "auth-signup" | "auth-forgot" | "profile"
  sidebarOpen: true,
  panelOpen: true,
  panelTab: "problems",
  panelMax: false,
  chatOpen: false,
  splitOpen: false,
  closedFolders: new Set(),
  outlineOpen: true,
  staged: new Set(),
  extensions: { intellicode: true, prettier: true, eslint: true, python: false, gitlens: false },
  whatif: { split: false, nesting: false },
  searchQuery: "",
  user: null,
  prefs: { ...DEFAULT_PREFS },
  apiBase: "",
  apiToken: "",
  notifications: [],
  output: [],
  findIndex: -1,
  /* ── workbench feature state (testing / debug / terminals / folds …) ── */
  breakpoints: {},        // path -> Set<0-based line>
  watches: [],             // watch expression strings, in order added
  watchValues: {},         // expr -> { valueText, error }
  debugConfig: "run",      // "run" | "debug" | "problem"
  lastRun: null,           // { path, globals, resultText, error, errorLine, durationMs }
  running: false,
  debugLog: [],            // { ts, text, kind } — Debug Console entries
  testing: {},             // problemId -> { results, passed, total, path }
  testingExpanded: new Set(),
  testingBusy: null,       // problemId currently being judged from Testing view
  terminals: [{ id: 1, lines: [] }],
  activeTerminal: 0,
  termSeq: 1,
  recent: [],              // recently opened paths, most recent first
  folds: {},               // path -> Set<0-based fold start line>
  multi: [],               // extra multi-cursor selections {start,end}
  findOpts: { matchCase: false, wholeWord: false, regex: false },
  replaceOpen: false,
  splitPath: null,         // file shown in the (editable) split editor
  route: "home", // "home" | "ide" | "problems" | "problem" | "docs" | "settings"
  problemId: null, // active problem id when route is "problem"
  problemsQuery: "",
  problemsDifficulty: "All",
  problemsTopic: "All",
  judge: null, // { problemId, path, results, passed, total } — only ever set from ICHRunner.judge
  judging: false,
};
let analysis = null;      // analysis of active file
let allAnalysis = {};     // path -> analysis
let debounce = null;

function loadSession() {
  const prefs = store.read(LS.prefs, null);
  if (prefs) state.prefs = { ...DEFAULT_PREFS, ...prefs };
  const session = store.read(LS.session, null);
  if (session?.email) {
    const users = store.read(LS.users, []);
    const user = users.find((u) => u.email === session.email);
    if (user) {
      state.user = user;
      if (user.prefs) state.prefs = { ...DEFAULT_PREFS, ...user.prefs };
    }
  }
  state.panelOpen = state.prefs.panelOpen !== false;
  state.chatOpen = !!state.prefs.chatOpen;
}
function savePrefs() {
  store.write(LS.prefs, state.prefs);
  if (state.user) {
    const users = store.read(LS.users, []);
    const i = users.findIndex((u) => u.email === state.user.email);
    if (i >= 0) { users[i].prefs = state.prefs; state.user = users[i]; store.write(LS.users, users); }
  }
}
function applyPrefs() {
  const p = state.prefs;
  document.documentElement.dataset.theme = p.theme;
  document.documentElement.style.setProperty("--code-size", `${p.fontSize}px`);
  document.documentElement.style.setProperty("--tab-size", String(p.tabSize));
  const mm = $("minimap"); if (mm) mm.hidden = !p.minimap;
  const ed = $("editor"), hl = document.querySelector(".highlight");
  if (ed) ed.wrap = p.wordWrap ? "soft" : "off";
  if (ed) ed.classList.toggle("wrap-on", !!p.wordWrap);
  if (hl) hl.classList.toggle("wrap-on", !!p.wordWrap);
  const gutter = $("gutter"); if (gutter) gutter.style.display = p.lineNumbers ? "" : "none";
  savePrefs();
  syncScroll(); drawMinimap();
}

/* ───────────────────────── syntax highlighting ───────────────────────── */
const KEYWORDS = {
  javascript: "import|from|export|default|function|return|const|let|var|new|class|extends|async|await|try|finally|throw|switch|case|break|continue|typeof|instanceof|in|of|this|null|undefined|true|false|yield|static|get|set|delete|void",
  python: "import|from|def|return|class|with|as|try|finally|raise|lambda|yield|pass|break|continue|global|nonlocal|assert|del|async|await|None|True|False",
  json: "true|false|null",
  markdown: "",
};
const CONTROL = {
  javascript: "if|else|for|while|do|catch",
  python: "if|elif|else|for|while|except|and|or|not|is",
};
function highlight(code, language) {
  if (language === "markdown") {
    return code.split("\n").map((line) => {
      const esc = escapeHtml(line);
      if (/^#{1,6}\s/.test(line)) return `<span class="tok-kw">${esc}</span>`;
      if (/^\s*[-*]\s/.test(line)) return esc.replace(/^(\s*[-*])/, '<span class="tok-ctrl">$1</span>');
      return esc.replace(/`([^`]+)`/g, '<span class="tok-str">`$1`</span>');
    }).join("\n") + "\n";
  }
  const kw = KEYWORDS[language] || KEYWORDS.javascript;
  const ctrl = CONTROL[language] || CONTROL.javascript;
  const pattern = new RegExp([
    "(\\/\\/[^\\n]*|#[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/|\"\"\"[\\s\\S]*?\"\"\")",
    "(`(?:\\\\.|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')",
    "\\b(\\d[\\d_]*(?:\\.\\d+)?)\\b",
    ctrl ? `\\b(${ctrl})\\b` : "(?!)",
    kw ? `\\b(${kw})\\b` : "(?!)",
    "\\b([A-Z][A-Za-z0-9_]*)\\b",
    "\\b([A-Za-z_$][\\w$]*)(?=\\s*\\()",
    "(?<![\\w$])([A-Za-z_$][\\w$]*)(?=\\s*:)",
  ].join("|"), "g");
  let out = ""; let last = 0;
  for (const match of code.matchAll(pattern)) {
    out += escapeHtml(code.slice(last, match.index));
    const [whole, comment, str, num, control, keyword, type, fn, prop] = match;
    const cls = comment ? "tok-com" : str ? "tok-str" : num ? "tok-num"
      : control ? "tok-ctrl" : keyword ? "tok-kw" : type ? "tok-type"
      : fn ? "tok-fn" : "tok-var";
    out += `<span class="${cls}">${escapeHtml(whole)}</span>`;
    last = match.index + whole.length;
  }
  out += escapeHtml(code.slice(last));
  return out + "\n";
}

/* ───────────────────────── analysis engine (reused) ───────────────────────── */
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
  const functions = []; const defs = [];
  lines.forEach((line, i) => {
    let m;
    if (language === "python") {
      m = line.match(/^(\s*)(?:async\s+)?def\s+(\w+)\s*\(([^)]*)\)/);
      if (m) defs.push({ name: m[2], line: i, indent: m[1].length, params: m[3] });
      const c = line.match(/^(\s*)class\s+(\w+)/);
      if (c) defs.push({ name: c[2], line: i, indent: c[1].length, params: "", kind: "class" });
    } else if (language === "javascript") {
      m = line.match(/(?:function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|class\s+(\w+)|^\s{2}(?:#)?(\w+)\s*\([^)]*\)\s*\{)/);
      const name = m && (m[1] || m[2] || m[3] || m[4]);
      if (name && !["if", "for", "while", "switch", "catch", "constructor"].includes(name)) {
        defs.push({ name, line: i, indent: line.match(/^\s*/)[0].length, params: "", kind: m[3] ? "class" : "function" });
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
      let depth = 0; let started = false;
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
    const branches = (body.match(BRANCH[language] || BRANCH.javascript) || []).length;
    functions.push({ ...def, endLine: end, length: end - def.line + 1, complexity: 1 + branches, body });
  }
  return functions;
}
function nestingDepth(lines, language) {
  let max = 0; let depth = 0;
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
    } else if (language === "javascript") {
      m = line.match(/^\s*import\s+(?:.*?\s+from\s+)?["']([^"']+)["']/) || line.match(/require\(["']([^"']+)["']\)/);
      if (m) imports.push({ name: m[1].replace(/^\.\//, "").replace(/\.(js|jsx|ts|tsx)$/, ""), line: i });
    }
  });
  return imports;
}
function findSmells(lines, functions, language) {
  const smells = [];
  const add = (line, severity, code, title, detail) => smells.push({ line, severity, code, title, detail });
  for (const fn of functions) {
    if (fn.length > 40) add(fn.line, "high", "IC101", `Long function: ${fn.name} (${fn.length} lines)`, "Split it into focused helpers — long functions hide bugs and resist testing.");
    else if (fn.length > 25) add(fn.line, "medium", "IC102", `Growing function: ${fn.name} (${fn.length} lines)`, "Consider extracting a helper before it grows further.");
    if (fn.complexity > 12) add(fn.line, "high", "IC103", `High complexity: ${fn.name} (cyclomatic ${fn.complexity})`, "Many paths through this function — each one needs a test.");
    else if (fn.complexity > 7) add(fn.line, "medium", "IC104", `Moderate complexity: ${fn.name} (cyclomatic ${fn.complexity})`, "Guard clauses can flatten this.");
  }
  const seen = new Map();
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (line.length > 110) add(i, "low", "IC201", "Very long line", `${line.length} characters — hard to review side-by-side.`);
    if (/\bTODO\b|\bFIXME\b/.test(line)) add(i, "low", "IC202", "TODO/FIXME left in code", "Track it in an issue so it does not get forgotten.");
    if (language === "javascript") {
      if (/\bvar\s+/.test(line)) add(i, "medium", "IC301", "`var` declaration", "Prefer const/let — var hoists and leaks scope.");
      if (/[^=!<>]==[^=]/.test(line)) add(i, "medium", "IC302", "Loose equality `==`", "Use === to avoid type-coercion surprises.");
      if (/\beval\s*\(/.test(line)) add(i, "high", "IC303", "`eval()` call", "Arbitrary code execution risk — replace with a safe parser/dispatch.");
      if (/console\.log/.test(line)) add(i, "low", "IC304", "console.log in code", "Use structured logging with levels in production.");
      if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(line)) add(i, "high", "IC305", "Empty catch block", "Swallowed errors make failures invisible — log or rethrow.");
    } else if (language === "python") {
      if (/except\s*:/.test(line)) add(i, "medium", "IC401", "Bare except:", "Catches KeyboardInterrupt/SystemExit too — name the exception.");
    }
    const magic = trimmed.match(/(?<![\w.])(\d{3,})(?![\w.])/);
    if (magic && !/^\s*(\/\/|#)/.test(line) && !/const|let|[A-Z_]{3,}\s*=/.test(line)) {
      add(i, "low", "IC203", `Magic number ${magic[1]}`, "Name it as a constant so its meaning survives.");
    }
    if (trimmed.length > 24) {
      if (seen.has(trimmed)) add(i, "low", "IC204", "Duplicated line", `Same as line ${seen.get(trimmed) + 1} — extract a helper or loop.`);
      else seen.set(trimmed, i);
    }
  });
  const whole = lines.join("\n");
  for (const fn of functions) {
    const uses = (whole.match(new RegExp(`\\b${fn.name}\\s*\\(`, "g")) || []).length;
    if (uses <= 1 && !/^(main|__main__)$/.test(fn.name)
        && !new RegExp(`export[^\\n]*\\b${fn.name}\\b`).test(whole)) {
      add(fn.line, "low", "IC205", `Possibly unused: ${fn.name}`, "Defined here but never called in this file (may be an entry point).");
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
  const smells = (language === "javascript" || language === "python")
    ? findSmells(lines, functions, language) : [];
  const nesting = nestingDepth(lines, language);
  const totalComplexity = functions.reduce((s, f) => s + f.complexity, 0);
  const avgComplexity = functions.length ? totalComplexity / functions.length : 1;
  const maxComplexity = functions.reduce((m, f) => Math.max(m, f.complexity), 0);
  const avgFnLength = functions.length ? functions.reduce((s, f) => s + f.length, 0) / functions.length : 0;
  const commentRatio = nonEmpty.length ? comments.length / nonEmpty.length : 0;
  const edges = [];
  for (const fn of functions) {
    for (const other of functions) {
      if (other.name !== fn.name && new RegExp(`\\b${other.name}\\s*\\(`).test(fn.body)) {
        edges.push({ from: fn.name, to: other.name, kind: "call" });
      }
    }
    for (const imp of imports) {
      const base = imp.name.split("/").pop();
      if (new RegExp(`\\b${base}\\b`).test(fn.body)) edges.push({ from: fn.name, to: imp.name, kind: "dep" });
    }
  }
  const smellPenalty = smells.reduce((s, x) => s + (x.severity === "high" ? 9 : x.severity === "medium" ? 4 : 1.5), 0);
  const complexityScore = clamp(100 - (avgComplexity - 1) * 9 - Math.max(0, maxComplexity - 10) * 3);
  const maintainability = clamp(100 - smellPenalty - Math.max(0, avgFnLength - 18) * 1.2
    - Math.max(0, nesting - 3) * 6 + Math.min(8, commentRatio * 40));
  const risk = clamp(100 - maintainability * 0.55 - complexityScore * 0.45);
  const health = clamp((maintainability + complexityScore + (100 - risk)) / 3);
  return {
    language, lines, loc: nonEmpty.length, totalLines: lines.length,
    comments: comments.length, commentRatio, functions, imports, smells,
    nesting, avgComplexity, maxComplexity, avgFnLength, edges,
    scores: { health, maintainability, complexity: complexityScore, risk },
  };
}
function analyseAll() {
  allAnalysis = {};
  for (const f of FILES) allAnalysis[f.path] = analyse(f.code, f.language);
  analysis = allAnalysis[state.activePath];
}
const allProblems = () => FILES.flatMap((f) =>
  (allAnalysis[f.path]?.smells || []).map((s) => ({ ...s, path: f.path })));
const problemCounts = () => {
  const p = allProblems();
  return { errors: p.filter((x) => x.severity === "high").length, warnings: p.filter((x) => x.severity !== "high").length, total: p.length };
};
function simulatedScores(a) {
  let { health, maintainability, complexity, risk } = a.scores;
  const notes = [];
  if (state.whatif.split) {
    const long = a.functions.filter((f) => f.length > 25).length;
    if (long) { maintainability = clamp(maintainability + long * 6); complexity = clamp(complexity + long * 4); notes.push(`Splitting ${long} long function(s) lifts maintainability.`); }
    else notes.push("No long functions to split — already tidy.");
  }
  if (state.whatif.nesting) {
    if (a.nesting > 3) { maintainability = clamp(maintainability + (a.nesting - 3) * 6); risk = clamp(risk - (a.nesting - 3) * 4); notes.push(`Flattening nesting from ${a.nesting} levels cuts risk.`); }
    else notes.push("Nesting is already shallow.");
  }
  health = clamp((maintainability + complexity + (100 - risk)) / 3);
  return { health, maintainability, complexity, risk, notes };
}
function reportObject() {
  return {
    tool: "intellicode-hub", generatedAt: new Date().toISOString(),
    workspace: "intellicode-hub",
    files: FILES.map((f) => {
      const a = allAnalysis[f.path];
      return {
        path: f.path, language: f.language, loc: a.loc, scores: a.scores,
        functions: a.functions.map((fn) => ({ name: fn.name, line: fn.line + 1, length: fn.length, complexity: fn.complexity })),
        problems: a.smells.map((s) => ({ line: s.line + 1, severity: s.severity, code: s.code, title: s.title })),
      };
    }),
  };
}

/* ───────────────────────── local AI engine ───────────────────────── */
function localAi(kind, a, file, selection) {
  const top = [...a.functions].sort((x, y) => y.complexity - x.complexity)[0];
  const fnList = a.functions.map((f) => `${f.name} (L${f.line + 1}, complexity ${f.complexity})`).join(", ");
  const scope = selection ? `the selected code in ${file.name}` : file.name;
  if (kind === "explain") {
    return [
      `${scope} is ${a.loc} lines of ${LANG_LABEL[a.language] || a.language} with ${a.functions.length} function(s)`
        + (a.imports.length ? `, importing ${a.imports.map((i) => i.name).join(", ")}` : "") + ".",
      a.functions.length ? `Functions: ${fnList}.` : "No functions detected — this reads as top-level code.",
      top ? `The centre of gravity is ${top.name}: ${top.length} lines, cyclomatic complexity ${top.complexity}.` : "",
      `Health ${a.scores.health}/100 · maintainability ${a.scores.maintainability}/100 · risk ${a.scores.risk}/100. `
        + (a.smells.length ? `Top issue: ${a.smells[0].title} (line ${a.smells[0].line + 1}).` : "No problems flagged — structure looks clean."),
    ].filter(Boolean).join("\n\n");
  }
  if (kind === "complete") {
    const lastFn = a.functions[a.functions.length - 1];
    return a.language === "python"
      ? `Suggested continuation:\n\ndef ${lastFn ? lastFn.name + "_tests" : "main"}():\n    # cover the happy path and one failure path\n    assert True`
      : `Suggested continuation:\n\n// Guard the inputs, then cover ${top ? top.name : "the main flow"} with a test.\nexport function validateInput(input) {\n  if (input == null) throw new TypeError("input is required");\n  return input;\n}`;
  }
  if (kind === "refactor") {
    const steps = [];
    for (const f of a.functions.filter((x) => x.length > 25)) steps.push(`Split ${f.name} (${f.length} lines) — extract its branches into named helpers.`);
    if (a.nesting > 3) steps.push(`Flatten nesting (currently ${a.nesting} levels) with guard clauses / early returns.`);
    for (const s of a.smells.filter((x) => x.severity === "high").slice(0, 3)) steps.push(`Fix line ${s.line + 1}: ${s.title}. ${s.detail}`);
    if (!steps.length) steps.push("Nothing urgent — structure is healthy. Next lever: tests around the highest-complexity function.");
    return `Refactor plan for ${file.name}, in impact order:\n\n${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;
  }
  if (kind === "tests") {
    const ideas = a.functions.slice(0, 5).flatMap((f) => [
      `• ${f.name}: happy path with typical input`,
      `• ${f.name}: empty / boundary input`,
      ...(f.complexity > 7 ? [`• ${f.name}: one test per branch (complexity ${f.complexity})`] : []),
    ]);
    return `Test ideas generated from the call graph:\n\n${ideas.join("\n") || "• Add a smoke test for the entry point."}`;
  }
  return localAi("explain", a, file, selection);
}
function answerQuestion(q) {
  const file = fileByPath(state.activePath);
  const lower = q.toLowerCase();
  if (/complex|hardest|worst/.test(lower)) {
    const top = [...analysis.functions].sort((x, y) => y.complexity - x.complexity)[0];
    return top ? `The most complex function in ${file.name} is ${top.name} — cyclomatic complexity ${top.complexity} over ${top.length} lines (starts line ${top.line + 1}). ${top.complexity > 7 ? "Worth splitting or covering branch-by-branch." : "That is comfortably testable."}`
      : `${file.name} has no functions to rank yet.`;
  }
  if (/health|score|quality/.test(lower)) {
    const s = analysis.scores;
    return `${file.name}: health ${s.health}/100, maintainability ${s.maintainability}, simplicity ${s.complexity}, risk ${s.risk}. ${analysis.smells.length} problem(s) open.`;
  }
  if (/problem|smell|error|warning|fix/.test(lower)) return localAi("refactor", analysis, file, "");
  if (/test/.test(lower)) return localAi("tests", analysis, file, "");
  if (/refactor|improve|clean/.test(lower)) return localAi("refactor", analysis, file, "");
  if (/complete|continue|next/.test(lower)) return localAi("complete", analysis, file, "");
  if (/hello|hi\b/.test(lower)) return `Hello${state.user ? " " + state.user.name.split(" ")[0] : ""}. Ask me to explain ${file.name}, rank its complexity, plan a refactor, or generate tests.`;
  return localAi("explain", analysis, file, "");
}

/* ───────────────────────── notifications + output ───────────────────────── */
function notify(title, body = "", kind = "info", action = null) {
  const id = Date.now() + Math.random();
  state.notifications.push({ id, title, body, kind });
  const box = $("notifications");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span class="t-ico" style="color:var(--${kind === "error" ? "error" : kind === "warning" ? "warning" : "info"})">${icon(kind === "success" ? "check" : kind)}</span>
    <div class="t-body"><div class="t-title">${escapeHtml(title)}</div>${body ? `<div>${escapeHtml(body)}</div>` : ""}
    ${action ? `<button type="button" class="t-action">${escapeHtml(action.label)}</button>` : ""}</div>
    <button type="button" aria-label="Dismiss">×</button>`;
  const dismiss = () => { el.remove(); state.notifications = state.notifications.filter((n) => n.id !== id); renderStatus(); };
  el.querySelector("button[aria-label]").addEventListener("click", dismiss);
  if (action) el.querySelector(".t-action").addEventListener("click", () => { action.run(); dismiss(); });
  box.appendChild(el);
  setTimeout(dismiss, 7000);
  renderStatus();
  return id;
}
function logOutput(message) {
  const ts = new Date().toTimeString().slice(0, 8);
  state.output.push({ ts, message });
  if (state.panelTab === "output") renderPanel();
}

/* ───────────────────────── activity bar ───────────────────────── */
const VIEWS = [
  { id: "explorer", title: "EXPLORER", icon: "files", label: "Explorer (Ctrl+Shift+E)" },
  { id: "search", title: "SEARCH", icon: "search", label: "Search (Ctrl+Shift+F)" },
  { id: "scm", title: "SOURCE CONTROL", icon: "source-control", label: "Source Control (Ctrl+Shift+G)" },
  { id: "run", title: "RUN AND DEBUG", icon: "run-debug", label: "Run and Debug (Ctrl+Shift+D)" },
  { id: "testing", title: "TESTING", icon: "beaker", label: "Testing (Ctrl+Shift+T)" },
  { id: "extensions", title: "EXTENSIONS", icon: "extensions", label: "Extensions (Ctrl+Shift+X)" },
  { id: "metrics", title: "INTELLICODE", icon: "graph", label: "Intellicode: Metrics & Call Graph" },
];
function renderActivity() {
  const counts = problemCounts();
  const dirty = FILES.filter((f) => f.dirty).length;
  $("activity-top").innerHTML = VIEWS.map((v) => `
    <button type="button" data-view="${v.id}" title="${v.label}"
      class="${state.view === v.id && state.sidebarOpen ? "active" : ""}" aria-label="${v.label}">
      ${icon(v.icon)}
      ${v.id === "scm" && dirty ? `<span class="activity-badge">${dirty}</span>` : ""}
      ${v.id === "metrics" && counts.total ? `<span class="activity-badge">${counts.total}</span>` : ""}
    </button>`).join("");
  $("activity-top").querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });
  const account = $("account-btn");
  if (state.user) {
    account.innerHTML = `<span class="avatar" style="background:${state.user.color}">${escapeHtml(initialsOf(state.user.name))}</span>`;
    account.title = `${state.user.name} (${state.user.email})`;
  } else {
    account.innerHTML = icon("account");
    account.title = "Accounts — Sign in";
  }
}
function setView(view) {
  if (state.view === view && state.sidebarOpen) {
    state.sidebarOpen = false;
  } else {
    state.view = view;
    state.sidebarOpen = true;
  }
  renderSidebar(); renderActivity();
  $("sidebar").hidden = !state.sidebarOpen;
  $("sidebar").classList.toggle("mobile-open", state.sidebarOpen);
}
function showView(view) {
  state.view = view;
  state.sidebarOpen = true;
  renderSidebar(); renderActivity();
  $("sidebar").hidden = false;
  $("sidebar").classList.toggle("mobile-open", true);
}

/* ───────────────────────── sidebar views ───────────────────────── */
function renderSidebar() {
  const view = VIEWS.find((v) => v.id === state.view);
  $("sidebar-title").textContent = view.title;
  const actions = {
    explorer: [["new-file", "add", "New File…"], ["refresh", "refresh", "Refresh Explorer"], ["collapse", "collapse", "Collapse Folders"]],
    search: [["refresh", "refresh", "Refresh"]],
    scm: [["refresh", "refresh", "Refresh"]],
    run: [["add", "add", "Add Configuration…"]],
    testing: [["run-all-tests", "play", "Run All Tests"]],
    extensions: [["refresh", "refresh", "Refresh"]],
    metrics: [["export", "download", "Export Report (JSON)"]],
  }[state.view] || [];
  $("sidebar-actions").innerHTML = actions.map(([id, ic, label]) =>
    `<button type="button" data-action="${id}" title="${label}">${icon(ic)}</button>`).join("");
  $("sidebar-actions").querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => sidebarAction(btn.dataset.action));
  });
  const body = $("sidebar-body");
  if (state.view === "explorer") body.innerHTML = explorerHtml();
  else if (state.view === "search") body.innerHTML = searchHtml();
  else if (state.view === "scm") body.innerHTML = scmHtml();
  else if (state.view === "run") body.innerHTML = runHtml();
  else if (state.view === "testing") body.innerHTML = testingHtml();
  else if (state.view === "extensions") body.innerHTML = extensionsHtml();
  else body.innerHTML = metricsHtml();
  wireSidebar(body);
}
function sidebarAction(action) {
  if (action === "refresh") { analyseAll(); renderAll(); logOutput("Explorer refreshed."); }
  if (action === "collapse") {
    ["src", "src/api", "src/legacy", "pipeline"].forEach((d) => state.closedFolders.add(d));
    renderSidebar();
  }
  if (action === "new-file") {
    const n = FILES.filter((f) => f.path.startsWith("src/untitled")).length + 1;
    const path = `src/untitled-${n}.js`;
    FILES.push({ path, name: `untitled-${n}.js`, language: "javascript", dirty: true, savedCode: "",
      code: `// ${path} — start typing; analysis is live.\nexport function main() {\n  return "hello from Intellicode Hub";\n}\n` });
    analyseAll(); openFile(path); notify("File created", path, "success");
  }
  if (action === "export") exportReport();
  if (action === "run-all-tests") runAllTests();
  if (action === "add") { openFile("package.json"); notify("launch.json", "Run configurations live alongside package.json in this demo.", "info"); }
}

function treeHtml() {
  const folders = {};
  const rootFiles = [];
  for (const f of FILES) {
    const parts = f.path.split("/");
    if (parts.length === 1) rootFiles.push(f);
    else {
      const dir = parts.slice(0, -1).join("/");
      (folders[dir] = folders[dir] || []).push(f);
    }
  }
  const fileRow = (f, depth) => {
    const probs = allAnalysis[f.path]?.smells.length || 0;
    return `<button type="button" class="tree-row ${f.path === state.activePath && !state.specialTab ? "active" : ""}"
      data-open="${f.path}" style="padding-left:${depth * 14 + 22}px" title="${f.path}">
      ${fileIcon(f)}<span class="grow">${escapeHtml(f.name)}</span>
      ${probs ? `<span class="prob" style="color:var(--warning)">${probs}</span>` : ""}
      ${f.dirty ? '<span class="dirty-dot"></span>' : ""}</button>`;
  };
  let html = "";
  for (const dir of Object.keys(folders).sort()) {
    const closed = state.closedFolders.has(dir);
    const depth = dir.split("/").length - 1;
    html += `<button type="button" class="tree-row ${closed ? "closed" : ""}" data-folder="${dir}"
      style="padding-left:${depth * 14 + 6}px">
      <span class="chev">${icon("chevron-down")}</span><span class="grow">${escapeHtml(dir.split("/").pop())}</span></button>`;
    if (!closed) html += folders[dir].map((f) => fileRow(f, depth + 1)).join("");
  }
  html += rootFiles.map((f) => fileRow(f, 0)).join("");
  return html;
}
function explorerHtml() {
  const a = analysis;
  const outline = a && a.functions.length ? a.functions.map((fn) => `
    <button type="button" class="tree-row outline-row" data-jump="${fn.line}" title="${fn.name} — complexity ${fn.complexity}">
      <span class="sym">${fn.kind === "class" ? "C" : "ƒ"}</span>
      <span class="grow">${escapeHtml(fn.name)}</span>
      <span class="prob" style="color:var(--breadcrumb-fg)">${fn.complexity}</span></button>`).join("")
    : `<p class="side-note">No symbols in the active editor.</p>`;
  return `
    <div class="tree-section">
      <button type="button" class="tree-section-head" data-section="workspace">
        <span class="chev">${icon("chevron-down")}</span> intellicode-hub</button>
      <div>${treeHtml()}</div>
    </div>
    <div class="tree-section">
      <button type="button" class="tree-section-head ${state.outlineOpen ? "" : "closed"}" data-section="outline">
        <span class="chev">${icon("chevron-down")}</span> Outline — ${escapeHtml(fileByPath(state.activePath).name)}</button>
      ${state.outlineOpen ? `<div>${outline}</div>` : ""}
    </div>
    <div class="tree-section">
      <button type="button" class="tree-section-head" data-section="timeline">
        <span class="chev">${icon("chevron-down")}</span> Timeline</button>
      <p class="side-note">${state.user ? `Signed in as ${escapeHtml(state.user.name)}.` : "Not signed in."}
        ${FILES.filter((f) => f.dirty).length} unsaved change(s) in the workspace.</p>
    </div>`;
}
function searchHtml() {
  const q = state.searchQuery.trim();
  let results = "";
  if (q.length >= 2) {
    const hits = [];
    for (const f of FILES) {
      f.code.split("\n").forEach((line, i) => {
        if (line.toLowerCase().includes(q.toLowerCase())) hits.push({ f, line: i, text: line.trim() });
      });
    }
    results = hits.length ? hits.slice(0, 60).map((h) => {
      const idx = h.text.toLowerCase().indexOf(q.toLowerCase());
      const marked = escapeHtml(h.text.slice(0, idx)) + "<mark>" + escapeHtml(h.text.slice(idx, idx + q.length)) + "</mark>" + escapeHtml(h.text.slice(idx + q.length));
      return `<button type="button" class="result-row" data-open-line="${h.f.path}:${h.line}">
        <span class="rr-file">${escapeHtml(h.f.name)}</span> <span style="color:var(--breadcrumb-fg)">${escapeHtml(h.f.path)}:${h.line + 1}</span>
        <span class="rr-line">${marked}</span></button>`;
    }).join("") : `<p class="side-note">No results for “${escapeHtml(q)}”.</p>`;
    results = `<p class="side-note">${hits.length} result(s) in ${new Set(hits.map((h) => h.f.path)).size} file(s)</p>` + results;
  } else {
    results = `<p class="side-note">Search across all ${FILES.length} workspace files. Try “complexity”, “eval” or “export”.</p>`;
  }
  return `<div class="side-pad"><input class="side-input" id="search-input" type="text"
    placeholder="Search" value="${escapeHtml(state.searchQuery)}" aria-label="Search workspace" /></div>${results}`;
}
function scmHtml() {
  const dirty = FILES.filter((f) => f.dirty);
  const staged = dirty.filter((f) => state.staged.has(f.path));
  const unstaged = dirty.filter((f) => !state.staged.has(f.path));
  const row = (f, isStaged) => `<div class="scm-row">
      ${fileIcon(f)}<span class="grow" title="${f.path}">${escapeHtml(f.name)}</span>
      <span class="tag">M</span>
      <button type="button" data-open="${f.path}" title="Open file">${icon("file")}</button>
      <button type="button" data-${isStaged ? "unstage" : "stage"}="${f.path}" title="${isStaged ? "Unstage" : "Stage"} changes">${icon(isStaged ? "close" : "add")}</button>
      <button type="button" data-discard="${f.path}" title="Discard changes">${icon("refresh")}</button>
    </div>`;
  return `<div class="side-pad">
      <input class="side-input" id="commit-msg" type="text" placeholder="Message (Ctrl+Enter to commit)" aria-label="Commit message" />
      <button type="button" class="vs-btn block" id="commit-btn" ${staged.length ? "" : "disabled"}>Commit${staged.length ? ` (${staged.length} staged)` : ""}</button>
      <p class="side-note" style="padding:4px 0">Branch <b>main</b> · ${dirty.length} change(s). Commits here are local to the demo.</p>
    </div>
    ${staged.length ? `<div class="tree-section"><div class="tree-section-head">Staged Changes</div>${staged.map((f) => row(f, true)).join("")}</div>` : ""}
    ${unstaged.length ? `<div class="tree-section"><div class="tree-section-head">Changes</div>${unstaged.map((f) => row(f, false)).join("")}</div>` : ""}
    ${!dirty.length ? `<p class="side-note">No changes. Edit a file and it will appear here — try fixing the <code>eval()</code> in orders.js.</p>` : ""}`;
}
function fmtVal(v) {
  try { if (window.ICHRunner?.formatValue) return window.ICHRunner.formatValue(v); } catch { /* fall through */ }
  try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch { return String(v); }
}
function judgeResultsHtml(problem) {
  const j = state.judge;
  if (!j || j.problemId !== problem.id || j.path !== state.activePath) return "";
  const rows = j.results.map((r, i) => {
    const c = problem.cases[i] || {};
    if (c.hidden) {
      return `<div class="judge-row ${r.pass ? "pass" : "fail"}">
        <span class="judge-mark">${r.pass ? "✓" : "✗"}</span>
        <span class="grow">${escapeHtml(r.name)} <span class="judge-hidden">hidden — pass/fail only</span></span>
        <span>${r.pass ? "Passed" : "Failed"}</span></div>`;
    }
    return `<div class="judge-row ${r.pass ? "pass" : "fail"}">
      <span class="judge-mark">${r.pass ? "✓" : "✗"}</span>
      <span class="grow">${escapeHtml(r.name)}<br />
        <span class="judge-detail">expected ${escapeHtml(fmtVal(r.expected))} · got ${escapeHtml(fmtVal(r.actual))}${r.error ? `<br />error: ${escapeHtml(String(r.error))}` : ""}</span></span>
      <span>${r.pass ? "Passed" : "Failed"}</span></div>`;
  }).join("");
  return `<div class="judge-results">
    <p class="judge-summary">${j.passed}/${j.total} cases passed${j.passed === j.total ? " — problem solved." : "."}</p>
    ${rows}</div>`;
}
function runHtml() {
  const activeFile = fileByPath(state.activePath);
  const problem = activeFile?.problemId && window.ICHProblems ? window.ICHProblems.byId(activeFile.problemId) : null;
  const cfg = state.debugConfig;
  const problemSection = problem ? `
  <div class="tree-section"><div class="tree-section-head">Problem — ${escapeHtml(problem.title)}</div>
    <div class="side-pad">
      <button type="button" class="vs-btn block" id="run-problem-tests" ${state.judging ? "disabled" : ""}>${state.judging ? "Running tests…" : "Run Problem Tests"}</button>
      <p class="side-note" style="padding:4px 0">${problem.cases.length} case(s) judged by the sandboxed runner against this file. <a href="#/problems/${problem.id}" class="run-problem-link">View problem statement</a></p>
    </div>
    ${judgeResultsHtml(problem)}
  </div>` : "";
  const last = state.lastRun && state.lastRun.path === state.activePath ? state.lastRun : null;
  const varEntries = last ? Object.entries(last.globals || {}) : [];
  const variablesHtml = last
    ? (varEntries.map(([k, v]) => `<div class="dbg-row"><span class="dbg-name">${escapeHtml(k)}</span><span class="dbg-val">${escapeHtml(String(v))}</span></div>`).join("")
      + (last.resultText != null ? `<div class="dbg-row"><span class="dbg-name">(return value)</span><span class="dbg-val">${escapeHtml(last.resultText)}</span></div>` : "")
      || `<p class="side-note">The run captured no top-level values.</p>`)
    : `<p class="side-note">Run or debug the active file to inspect its top-level values here.</p>`;
  const watchHtml = state.watches.length ? state.watches.map((expr, i) => {
    const r = state.watchValues[expr];
    const val = !r ? "— (run to evaluate)" : r.error ? String(r.error) : (r.valueText ?? "undefined");
    return `<div class="dbg-row"><span class="dbg-name">${escapeHtml(expr)}</span>
      <span class="dbg-val ${r && r.error ? "err" : ""}">${escapeHtml(val)}</span>
      <button type="button" data-watch-remove="${i}" title="Remove watch expression">×</button></div>`;
  }).join("") : `<p class="side-note">No watch expressions yet. Add one below — it is evaluated against the active file after every run.</p>`;
  const framesHtml = analysis.functions.length ? analysis.functions.map((fn, idx) => {
    const isErr = !!(last && last.errorLine && last.errorLine - 1 >= fn.line && last.errorLine - 1 <= fn.endLine);
    const isTop = !isErr && !(last && last.errorLine) && idx === 0;
    return `<button type="button" class="dbg-frame ${isErr ? "error-frame" : isTop ? "current" : ""}" data-jump="${fn.line}" title="Go to ${escapeHtml(fn.name)}">
      <span class="grow">${escapeHtml(fn.name)}${isErr ? " — stopped here (error line)" : isTop ? " — top frame" : ""}</span>
      <span class="dbg-loc">${escapeHtml(activeFile.name)}:${fn.line + 1}</span></button>`;
  }).join("") : `<p class="side-note">No functions in the active file, so no frames.</p>`;
  const bpList = Object.entries(state.breakpoints)
    .flatMap(([path, set]) => [...set].sort((a, b) => a - b).map((line) => ({ path, line })));
  const bpHtml = bpList.length ? bpList.map(({ path, line }) => `
    <div class="dbg-row"><span class="bp-dot on"></span>
      <button type="button" class="grow dbg-bp" data-bp-jump="${path}:${line}" title="Go to breakpoint">${escapeHtml(fileByPath(path)?.name || path)}:${line + 1}</button>
      <button type="button" data-bp-remove="${path}:${line}" title="Remove breakpoint">×</button></div>`).join("")
    : `<p class="side-note">No breakpoints. Click a line number in the editor gutter to set one.</p>`;
  return `<div class="side-pad">
    <label class="run-config-label" for="run-config">Configuration</label>
    <select id="run-config" class="side-input" aria-label="Run configuration">
      <option value="run" ${cfg === "run" ? "selected" : ""}>Run Current File</option>
      <option value="debug" ${cfg === "debug" ? "selected" : ""}>Debug Current File</option>
      <option value="problem" ${cfg === "problem" ? "selected" : ""} ${problem ? "" : "disabled"}>Run Problem Tests${problem ? "" : " (open a problem file first)"}</option>
    </select>
    <button type="button" class="vs-btn block" id="run-start" ${state.running ? "disabled" : ""}>${icon("play")} ${state.running ? "Running…" : "Start (F5)"}</button>
    <button type="button" class="vs-btn secondary block" id="run-analysis">Run Analysis</button>
    <button type="button" class="vs-btn secondary block" id="run-tests">Run Test Suite (simulated)</button>
    ${last ? `<p class="side-note" style="padding:4px 0">Last run: ${escapeHtml(activeFile.name)} in ${last.durationMs}ms${last.error ? ` — <span class="dbg-err-text">${escapeHtml(String(last.error))}</span>` : " — completed."}</p>` : ""}
  </div>${problemSection}
  <div class="tree-section"><div class="tree-section-head">Variables</div>${variablesHtml}</div>
  <div class="tree-section"><div class="tree-section-head">Watch</div>${watchHtml}
    <div class="watch-add"><input class="side-input" id="watch-input" type="text" placeholder="Add expression, e.g. totalWeight" aria-label="Watch expression" />
    <button type="button" class="vs-btn secondary" id="watch-add">Add</button></div></div>
  <div class="tree-section"><div class="tree-section-head">Call Stack</div>${framesHtml}</div>
  <div class="tree-section"><div class="tree-section-head">Breakpoints</div>${bpHtml}
    <p class="side-note">Breakpoints are hit-tested against run errors in this browser demo — the sandbox is not steppable, so a debug run reports “Paused on breakpoint line N” only when the run's error line matches a breakpoint.</p></div>`;
}

/* ───────────────────────── Testing view ───────────────────────── */
function testingHtml() {
  const list = window.ICHProblems?.list || [];
  if (!list.length) return `<p class="side-note">The problem set did not load.</p>`;
  const rows = list.map((p) => {
    const file = FILES.find((f) => f.problemId === p.id);
    const res = state.testing[p.id];
    const expanded = state.testingExpanded.has(p.id);
    let status;
    if (!file) status = `<span class="test-status not-open">Open in IDE to write your solution</span>
      <button type="button" class="vs-btn secondary test-open" data-test-open="${p.id}">Open in IDE</button>`;
    else if (state.testingBusy === p.id) status = `<span class="test-status">Running…</span>`;
    else if (res) status = `<span class="test-status ${res.passed === res.total ? "pass" : "fail"}">${res.passed}/${res.total} passed</span>
      <button type="button" class="vs-btn secondary test-open" data-test-toggle="${p.id}">${expanded ? "Hide cases" : "Show cases"}</button>`;
    else status = `<span class="test-status">Not run yet — ${escapeHtml(file.name)}</span>`;
    let cases = "";
    if (file && res && expanded) {
      cases = `<div class="test-cases">` + res.results.map((r, i) => {
        const c = p.cases[i] || {};
        if (c.hidden) {
          return `<div class="judge-row ${r.pass ? "pass" : "fail"}"><span class="judge-mark">${r.pass ? "✓" : "✗"}</span>
            <span class="grow">${escapeHtml(r.name)} <span class="judge-hidden">hidden — pass/fail only</span></span><span>${r.pass ? "Passed" : "Failed"}</span></div>`;
        }
        return `<div class="judge-row ${r.pass ? "pass" : "fail"}"><span class="judge-mark">${r.pass ? "✓" : "✗"}</span>
          <span class="grow">${escapeHtml(r.name)}<br /><span class="judge-detail">expected ${escapeHtml(fmtVal(r.expected))} · got ${escapeHtml(fmtVal(r.actual))}${r.error ? `<br />error: ${escapeHtml(String(r.error))}` : ""}</span></span><span>${r.pass ? "Passed" : "Failed"}</span></div>`;
      }).join("") + `</div>`;
    }
    return `<div class="test-row">
      <div class="test-head">
        <span class="grow"><b>${escapeHtml(p.title)}</b> <span class="test-diff diff-${p.difficulty.toLowerCase()}">${escapeHtml(p.difficulty)}</span></span>
        <button type="button" class="vs-btn test-run" data-test-run="${p.id}" ${file && state.testingBusy !== p.id ? "" : "disabled"} title="${file ? "Run this problem's tests against the open file" : "Open the problem in the IDE first"}">▶ Run</button>
      </div>
      <div class="test-meta">${status}</div>${cases}</div>`;
  }).join("");
  const openCount = list.filter((p) => FILES.some((f) => f.problemId === p.id)).length;
  return `<p class="side-note" style="padding-bottom:0">${openCount}/${list.length} problem(s) open in the IDE. Tests judge the open file's current code — starter code is never judged silently.</p>${rows}`;
}
async function runTestingProblem(id) {
  const problem = window.ICHProblems?.byId(id);
  if (!problem) return;
  const file = FILES.find((f) => f.problemId === id);
  if (!file) { notify("Testing", `${problem.title} is not open in the IDE — open it to write your solution first.`, "info"); return; }
  if (!window.ICHRunner?.judge) { notify("Runner unavailable", "The sandboxed runner did not load, so tests were not run.", "error"); return; }
  if (state.testingBusy) return;
  state.testingBusy = id;
  if (state.view === "testing") renderSidebar();
  try {
    const outcome = await window.ICHRunner.judge(file.code, problem.cases);
    state.testing[id] = { results: outcome.results, passed: outcome.passed, total: outcome.total, path: file.path };
    state.testingExpanded.add(id);
    logOutput(`[test] ${problem.title}: ${outcome.passed}/${outcome.total} cases passed.`);
  } catch (err) {
    logOutput(`[test] ${problem.title}: judge failed — ${err?.message || err}`);
    notify("Testing failed to run", String(err?.message || err), "error");
  } finally {
    state.testingBusy = null;
    if (state.view === "testing") renderSidebar();
  }
}
async function runAllTests() {
  const list = window.ICHProblems?.list || [];
  const open = list.filter((p) => FILES.some((f) => f.problemId === p.id));
  if (!open.length) {
    setPanel("output", true);
    logOutput("[test] Run All: no problem files are open in the IDE — nothing judged. Open a problem in the IDE to write your solution.");
    notify("Testing", "No problem files are open in the IDE yet.", "info");
    return;
  }
  let passed = 0; let total = 0;
  for (const p of open) {
    await runTestingProblem(p.id);
    const r = state.testing[p.id];
    if (r) { passed += r.passed; total += r.total; }
  }
  logOutput(`[test] Testing summary: ${passed}/${total} cases passed across ${open.length} problem(s).`);
  notify("Testing complete", `${passed}/${total} cases passed across ${open.length} problem(s).`, passed === total ? "success" : "warning");
}

/* ───────────────────── run / debug engine ───────────────────── */
function logDebug(text, kind = "log") {
  state.debugLog.push({ ts: new Date().toTimeString().slice(0, 8), text: String(text), kind });
  if (state.panelTab === "debug" && state.panelOpen) renderPanel();
}
async function evaluateWatches() {
  if (!window.ICHRunner?.evalExpression || !state.watches.length) return;
  const file = fileByPath(state.activePath);
  if (!file) return;
  for (const expr of state.watches) {
    try {
      const r = await window.ICHRunner.evalExpression(file.code, expr);
      state.watchValues[expr] = { valueText: r.valueText, error: r.error ? String(r.error) : null };
    } catch (err) {
      state.watchValues[expr] = { valueText: null, error: String(err?.message || err) };
    }
  }
}
async function runFile(debug = false) {
  const file = fileByPath(state.activePath);
  if (!file) return;
  if (!window.ICHRunner?.run) { notify("Runner unavailable", "The sandboxed runner did not load, so the file was not run.", "error"); return; }
  if (state.running) return;
  state.running = true;
  if (state.view === "run") renderSidebar();
  setPanel("debug", true);
  logDebug(`${debug ? "Debugging" : "Running"} ${file.path}…`, "meta");
  try {
    const res = await window.ICHRunner.run(file.code, { evalLastExpression: true });
    for (const l of res.logs || []) {
      logDebug(l.text, l.type === "error" ? "error" : l.type === "warn" ? "warning" : "log");
      logOutput(`[${file.name}] ${l.text}`);
    }
    const m = res.error ? String(res.error).match(/line (\d+)/) : null;
    const errorLine = m ? Number(m[1]) : null;
    state.lastRun = {
      path: file.path, globals: res.globals || {},
      resultText: res.resultText ?? null, error: res.error || null,
      errorLine, durationMs: res.durationMs,
    };
    if (res.error) {
      logDebug(String(res.error), "error");
      logOutput(`[run] ${file.path}: ${res.error}`);
    }
    const bps = state.breakpoints[file.path] || new Set();
    if (debug && errorLine && bps.has(errorLine - 1)) {
      logDebug(`Paused on breakpoint line ${errorLine}`, "meta");
    } else if (debug) {
      logDebug(`Run completed in ${res.durationMs}ms — no breakpoint was hit (breakpoints are hit-tested against run errors in this demo).`, "meta");
    } else {
      logDebug(`Finished in ${res.durationMs}ms.`, "meta");
    }
    if (res.error) notify("Run failed", String(res.error), "error");
    else notify(debug ? "Debug run finished" : "Run finished", `${file.name} — ${res.durationMs}ms`, "success");
  } catch (err) {
    const msg = String(err?.message || err);
    state.lastRun = { path: file.path, globals: {}, resultText: null, error: msg, errorLine: null, durationMs: 0 };
    logDebug(msg, "error");
    notify("Run failed", msg, "error");
  } finally {
    state.running = false;
    await evaluateWatches();
    if (state.view === "run") renderSidebar();
    renderPanel(); renderStatus();
  }
}
async function startRun(config = state.debugConfig) {
  state.debugConfig = config;
  if (config === "problem") { await runProblemTests(); return; }
  await runFile(config === "debug");
}
async function debugEval(rawExpr) {
  const expr = (rawExpr || "").trim();
  if (!expr) return;
  logDebug(`> ${expr}`, "input");
  if (!window.ICHRunner?.evalExpression) { logDebug("Runner unavailable.", "error"); return; }
  const file = fileByPath(state.activePath);
  try {
    const r = await window.ICHRunner.evalExpression(file.code, expr);
    logDebug(r.error ? String(r.error) : (r.valueText ?? "undefined"), r.error ? "error" : "result");
  } catch (err) {
    logDebug(String(err?.message || err), "error");
  }
  renderPanel();
  const input = $("debug-input");
  if (input) input.focus();
}
function addWatch(expr) {
  const v = (expr || "").trim();
  if (!v) return;
  if (!state.watches.includes(v)) state.watches.push(v);
  evaluateWatches().then(() => { if (state.view === "run") renderSidebar(); });
  if (state.view === "run") renderSidebar();
}
function extensionsHtml() {
  const exts = [
    ["intellicode", "Intellicode Hub", "Live complexity, call graph and diagnostics.", "#0078d4", "IH"],
    ["prettier", "Prettier — Code formatter", "Format document on demand (Shift+Alt+F).", "#56b3b4", "Pr"],
    ["eslint", "ESLint", "Problems panel diagnostics for JavaScript.", "#4b32c3", "ES"],
    ["python", "Python", "Language support for pipeline/readings.py.", "#4b8bbe", "Py"],
    ["gitlens", "GitLens", "Blame and history in Source Control.", "#e2432a", "GL"],
  ];
  return `<div class="side-pad"><input class="side-input" id="ext-search" type="text" placeholder="Search Extensions" aria-label="Search extensions" /></div>`
    + exts.map(([id, name, desc, color, mono]) => `
      <div class="ext-row" data-ext-name="${name.toLowerCase()}">
        <div class="ext-ico" style="background:${color}">${mono}</div>
        <div><h4>${name}</h4><p>${desc}</p>
        <button type="button" class="vs-btn ${state.extensions[id] ? "secondary" : ""}" data-ext="${id}">
          ${state.extensions[id] ? "Disable" : "Enable"}</button></div>
      </div>`).join("")
    + `<p class="side-note">Toggling an extension takes effect immediately — disable Intellicode and watch Problems clear.</p>`;
}
function metricsHtml() {
  const a = analysis;
  const file = fileByPath(state.activePath);
  const scores = simulatedScores(a);
  const bar = (label, value, invert = false) => {
    const good = invert ? value < 35 : value >= 70;
    const mid = invert ? value < 60 : value >= 45;
    const color = good ? "#89d185" : mid ? "#e2c08d" : "#f48771";
    return `<div class="metric-bar"><div class="mb-head"><span>${label}</span><b>${value}</b></div>
      <div class="mb-track"><div class="mb-fill" style="width:${value}%;background:${color}"></div></div></div>`;
  };
  const rows = [
    ["File", file.name], ["Language", LANG_LABEL[a.language] || a.language],
    ["Lines of code", `${a.loc} / ${a.totalLines}`],
    ["Comment ratio", `${Math.round(a.commentRatio * 100)}%`],
    ["Functions", a.functions.length],
    ["Avg function length", a.functions.length ? `${a.avgFnLength.toFixed(1)} lines` : "—"],
    ["Complexity avg / max", `${a.avgComplexity.toFixed(1)} / ${a.maxComplexity}`],
    ["Max nesting", a.nesting], ["Imports", a.imports.length],
    ["Call-graph edges", a.edges.length], ["Problems", a.smells.length],
  ];
  return `
    <p class="side-note" style="padding-bottom:0">Health of <b>${escapeHtml(file.name)}</b>, live as you type.</p>
    <div class="metric-bars">
      ${bar("Health", scores.health)}${bar("Maintainability", scores.maintainability)}
      ${bar("Simplicity", scores.complexity)}${bar("Risk", scores.risk, true)}
    </div>
    <div class="whatif">
      <label><input type="checkbox" id="whatif-split" ${state.whatif.split ? "checked" : ""} />
        <span>What if I split long functions?</span></label>
      <label><input type="checkbox" id="whatif-nesting" ${state.whatif.nesting ? "checked" : ""} />
        <span>What if I flatten nesting?</span></label>
      ${scores.notes.length ? `<p class="side-note" style="padding:4px 0">${escapeHtml(scores.notes.join(" "))}</p>` : ""}
    </div>
    <div class="tree-section"><div class="tree-section-head">Call Graph</div>
      <div class="graph-wrap" id="graph-wrap">${graphSvg(a)}</div></div>
    <div class="tree-section"><div class="tree-section-head">Metrics</div>
      <table class="kv-table">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${escapeHtml(String(v))}</td></tr>`).join("")}</table></div>
    <div class="side-pad">
      <button type="button" class="vs-btn block" id="export-json">Export report (JSON)</button>
      <button type="button" class="vs-btn secondary block" id="export-md">Copy Markdown summary</button>
    </div>`;
}
function graphSvg(a) {
  const fnNodes = a.functions.map((f) => ({
    id: f.name, label: f.name, line: f.line,
    r: 13 + Math.min(13, f.complexity * 1.3),
    color: f.complexity > 12 ? "#f48771" : f.complexity > 7 ? "#e2c08d" : "#89d185",
  }));
  const depNodes = [...new Map(a.imports.map((i) => [i.name, i])).values()].map((i) => ({
    id: i.name, label: i.name.split("/").pop(), line: i.line, r: 10, color: "#75beff",
  }));
  const nodes = [...fnNodes, ...depNodes];
  if (!nodes.length) return `<p class="side-note">Define a function or import something and the graph appears here.</p>`;
  const W = 300; const H = 240; const cx = W / 2; const cy = H / 2;
  const ring = Math.min(cx, cy) - 44;
  nodes.forEach((n, i) => {
    const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
    n.x = nodes.length === 1 ? cx : cx + Math.cos(angle) * ring;
    n.y = nodes.length === 1 ? cy : cy + Math.sin(angle) * ring;
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = a.edges.filter((e) => byId.has(e.from) && byId.has(e.to)).map((e) => {
    const s = byId.get(e.from); const t = byId.get(e.to);
    return `<line class="edge ${e.kind === "dep" ? "dep" : ""}" x1="${s.x}" y1="${s.y}" x2="${t.x}" y2="${t.y}" />`;
  }).join("");
  const circles = nodes.map((n) => `
    <g class="node" data-jump="${n.line}" transform="translate(${n.x},${n.y})">
      <circle r="${n.r}" fill="${n.color}" fill-opacity="0.3" stroke="${n.color}"></circle>
      <text y="${n.r + 13}">${escapeHtml(n.label)}</text></g>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Call graph">${edges}${circles}</svg>`;
}
function wireSidebar(body) {
  body.querySelectorAll("[data-open]").forEach((el) =>
    el.addEventListener("click", () => openFile(el.dataset.open)));
  body.querySelectorAll("[data-folder]").forEach((el) =>
    el.addEventListener("click", () => {
      const dir = el.dataset.folder;
      state.closedFolders.has(dir) ? state.closedFolders.delete(dir) : state.closedFolders.add(dir);
      renderSidebar();
    }));
  body.querySelectorAll("[data-jump]").forEach((el) =>
    el.addEventListener("click", () => jumpToLine(Number(el.dataset.jump))));
  body.querySelectorAll("[data-section]").forEach((el) =>
    el.addEventListener("click", () => {
      if (el.dataset.section === "outline") { state.outlineOpen = !state.outlineOpen; renderSidebar(); }
      if (el.dataset.section === "timeline") notify("Timeline", state.user ? `Signed in as ${state.user.name}.` : "Sign in from the account icon to personalise the workbench.", "info");
      if (el.dataset.section === "workspace") { state.closedFolders.clear(); renderSidebar(); }
    }));
  const search = $("search-input");
  if (search) {
    search.addEventListener("input", () => {
      state.searchQuery = search.value;
      const pos = search.selectionStart;
      renderSidebar();
      const again = $("search-input");
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
  }
  body.querySelectorAll("[data-open-line]").forEach((el) =>
    el.addEventListener("click", () => {
      const [path, line] = el.dataset.openLine.split(/:(?=\d+$)/);
      openFile(path); jumpToLine(Number(line));
    }));
  body.querySelectorAll("[data-stage]").forEach((el) =>
    el.addEventListener("click", () => { state.staged.add(el.dataset.stage); renderSidebar(); }));
  body.querySelectorAll("[data-unstage]").forEach((el) =>
    el.addEventListener("click", () => { state.staged.delete(el.dataset.unstage); renderSidebar(); }));
  body.querySelectorAll("[data-discard]").forEach((el) =>
    el.addEventListener("click", () => {
      const f = fileByPath(el.dataset.discard);
      f.code = f.savedCode; f.dirty = false; state.staged.delete(f.path);
      analyseAll(); renderAll(); notify("Changes discarded", f.path, "info");
    }));
  const commit = $("commit-btn");
  if (commit) commit.addEventListener("click", doCommit);
  const commitMsg = $("commit-msg");
  if (commitMsg) commitMsg.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) doCommit();
  });
  const runA = $("run-analysis");
  if (runA) runA.addEventListener("click", () => runAnalysis(true));
  const runT = $("run-tests");
  if (runT) runT.addEventListener("click", runTests);
  const runP = $("run-problem-tests");
  if (runP) runP.addEventListener("click", runProblemTests);
  const runCfg = $("run-config");
  if (runCfg) runCfg.addEventListener("change", () => { state.debugConfig = runCfg.value; renderSidebar(); });
  const runStart = $("run-start");
  if (runStart) runStart.addEventListener("click", () => startRun(state.debugConfig));
  const watchAdd = $("watch-add");
  if (watchAdd) watchAdd.addEventListener("click", () => addWatch($("watch-input")?.value));
  const watchInput = $("watch-input");
  if (watchInput) watchInput.addEventListener("keydown", (e) => { if (e.key === "Enter") addWatch(watchInput.value); });
  body.querySelectorAll("[data-watch-remove]").forEach((el) =>
    el.addEventListener("click", () => {
      const [removed] = state.watches.splice(Number(el.dataset.watchRemove), 1);
      if (removed) delete state.watchValues[removed];
      renderSidebar();
    }));
  body.querySelectorAll("[data-bp-jump]").forEach((el) =>
    el.addEventListener("click", () => {
      const [path, line] = el.dataset.bpJump.split(/:(?=\d+$)/);
      openFile(path); jumpToLine(Number(line));
    }));
  body.querySelectorAll("[data-bp-remove]").forEach((el) =>
    el.addEventListener("click", () => {
      const [path, line] = el.dataset.bpRemove.split(/:(?=\d+$)/);
      state.breakpoints[path]?.delete(Number(line));
      renderGutter(); renderSidebar();
    }));
  body.querySelectorAll("[data-test-run]").forEach((el) =>
    el.addEventListener("click", () => runTestingProblem(el.dataset.testRun)));
  body.querySelectorAll("[data-test-open]").forEach((el) =>
    el.addEventListener("click", () => openProblemInIde(el.dataset.testOpen)));
  body.querySelectorAll("[data-test-toggle]").forEach((el) =>
    el.addEventListener("click", () => {
      const id = el.dataset.testToggle;
      state.testingExpanded.has(id) ? state.testingExpanded.delete(id) : state.testingExpanded.add(id);
      renderSidebar();
    }));
  if (state.view === "explorer") {
    body.querySelectorAll(".tree-row[data-open]").forEach((el) =>
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        const path = el.dataset.open;
        showContextMenu(e.clientX, e.clientY, [
          { label: "Open", run: () => openFile(path) },
          { label: "Open to the Side", run: () => openToSide(path) },
          "-",
          { label: "Delete File", run: () => deleteFile(path) },
        ]);
      }));
  }
  body.querySelectorAll("[data-ext]").forEach((el) =>
    el.addEventListener("click", () => toggleExtension(el.dataset.ext)));
  const extSearch = $("ext-search");
  if (extSearch) extSearch.addEventListener("input", () => {
    const q = extSearch.value.toLowerCase();
    body.querySelectorAll(".ext-row").forEach((row) => {
      row.style.display = row.dataset.extName.includes(q) ? "" : "none";
    });
  });
  const ws = $("whatif-split"), wn = $("whatif-nesting");
  if (ws) ws.addEventListener("change", () => { state.whatif.split = ws.checked; renderSidebar(); });
  if (wn) wn.addEventListener("change", () => { state.whatif.nesting = wn.checked; renderSidebar(); });
  const ej = $("export-json"), em = $("export-md");
  if (ej) ej.addEventListener("click", exportReport);
  if (em) em.addEventListener("click", copyMarkdown);
}
function doCommit() {
  const staged = FILES.filter((f) => state.staged.has(f.path));
  if (!staged.length) return;
  const msg = ($("commit-msg")?.value || "").trim() || "Update from Intellicode Hub demo";
  for (const f of staged) { f.savedCode = f.code; f.dirty = false; }
  state.staged.clear();
  logOutput(`[git] Committed ${staged.length} file(s): “${msg}”`);
  notify("Commit created", `${staged.length} file(s) — ${msg}`, "success");
  renderAll();
}
function toggleExtension(id) {
  state.extensions[id] = !state.extensions[id];
  const on = state.extensions[id];
  logOutput(`[extensions] ${id} ${on ? "enabled" : "disabled"}.`);
  if (id === "intellicode" && !on) notify("Intellicode disabled", "Diagnostics are paused. Re-enable to resume live analysis.", "warning");
  if (id === "intellicode" && on) notify("Intellicode enabled", "Live diagnostics resumed.", "success");
  renderAll();
}
function runAnalysis(announce = false) {
  analyseAll();
  const counts = problemCounts();
  setPanel("output", true);
  logOutput(`[intellicode] Analysed ${FILES.length} files — ${counts.errors} error(s), ${counts.warnings} warning(s).`);
  for (const f of FILES) {
    const a = allAnalysis[f.path];
    logOutput(`  ${f.path}: health ${a.scores.health}/100, ${a.functions.length} function(s), ${a.smells.length} problem(s)`);
  }
  if (announce) notify("Analysis complete", `${counts.total} problem(s) across ${FILES.length} files.`, counts.errors ? "warning" : "success");
  renderAll();
}
async function runProblemTests() {
  const file = fileByPath(state.activePath);
  const problem = file?.problemId && window.ICHProblems ? window.ICHProblems.byId(file.problemId) : null;
  if (!problem || state.judging) return;
  if (!window.ICHRunner?.judge) {
    notify("Runner unavailable", "The sandboxed runner did not load, so tests were not run.", "error");
    return;
  }
  state.judging = true;
  if (state.view === "run") renderSidebar();
  try {
    const outcome = await window.ICHRunner.judge(file.code, problem.cases);
    state.judge = {
      problemId: problem.id, path: file.path,
      results: outcome.results, passed: outcome.passed, total: outcome.total,
    };
    logOutput(`[problem] ${problem.title}: ${outcome.passed}/${outcome.total} cases passed.`);
    notify("Problem tests finished", `${problem.title} — ${outcome.passed}/${outcome.total} cases passed.`,
      outcome.passed === outcome.total ? "success" : "warning");
  } catch (err) {
    logOutput(`[problem] ${problem.title}: judge failed — ${err?.message || err}`);
    notify("Problem tests failed to run", String(err?.message || err), "error");
  } finally {
    state.judging = false;
    if (state.view === "run") renderSidebar();
    renderPanel();
  }
}
function runTests() {
  setPanel("output", true);
  logOutput("[test] Running workspace test suite (simulated)…");
  const counts = problemCounts();
  const suites = [
    ["graph engine", true], ["heap ordering", true], ["api routes", true],
    ["legacy orders", counts.errors === 0], ["pipeline outliers", true],
  ];
  for (const [name, pass] of suites) logOutput(`  ${pass ? "✓" : "✗"} ${name}`);
  const passed = suites.filter(([, p]) => p).length;
  logOutput(`[test] ${passed}/${suites.length} suites passed.`);
  notify("Test run finished", `${passed}/${suites.length} suites passed.`, passed === suites.length ? "success" : "warning");
}
function exportReport() {
  const blob = new Blob([JSON.stringify(reportObject(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "intellicode-analysis.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
  notify("Report exported", "intellicode-analysis.json", "success");
}
async function copyMarkdown() {
  const a = analysis; const file = fileByPath(state.activePath);
  const md = [
    `## Intellicode Hub analysis — ${file.path}`,
    `- Health **${a.scores.health}/100** · Maintainability ${a.scores.maintainability} · Risk ${a.scores.risk}`,
    `- ${a.loc} LOC · ${a.functions.length} functions · avg complexity ${a.avgComplexity.toFixed(1)} · max nesting ${a.nesting}`,
    ...a.smells.slice(0, 8).map((s) => `- L${s.line + 1} [${s.severity}] ${s.title}`),
  ].join("\n");
  try { await navigator.clipboard.writeText(md); notify("Copied", "Markdown summary is on your clipboard.", "success"); }
  catch { notify("Copy failed", "Clipboard is unavailable in this context.", "error"); }
}

/* ───────────────────────── code folding ─────────────────────────
   Folding is a DISPLAY transform only: file.code always holds the full,
   unfolded source. The editor textarea shows display text (folded regions
   collapsed to their first line + a "⋯ N lines" marker); any edit first
   auto-unfolds everything, so file.code round-trips byte-exact and saving
   while folded saves the full code. */
let foldCache = { path: null, code: null, regions: null };
function computeFoldRegions(code, language) {
  const lines = code.split("\n");
  const regions = new Map();
  if (language === "python") {
    lines.forEach((line, i) => {
      if (!line.trimEnd().endsWith(":")) return;
      const indent = line.match(/^\s*/)[0].length;
      let end = -1;
      for (let j = i + 1; j < lines.length; j += 1) {
        if (!lines[j].trim()) continue;
        if (lines[j].match(/^\s*/)[0].length <= indent) break;
        end = j;
      }
      if (end > i) regions.set(i, end);
    });
    return regions;
  }
  if (language === "markdown" || language === "json") return regions;
  lines.forEach((line, i) => {
    if (!line.includes("{")) return;
    let depth = 0; let started = false; let end = -1;
    for (let j = i; j < lines.length; j += 1) {
      for (const ch of lines[j]) {
        if (ch === "{") { depth += 1; started = true; }
        else if (ch === "}") depth -= 1;
      }
      if (started && depth <= 0) { end = j; break; }
    }
    if (end > i) regions.set(i, end);
  });
  return regions;
}
function foldRegions(f) {
  if (foldCache.path === f.path && foldCache.code === f.code) return foldCache.regions;
  const regions = computeFoldRegions(f.code, f.language);
  foldCache = { path: f.path, code: f.code, regions };
  return regions;
}
function displayInfo(f) {
  const folds = state.folds[f.path];
  if (!folds || !folds.size) return null;
  const regions = foldRegions(f);
  const lines = f.code.split("\n");
  const hidden = new Set(); const starts = new Map();
  for (const s of folds) {
    const e = regions.get(s);
    if (e == null || e <= s) continue;
    starts.set(s, e - s);
    for (let i = s + 1; i <= e; i += 1) hidden.add(i);
  }
  if (!starts.size) return null;
  const visible = [];
  lines.forEach((text, i) => {
    if (!hidden.has(i)) visible.push({ orig: i, text: starts.has(i) ? `${text} ⋯ ${starts.get(i)} lines` : text });
  });
  return { visible, starts, hidden, text: visible.map((v) => v.text).join("\n") };
}
function toggleFold(line) {
  const f = fileByPath(state.activePath);
  if (!f) return;
  const set = state.folds[f.path] || (state.folds[f.path] = new Set());
  set.has(line) ? set.delete(line) : set.add(line);
  state.multi = [];
  renderEditor();
}
function unfoldAllFolds(path) {
  if (state.folds[path]) state.folds[path].clear();
  if (path === state.activePath) renderEditor();
}
/* Map a character offset in the folded display text back to the real code,
   so an edit that starts while folded lands at the right place after the
   auto-unfold. */
function displayOffsetToReal(f, di, dispOffset) {
  const dispLines = di.text.split("\n");
  const realLines = f.code.split("\n");
  let acc = 0;
  for (let d = 0; d < dispLines.length; d += 1) {
    const orig = di.visible[d].orig;
    const realStart = realLines.slice(0, orig).reduce((s, l) => s + l.length + 1, 0);
    if (dispOffset <= acc + dispLines[d].length) {
      return realStart + Math.min(dispOffset - acc, realLines[orig].length);
    }
    acc += dispLines[d].length + 1;
  }
  return f.code.length;
}
function unfoldForEdit() {
  const f = fileByPath(state.activePath);
  if (!f) return false;
  const di = displayInfo(f);
  if (!di) return false;
  const ed = $("editor");
  const realStart = displayOffsetToReal(f, di, ed.selectionStart || 0);
  const realEnd = displayOffsetToReal(f, di, ed.selectionEnd || 0);
  state.folds[f.path].clear();
  ed.value = f.code;
  paintHighlight(); renderGutter();
  try { ed.setSelectionRange(realStart, Math.max(realStart, realEnd)); } catch { /* jsdom */ }
  return true;
}
function toggleBreakpoint(line) {
  const f = fileByPath(state.activePath);
  if (!f) return;
  const set = state.breakpoints[f.path] || (state.breakpoints[f.path] = new Set());
  set.has(line) ? set.delete(line) : set.add(line);
  renderGutter();
  if (state.view === "run") renderSidebar();
}

/* ───────────────────────── multi-cursor ───────────────────────── */
function allSelections() {
  const ed = $("editor");
  const main = { start: ed.selectionStart || 0, end: ed.selectionEnd || 0 };
  const all = [main, ...state.multi].filter((s) => s.end >= s.start);
  all.sort((a, b) => a.start - b.start || a.end - b.end);
  return all;
}
function highlightMulti(code, language) {
  const sels = allSelections();
  if (!sels.length) return highlight(code, language);
  let out = ""; let last = 0;
  const push = (chunk, selected) => {
    if (!chunk) return;
    let h = highlight(chunk, language);
    if (h.endsWith("\n")) h = h.slice(0, -1);
    out += selected ? `<span class="multi-sel">${h}</span>` : h;
  };
  for (const s of sels) {
    if (s.start < last) continue;
    push(code.slice(last, s.start), false);
    push(code.slice(s.start, s.end), true);
    last = s.end;
  }
  push(code.slice(last), false);
  return out + "\n";
}
function paintHighlight() {
  const f = fileByPath(state.activePath);
  if (!f) return;
  const di = displayInfo(f);
  const el = $("highlight-code");
  if (!el) return;
  el.innerHTML = (!di && state.multi.length)
    ? highlightMulti(f.code, f.language)
    : highlight(di ? di.text : f.code, f.language);
}
function collapseMulti() {
  if (!state.multi.length) return;
  state.multi = [];
  paintHighlight();
}
function addNextOccurrence() {
  const ed = $("editor");
  const f = fileByPath(state.activePath);
  if (!f) return;
  if (displayInfo(f)) unfoldForEdit();
  let ss = ed.selectionStart || 0; let se = ed.selectionEnd || 0;
  const text = ed.value;
  if (ss === se) {
    let a = ss; let b = se;
    while (a > 0 && /[\w$]/.test(text[a - 1])) a -= 1;
    while (b < text.length && /[\w$]/.test(text[b])) b += 1;
    if (a === b) return;
    try { ed.setSelectionRange(a, b); } catch { /* jsdom */ }
    ss = a; se = b;
  }
  const word = text.slice(ss, se);
  if (!word) return;
  const existing = allSelections();
  if (existing.length >= 50) { notify("Multi-cursor", "Capped at 50 selections.", "info"); return; }
  const occ = [];
  let i = text.indexOf(word);
  while (i >= 0) { occ.push({ start: i, end: i + word.length }); i = text.indexOf(word, i + Math.max(1, word.length)); }
  const isSel = (o) => existing.some((s) => s.start === o.start && s.end === o.end);
  const next = occ.find((o) => o.start > ss && !isSel(o)) || occ.find((o) => !isSel(o));
  if (!next) { notify("Multi-cursor", `No more occurrences of “${word}”.`, "info"); return; }
  state.multi = existing.filter((s) => !(s.start === next.start && s.end === next.end));
  try { ed.setSelectionRange(next.start, next.end); } catch { /* jsdom */ }
  paintHighlight(); renderStatus();
}
/* Apply one keystroke to every selection at once. Returns true when handled. */
function multiEditKey(e) {
  if (!state.multi.length) return false;
  let insert = null; let mode = "insert";
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) insert = e.key;
  else if (e.key === "Enter") insert = "\n";
  else if (e.key === "Tab") insert = " ".repeat(state.prefs.tabSize);
  else if (e.key === "Backspace") mode = "back";
  else if (e.key === "Delete") mode = "fwd";
  else return false;
  e.preventDefault();
  const ed = $("editor");
  const sels = allSelections().sort((a, b) => b.start - a.start);
  let text = ed.value;
  const placed = [];
  for (const s of sels) {
    let from = s.start; let to = s.end; let ins = insert;
    if (mode === "back") { if (from === to) from = Math.max(0, from - 1); ins = ""; }
    if (mode === "fwd") { if (from === to) to = Math.min(text.length, to + 1); ins = ""; }
    text = text.slice(0, from) + ins + text.slice(to);
    placed.push({ start: from + ins.length, end: from + ins.length });
  }
  placed.sort((a, b) => a.start - b.start);
  ed.value = text;
  const main = placed[placed.length - 1];
  state.multi = placed.slice(0, -1);
  try { ed.setSelectionRange(main.start, main.end); } catch { /* jsdom */ }
  ed.dispatchEvent(new Event("input"));
  paintHighlight();
  return true;
}

/* ───────────────────────── context menus ───────────────────────── */
let ctxEl = null;
function ctxOutside(e) { if (ctxEl && !ctxEl.contains(e.target)) closeContextMenu(); }
function closeContextMenu() {
  if (ctxEl) { ctxEl.remove(); ctxEl = null; }
  document.removeEventListener("mousedown", ctxOutside, true);
}
function showContextMenu(x, y, items) {
  closeContextMenu(); closeMenu();
  ctxEl = document.createElement("div");
  ctxEl.className = "ctx-menu";
  ctxEl.setAttribute("role", "menu");
  ctxEl.innerHTML = items.map((item, i) => item === "-"
    ? '<div class="menu-sep"></div>'
    : `<button type="button" role="menuitem" data-ctx="${i}" ${item.disabled ? "disabled" : ""}><span>${escapeHtml(item.label)}</span>${item.key ? `<span class="menu-key">${escapeHtml(item.key)}</span>` : ""}</button>`).join("");
  document.body.appendChild(ctxEl);
  const w = ctxEl.offsetWidth || 240; const h = ctxEl.offsetHeight || 200;
  ctxEl.style.left = `${Math.max(4, Math.min(x, window.innerWidth - w - 8))}px`;
  ctxEl.style.top = `${Math.max(4, Math.min(y, window.innerHeight - h - 8))}px`;
  ctxEl.querySelectorAll("[data-ctx]").forEach((el) =>
    el.addEventListener("click", () => {
      const item = items[Number(el.dataset.ctx)];
      closeContextMenu();
      if (item && item.run) item.run();
    }));
  ctxEl.addEventListener("keydown", (e) => {
    const btns = [...ctxEl.querySelectorAll("[data-ctx]:not([disabled])")];
    const idx = btns.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); (btns[idx + 1] || btns[0])?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); (btns[idx - 1] || btns[btns.length - 1])?.focus(); }
    if (e.key === "Escape") { e.stopPropagation(); closeContextMenu(); }
  });
  document.addEventListener("mousedown", ctxOutside, true);
  const first = ctxEl.querySelector("[data-ctx]:not([disabled])");
  if (first) first.focus();
}
async function clipWrite(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try { return !!document.execCommand("copy"); } catch { return false; }
}
function editorCut() {
  const ed = $("editor");
  if (displayInfo(fileByPath(state.activePath))) unfoldForEdit();
  const s = ed.selectionStart || 0; const e2 = ed.selectionEnd || 0;
  const text = ed.value.slice(s, e2);
  if (text) clipWrite(text);
  if (s !== e2) { try { ed.setRangeText("", s, e2, "end"); } catch { ed.value = ed.value.slice(0, s) + ed.value.slice(e2); } ed.dispatchEvent(new Event("input")); }
}
function editorCopy() {
  const ed = $("editor");
  const text = ed.value.slice(ed.selectionStart || 0, ed.selectionEnd || 0);
  if (!text) { notify("Copy", "Nothing is selected.", "info"); return; }
  clipWrite(text).then((ok) => { if (!ok) notify("Copy failed", "Clipboard is unavailable in this context.", "error"); });
}
async function editorPaste() {
  const ed = $("editor");
  if (displayInfo(fileByPath(state.activePath))) unfoldForEdit();
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      try { ed.setRangeText(text, ed.selectionStart, ed.selectionEnd, "end"); }
      catch { ed.value += text; }
      ed.dispatchEvent(new Event("input"));
      ed.focus();
    }
  } catch { notify("Paste unavailable", "Clipboard read is blocked here — Ctrl+V still works.", "warning"); }
}
function editorContextItems() {
  return [
    { label: "Cut", key: "Ctrl+X", run: editorCut },
    { label: "Copy", key: "Ctrl+C", run: editorCopy },
    { label: "Paste", key: "Ctrl+V", run: editorPaste },
    "-",
    { label: "Format Document", key: "Shift+Alt+F", run: formatDocument },
    { label: "Run Current File", key: "F5", run: () => startRun("run") },
    "-",
    { label: "Find in File", key: "Ctrl+F", run: () => openFind() },
    { label: "Open Command Palette", key: "Ctrl+K", run: () => openPalette() },
  ];
}

/* ───────────────────────── file operations ───────────────────────── */
function deleteFile(path) {
  const idx = FILES.findIndex((f) => f.path === path);
  if (idx < 0) return;
  FILES.splice(idx, 1);
  delete allAnalysis[path];
  state.openTabs = state.openTabs.filter((p) => p !== path);
  state.staged.delete(path);
  delete state.breakpoints[path];
  delete state.folds[path];
  state.recent = state.recent.filter((p) => p !== path);
  if (state.splitPath === path) { state.splitPath = null; state.splitOpen = false; }
  if (!state.openTabs.length) state.openTabs = [FILES[0].path];
  if (state.activePath === path) state.activePath = state.openTabs[state.openTabs.length - 1];
  analyseAll();
  logOutput(`[files] Deleted ${path}`);
  notify("File deleted", path, "info");
  renderAll();
}
function closeOthers(path) {
  state.openTabs = [path];
  state.specialTab = null;
  state.activePath = path;
  analysis = allAnalysis[path];
  renderAll();
}
function closeAllTabs() {
  state.openTabs = ["README.md"];
  state.specialTab = null;
  state.activePath = "README.md";
  analysis = allAnalysis[state.activePath];
  renderAll();
}
function closeSavedTabs() {
  const keep = state.openTabs.filter((p) => fileByPath(p)?.dirty);
  if (!keep.includes(state.activePath)) keep.push(state.activePath);
  state.openTabs = keep.length ? keep : ["README.md"];
  if (!state.openTabs.includes(state.activePath)) state.activePath = state.openTabs[state.openTabs.length - 1];
  analysis = allAnalysis[state.activePath];
  renderAll();
}
function openToSide(path) {
  if (!fileByPath(path)) return;
  if (!state.openTabs.includes(path)) state.openTabs.push(path);
  state.splitPath = path;
  state.splitOpen = true;
  renderAll();
}

/* ───────────────────────── tabs / breadcrumbs / editor ───────────────────────── */
const SPECIAL_TABS = {
  welcome: { label: "Welcome", ico: "sparkle" },
  settings: { label: "Settings", ico: "gear" },
  profile: { label: "Profile", ico: "account" },
  "auth-signin": { label: "Sign in", ico: "account" },
  "auth-signup": { label: "Sign up", ico: "account" },
  "auth-forgot": { label: "Reset password", ico: "account" },
};
function renderTabs() {
  const tabs = state.openTabs.map((path) => {
    const f = fileByPath(path);
    const active = path === state.activePath && !state.specialTab;
    return `<button type="button" role="tab" class="tab ${active ? "active" : ""}" data-tab="${path}" title="${path}">
      ${fileIcon(f)}<span>${escapeHtml(f.name)}</span>
      <span class="tab-close ${f.dirty ? "has-dirty" : ""}" data-close-tab="${path}" title="${f.dirty ? "Unsaved changes — click to close" : "Close"}">
        ${f.dirty ? '<span class="dirty-dot"></span>' : "×"}</span></button>`;
  });
  if (state.specialTab) {
    const s = SPECIAL_TABS[state.specialTab];
    tabs.push(`<button type="button" role="tab" class="tab active" data-tab="__special">
      ${icon(s.ico)}<span>${s.label}</span>
      <span class="tab-close" data-close-special="1" title="Close">×</span></button>`);
  }
  $("tabs").innerHTML = tabs.join("");
  $("tabs").querySelectorAll("[data-tab]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-tab]") || e.target.closest("[data-close-special]")) return;
      if (el.dataset.tab === "__special") return;
      openFile(el.dataset.tab);
    });
  });
  $("tabs").querySelectorAll("[data-close-tab]").forEach((el) =>
    el.addEventListener("click", (e) => { e.stopPropagation(); closeTab(el.dataset.closeTab); }));
  $("tabs").querySelectorAll("[data-tab]").forEach((el) => {
    if (el.dataset.tab === "__special") return;
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const path = el.dataset.tab;
      showContextMenu(e.clientX, e.clientY, [
        { label: "Close", key: "Ctrl+W", run: () => closeTab(path) },
        { label: "Close Others", run: () => closeOthers(path) },
        { label: "Close All", run: closeAllTabs },
        { label: "Close Saved", run: closeSavedTabs },
      ]);
    });
  });
  const cs = $("tabs").querySelector("[data-close-special]");
  if (cs) cs.addEventListener("click", closeSpecial);
}
function openFile(path) {
  if (!state.openTabs.includes(path)) state.openTabs.push(path);
  state.activePath = path;
  state.specialTab = null;
  state.multi = [];
  state.recent = [path, ...state.recent.filter((p) => p !== path)].slice(0, 8);
  analysis = allAnalysis[path] || analyse(fileByPath(path).code, fileByPath(path).language);
  renderAll();
}
function closeTab(path) {
  const f = fileByPath(path);
  if (f.dirty) notify("Unsaved changes", `${f.name} has unsaved changes — kept in the workspace, marked dirty in Explorer.`, "warning",
    { label: "Save now", run: () => saveFile(path) });
  state.openTabs = state.openTabs.filter((p) => p !== path);
  if (!state.openTabs.length) state.openTabs = ["README.md"];
  if (state.activePath === path) state.activePath = state.openTabs[state.openTabs.length - 1];
  analysis = allAnalysis[state.activePath];
  renderAll();
}
function openSpecial(kind) {
  // Settings is a full page now (#/settings), not an in-editor tab — every
  // entry point (gear menu, Ctrl+, palette, menus, terminal) routes there.
  if (kind === "settings") { navigate("#/settings"); return; }
  state.specialTab = kind;
  renderAll();
}
function closeSpecial() {
  state.specialTab = null;
  renderAll();
}
function saveFile(path = state.activePath) {
  const f = fileByPath(path);
  f.savedCode = f.code; f.dirty = false;
  logOutput(`[files] Saved ${f.path}`);
  notify("Saved", f.path, "success");
  renderAll();
}
function renderBreadcrumbs() {
  const bc = $("breadcrumbs");
  if (state.specialTab) {
    bc.innerHTML = `<button type="button" data-crumb="root">intellicode-hub</button><span class="sep">›</span>
      <span>${SPECIAL_TABS[state.specialTab].label}</span>`;
  } else {
    const f = fileByPath(state.activePath);
    const parts = f.path.split("/");
    const fn = currentFunction();
    bc.innerHTML = parts.map((part, i) =>
      `${i ? '<span class="sep">›</span>' : ""}<button type="button" data-crumb="${i}">${escapeHtml(part)}</button>`).join("")
      + (fn ? `<span class="sep">›</span><button type="button" data-crumb-fn="${fn.line}">${escapeHtml(fn.name)}</button>` : "");
  }
  bc.querySelectorAll("[data-crumb]").forEach((el) =>
    el.addEventListener("click", () => { setView("explorer"); if (!state.sidebarOpen) setView("explorer"); }));
  bc.querySelectorAll("[data-crumb-fn]").forEach((el) =>
    el.addEventListener("click", () => jumpToLine(Number(el.dataset.crumbFn))));
}
function cursorLineCol() {
  const ed = $("editor");
  const upTo = ed.value.slice(0, ed.selectionStart || 0);
  return { line: upTo.split("\n").length, col: upTo.length - upTo.lastIndexOf("\n") };
}
function currentFunction() {
  if (!analysis) return null;
  const { line } = cursorLineCol();
  return analysis.functions.find((fn) => line - 1 >= fn.line && line - 1 <= fn.endLine) || null;
}

function renderEditor() {
  const pane = $("editor-pane");
  const split = $("split-pane");
  // Special pages replace the editor surface.
  let special = document.querySelector(".special-surface");
  if (state.specialTab) {
    pane.style.display = "none";
    if (split) split.hidden = true;
    if (!special) {
      special = document.createElement("div");
      special.className = "special-surface";
      special.style.cssText = "flex:1;display:flex;min-height:0;";
      $("editor-split").appendChild(special);
    }
    special.style.display = "flex";
    special.innerHTML = specialHtml(state.specialTab);
    wireSpecial(special);
    return;
  }
  pane.style.display = "";
  if (special) special.style.display = "none";

  const f = fileByPath(state.activePath);
  const ed = $("editor");
  const di = displayInfo(f);
  const expected = di ? di.text : f.code;
  if (ed.value !== expected) {
    ed.value = expected;
    if (document.activeElement !== ed) { try { ed.setSelectionRange(0, 0); } catch { /* ignore */ } }
    ed.scrollTop = 0; ed.scrollLeft = 0;
  }
  paintHighlight();
  renderGutter();
  renderSplit();
  syncScroll(); drawMinimap();
}
/* The split pane is a real second editor bound to state.splitPath. Edits
   there write to the same FILES store as the main editor. */
function renderSplit() {
  const pane = $("split-pane");
  if (!pane) return;
  pane.hidden = !state.splitOpen || !!state.specialTab;
  if (!state.splitOpen) return;
  const sf = fileByPath(state.splitPath || state.activePath);
  if (!sf) return;
  const title = $("split-title");
  if (title) title.textContent = `${sf.path} (split)`;
  const sed = $("split-editor");
  if (sed) {
    if (document.activeElement !== sed && sed.value !== sf.code) sed.value = sf.code;
    sed.wrap = state.prefs.wordWrap ? "soft" : "off";
  }
  const sc = $("split-code");
  if (sc) sc.innerHTML = highlight(sf.code, sf.language);
}
function renderGutter() {
  const a = analysis;
  const f = fileByPath(state.activePath);
  const byLine = new Map();
  if (state.extensions.intellicode) {
    for (const s of a.smells) {
      const prev = byLine.get(s.line);
      if (!prev || s.severity === "high") byLine.set(s.line, s);
    }
  }
  const di = displayInfo(f);
  const regions = foldRegions(f);
  const folds = state.folds[f.path] || new Set();
  const bps = state.breakpoints[f.path] || new Set();
  const dispLine = cursorLineCol().line; // 1-based, in display coordinates
  const curOrig = di ? (di.visible[dispLine - 1]?.orig ?? -1) : dispLine - 1;
  const rows = di ? di.visible : a.lines.map((_, i) => ({ orig: i }));
  $("gutter").innerHTML = rows.map(({ orig: i }) => {
    const s = byLine.get(i);
    const diag = s ? `<button type="button" class="diag ${s.severity === "high" ? "error" : "warning"}"
      data-diag="${i}" title="${escapeHtml(s.title)} (line ${i + 1})"></button>` : "";
    const foldBtn = regions.has(i)
      ? `<button type="button" class="fold-btn" data-fold="${i}" title="${folds.has(i) ? "Expand" : "Fold"} region (lines ${i + 1}–${regions.get(i) + 1})">${folds.has(i) ? "▸" : "▾"}</button>`
      : '<span class="fold-ph"></span>';
    return `<div class="gline ${i === curOrig ? "current" : ""}" data-gline="${i}" title="Line ${i + 1} — click to toggle a breakpoint">
      <span class="bp-dot ${bps.has(i) ? "on" : ""}"></span>${foldBtn}${diag}<span class="lnum">${i + 1}</span></div>`;
  }).join("");
  $("gutter").querySelectorAll("[data-diag]").forEach((el) =>
    el.addEventListener("click", (e) => { e.stopPropagation(); setPanel("problems", true); jumpToLine(Number(el.dataset.diag)); }));
  $("gutter").querySelectorAll("[data-fold]").forEach((el) =>
    el.addEventListener("click", (e) => { e.stopPropagation(); toggleFold(Number(el.dataset.fold)); }));
  $("gutter").querySelectorAll("[data-gline]").forEach((el) =>
    el.addEventListener("click", () => toggleBreakpoint(Number(el.dataset.gline))));
  $("gutter").scrollTop = $("editor").scrollTop;
}
function syncScroll() {
  const ed = $("editor");
  if (!ed) return;
  const pre = document.querySelector(".highlight");
  if (pre) { pre.scrollTop = ed.scrollTop; pre.scrollLeft = ed.scrollLeft; }
  const gutter = $("gutter");
  if (gutter) gutter.scrollTop = ed.scrollTop;
  drawMinimap();
}
function jumpToLine(line) {
  if (state.specialTab) state.specialTab = null;
  // If the target line is hidden inside a fold, unfold that region first.
  const f = fileByPath(state.activePath);
  const folds = f && state.folds[f.path];
  if (folds && folds.size) {
    const regions = foldRegions(f);
    for (const s of [...folds]) {
      const e = regions.get(s);
      if (e != null && line > s && line <= e) folds.delete(s);
    }
  }
  renderAll();
  const ed = $("editor");
  const lines = ed.value.split("\n");
  const pos = lines.slice(0, line).reduce((s, l) => s + l.length + 1, 0);
  ed.focus();
  try { ed.setSelectionRange(pos, pos + (lines[line]?.length || 0)); } catch { /* jsdom */ }
  const lineHeight = state.prefs.fontSize * 1.55;
  ed.scrollTop = Math.max(0, line * lineHeight - 140);
  syncScroll(); renderStatus(); renderBreadcrumbs(); renderGutter();
}
function drawMinimap() {
  const canvas = $("minimap");
  if (!canvas || canvas.hidden || !analysis) return;
  let ctx = null;
  try { ctx = canvas.getContext && canvas.getContext("2d"); } catch { ctx = null; }
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.clientHeight || 600;
  if (canvas.height !== height) canvas.height = height;
  const dark = state.prefs.theme === "dark";
  ctx.fillStyle = dark ? "#1e1e1e" : "#ffffff";
  ctx.fillRect(0, 0, width, height);
  const lines = analysis.lines;
  const lineH = Math.max(2, Math.min(5, height / Math.max(lines.length, 1)));
  const diagLines = new Map(analysis.smells.map((s) => [s.line, s.severity]));
  lines.forEach((line, i) => {
    const y = i * lineH;
    if (y > height) return;
    const trimmed = line.trimStart();
    if (!trimmed) return;
    const indent = Math.min(28, (line.length - trimmed.length) * 2);
    const w = Math.min(width - indent - 6, trimmed.length * 1.15);
    ctx.fillStyle = diagLines.has(i)
      ? (diagLines.get(i) === "high" ? "rgba(244,135,113,.9)" : "rgba(204,167,0,.85)")
      : /^\s*(\/\/|#)/.test(line) ? (dark ? "rgba(106,153,85,.75)" : "rgba(0,128,0,.6)")
      : dark ? "rgba(212,212,212,.55)" : "rgba(0,0,0,.45)";
    ctx.fillRect(4 + indent, y, Math.max(3, w), Math.max(1.4, lineH - 1.4));
  });
  const ed = $("editor");
  const total = Math.max(1, lines.length * state.prefs.fontSize * 1.55);
  const viewH = Math.max(24, (ed.clientHeight / total) * lines.length * lineH);
  const viewY = (ed.scrollTop / total) * lines.length * lineH;
  ctx.fillStyle = dark ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.08)";
  ctx.fillRect(0, viewY, width, viewH);
  ctx.strokeStyle = dark ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.2)";
  ctx.strokeRect(0.5, viewY + 0.5, width - 1, viewH - 1);
}

/* ───────────────────────── panel ───────────────────────── */
const PANEL_TABS = [
  ["problems", "Problems"], ["output", "Output"], ["terminal", "Terminal"], ["debug", "Debug Console"],
];
function setPanel(tab, open = true) {
  state.panelTab = tab;
  state.panelOpen = open;
  state.prefs.panelOpen = open;
  savePrefs();
  renderPanel(); renderStatus();
}
function renderPanel() {
  const panel = $("panel");
  panel.hidden = !state.panelOpen;
  panel.classList.toggle("maximized", state.panelMax);
  $("sash-panel").style.display = state.panelOpen ? "" : "none";
  const counts = problemCounts();
  $("panel-tabs").innerHTML = PANEL_TABS.map(([id, label]) => `
    <button type="button" role="tab" class="panel-tab ${state.panelTab === id ? "active" : ""}" data-panel-tab="${id}">
      ${label}${id === "problems" && counts.total ? `<span class="count">${counts.total}</span>` : ""}</button>`).join("");
  $("panel-tabs").querySelectorAll("[data-panel-tab]").forEach((el) =>
    el.addEventListener("click", () => setPanel(el.dataset.panelTab, true)));
  const body = $("panel-body");
  if (state.panelTab === "problems") body.innerHTML = problemsHtml();
  else if (state.panelTab === "output") {
    body.innerHTML = `<div class="output-log">${state.output.map((o) =>
      `<div><span class="ts">[${o.ts}]</span> ${escapeHtml(o.message)}</div>`).join("") || "No output yet. Run Analysis from the Run view."}</div>`;
  } else if (state.panelTab === "terminal") {
    body.innerHTML = `<div class="term-bar">${state.terminals.map((t, i) => `
      <span class="term-tab ${i === state.activeTerminal ? "active" : ""}">
        <button type="button" data-term-tab="${i}">Terminal ${t.id}</button>
        ${state.terminals.length > 1 ? `<button type="button" data-term-close="${i}" title="Close terminal instance">×</button>` : ""}
      </span>`).join("")}
      <button type="button" class="term-new" data-term-new="1" title="New Terminal">+</button></div>
      <div class="terminal-body">${termLines().map((l) => `<div>${l}</div>`).join("")}</div>
      <div class="terminal-input-row"><span class="prompt">bekalu@intellicode:~/intellicode-hub$</span>
      <input id="terminal-input" type="text" autocomplete="off" aria-label="Terminal input" placeholder="type 'help'" /></div>`;
    const input = $("terminal-input");
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { runTerminal(input.value); }
    });
    body.querySelectorAll("[data-term-tab]").forEach((el) =>
      el.addEventListener("click", () => switchTerminal(Number(el.dataset.termTab))));
    body.querySelectorAll("[data-term-close]").forEach((el) =>
      el.addEventListener("click", () => closeTerminal(Number(el.dataset.termClose))));
    const termNew = body.querySelector("[data-term-new]");
    if (termNew) termNew.addEventListener("click", () => newTerminal());
  } else {
    body.innerHTML = `<div class="output-log debug-log">${state.debugLog.length ? state.debugLog.map((o) =>
      `<div class="dl-${o.kind}"><span class="ts">[${o.ts}]</span> ${escapeHtml(o.text)}</div>`).join("")
      : "Debug Console is idle. Run or debug a file from the Run and Debug view, or evaluate an expression below."}</div>
      <div class="debug-input-row"><span class="debug-prompt">&gt;</span>
      <input id="debug-input" type="text" autocomplete="off" aria-label="Debug Console expression" placeholder="Evaluate an expression against the active file…" /></div>`;
    const dInput = $("debug-input");
    if (dInput) dInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") debugEval(dInput.value);
    });
  }
  body.querySelectorAll("[data-problem]").forEach((el) =>
    el.addEventListener("click", () => {
      const [path, line] = el.dataset.problem.split(/:(?=\d+$)/);
      openFile(path); jumpToLine(Number(line));
    }));
  body.scrollTop = body.scrollHeight;
}
function problemsHtml() {
  if (!state.extensions.intellicode) {
    return `<p class="panel-empty">Intellicode extension is disabled — diagnostics paused.
      <button type="button" class="vs-btn secondary" id="reenable">Re-enable</button></p>`;
  }
  const problems = allProblems();
  if (!problems.length) return `<p class="panel-empty">No problems have been detected in the workspace.</p>`;
  const html = problems.map((p) => `
    <button type="button" class="problem-row" data-problem="${p.path}:${p.line}" title="${escapeHtml(p.detail)}">
      <span class="p-ico ${p.severity === "high" ? "error" : "warning"}">${icon(p.severity === "high" ? "error" : "warning")}</span>
      <span>${escapeHtml(p.title)} <span class="p-src">intellicode(${p.code})</span></span>
      <span class="p-loc">${escapeHtml(fileByPath(p.path).name)} [Ln ${p.line + 1}, Col 1]</span>
    </button>`).join("");
  setTimeout(() => {
    const btn = $("reenable");
    if (btn) btn.addEventListener("click", () => toggleExtension("intellicode"));
  }, 0);
  return html;
}
/* ───────────────────────── terminal instances ───────────────────────── */
function activeTerm() { return state.terminals[state.activeTerminal] || state.terminals[0]; }
function termLines() { return activeTerm().lines; }
function newTerminal() {
  state.terminals.push({ id: ++state.termSeq, lines: [] });
  state.activeTerminal = state.terminals.length - 1;
  if (state.panelTab === "terminal") renderPanel();
  const input = $("terminal-input");
  if (input) input.focus();
  return activeTerm();
}
function switchTerminal(idx) {
  if (idx < 0 || idx >= state.terminals.length) return;
  state.activeTerminal = idx;
  renderPanel();
  const input = $("terminal-input");
  if (input) input.focus();
}
function closeTerminal(idx) {
  if (state.terminals.length <= 1) return; // never close the last instance
  state.terminals.splice(idx, 1);
  state.activeTerminal = Math.max(0, Math.min(state.activeTerminal, state.terminals.length - 1));
  renderPanel();
}
function runTerminal(raw) {
  const cmd = raw.trim();
  termLines().push(`<span class="prompt">bekalu@intellicode:~/intellicode-hub$</span> ${escapeHtml(cmd)}`);
  const [name, ...args] = cmd.split(/\s+/);
  const out = (s) => termLines().push(escapeHtml(s));
  const file = fileByPath(state.activePath);
  switch ((name || "").toLowerCase()) {
    case "": break;
    case "help":
      out("Commands: analyze · health · problems · files · open <file> · theme dark|light ·");
      out("          graph · export · whoami · signin · settings · clear · echo <text>");
      break;
    case "analyze": runAnalysis(false); out(`Analysed ${FILES.length} files. See Output.`); break;
    case "health": out(`${file.name}: health ${analysis.scores.health}/100, maintainability ${analysis.scores.maintainability}, risk ${analysis.scores.risk}`); break;
    case "problems": {
      const c = problemCounts();
      out(`${c.errors} error(s), ${c.warnings} warning(s) across the workspace.`);
      setPanel("problems", true);
      break;
    }
    case "files": case "ls": FILES.forEach((f) => out(`  ${f.path}${f.dirty ? "  (modified)" : ""}`)); break;
    case "open": {
      const target = FILES.find((f) => f.path === args[0] || f.name === args[0]);
      if (target) { openFile(target.path); out(`Opened ${target.path}`); }
      else out(`open: no such file: ${args[0] || ""} — try 'files'`);
      break;
    }
    case "theme":
      if (args[0] === "dark" || args[0] === "light") { setTheme(args[0]); out(`Theme: ${args[0] === "dark" ? "Dark+" : "Light+"}`); }
      else out("usage: theme dark|light");
      break;
    case "graph": setView("metrics"); if (!state.sidebarOpen) setView("metrics"); out("Call graph is in the Intellicode sidebar."); break;
    case "export": exportReport(); out("Report exported as JSON."); break;
    case "whoami": out(state.user ? `${state.user.name} <${state.user.email}>` : "Not signed in. Run 'signin'."); break;
    case "signin": openSpecial(state.user ? "profile" : "auth-signin"); out(state.user ? "Already signed in — opened Profile." : "Opened Sign in."); break;
    case "settings": openSpecial("settings"); out("Opened Settings."); break;
    case "clear": activeTerm().lines = []; break;
    case "echo": out(args.join(" ")); break;
    case "npm": out("npm is simulated here — try 'analyze' or Run and Debug → Run Test Suite."); break;
    default: out(`command not found: ${name} — type 'help'`);
  }
  renderPanel();
  const input = $("terminal-input");
  if (input) input.focus();
}

/* ───────────────────────── status bar ───────────────────────── */
function renderStatus() {
  const counts = problemCounts();
  const dirty = FILES.filter((f) => f.dirty).length;
  const { line, col } = cursorLineCol();
  const f = fileByPath(state.activePath);
  $("statusbar").innerHTML = `
    <button type="button" data-status="branch" title="Source Control">${icon("branch")} main${dirty ? "*" : ""}</button>
    <button type="button" data-status="sync" title="Synchronize Changes">${icon("sync")}${dirty ? ` ${dirty}↓` : ""}</button>
    <button type="button" data-status="problems" title="Problems">
      ${icon("error")} ${counts.errors} ${icon("warning")} ${counts.warnings}</button>
    <button type="button" data-status="health" title="Intellicode health — open Metrics">
      ${icon("graph")} Health ${analysis ? analysis.scores.health : "—"}</button>
    <span class="spacer"></span>
    <button type="button" data-status="cursor" title="Go to Line/Column">Ln ${line}, Col ${col}</button>
    <button type="button" data-status="indent" title="Select Indentation">Spaces: ${state.prefs.tabSize}</button>
    <button type="button" data-status="encoding" title="Select Encoding">UTF-8</button>
    <button type="button" data-status="eol" title="Select End of Line Sequence">LF</button>
    <button type="button" data-status="language" title="Select Language Mode">${LANG_LABEL[f.language] || f.language}</button>
    <button type="button" data-status="backend" title="Backend connection">
      ${state.apiBase ? "● backend live" : "○ local engine"}</button>
    <button type="button" data-status="bell" title="Notifications">${icon("bell")}${state.notifications.length ? ` ${state.notifications.length}` : ""}</button>`;
  $("statusbar").querySelectorAll("[data-status]").forEach((el) =>
    el.addEventListener("click", () => statusAction(el.dataset.status)));
  const stats = $("hero-stats");
  if (stats && analysis) {
    stats.innerHTML = [
      `<span><b>${FILES.length}</b> files in workspace</span>`,
      `<span><b>${counts.total}</b> live diagnostics</span>`,
      `<span>health <b>${analysis.scores.health}/100</b> in ${escapeHtml(f.name)}</span>`,
      `<span><b>${state.user ? escapeHtml(state.user.name.split(" ")[0]) : "Guest"}</b> session</span>`,
    ].join("");
  }
}
function statusAction(action) {
  if (action === "branch" || action === "sync") { setView("scm"); if (!state.sidebarOpen) setView("scm"); }
  if (action === "problems") setPanel("problems", true);
  if (action === "health") { setView("metrics"); if (!state.sidebarOpen) setView("metrics"); }
  if (action === "cursor") openPalette("goto-line");
  if (action === "indent") {
    state.prefs.tabSize = state.prefs.tabSize === 2 ? 4 : 2;
    applyPrefs(); renderStatus();
    notify("Indentation", `Tab size is now ${state.prefs.tabSize} spaces.`, "info");
  }
  if (action === "encoding") notify("Encoding", "UTF-8 is the only encoding this demo writes.", "info");
  if (action === "eol") notify("End of line", "LF — Unix line endings everywhere.", "info");
  if (action === "language") {
    const f = fileByPath(state.activePath);
    f.language = f.language === "javascript" ? "python" : "javascript";
    analyseAll(); renderAll();
    notify("Language mode", `${f.name} is now treated as ${LANG_LABEL[f.language]}.`, "info");
  }
  if (action === "backend") openBackendDialog();
  if (action === "bell") {
    if (state.notifications.length) notify("Notifications", state.notifications.map((n) => n.title).join(" · "), "info");
    else notify("No new notifications", "You're all caught up.", "success");
  }
}
function setTheme(theme) {
  state.prefs.theme = theme;
  applyPrefs(); renderAll();
}

/* ───────────────────────── chat ───────────────────────── */
const chatLog = [];
function renderChat() {
  const box = $("chat-messages");
  if (!chatLog.length) {
    box.innerHTML = `<div class="chat-msg"><div class="who">Intellicode</div>
      <div>Ask about the open file, or use an action below. Select code first and
      Explain / Refactor will focus on your selection.</div></div>`;
    return;
  }
  box.innerHTML = chatLog.map((m) => `
    <div class="chat-msg ${m.role}"><div class="who">${m.role === "user" ? escapeHtml(state.user ? state.user.name.split(" ")[0] : "You") : "Intellicode"}</div>
    <div>${escapeHtml(m.text)}</div></div>`).join("");
  box.scrollTop = box.scrollHeight;
}
function toggleChat(open = !state.chatOpen) {
  state.chatOpen = open;
  state.prefs.chatOpen = open;
  savePrefs();
  $("chatbar").hidden = !open;
  $("sash-chat").hidden = !open;
  $("layout-chat").classList.toggle("active", open);
  if (open) renderChat();
}
async function runAi(kind, question = "") {
  toggleChat(true);
  const file = fileByPath(state.activePath);
  const ed = $("editor");
  const selection = ed.value.slice(ed.selectionStart || 0, ed.selectionEnd || 0).trim();
  const label = question || { explain: "Explain this code", refactor: "Plan a refactor", tests: "Write tests", complete: "Complete this code" }[kind];
  chatLog.push({ role: "user", text: label + (selection && !question ? ` (selection, ${selection.split("\n").length} lines)` : "") });
  chatLog.push({ role: "assistant", text: "Analysing…" });
  renderChat();
  let text = null; let mode = "local engine";
  if (state.apiBase && kind !== "ask") {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${state.apiBase}${kind === "complete" ? "/ai/complete" : "/ai/explain"}`, {
        method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json", ...(state.apiToken ? { Authorization: `Bearer ${state.apiToken}` } : {}) },
        body: JSON.stringify({ code: selection || file.code }),
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      text = data.explanation || data.completion || data.result || JSON.stringify(data, null, 2);
      mode = "live backend";
    } catch { text = null; }
  }
  if (!text) text = kind === "ask" ? answerQuestion(question) : localAi(kind, analysis, file, selection);
  chatLog[chatLog.length - 1] = { role: "assistant", text };
  $("chat-note").textContent = mode === "live backend"
    ? "Live backend · responses from your deployed API"
    : "Local analysis engine · no code leaves your browser";
  renderChat();
}

/* ───────────────────────── auth + profile + settings pages ───────────────────────── */
const VSCODE_MARK = `<svg width="52" height="52" viewBox="0 0 32 32" aria-hidden="true"><path fill="#0078d4" d="M23.5 2 10 12.5 5.6 9.2a1.6 1.6 0 0 0-2.6 1.3v11a1.6 1.6 0 0 0 2.6 1.3L10 19.5 23.5 30a1.7 1.7 0 0 0 2.7-1.4V3.4A1.7 1.7 0 0 0 23.5 2Z"/></svg>`;
function authField(id, label, type, placeholder, autocomplete) {
  const isPw = type === "password";
  return `<div class="auth-field">
    <label for="${id}">${label}</label>
    <div class="field-wrap">
      <input id="${id}" type="${type}" placeholder="${placeholder}" autocomplete="${autocomplete}" />
      ${isPw ? `<button type="button" class="eye" data-eye="${id}" title="Show password" aria-label="Show password">${icon("eye")}</button>` : ""}
    </div>
    ${id === "auth-password" && placeholder.includes("8+") ? '<div class="strength"><i id="pw-strength"></i></div>' : ""}
    <div class="field-error" id="${id}-error"></div>
  </div>`;
}
function welcomeHtml() {
  const recent = state.recent.filter((p) => fileByPath(p));
  return `<div class="settings-page welcome-page">
    <div class="auth-mark">${VSCODE_MARK}</div>
    <h2>Welcome</h2>
    <p class="sub">Intellicode Hub — code intelligence, in the editor. Everything below works.</p>
    <div class="settings-group">
      <h3>Start</h3>
      <button type="button" class="welcome-link" data-welcome="new"><span>New File…</span><span class="welcome-hint">Create an untitled file in src/</span></button>
      <button type="button" class="welcome-link" data-welcome="problem"><span>Open a Problem…</span><span class="welcome-hint">Browse the problem library</span></button>
      <button type="button" class="welcome-link" data-welcome="palette"><span>Open Command Palette…</span><span class="welcome-hint">Ctrl+K</span></button>
      <button type="button" class="welcome-link" data-welcome="testing"><span>Open the Testing View</span><span class="welcome-hint">Ctrl+Shift+T</span></button>
    </div>
    <div class="settings-group">
      <h3>Pages</h3>
      <button type="button" class="welcome-link" data-welcome="docs"><span>Read the Docs</span><span class="welcome-hint">#/docs</span></button>
      <button type="button" class="welcome-link" data-welcome="settings"><span>Open Settings</span><span class="welcome-hint">Theme, font, minimap, wrap…</span></button>
      <button type="button" class="welcome-link" data-welcome="problems-page"><span>Problem Library</span><span class="welcome-hint">#/problems</span></button>
    </div>
    <div class="settings-group">
      <h3>Recent</h3>
      ${recent.length ? recent.map((p) => `
        <button type="button" class="welcome-link" data-welcome-open="${p}">${fileIcon(fileByPath(p))}<span>${escapeHtml(p)}</span></button>`).join("")
        : `<p class="group-sub">No files opened yet this session.</p>`}
    </div>
    <p class="group-sub">Tip: click a line number in the gutter to set a breakpoint, and press
      <b>Ctrl+D</b> to grow a multi-cursor selection.</p>
  </div>`;
}
function specialHtml(kind) {
  if (kind === "welcome") return welcomeHtml();
  if (kind === "settings") return settingsHtml();
  if (kind === "profile") return profileHtml();
  if (kind === "auth-signup") {
    return `<div class="auth-page"><div class="auth-card">
      <div class="auth-mark">${VSCODE_MARK}</div>
      <h2>Create your account</h2>
      <p class="auth-sub">One account for the workbench, your preferences,<br />and your profile across Intellicode Hub.</p>
      <form id="auth-form" novalidate>
        ${authField("auth-name", "Full name", "text", "Ada Lovelace", "name")}
        ${authField("auth-email", "Email", "email", "you@example.com", "email")}
        ${authField("auth-password", "Password", "password", "8+ characters", "new-password")}
        ${authField("auth-confirm", "Confirm password", "password", "Repeat your password", "new-password")}
        <div class="auth-row"><label><input type="checkbox" id="auth-remember" checked /> Remember me</label></div>
        <button type="submit" class="auth-submit" id="auth-submit">Create account</button>
      </form>
      <p class="auth-switch">Already have an account? <button type="button" data-auth-nav="auth-signin">Sign in</button></p>
      <p class="auth-note">Demo account store — credentials stay in this browser's local storage<br />and are never sent anywhere.</p>
    </div></div>`;
  }
  if (kind === "auth-forgot") {
    return `<div class="auth-page"><div class="auth-card">
      <div class="auth-mark">${VSCODE_MARK}</div>
      <h2>Reset your password</h2>
      <p class="auth-sub">Enter the email on your account and choose a new password.<br />In production this arrives as a signed reset link.</p>
      <form id="auth-form" novalidate>
        ${authField("auth-email", "Email", "email", "you@example.com", "email")}
        ${authField("auth-password", "New password", "password", "8+ characters", "new-password")}
        <button type="submit" class="auth-submit" id="auth-submit">Reset password</button>
      </form>
      <p class="auth-switch">Remembered it? <button type="button" data-auth-nav="auth-signin">Sign in</button></p>
    </div></div>`;
  }
  return `<div class="auth-page"><div class="auth-card">
    <div class="auth-mark">${VSCODE_MARK}</div>
    <h2>Sign in to Intellicode Hub</h2>
    <p class="auth-sub">Your workbench, preferences and profile,<br />exactly as you left them.</p>
    <form id="auth-form" novalidate>
      ${authField("auth-email", "Email", "email", "you@example.com", "email")}
      ${authField("auth-password", "Password", "password", "Your password", "current-password")}
      <div class="auth-row">
        <label><input type="checkbox" id="auth-remember" checked /> Remember me</label>
        <button type="button" data-auth-nav="auth-forgot">Forgot password?</button>
      </div>
      <button type="submit" class="auth-submit" id="auth-submit">Sign in</button>
    </form>
    <p class="auth-switch">New to Intellicode Hub? <button type="button" data-auth-nav="auth-signup">Create an account</button></p>
    <p class="auth-note">Demo account store — credentials stay in this browser's local storage<br />and are never sent anywhere.</p>
  </div></div>`;
}
function profileHtml() {
  const u = state.user;
  if (!u) return specialHtml("auth-signin");
  const dirty = FILES.filter((f) => f.dirty).length;
  return `<div class="settings-page">
    <h2>Profile</h2>
    <p class="sub">Signed in as ${escapeHtml(u.email)} · member since ${escapeHtml(u.createdAt || "today")}</p>
    <div class="settings-group">
      <h3>Identity</h3>
      <p class="group-sub">How you appear in the workbench and chat.</p>
      <div class="setting-row">
        <div class="avatar-editor">
          <span class="avatar" id="profile-avatar" style="background:${u.color}">${escapeHtml(initialsOf(u.name))}</span>
          <div>
            <div class="s-label">Avatar</div>
            <div class="s-desc">Initials on a colour of your choice.</div>
            <div class="swatches">${AVATAR_COLORS.map((c) =>
              `<button type="button" class="swatch ${c === u.color ? "selected" : ""}" data-swatch="${c}"
                style="background:${c}" title="Avatar colour ${c}" aria-label="Avatar colour ${c}"></button>`).join("")}</div>
          </div>
        </div>
      </div>
      <div class="setting-row">
        <div class="s-label">Display name</div>
        <div class="s-desc">Shown in chat, notifications and the account menu.</div>
        <input type="text" id="profile-name" value="${escapeHtml(u.name)}" />
      </div>
      <div class="setting-row">
        <div class="s-label">Email</div>
        <div class="s-desc">Your sign-in identity. Changing it moves your account.</div>
        <input type="email" id="profile-email" value="${escapeHtml(u.email)}" />
      </div>
      <div class="setting-row">
        <button type="button" class="vs-btn" id="profile-save">Save profile</button>
        <button type="button" class="vs-btn secondary" id="profile-settings">Editor settings</button>
        <button type="button" class="vs-btn secondary" id="profile-signout">Sign out</button>
      </div>
    </div>
    <div class="settings-group">
      <h3>Workspace</h3>
      <p class="group-sub">Your current session at a glance.</p>
      <table class="kv-table" style="max-width:640px">
        <tr><td>Files in workspace</td><td>${FILES.length}</td></tr>
        <tr><td>Unsaved changes</td><td>${dirty}</td></tr>
        <tr><td>Open problems</td><td>${problemCounts().total}</td></tr>
        <tr><td>Theme</td><td>${state.prefs.theme === "dark" ? "Dark+" : "Light+"}</td></tr>
        <tr><td>Backend</td><td>${state.apiBase ? escapeHtml(state.apiBase) : "Local engine"}</td></tr>
      </table>
    </div>
    <div class="danger-zone">
      <h3 style="margin-top:0">Delete account</h3>
      <p class="group-sub">Removes your demo account, session and saved preferences from this browser. Workspace files are untouched.</p>
      <button type="button" class="danger-btn" id="profile-delete">Delete my account</button>
    </div>
  </div>`;
}
function settingsHtml() {
  const p = state.prefs;
  const row = (label, id, desc, control) => `<div class="setting-row" data-setting-row="${label.toLowerCase()} ${id}">
    <div class="s-label">${label} <span class="s-id">${id}</span></div>
    <div class="s-desc">${desc}</div>${control}</div>`;
  return `<div class="settings-page">
    <h2>Settings</h2>
    <p class="sub">${state.user ? `Preferences for ${escapeHtml(state.user.name)} — saved to your account.` : "Preferences are saved in this browser. Sign in to attach them to an account."}</p>
    <div class="settings-search">
      <input class="side-input" id="settings-search" type="text" placeholder="Search settings" aria-label="Search settings" />
    </div>
    <div class="settings-group">
      <h3>Workbench</h3><p class="group-sub">Appearance of the editor chrome.</p>
      ${row("Color Theme", "workbench.colorTheme", "Dark+ is the classic VS Code theme; Light+ for bright rooms.",
        `<select id="set-theme"><option value="dark" ${p.theme === "dark" ? "selected" : ""}>Dark+ (Default Dark)</option>
         <option value="light" ${p.theme === "light" ? "selected" : ""}>Light+ (Default Light)</option></select>`)}
      ${row("Panel", "workbench.panel.open", "Show the bottom panel (Problems, Output, Terminal).",
        `<label class="check"><input type="checkbox" id="set-panel" ${state.panelOpen ? "checked" : ""} /> Panel open on load</label>`)}
      ${row("Chat", "workbench.chat.open", "Show the chat secondary sidebar.",
        `<label class="check"><input type="checkbox" id="set-chat" ${state.chatOpen ? "checked" : ""} /> Chat open on load</label>`)}
    </div>
    <div class="settings-group">
      <h3>Editor</h3><p class="group-sub">Text rendering and behaviour. Every change applies immediately.</p>
      ${row("Font Size", "editor.fontSize", "Controls the font size in pixels.",
        `<input type="number" id="set-fontsize" min="10" max="22" step="0.5" value="${p.fontSize}" />`)}
      ${row("Tab Size", "editor.tabSize", "The number of spaces a tab is equal to.",
        `<select id="set-tabsize">${[2, 4, 8].map((n) => `<option value="${n}" ${p.tabSize === n ? "selected" : ""}>${n}</option>`).join("")}</select>`)}
      ${row("Minimap", "editor.minimap.enabled", "Controls whether the minimap is shown.",
        `<label class="check"><input type="checkbox" id="set-minimap" ${p.minimap ? "checked" : ""} /> Show minimap</label>`)}
      ${row("Word Wrap", "editor.wordWrap", "Controls how lines should wrap.",
        `<label class="check"><input type="checkbox" id="set-wrap" ${p.wordWrap ? "checked" : ""} /> Wrap long lines</label>`)}
      ${row("Line Numbers", "editor.lineNumbers", "Controls the display of line numbers.",
        `<label class="check"><input type="checkbox" id="set-lines" ${p.lineNumbers ? "checked" : ""} /> Show line numbers</label>`)}
    </div>
    <div class="settings-group">
      <h3>Account</h3><p class="group-sub">Identity and session.</p>
      ${state.user
        ? row("Signed in", "account.session", `Signed in as ${escapeHtml(state.user.name)} (${escapeHtml(state.user.email)}).`,
            `<button type="button" class="vs-btn secondary" id="set-profile">Open profile</button>
             <button type="button" class="vs-btn secondary" id="set-signout">Sign out</button>`)
        : row("Signed out", "account.session", "Sign in to attach preferences to an account.",
            `<button type="button" class="vs-btn" id="set-signin">Sign in</button>
             <button type="button" class="vs-btn secondary" id="set-signup">Create account</button>`)}
      ${row("Backend", "intellicode.backend.url", "Optional deployed API for AI actions, with local fallback.",
        `<button type="button" class="vs-btn secondary" id="set-backend">${state.apiBase ? "Connected — change" : "Connect backend…"}</button>`)}
    </div>
  </div>`;
}
function fieldError(id, message) {
  const input = $(id); const err = $(`${id}-error`);
  if (input) input.classList.toggle("invalid", !!message);
  if (err) { err.textContent = message || ""; err.classList.toggle("show", !!message); }
  return !message;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function wireSpecial(root) {
  root.querySelectorAll("[data-welcome]").forEach((el) =>
    el.addEventListener("click", () => {
      const action = el.dataset.welcome;
      if (action === "new") sidebarAction("new-file");
      else if (action === "problem" || action === "problems-page") navigate("#/problems");
      else if (action === "docs") navigate("#/docs");
      else if (action === "settings") openSpecial("settings");
      else if (action === "palette") openPalette();
      else if (action === "testing") { closeSpecial(); showView("testing"); }
    }));
  root.querySelectorAll("[data-welcome-open]").forEach((el) =>
    el.addEventListener("click", () => openFile(el.dataset.welcomeOpen)));
  root.querySelectorAll("[data-auth-nav]").forEach((el) =>
    el.addEventListener("click", () => openSpecial(el.dataset.authNav)));
  root.querySelectorAll("[data-eye]").forEach((el) =>
    el.addEventListener("click", () => {
      const input = $(el.dataset.eye);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      el.innerHTML = icon(show ? "eye-closed" : "eye");
      el.title = show ? "Hide password" : "Show password";
      input.focus();
    }));
  const pw = $("auth-password");
  if (pw && $("pw-strength")) {
    pw.addEventListener("input", () => {
      const v = pw.value;
      const score = [v.length >= 8, /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;
      const bar = $("pw-strength");
      bar.style.width = `${score * 25}%`;
      bar.style.background = ["#f48771", "#f48771", "#e2c08d", "#89d185", "#89d185"][score];
    });
  }
  const form = $("auth-form");
  if (form) form.addEventListener("submit", (e) => { e.preventDefault(); submitAuth(); });

  // Profile
  root.querySelectorAll("[data-swatch]").forEach((el) =>
    el.addEventListener("click", () => {
      updateUser({ color: el.dataset.swatch });
      renderAll();
      notify("Avatar updated", "Your new colour is live in the activity bar.", "success");
    }));
  const save = $("profile-save");
  if (save) save.addEventListener("click", saveProfile);
  const pSettings = $("profile-settings");
  if (pSettings) pSettings.addEventListener("click", () => openSpecial("settings"));
  const pOut = $("profile-signout");
  if (pOut) pOut.addEventListener("click", signOut);
  const del = $("profile-delete");
  if (del) del.addEventListener("click", () => {
    if (del.dataset.armed) deleteAccount();
    else {
      del.dataset.armed = "1";
      del.textContent = "Click again to permanently delete";
      setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = "Delete my account"; } }, 4000);
    }
  });

  // Settings controls — all applied live.
  const bind = (id, event, fn) => { const el = $(id); if (el) el.addEventListener(event, () => fn(el)); };
  bind("set-theme", "change", (el) => { setTheme(el.value); notify("Theme changed", el.value === "dark" ? "Dark+" : "Light+", "success"); });
  bind("set-fontsize", "change", (el) => {
    const v = Math.max(10, Math.min(22, Number(el.value) || 13.5));
    state.prefs.fontSize = v; applyPrefs(); renderGutter();
    notify("Font size", `Editor font is now ${v}px.`, "success");
  });
  bind("set-tabsize", "change", (el) => { state.prefs.tabSize = Number(el.value); applyPrefs(); renderStatus(); });
  bind("set-minimap", "change", (el) => { state.prefs.minimap = el.checked; applyPrefs(); });
  bind("set-wrap", "change", (el) => { state.prefs.wordWrap = el.checked; applyPrefs(); });
  bind("set-lines", "change", (el) => { state.prefs.lineNumbers = el.checked; applyPrefs(); });
  bind("set-panel", "change", (el) => setPanel(state.panelTab, el.checked));
  bind("set-chat", "change", (el) => toggleChat(el.checked));
  bind("set-profile", "click", () => openSpecial("profile"));
  bind("set-signout", "click", signOut);
  bind("set-signin", "click", () => openSpecial("auth-signin"));
  bind("set-signup", "click", () => openSpecial("auth-signup"));
  bind("set-backend", "click", openBackendDialog);
  const sSearch = $("settings-search");
  if (sSearch) sSearch.addEventListener("input", () => {
    const q = sSearch.value.toLowerCase();
    root.querySelectorAll("[data-setting-row]").forEach((rowEl) => {
      rowEl.style.display = rowEl.dataset.settingRow.includes(q) ? "" : "none";
    });
  });
}
function updateUser(patch) {
  if (!state.user) return;
  const users = store.read(LS.users, []);
  const i = users.findIndex((u) => u.email === state.user.email);
  if (i < 0) return;
  users[i] = { ...users[i], ...patch };
  state.user = users[i];
  store.write(LS.users, users);
  if (patch.email) store.write(LS.session, { email: patch.email });
}
function saveProfile() {
  const name = $("profile-name").value.trim();
  const email = $("profile-email").value.trim().toLowerCase();
  if (name.length < 2) { notify("Profile not saved", "Display name needs at least 2 characters.", "error"); return; }
  if (!EMAIL_RE.test(email)) { notify("Profile not saved", "That email address doesn't look valid.", "error"); return; }
  const users = store.read(LS.users, []);
  if (email !== state.user.email && users.some((u) => u.email === email)) {
    notify("Profile not saved", "Another account already uses that email.", "error");
    return;
  }
  updateUser({ name, email });
  renderAll();
  notify("Profile saved", `${name} · ${email}`, "success");
}
function submitAuth() {
  const kind = state.specialTab;
  const email = ($("auth-email")?.value || "").trim().toLowerCase();
  const password = $("auth-password")?.value || "";
  const remember = $("auth-remember")?.checked;
  let ok = fieldError("auth-email", EMAIL_RE.test(email) ? "" : "Enter a valid email address.");
  ok = fieldError("auth-password", password.length >= 8 ? "" : "Password must be at least 8 characters.") && ok;
  if (!ok) return;
  const users = store.read(LS.users, []);
  const existing = users.find((u) => u.email === email);

  if (kind === "auth-signup") {
    const name = ($("auth-name")?.value || "").trim();
    const confirm = $("auth-confirm")?.value || "";
    ok = fieldError("auth-name", name.length >= 2 ? "" : "Enter your name.") && ok;
    ok = fieldError("auth-confirm", confirm === password ? "" : "Passwords don't match.") && ok;
    ok = fieldError("auth-email", existing ? "An account with this email already exists — sign in instead." : "") && ok;
    if (!ok) return;
    const user = {
      name, email, pw: hashPw(password),
      color: AVATAR_COLORS[users.length % AVATAR_COLORS.length],
      createdAt: new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
      prefs: state.prefs,
    };
    users.push(user);
    store.write(LS.users, users);
    startSession(user, remember);
    notify(`Welcome, ${name.split(" ")[0]}`, "Your account is ready. Preferences now save to your profile.", "success");
    openSpecial("profile");
    return;
  }
  if (kind === "auth-forgot") {
    if (!existing) { fieldError("auth-email", "No account found for that email."); return; }
    existing.pw = hashPw(password);
    store.write(LS.users, users);
    notify("Password reset", "Sign in with your new password.", "success");
    openSpecial("auth-signin");
    return;
  }
  // sign in
  if (!existing) { fieldError("auth-email", "No account found for that email — create one below."); return; }
  if (existing.pw !== hashPw(password)) { fieldError("auth-password", "Incorrect password. Try again or reset it."); return; }
  startSession(existing, remember);
  if (existing.prefs) { state.prefs = { ...DEFAULT_PREFS, ...existing.prefs }; }
  applyPrefs();
  notify(`Welcome back, ${existing.name.split(" ")[0]}`, "Preferences restored from your account.", "success");
  closeSpecial();
  renderAll();
}
function startSession(user, remember) {
  state.user = user;
  if (remember) store.write(LS.session, { email: user.email });
  else store.remove(LS.session);
  logOutput(`[account] Signed in as ${user.email}`);
  renderActivity(); renderStatus();
}
function signOut() {
  const name = state.user?.name.split(" ")[0];
  state.user = null;
  store.remove(LS.session);
  logOutput("[account] Signed out.");
  notify("Signed out", name ? `See you soon, ${name}.` : "You have been signed out.", "info");
  closeSpecial();
  renderAll();
}
function deleteAccount() {
  const email = state.user?.email;
  store.write(LS.users, store.read(LS.users, []).filter((u) => u.email !== email));
  state.user = null;
  store.remove(LS.session);
  notify("Account deleted", "Your demo account and saved preferences were removed from this browser.", "warning");
  closeSpecial();
  renderAll();
}

/* ───────────────────────── menus ───────────────────────── */
let openMenuName = null;
function closeMenu() {
  $("menu-pop").hidden = true;
  openMenuName = null;
  document.querySelectorAll("[data-menu]").forEach((b) => b.classList.remove("open"));
}
function showMenu(name, anchor, items) {
  const pop = $("menu-pop");
  if (openMenuName === name && !pop.hidden) { closeMenu(); return; }
  openMenuName = name;
  document.querySelectorAll("[data-menu]").forEach((b) => b.classList.toggle("open", b.dataset.menu === name));
  pop.innerHTML = items.map((item, i) => item === "-"
    ? '<div class="menu-sep"></div>'
    : item.head
      ? `<div class="menu-head">${escapeHtml(item.head)}</div>`
      : `<button type="button" role="menuitem" data-menu-item="${i}"><span>${escapeHtml(item.label)}</span>
         ${item.key ? `<span class="menu-key">${escapeHtml(item.key)}</span>` : ""}</button>`).join("");
  const win = $("window").getBoundingClientRect();
  const rect = anchor.getBoundingClientRect();
  pop.hidden = false;
  pop.style.left = `${Math.max(4, Math.min(rect.left - win.left, win.width - 270))}px`;
  pop.style.top = `${rect.bottom - win.top + 2}px`;
  pop.querySelectorAll("[data-menu-item]").forEach((el) =>
    el.addEventListener("click", () => { closeMenu(); items[Number(el.dataset.menuItem)].run(); }));
}
function titleMenus(name, anchor) {
  const f = fileByPath(state.activePath);
  const menus = {
    file: [
      { label: "New File", key: "Ctrl+N", run: () => sidebarAction("new-file") },
      { label: "Open File…", key: "Ctrl+K", run: () => openPalette("files") },
      "-",
      { label: `Save ${f.name}`, key: "Ctrl+S", run: () => saveFile() },
      { label: "Save All", run: () => { FILES.forEach((x) => { x.savedCode = x.code; x.dirty = false; }); renderAll(); notify("Saved all", "Workspace is clean.", "success"); } },
      "-",
      { label: state.user ? `Profile — ${state.user.name}` : "Sign In…", run: () => openSpecial(state.user ? "profile" : "auth-signin") },
      ...(state.user ? [{ label: "Sign Out", run: signOut }] : [{ label: "Create Account…", run: () => openSpecial("auth-signup") }]),
      "-",
      { label: "Close Editor", key: "Ctrl+W", run: () => state.specialTab ? closeSpecial() : closeTab(state.activePath) },
    ],
    edit: [
      { label: "Find", key: "Ctrl+F", run: openFind },
      { label: "Format Document", key: "Shift+Alt+F", run: formatDocument },
      { label: "Copy File Contents", run: async () => { try { await navigator.clipboard.writeText(f.code); notify("Copied", f.path, "success"); } catch { notify("Copy failed", "Clipboard unavailable.", "error"); } } },
      "-",
      { label: "Explain Selection with Chat", run: () => runAi("explain") },
      { label: "Refactor Plan with Chat", run: () => runAi("refactor") },
    ],
    view: [
      { label: "Command Palette…", key: "Ctrl+K", run: () => openPalette() },
      "-",
      { label: `${state.sidebarOpen ? "Hide" : "Show"} Primary Side Bar`, key: "Ctrl+B", run: () => setView(state.view) },
      { label: `${state.panelOpen ? "Hide" : "Show"} Panel`, key: "Ctrl+J", run: () => setPanel(state.panelTab, !state.panelOpen) },
      { label: `${state.chatOpen ? "Hide" : "Show"} Chat`, key: "Ctrl+Alt+I", run: () => toggleChat() },
      { label: `${state.prefs.minimap ? "Hide" : "Show"} Minimap`, run: () => { state.prefs.minimap = !state.prefs.minimap; applyPrefs(); } },
      "-",
      { label: `Theme: ${state.prefs.theme === "dark" ? "Switch to Light+" : "Switch to Dark+"}`, run: () => setTheme(state.prefs.theme === "dark" ? "light" : "dark") },
      { label: "Settings", key: "Ctrl+,", run: () => openSpecial("settings") },
    ],
    go: [
      { label: "Go to File…", key: "Ctrl+P", run: () => openPalette("files") },
      { label: "Go to Symbol…", key: "Ctrl+Shift+O", run: () => openPalette("symbols") },
      { label: "Go to Line/Column…", key: "Ctrl+G", run: () => openPalette("goto-line") },
      "-",
      ...FILES.slice(0, 5).map((x) => ({ label: x.path, run: () => openFile(x.path) })),
    ],
    run: [
      { label: "Run Analysis", run: () => runAnalysis(true) },
      { label: "Run Test Suite (simulated)", run: runTests },
      { label: "Debug Current File", run: () => { setView("run"); if (!state.sidebarOpen) setView("run"); } },
    ],
    terminal: [
      { label: "New Terminal", key: "Ctrl+`", run: () => { setPanel("terminal", true); newTerminal(); } },
      { label: "Clear Terminal", run: () => { activeTerm().lines = []; renderPanel(); } },
      { label: "Run 'help'", run: () => { setPanel("terminal", true); runTerminal("help"); } },
    ],
    help: [
      { label: "Welcome", run: () => openSpecial("welcome") },
      { label: "Keyboard Shortcuts", run: () => notify("Shortcuts", "Ctrl+K palette · Ctrl+Shift+P commands · Ctrl+P quick open · Ctrl+Shift+O symbols · Ctrl+G line · Ctrl+H replace · Ctrl+D multi-cursor · F5 run · Ctrl+B sidebar · Ctrl+J panel · Ctrl+` terminal · Ctrl+S save · Ctrl+F find · Ctrl+, settings", "info") },
      { label: "Connect Backend…", run: openBackendDialog },
      { label: "View Source on GitHub", run: () => window.open("https://github.com/amlakbekaluachule/intellicode__hub", "_blank") },
      "-",
      { label: "About Intellicode Hub", run: () => notify("Intellicode Hub", "Code intelligence in the editor. Analysis runs locally; connect a backend for full model responses.", "info") },
    ],
  };
  showMenu(name, anchor, menus[name] || []);
}
function accountMenu(anchor) {
  if (!state.user) {
    showMenu("account", anchor, [
      { head: "Accounts" },
      { label: "Sign in…", run: () => openSpecial("auth-signin") },
      { label: "Create account…", run: () => openSpecial("auth-signup") },
      "-",
      { label: "Settings", run: () => openSpecial("settings") },
    ]);
    return;
  }
  showMenu("account", anchor, [
    { head: `${state.user.name} · ${state.user.email}` },
    { label: "Profile", run: () => openSpecial("profile") },
    { label: "Settings", key: "Ctrl+,", run: () => openSpecial("settings") },
    { label: "Connect Backend…", run: openBackendDialog },
    "-",
    { label: "Sign Out", run: signOut },
  ]);
}
function settingsMenu(anchor) {
  showMenu("manage", anchor, [
    { head: "Manage" },
    { label: "Settings", key: "Ctrl+,", run: () => openSpecial("settings") },
    { label: `Theme: ${state.prefs.theme === "dark" ? "Light+" : "Dark+"}`, run: () => setTheme(state.prefs.theme === "dark" ? "light" : "dark") },
    { label: "Command Palette…", key: "Ctrl+K", run: () => openPalette() },
    { label: "Connect Backend…", run: openBackendDialog },
    "-",
    state.user
      ? { label: `Sign Out (${state.user.name.split(" ")[0]})`, run: signOut }
      : { label: "Sign In…", run: () => openSpecial("auth-signin") },
    { label: "About Intellicode Hub", run: () => notify("Intellicode Hub", "A faithful VS Code workbench replica with live code intelligence.", "info") },
  ]);
}
function formatDocument() {
  if (!state.extensions.prettier) { notify("Prettier is disabled", "Enable it in Extensions to format.", "warning"); return; }
  const f = fileByPath(state.activePath);
  f.code = f.code.split("\n").map((l) => l.replace(/\s+$/, "")).join("\n")
    .replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
  f.dirty = f.code !== f.savedCode;
  analyseAll(); renderAll();
  notify("Formatted", f.name, "success");
}
function openFind(withReplace = false) {
  if (state.specialTab) closeSpecial();
  // Find operates on real offsets — unfold so matches map to the source.
  const f = fileByPath(state.activePath);
  if (f && displayInfo(f)) unfoldAllFolds(f.path);
  if (withReplace) state.replaceOpen = true;
  $("findbar").hidden = false;
  const row = $("replace-row");
  if (row) row.hidden = !state.replaceOpen;
  const expand = $("find-expand");
  if (expand) expand.textContent = state.replaceOpen ? "▾" : "›";
  $("find-input").focus();
  $("find-input").select();
  updateFind();
}
function findRegex() {
  const q = $("find-input").value;
  if (!q) return null;
  let src = state.findOpts.regex ? q : q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (state.findOpts.wholeWord) src = `\\b(?:${src})\\b`;
  try { return new RegExp(src, state.findOpts.matchCase ? "g" : "gi"); }
  catch { return null; } // invalid regex → no matches, never a crash
}
function findMatches() {
  const re = findRegex();
  if (!re) return [];
  const text = $("editor").value;
  const hits = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    hits.push({ index: m.index, length: Math.max(1, m[0].length) });
    if (m[0].length === 0) re.lastIndex += 1;
    if (hits.length >= 2000) break;
  }
  return hits;
}
function selectFindHit(hit) {
  const ed = $("editor");
  ed.focus();
  try { ed.setSelectionRange(hit.index, hit.index + hit.length); } catch { /* jsdom */ }
  const line = ed.value.slice(0, hit.index).split("\n").length - 1;
  ed.scrollTop = Math.max(0, line * state.prefs.fontSize * 1.55 - 140);
  syncScroll(); renderStatus();
}
function updateFind(jump = false) {
  const hits = findMatches();
  $("find-count").textContent = $("find-input").value
    ? (hits.length ? `${Math.max(0, state.findIndex) + 1} of ${hits.length}` : "No results") : "";
  if (jump && hits.length) {
    const hit = hits[((state.findIndex % hits.length) + hits.length) % hits.length];
    selectFindHit(hit);
  }
}
function findStep(dir) {
  const hits = findMatches();
  if (!hits.length) { updateFind(); return; }
  state.findIndex = (state.findIndex + dir + hits.length) % hits.length;
  updateFind(true);
}
function expandReplacement(rep, m) {
  return rep.replace(/\$(\$|&|\d{1,2})/g, (whole, g) => {
    if (g === "$") return "$";
    if (g === "&") return m[0];
    const n = Number(g);
    return n >= 1 && n < m.length ? (m[n] ?? "") : whole;
  });
}
function doReplace() {
  const ed = $("editor");
  const hits = findMatches();
  if (!hits.length) { updateFind(); return; }
  const cur = ed.selectionStart || 0;
  const hit = hits.find((h) => h.index >= cur) || hits[0];
  let ins = $("replace-input").value;
  if (state.findOpts.regex) {
    const re = findRegex();
    if (re) {
      re.lastIndex = hit.index;
      const m = re.exec(ed.value);
      if (m && m.index === hit.index) ins = expandReplacement(ins, m);
    }
  }
  ed.value = ed.value.slice(0, hit.index) + ins + ed.value.slice(hit.index + hit.length);
  ed.dispatchEvent(new Event("input"));
  const after = findMatches();
  const nxt = after.find((h) => h.index >= hit.index + ins.length) || after[0];
  state.findIndex = nxt ? after.indexOf(nxt) : -1;
  updateFind();
  if (nxt) selectFindHit(nxt);
  ed.focus();
}
function doReplaceAll() {
  const ed = $("editor");
  const re = findRegex();
  if (!re) { updateFind(); return; }
  const hits = findMatches();
  if (!hits.length) { notify("Replace All", "No matches to replace.", "info"); return; }
  let rep = $("replace-input").value;
  if (!state.findOpts.regex) rep = rep.replace(/\$/g, "$$$$"); // literal $ outside regex mode
  ed.value = ed.value.replace(re, rep);
  ed.dispatchEvent(new Event("input"));
  logOutput(`[find] Replaced ${hits.length} occurrence(s) in ${state.activePath}.`);
  notify("Replace All", `${hits.length} occurrence(s) replaced in ${fileByPath(state.activePath).name}.`, "success");
  state.findIndex = -1;
  updateFind();
  ed.focus();
}

/* ───────────────────────── command palette ───────────────────────── */
function paletteCommands(mode) {
  const cmds = [
    { label: "File: Save", cat: "File", key: "Ctrl+S", run: () => saveFile() },
    { label: "File: New File", cat: "File", run: () => sidebarAction("new-file") },
    { label: "View: Toggle Primary Side Bar", cat: "View", key: "Ctrl+B", run: () => setView(state.view) },
    { label: "View: Toggle Panel", cat: "View", key: "Ctrl+J", run: () => setPanel(state.panelTab, !state.panelOpen) },
    { label: "View: Toggle Chat", cat: "View", run: () => toggleChat() },
    { label: "Preferences: Color Theme — Dark+", cat: "Preferences", run: () => setTheme("dark") },
    { label: "Preferences: Color Theme — Light+", cat: "Preferences", run: () => setTheme("light") },
    { label: "Preferences: Open Settings", cat: "Preferences", key: "Ctrl+,", run: () => openSpecial("settings") },
    { label: "Intellicode: Run Analysis", cat: "Intellicode", run: () => runAnalysis(true) },
    { label: "Intellicode: Explain Current File", cat: "Intellicode", run: () => runAi("explain") },
    { label: "Intellicode: Refactor Plan", cat: "Intellicode", run: () => runAi("refactor") },
    { label: "Intellicode: Export Report (JSON)", cat: "Intellicode", run: exportReport },
    { label: "Terminal: New Terminal", cat: "Terminal", key: "Ctrl+`", run: () => setPanel("terminal", true) },
    { label: "Problems: Show", cat: "View", run: () => setPanel("problems", true) },
    { label: "Format Document", cat: "Editor", key: "Shift+Alt+F", run: formatDocument },
    { label: "Split Editor Right", cat: "Editor", run: toggleSplit },
    { label: state.user ? "Account: Open Profile" : "Account: Sign In", cat: "Account",
      run: () => openSpecial(state.user ? "profile" : "auth-signin") },
    ...(state.user ? [{ label: "Account: Sign Out", cat: "Account", run: signOut }]
      : [{ label: "Account: Create Account", cat: "Account", run: () => openSpecial("auth-signup") }]),
    { label: "Intellicode: Connect Backend…", cat: "Intellicode", run: openBackendDialog },
    { label: "Run: Start (selected configuration)", cat: "Run", key: "F5", run: () => startRun(state.debugConfig) },
    { label: "Testing: Run All Tests", cat: "Testing", run: runAllTests },
    { label: "Help: Welcome", cat: "Help", run: () => openSpecial("welcome") },
  ];
  const files = FILES.map((f) => ({
    label: f.name, cat: f.path, run: () => openFile(f.path),
  }));
  // Go-to-symbol spans ALL open files, from each file's own analysis.
  const symbols = state.openTabs.flatMap((path) => {
    const a = allAnalysis[path];
    const f = fileByPath(path);
    if (!a || !f) return [];
    return a.functions.map((fn) => ({
      label: fn.name, cat: `${f.name}:${fn.line + 1} · ${fn.kind || "function"} · complexity ${fn.complexity}`,
      run: () => { openFile(path); jumpToLine(fn.line); },
    }));
  });
  if (mode === "files") return files;
  if (mode === "commands") return cmds;
  if (mode === "symbols") return symbols.length ? symbols : [{ label: "No symbols in any open file", cat: "", run: () => {} }];
  return [...files, ...cmds];
}
let paletteItems = [];
let paletteIndex = 0;
function fuzzyScore(query, text) {
  const q = query.toLowerCase(); const t = text.toLowerCase();
  if (!q) return 1;
  if (t.includes(q)) return 100 - t.indexOf(q);
  let ti = 0; let score = 0;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found < 0) return -1;
    score += found === ti ? 3 : 1;
    ti = found + 1;
  }
  return score;
}
const PALETTE_PLACEHOLDERS = {
  all: "Type a command or file name…",
  commands: "> Type a command…",
  files: "Type a file name…",
  symbols: "Type a symbol name (all open files)…",
  "goto-line": "Type a line number, then Enter…",
};
function openPalette(mode = "all") {
  $("palette-backdrop").hidden = false;
  const input = $("palette-input");
  input.value = "";
  input.placeholder = PALETTE_PLACEHOLDERS[mode] || PALETTE_PLACEHOLDERS.all;
  input.dataset.mode = mode;
  paletteIndex = 0;
  renderPalette();
  input.focus();
}
function closePalette() { $("palette-backdrop").hidden = true; }
function renderPalette() {
  const input = $("palette-input");
  const mode = input.dataset.mode || "all";
  const q = input.value.trim();
  if (mode === "goto-line" || q.startsWith(":")) {
    const line = parseInt(mode === "goto-line" ? q : q.replace(":", ""), 10);
    paletteItems = Number.isFinite(line) && line > 0
      ? [{ label: `Go to line ${line}`, cat: fileByPath(state.activePath).name, run: () => jumpToLine(line - 1) }]
      : [{ label: "Type a line number, e.g. 42", cat: "", run: () => {} }];
  } else {
    paletteItems = paletteCommands(mode)
      .map((c) => ({ ...c, score: Math.max(fuzzyScore(q, c.label), fuzzyScore(q, c.cat || "")) }))
      .filter((c) => c.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 14);
  }
  paletteIndex = Math.max(0, Math.min(paletteIndex, paletteItems.length - 1));
  $("palette-list").innerHTML = paletteItems.length ? paletteItems.map((c, i) => `
    <button type="button" role="option" class="palette-item ${i === paletteIndex ? "selected" : ""}" data-palette="${i}">
      <span>${escapeHtml(c.label)} <span class="p-cat">${escapeHtml(c.cat || "")}</span></span>
      ${c.key ? `<span class="p-key">${escapeHtml(c.key)}</span>` : ""}</button>`).join("")
    : `<div class="palette-empty">No matching commands</div>`;
  $("palette-list").querySelectorAll("[data-palette]").forEach((el) =>
    el.addEventListener("click", () => runPalette(Number(el.dataset.palette))));
}
function runPalette(i) {
  const item = paletteItems[i];
  closePalette();
  if (item) item.run();
}
function toggleSplit() {
  state.splitOpen = !state.splitOpen;
  if (state.splitOpen && !state.splitPath) state.splitPath = state.activePath;
  renderEditor();
}

/* ───────────────────────── backend dialog ───────────────────────── */
function openBackendDialog() {
  $("dialog-backdrop").hidden = false;
  $("api-base").value = state.apiBase;
  $("api-token").value = state.apiToken;
  $("api-result").textContent = state.apiBase ? `Connected to ${state.apiBase}` : "";
  $("api-base").focus();
}
async function connectBackend() {
  const base = $("api-base").value.trim().replace(/\/$/, "");
  const token = $("api-token").value.trim();
  const result = $("api-result");
  if (!base) {
    state.apiBase = ""; state.apiToken = "";
    result.textContent = "Local engine active.";
    renderStatus();
    return;
  }
  result.textContent = "Pinging /health…";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${base}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(String(res.status));
    const health = await res.json().catch(() => ({}));
    state.apiBase = base; state.apiToken = token;
    result.textContent = `Connected — database: ${health.database || "ok"}, AI: ${health.ai || "ready"}.`;
    logOutput(`[backend] Connected to ${base}`);
    notify("Backend connected", "AI actions will call your deployed API, with local fallback.", "success");
  } catch {
    state.apiBase = "";
    result.textContent = "Could not reach that API — local engine stays active.";
    notify("Backend unreachable", "Local engine remains active as fallback.", "warning");
  }
  renderStatus();
}

/* ───────────────────────── hash router + site pages ───────────────────────── */
function navigate(hash) {
  if (location.hash === hash) applyRoute();
  else location.hash = hash;
}
function parseRoute() {
  const raw = (location.hash || "").replace(/^#\/?/, "");
  const parts = raw.split("/").filter(Boolean);
  if (!parts.length) return { name: "home" };
  if (parts[0] === "ide" && parts.length === 1) return { name: "ide" };
  if (parts[0] === "problems" && parts.length === 1) return { name: "problems" };
  if (parts[0] === "problems" && parts.length === 2) return { name: "problem", id: decodeURIComponent(parts[1]) };
  if (parts[0] === "docs" && parts.length === 1) return { name: "docs" };
  if (parts[0] === "settings" && parts.length === 1) return { name: "settings" };
  return { name: "home" }; // unknown hashes fall back to Home
}
function applyRoute() {
  const r = parseRoute();
  state.route = r.name;
  state.problemId = r.id || null;
  document.querySelectorAll("[data-page]").forEach((el) => { el.hidden = el.dataset.page !== r.name; });
  document.querySelectorAll("[data-nav]").forEach((a) =>
    a.classList.toggle("active", a.dataset.nav === r.name || (r.name === "problem" && a.dataset.nav === "problems")));
  if (r.name === "docs") extendDocsShortcuts();
  if (r.name === "problems") renderProblemsPage();
  else if (r.name === "problem") renderProblemPage(r.id);
  else if (r.name === "settings") renderSettingsPage();
  else if (r.name === "ide") {
    // The workbench stayed mounted while hidden; refresh layout-dependent
    // rendering (minimap / scroll sync) now that it has real dimensions again.
    requestAnimationFrame(() => { syncScroll(); drawMinimap(); });
  }
  if (r.name !== "ide") window.scrollTo(0, 0);
}
/* The Docs shortcut table lives in index.html; the workbench appends the
   rows for shortcuts added after that table was written (idempotent). */
function extendDocsShortcuts() {
  const tbody = document.querySelector(".docs-table tbody");
  if (!tbody || tbody.dataset.extended) return;
  tbody.dataset.extended = "1";
  const k = (s) => s.split("+").map((p) => `<kbd>${p}</kbd>`).join("+");
  tbody.insertAdjacentHTML("beforeend", [
    ["Ctrl+Shift+P", "Command palette — commands only"],
    ["Ctrl+Shift+O", "Go to symbol in any open file"],
    ["Ctrl+G", "Go to line"],
    ["Ctrl+H", "Find and replace in the active file"],
    ["Ctrl+Shift+T", "Testing view"],
    ["Ctrl+Shift+D", "Run and Debug view"],
    ["F5", "Start the selected run configuration"],
    ["Ctrl+D", "Add the next occurrence to a multi-cursor selection"],
  ].map(([sc, action]) => `<tr><td>${k(sc)}</td><td>${action}</td></tr>`).join(""));
}
function renderSettingsPage() {
  const host = $("settings-host");
  if (!host) return;
  host.innerHTML = settingsHtml();
  wireSpecial(host);
}

/* ── Problems library ── */
function problemTopics() {
  const topics = new Set();
  for (const p of window.ICHProblems?.list || []) for (const t of p.topics) topics.add(t);
  return [...topics].sort();
}
function filteredProblems() {
  const q = state.problemsQuery.trim().toLowerCase();
  return (window.ICHProblems?.list || []).filter((p) => {
    if (state.problemsDifficulty !== "All" && p.difficulty !== state.problemsDifficulty) return false;
    if (state.problemsTopic !== "All" && !p.topics.includes(state.problemsTopic)) return false;
    if (q && !`${p.title} ${p.topics.join(" ")}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
function problemCardHtml(p) {
  const hiddenCount = p.cases.filter((c) => c.hidden).length;
  return `<article class="problem-card">
    <div class="problem-card-top">
      <a class="problem-card-title" href="#/problems/${p.id}">${escapeHtml(p.title)}</a>
      <span class="diff-badge diff-${p.difficulty.toLowerCase()}">${escapeHtml(p.difficulty)}</span>
    </div>
    <p class="problem-card-statement">${escapeHtml(p.statement.split("\n")[0])}</p>
    <div class="topic-chips">${p.topics.map((t) => `<span class="topic-chip">${escapeHtml(t)}</span>`).join("")}</div>
    <p class="problem-card-meta">${p.cases.length} test case${p.cases.length === 1 ? "" : "s"}${hiddenCount ? ` · ${hiddenCount} hidden` : ""}
      · <a href="#/problems/${p.id}">View problem&nbsp;›</a></p>
  </article>`;
}
function renderProblemsPage() {
  const el = $("page-problems");
  if (!el) return;
  const total = window.ICHProblems?.list.length || 0;
  el.innerHTML = `
    <p class="page-eyebrow">Problems</p>
    <h1 class="page-title">Problem library</h1>
    <p class="page-lede">${total} problems, judged for real in your browser — open one in the IDE,
      write your solution, and run its tests from the Run and Debug view.</p>
    <div class="problems-controls">
      <input class="problems-search" id="problems-search" type="search" placeholder="Search problems or topics…"
        value="${escapeHtml(state.problemsQuery)}" aria-label="Search problems" />
      <div class="problems-diffs" role="group" aria-label="Filter by difficulty">
        ${["All", "Easy", "Medium", "Hard"].map((d) => `
          <button type="button" class="diff-filter ${state.problemsDifficulty === d ? "active" : ""}" data-diff="${d}">${d}</button>`).join("")}
      </div>
      <select class="problems-topic" id="problems-topic" aria-label="Filter by topic">
        <option value="All" ${state.problemsTopic === "All" ? "selected" : ""}>All topics</option>
        ${problemTopics().map((t) => `<option value="${escapeHtml(t)}" ${state.problemsTopic === t ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}
      </select>
    </div>
    <div class="problems-list" id="problems-list"></div>`;
  const search = $("problems-search");
  search.addEventListener("input", () => { state.problemsQuery = search.value; updateProblemsList(); });
  el.querySelectorAll("[data-diff]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.problemsDifficulty = btn.dataset.diff;
      el.querySelectorAll("[data-diff]").forEach((b) => b.classList.toggle("active", b === btn));
      updateProblemsList();
    }));
  $("problems-topic").addEventListener("change", (e) => { state.problemsTopic = e.target.value; updateProblemsList(); });
  updateProblemsList();
}
function updateProblemsList() {
  const list = $("problems-list");
  if (!list) return;
  const items = filteredProblems();
  list.innerHTML = items.length
    ? items.map(problemCardHtml).join("")
    : `<p class="problems-empty">No problems match those filters. <button type="button" class="link-btn" id="problems-reset">Clear filters</button></p>`;
  const reset = $("problems-reset");
  if (reset) reset.addEventListener("click", () => {
    state.problemsQuery = ""; state.problemsDifficulty = "All"; state.problemsTopic = "All";
    renderProblemsPage();
  });
}

/* ── Problem detail ── */
function statementHtml(statement) {
  return statement.split(/\n\n+/).map((para) =>
    `<p>${escapeHtml(para).replace(/`([^`]+)`/g, "<code>$1</code>")}</p>`).join("");
}
function renderProblemPage(id) {
  const el = $("page-problem");
  if (!el) return;
  const problem = window.ICHProblems?.byId(id);
  if (!problem) {
    el.innerHTML = `
      <p class="page-eyebrow">Problems</p>
      <h1 class="page-title">Problem not found</h1>
      <p class="page-lede">There is no problem with the id “${escapeHtml(id || "")}”.
        <a href="#/problems">Back to the problem library&nbsp;›</a></p>`;
    return;
  }
  const hiddenCount = problem.cases.filter((c) => c.hidden).length;
  const caseRows = problem.cases.map((c) => c.hidden
    ? `<li class="case-row hidden-case"><span class="case-name">${escapeHtml(c.name)}</span>
         <span class="case-hidden-note">Hidden case — pass/fail only</span></li>`
    : `<li class="case-row"><span class="case-name">${escapeHtml(c.name)}</span>
         <code class="case-call">${escapeHtml(c.call)}</code></li>`).join("");
  el.innerHTML = `
    <p class="page-eyebrow"><a href="#/problems">‹ All problems</a></p>
    <div class="problem-head">
      <h1 class="page-title">${escapeHtml(problem.title)}</h1>
      <span class="diff-badge diff-${problem.difficulty.toLowerCase()}">${escapeHtml(problem.difficulty)}</span>
    </div>
    <div class="topic-chips problem-topics">${problem.topics.map((t) => `<span class="topic-chip">${escapeHtml(t)}</span>`).join("")}</div>
    <div class="problem-statement">${statementHtml(problem.statement)}</div>
    <h2 class="docs-h">Test cases</h2>
    <p>${problem.cases.length} case${problem.cases.length === 1 ? "" : "s"}${hiddenCount ? `, ${hiddenCount} of them hidden` : ""}.
      Visible cases show the exact call that will be judged; hidden cases report pass/fail only.</p>
    <ul class="case-list">${caseRows}</ul>
    <h2 class="docs-h">Starter code</h2>
    <pre class="code-preview"><code>${escapeHtml(problem.starterCode)}</code></pre>
    <p class="problem-actions">
      <button type="button" class="page-cta" id="open-in-ide">Open in IDE</button>
      <a href="#/problems">Back to the library&nbsp;›</a>
    </p>`;
  $("open-in-ide").addEventListener("click", () => openProblemInIde(problem.id));
}
function openProblemInIde(id) {
  const problem = window.ICHProblems?.byId(id);
  if (!problem) return;
  const path = `problems/${id}.js`;
  if (!fileByPath(path)) {
    FILES.push({
      path, name: `${id}.js`, language: "javascript",
      code: problem.starterCode, dirty: false, savedCode: problem.starterCode,
      problemId: id,
    });
    analyseAll();
  }
  navigate("#/ide");
  openFile(path);
  if (!(state.view === "run" && state.sidebarOpen)) setView("run");
  notify("Problem opened", `${problem.title} — ${path}. Judge it with Run Problem Tests in the Run and Debug view.`, "success");
}

/* ───────────────────────── render all + wiring ───────────────────────── */
function renderAll() {
  renderActivity();
  renderSidebar();
  $("sidebar").hidden = !state.sidebarOpen;
  renderTabs();
  renderBreadcrumbs();
  renderEditor();
  renderPanel();
  renderStatus();
  $("layout-sidebar").classList.toggle("active", state.sidebarOpen);
  $("layout-panel").classList.toggle("active", state.panelOpen);
  $("layout-chat").classList.toggle("active", state.chatOpen);
}
function refreshAnalysis() {
  const f = fileByPath(state.activePath);
  // While folds are displayed the textarea holds display text, not source —
  // never write it back into the file (keeps the stored code byte-exact).
  if (!displayInfo(f)) f.code = $("editor").value;
  f.dirty = f.code !== f.savedCode;
  analyseAll();
  paintHighlight();
  renderGutter(); renderTabs(); renderPanel(); renderStatus(); renderActivity();
  if (state.view === "metrics" || state.view === "explorer" || state.view === "scm") renderSidebar();
  renderSplit();
  drawMinimap();
}
function dragSash(el, onDrag) {
  if (!el) return;
  el.addEventListener("mousedown", (e) => {
    e.preventDefault();
    el.classList.add("dragging");
    const move = (ev) => onDrag(ev);
    const up = () => {
      el.classList.remove("dragging");
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
}
let initialised = false;
function init() {
  if (initialised) return;
  initialised = true;
  loadSession();
  hydrateIcons();
  analyseAll();
  state.recent = [...state.openTabs];
  applyPrefs();
  state.panelOpen = state.prefs.panelOpen !== false;
  toggleChat(!!state.prefs.chatOpen);
  renderAll();
  logOutput("[intellicode] Workbench ready — local analysis engine active.");
  logOutput(`[intellicode] ${FILES.length} files, ${problemCounts().total} problem(s). Press Ctrl+K for commands.`);
  if (state.user) logOutput(`[account] Session restored for ${state.user.email}`);

  const ed = $("editor");
  ed.addEventListener("input", () => {
    const f = fileByPath(state.activePath);
    // Folded display text must never be written back as source.
    if (displayInfo(f)) return;
    f.code = ed.value;
    f.dirty = f.code !== f.savedCode;
    paintHighlight();
    syncScroll();
    clearTimeout(debounce);
    debounce = setTimeout(refreshAnalysis, 160);
  });
  ed.addEventListener("scroll", syncScroll);
  const cursorUpdate = () => { renderStatus(); renderBreadcrumbs(); renderGutter(); };
  ed.addEventListener("click", () => { collapseMulti(); cursorUpdate(); });
  ed.addEventListener("keyup", cursorUpdate);
  ed.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, editorContextItems());
  });
  ed.addEventListener("paste", (e) => {
    if (!displayInfo(fileByPath(state.activePath))) return;
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData)?.getData("text") || "";
    unfoldForEdit();
    if (text) {
      try { ed.setRangeText(text, ed.selectionStart, ed.selectionEnd, "end"); } catch { ed.value += text; }
      ed.dispatchEvent(new Event("input"));
    }
  });
  ed.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); addNextOccurrence(); return; }
    if (e.key === "Escape" && state.multi.length) { collapseMulti(); return; }
    if (multiEditKey(e)) return;
    // Any real edit in a folded file auto-unfolds first (byte-exact source).
    const mutating = !mod && !e.altKey && (e.key.length === 1 || ["Backspace", "Delete", "Enter", "Tab"].includes(e.key));
    if (mutating && displayInfo(fileByPath(state.activePath))) unfoldForEdit();
    if (e.key === "Tab") {
      e.preventDefault();
      const spaces = " ".repeat(state.prefs.tabSize);
      try { ed.setRangeText(spaces, ed.selectionStart, ed.selectionEnd, "end"); } catch { ed.value += spaces; }
      ed.dispatchEvent(new Event("input"));
    }
  });

  // Split editor — a real second editor bound to state.splitPath.
  const sed = $("split-editor");
  if (sed) {
    sed.addEventListener("input", () => {
      const sf = fileByPath(state.splitPath || state.activePath);
      if (!sf) return;
      sf.code = sed.value;
      sf.dirty = sf.code !== sf.savedCode;
      const sc = $("split-code");
      if (sc) sc.innerHTML = highlight(sf.code, sf.language);
      clearTimeout(debounce);
      debounce = setTimeout(() => { analyseAll(); renderAll(); }, 160);
    });
    sed.addEventListener("scroll", () => {
      const pre = sed.closest(".code-wrap")?.querySelector(".highlight");
      if (pre) { pre.scrollTop = sed.scrollTop; pre.scrollLeft = sed.scrollLeft; }
    });
    sed.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const spaces = " ".repeat(state.prefs.tabSize);
        try { sed.setRangeText(spaces, sed.selectionStart, sed.selectionEnd, "end"); } catch { sed.value += spaces; }
        sed.dispatchEvent(new Event("input"));
      }
    });
  }

  // Title bar
  document.querySelectorAll("[data-menu]").forEach((btn) =>
    btn.addEventListener("click", (e) => { e.stopPropagation(); titleMenus(btn.dataset.menu, btn); }));
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#menu-pop")) closeMenu();
  });
  $("title-search").addEventListener("click", () => openPalette());
  $("layout-sidebar").addEventListener("click", () => setView(state.view));
  $("layout-panel").addEventListener("click", () => setPanel(state.panelTab, !state.panelOpen));
  $("layout-chat").addEventListener("click", () => toggleChat());
  $("layout-customize").addEventListener("click", (e) => {
    e.stopPropagation();
    showMenu("layout", e.currentTarget, [
      { head: "Customize Layout" },
      { label: `${state.sidebarOpen ? "Hide" : "Show"} Primary Side Bar`, run: () => setView(state.view) },
      { label: `${state.panelOpen ? "Hide" : "Show"} Panel`, run: () => setPanel(state.panelTab, !state.panelOpen) },
      { label: `${state.chatOpen ? "Hide" : "Show"} Chat`, run: () => toggleChat() },
      { label: `${state.splitOpen ? "Close" : "Open"} Split Editor`, run: toggleSplit },
      { label: `${state.prefs.minimap ? "Hide" : "Show"} Minimap`, run: () => { state.prefs.minimap = !state.prefs.minimap; applyPrefs(); } },
    ]);
  });
  $("account-btn").addEventListener("click", (e) => { e.stopPropagation(); accountMenu(e.currentTarget); });
  $("settings-btn").addEventListener("click", (e) => { e.stopPropagation(); settingsMenu(e.currentTarget); });

  // Window controls — every dot works.
  $("win-close").addEventListener("click", () => {
    $("workbench-body").style.display = "none";
    $("statusbar").style.display = "none";
    $("window-closed").hidden = false;
    document.querySelector(".hero").scrollIntoView({ behavior: "smooth" });
  });
  $("window-reopen").addEventListener("click", () => {
    $("workbench-body").style.display = "";
    $("statusbar").style.display = "";
    $("window-closed").hidden = true;
    $("window").classList.remove("minimized");
    renderAll();
  });
  $("win-min").addEventListener("click", () => {
    const win = $("window");
    win.classList.toggle("minimized");
    if (!win.classList.contains("minimized")) renderAll();
  });
  $("win-max").addEventListener("click", async () => {
    const win = $("window");
    win.classList.remove("minimized");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (win.requestFullscreen) await win.requestFullscreen();
      else win.classList.toggle("maximized");
    } catch { win.classList.toggle("maximized"); }
    setTimeout(() => { renderAll(); drawMinimap(); }, 60);
  });

  // Editor actions / panel / chat
  $("split-btn").addEventListener("click", toggleSplit);
  $("split-close").addEventListener("click", toggleSplit);
  $("more-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    showMenu("more", e.currentTarget, [
      { label: "Format Document", key: "Shift+Alt+F", run: formatDocument },
      { label: "Find", key: "Ctrl+F", run: openFind },
      { label: "Explain with Chat", run: () => runAi("explain") },
      { label: "Export Report (JSON)", run: exportReport },
      "-",
      { label: "Close Editor", key: "Ctrl+W", run: () => state.specialTab ? closeSpecial() : closeTab(state.activePath) },
    ]);
  });
  $("panel-close").addEventListener("click", () => setPanel(state.panelTab, false));
  $("panel-max").addEventListener("click", () => {
    state.panelMax = !state.panelMax;
    if (state.panelMax) state.panelOpen = true;
    renderPanel();
  });
  $("panel-clear").addEventListener("click", () => {
    if (state.panelTab === "terminal") activeTerm().lines = [];
    else if (state.panelTab === "debug") state.debugLog = [];
    else if (state.panelTab === "output") state.output = [];
    else notify("Problems", "Fix the code to clear problems — or disable the Intellicode extension.", "info");
    renderPanel();
  });
  $("chat-close").addEventListener("click", () => toggleChat(false));
  $("chat-new").addEventListener("click", () => { chatLog.length = 0; renderChat(); });
  document.querySelectorAll("[data-ai]").forEach((btn) =>
    btn.addEventListener("click", () => runAi(btn.dataset.ai)));
  const sendChat = () => {
    const input = $("chat-input");
    const q = input.value.trim();
    if (!q) return;
    input.value = "";
    runAi("ask", q);
  };
  $("chat-send").addEventListener("click", sendChat);
  $("chat-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); }
  });

  // Find bar
  $("find-input").addEventListener("input", () => { state.findIndex = 0; updateFind(); });
  $("find-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") findStep(e.shiftKey ? -1 : 1);
    if (e.key === "Escape") $("findbar").hidden = true;
  });
  $("find-next").addEventListener("click", () => findStep(1));
  $("find-prev").addEventListener("click", () => findStep(-1));
  $("find-close").addEventListener("click", () => { $("findbar").hidden = true; ed.focus(); });
  const findToggle = (id, key) => {
    const btn = $(id);
    if (!btn) return;
    btn.addEventListener("click", () => {
      state.findOpts[key] = !state.findOpts[key];
      btn.classList.toggle("active", state.findOpts[key]);
      state.findIndex = 0;
      updateFind();
      $("find-input").focus();
    });
  };
  findToggle("find-case", "matchCase");
  findToggle("find-word", "wholeWord");
  findToggle("find-regex", "regex");
  const expandBtn = $("find-expand");
  if (expandBtn) expandBtn.addEventListener("click", () => {
    state.replaceOpen = !state.replaceOpen;
    $("replace-row").hidden = !state.replaceOpen;
    expandBtn.textContent = state.replaceOpen ? "▾" : "›";
  });
  const replaceOne = $("replace-one");
  if (replaceOne) replaceOne.addEventListener("click", doReplace);
  const replaceAll = $("replace-all");
  if (replaceAll) replaceAll.addEventListener("click", doReplaceAll);
  const replaceInput = $("replace-input");
  if (replaceInput) replaceInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") doReplace();
    if (e.key === "Escape") { $("findbar").hidden = true; ed.focus(); }
  });

  // Minimap click/drag to scroll
  const minimapJump = (e) => {
    const rect = $("minimap").getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    ed.scrollTop = ratio * ed.scrollHeight;
    syncScroll();
  };
  $("minimap").addEventListener("mousedown", (e) => {
    minimapJump(e);
    const move = (ev) => minimapJump(ev);
    const up = () => { document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up); };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });

  // Sashes
  dragSash($("sash-sidebar"), (e) => {
    const win = $("window").getBoundingClientRect();
    const width = Math.max(160, Math.min(480, e.clientX - win.left - 48));
    $("sidebar").style.width = `${width}px`;
  });
  dragSash($("sash-chat"), (e) => {
    const win = $("window").getBoundingClientRect();
    const width = Math.max(220, Math.min(560, win.right - e.clientX));
    $("chatbar").style.width = `${width}px`;
  });
  dragSash($("sash-panel"), (e) => {
    const area = $("editor-area").getBoundingClientRect();
    const height = Math.max(90, Math.min(area.height - 160, area.bottom - e.clientY));
    $("panel").style.flexBasis = `${height}px`;
  });

  // Palette
  $("palette-input").addEventListener("input", () => { paletteIndex = 0; renderPalette(); });
  $("palette-input").addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); paletteIndex = Math.min(paletteItems.length - 1, paletteIndex + 1); renderPalette(); }
    if (e.key === "ArrowUp") { e.preventDefault(); paletteIndex = Math.max(0, paletteIndex - 1); renderPalette(); }
    if (e.key === "Enter") runPalette(paletteIndex);
    if (e.key === "Escape") closePalette();
  });
  $("palette-backdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) closePalette(); });

  // Backend dialog
  $("dialog-cancel").addEventListener("click", () => { $("dialog-backdrop").hidden = true; });
  $("dialog-connect").addEventListener("click", connectBackend);
  $("dialog-backdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) $("dialog-backdrop").hidden = true; });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && e.shiftKey && key === "p") { e.preventDefault(); openPalette("commands"); }
    else if (mod && e.shiftKey && key === "o") { e.preventDefault(); openPalette("symbols"); }
    else if (mod && e.shiftKey && key === "t") { e.preventDefault(); state.view === "testing" ? setView("testing") : showView("testing"); }
    else if (mod && e.shiftKey && key === "e") { e.preventDefault(); state.view === "explorer" ? setView("explorer") : showView("explorer"); }
    else if (mod && e.shiftKey && key === "f") { e.preventDefault(); state.view === "search" ? setView("search") : showView("search"); }
    else if (mod && e.shiftKey && key === "g") { e.preventDefault(); state.view === "scm" ? setView("scm") : showView("scm"); }
    else if (mod && e.shiftKey && key === "d") { e.preventDefault(); state.view === "run" ? setView("run") : showView("run"); }
    else if (mod && e.shiftKey && key === "x") { e.preventDefault(); state.view === "extensions" ? setView("extensions") : showView("extensions"); }
    else if (mod && key === "g") { e.preventDefault(); openPalette("goto-line"); }
    else if (mod && key === "h") { e.preventDefault(); openFind(true); }
    else if (e.key === "F5") { e.preventDefault(); showView("run"); startRun(state.debugConfig); }
    else if (mod && key === "k") { e.preventDefault(); openPalette(); }
    else if (mod && key === "p") { e.preventDefault(); openPalette("files"); }
    else if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); if (!state.specialTab) saveFile(); }
    else if (mod && e.key.toLowerCase() === "b") { e.preventDefault(); setView(state.view); }
    else if (mod && e.key.toLowerCase() === "j") { e.preventDefault(); setPanel(state.panelTab, !state.panelOpen); }
    else if (mod && e.key === "`") { e.preventDefault(); setPanel("terminal", true); setTimeout(() => $("terminal-input")?.focus(), 30); }
    else if (mod && e.key.toLowerCase() === "f") { e.preventDefault(); openFind(); }
    else if (mod && e.key === ",") { e.preventDefault(); openSpecial("settings"); }
    else if (mod && e.key.toLowerCase() === "w") { e.preventDefault(); state.specialTab ? closeSpecial() : closeTab(state.activePath); }
    else if (mod && e.key === "\\") { e.preventDefault(); toggleSplit(); }
    else if (e.shiftKey && e.altKey && e.key.toLowerCase() === "f") { e.preventDefault(); formatDocument(); }
    else if (e.key === "Escape") { closeMenu(); closePalette(); closeContextMenu(); $("findbar").hidden = true; }
  });
  window.addEventListener("resize", drawMinimap);
  window.addEventListener("hashchange", applyRoute);
  applyRoute();
}

/* ── DOM upgrades (parse time; the script tags sit at the end of <body>) ──
   The split pane becomes a real editor (textarea + highlight overlay, the
   same construction as the main editor) and the find bar gains a replace
   row with Match Case / Whole Word / Regex toggles — all without touching
   index.html. */
(function upgradeWorkbenchDom() {
  const splitPane = document.getElementById("split-pane");
  if (splitPane && !document.getElementById("split-editor")) {
    splitPane.innerHTML = `
      <div class="split-head"><span id="split-title"></span>
        <button type="button" id="split-close" title="Close split">×</button></div>
      <div class="editor-scroll split-scroll">
        <div class="code-wrap">
          <pre class="highlight split-highlight" aria-hidden="true"><code id="split-code"></code></pre>
          <textarea id="split-editor" spellcheck="false" autocomplete="off" autocapitalize="off"
            aria-label="Split editor" wrap="off"></textarea>
        </div>
      </div>`;
  }
  const findbar = document.getElementById("findbar");
  if (findbar && !document.getElementById("replace-input")) {
    findbar.innerHTML = `
      <button type="button" id="find-expand" title="Toggle Replace (Ctrl+H)">›</button>
      <div class="find-col">
        <div class="find-row">
          <input id="find-input" type="text" placeholder="Find" aria-label="Find in file" />
          <button type="button" id="find-case" class="find-toggle" title="Match Case">Aa</button>
          <button type="button" id="find-word" class="find-toggle" title="Match Whole Word">ab</button>
          <button type="button" id="find-regex" class="find-toggle" title="Use Regular Expression">.*</button>
          <span id="find-count"></span>
          <button type="button" id="find-prev" title="Previous match (Shift+Enter)">↑</button>
          <button type="button" id="find-next" title="Next match (Enter)">↓</button>
          <button type="button" id="find-close" title="Close (Esc)">×</button>
        </div>
        <div class="find-row" id="replace-row" hidden>
          <input id="replace-input" type="text" placeholder="Replace" aria-label="Replace with" />
          <button type="button" id="replace-one" class="find-action" title="Replace the current match">Replace</button>
          <button type="button" id="replace-all" class="find-action" title="Replace all matches">Replace All</button>
        </div>
      </div>`;
  }
})();

document.addEventListener("DOMContentLoaded", init);
/* Test hooks (headless verification) */
window.__ic = {
  state, FILES, analyse, openFile, closeTab, setView, showView, setPanel, openPalette, runPalette,
  runTerminal, setTheme, openSpecial, submitAuth, signOut, toggleChat, runAi,
  problemCounts, applyPrefs, jumpToLine,
  applyRoute, parseRoute, openProblemInIde, runProblemTests, renderProblemsPage, renderProblemPage,
  /* workbench features */
  runFile, startRun, runTestingProblem, runAllTests, evaluateWatches, debugEval, addWatch, logDebug,
  toggleFold, toggleBreakpoint, computeFoldRegions, displayInfo, unfoldAllFolds, foldRegions,
  findMatches, findRegex, doReplace, doReplaceAll, openFind,
  newTerminal, switchTerminal, closeTerminal, activeTerm,
  openToSide, deleteFile, closeOthers, closeAllTabs, closeSavedTabs,
  showContextMenu, closeContextMenu, addNextOccurrence, paletteCommands, renderSplit,
};
