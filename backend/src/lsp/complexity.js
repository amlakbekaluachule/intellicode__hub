// Cyclomatic complexity analysis for the LSP-lite index.
//
// Extended McCabe: a function's complexity is 1 + its decision
// points, where decision points are `if`, `for`, `while`, `case`,
// `catch`, `&&`, `||`, and the ternary `?`. (`??` and `?.` are not
// branches and are never counted; `else` adds no path of its own.)
// Ratings follow the usual bands: 1–10 simple, 11–20 moderate,
// 21–50 complex, above 50 high-risk.
//
// Everything runs on the scanner's cleaned text (strings and comments
// blanked, offsets preserved), so an `if` inside a string literal or a
// comment is not a decision point. Decision points are attributed to
// the *innermost* enclosing function, so a nested function's branches
// do not inflate its outer function — each function is rated on the
// paths through its own body. Expression-bodied arrow functions have
// no brace span; their decision points belong to the enclosing
// function, which is where a reader meets them anyway.
//
// Limits, shared with the rest of LSP-lite: spans are found by
// declaration patterns, not a parser — a brace-heavy regex literal can
// confuse span matching, and dynamically created functions are
// invisible. The module reports what it can establish mechanically.

import { stripNoise } from './index.js';

const IDENT = '[A-Za-z_$][A-Za-z0-9_$]*';
const NOT_FUNCTIONS = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'with', 'else', 'do',
  'return', 'function', 'new', 'typeof',
]);

const SPAN_PATTERNS = [
  { kind: 'function', nameGroup: 1, re: new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s*\\*?\\s*(${IDENT})?\\s*\\([^)]*\\)\\s*\\{`, 'g') },
  { kind: 'function', nameGroup: 1, re: new RegExp(`(?:^|\\n)\\s*(?:export\\s+)?(?:const|let|var)\\s+(${IDENT})\\s*=\\s*(?:async\\s*)?(?:\\([^)]*\\)|${IDENT})\\s*=>\\s*\\{`, 'g') },
  { kind: 'method', nameGroup: 1, re: new RegExp(`(?:^|\\n)[ \\t]{2,}(?:async\\s+)?(?:get\\s+|set\\s+)?(${IDENT})\\s*\\([^)]*\\)\\s*\\{`, 'g') },
  { kind: 'function', nameGroup: 0, re: new RegExp(`(?:\\([^)]*\\)|${IDENT})\\s*=>\\s*\\{`, 'g') },
];

const DECISION_PATTERNS = [
  /\b(?:if|for|while|case|catch)\b/g,
  /&&|\|\|/g,
  /(?<!\?)\?(?![.?])/g, // ternary, excluding ?? and ?.
];

function rating(complexity) {
  if (complexity <= 10) return 'simple';
  if (complexity <= 20) return 'moderate';
  if (complexity <= 50) return 'complex';
  return 'high-risk';
}

function matchBrace(clean, openOffset) {
  let depth = 0;
  for (let i = openOffset; i < clean.length; i += 1) {
    if (clean[i] === '{') depth += 1;
    else if (clean[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return clean.length - 1; // unbalanced: the diagnostics pass reports it
}

function findSpans(clean) {
  const byOpen = new Map(); // offset of '{' -> span candidate
  for (const { kind, nameGroup, re } of SPAN_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(clean)) !== null) {
      const open = m.index + m[0].length - 1; // the '{' ends the match
      const name = nameGroup > 0 ? (m[nameGroup] ?? null) : null;
      if (name && NOT_FUNCTIONS.has(name)) continue;
      const existing = byOpen.get(open);
      if (!existing || (name && !existing.name)) {
        byOpen.set(open, { name: name ?? '(anonymous)', kind, start: open });
      }
    }
  }
  const spans = [...byOpen.values()];
  for (const span of spans) span.end = matchBrace(clean, span.start);
  return spans.sort((a, b) => a.start - b.start);
}

function decisionOffsets(clean) {
  const offsets = [];
  for (const re of DECISION_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(clean)) !== null) offsets.push(m.index);
  }
  return offsets;
}

function lineOf(text, offset) {
  let line = 0;
  for (let i = 0; i < offset; i += 1) if (text[i] === '\n') line += 1;
  return line;
}

export function analyzeComplexity(uri, text) {
  const clean = stripNoise(text);
  const spans = findSpans(clean);
  const decisions = decisionOffsets(clean);

  const counts = spans.map(() => 0);
  let topLevelDecisions = 0;
  for (const offset of decisions) {
    let best = -1;
    let bestSize = Infinity;
    for (let i = 0; i < spans.length; i += 1) {
      const s = spans[i];
      if (s.start < offset && offset < s.end && s.end - s.start < bestSize) {
        best = i;
        bestSize = s.end - s.start;
      }
    }
    if (best === -1) topLevelDecisions += 1;
    else counts[best] += 1;
  }

  const functions = spans.map((s, i) => {
    const complexity = 1 + counts[i];
    return {
      name: s.name,
      kind: s.kind,
      uri,
      line: lineOf(clean, s.start),
      complexity,
      decisions: counts[i],
      rating: rating(complexity),
    };
  }).sort((a, b) => b.complexity - a.complexity || a.line - b.line);

  const complexities = functions.map((f) => f.complexity);
  return {
    uri,
    functions,
    summary: {
      functionCount: functions.length,
      max: complexities.length ? Math.max(...complexities) : 0,
      average: complexities.length
        ? Math.round((complexities.reduce((a, b) => a + b, 0) / complexities.length) * 100) / 100
        : 0,
      overThreshold: functions.filter((f) => f.complexity > 10).length,
      topLevelDecisions,
    },
  };
}
