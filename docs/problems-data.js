/* Intellicode Hub — problem-set data for the static browser demo.
 *
 * Self-contained, no build step, no dependencies. Load before app.js:
 *   <script src="problems-data.js"></script>
 *
 * Exposes a single global wrapper object:
 *   ICHProblems = { list: [ <problem>, ... ], byId: function (id) -> problem | undefined }
 *
 * Problem shape:
 *   {
 *     id: string,                                  // unique, kebab-case
 *     title: string,
 *     difficulty: "Easy" | "Medium" | "Hard",
 *     topics: [string, ...],
 *     statement: string,                           // markdown-lite plain text
 *     starterCode: string,                         // defines the function/class the cases call
 *     cases: [
 *       { name: string, call: string, expected: <any JSON value>, hidden?: true },
 *       ...
 *     ]
 *   }
 *
 * Judging convention (same as the backend problem engine): a case's `call`
 * is a JavaScript expression string evaluated AFTER the learner's code, and
 * the returned value is deep-compared against `expected`. Cases flagged
 * `hidden: true` carry their call/expected here because this demo judges
 * locally — the UI should report pass/fail only for hidden cases and never
 * display their call or expected value.
 *
 * The first three problems mirror the backend seed problems in
 * backend/src/problems/engine.js (SEED_PROBLEMS) exactly — same id, title,
 * statement, starterCode, and cases (call expressions, expected values, and
 * hidden flags). Two normalizations for this demo's shape: difficulty is
 * capitalized ("Easy" etc. instead of the backend's lowercase), and `topics`
 * are added because the backend seed has no topics field. The remaining
 * problems are original to this demo, in the identical shape.
 */
var ICHProblems = (function () {
  "use strict";

  var list = [
    /* ─── Mirrored from the backend seed problems (engine.js) ─── */
    {
      id: "two-sum",
      title: "Two Sum",
      difficulty: "Easy",
      topics: ["Array", "Hash Table"],
      statement: "Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`. Exactly one solution exists; return the indices in ascending order.",
      starterCode: "function twoSum(nums, target) {\n  // your code here\n}",
      cases: [
        { name: "basic", call: "twoSum([2, 7, 11, 15], 9)", expected: [0, 1] },
        { name: "later pair", call: "twoSum([3, 2, 4], 6)", expected: [1, 2] },
        { name: "duplicates", call: "twoSum([3, 3], 6)", expected: [0, 1], hidden: true },
        { name: "negatives", call: "twoSum([-1, -2, -3, -4, -5], -8)", expected: [2, 4], hidden: true },
        { name: "large values", call: "twoSum([1000000, 5, 999999], 1999999)", expected: [0, 2], hidden: true }
      ]
    },
    {
      id: "valid-brackets",
      title: "Valid Brackets",
      difficulty: "Easy",
      topics: ["String", "Stack"],
      statement: "Given a string `s` containing only () [] {}, return true if the brackets are balanced and correctly nested, false otherwise.",
      starterCode: "function isValid(s) {\n  // your code here\n}",
      cases: [
        { name: "simple pair", call: "isValid(\"()\")", expected: true },
        { name: "nested", call: "isValid(\"({[]})\")", expected: true },
        { name: "mismatched", call: "isValid(\"(]\")", expected: false },
        { name: "unclosed", call: "isValid(\"(((\")", expected: false, hidden: true },
        { name: "empty string", call: "isValid(\"\")", expected: true, hidden: true },
        { name: "interleaved wrong order", call: "isValid(\"([)]\")", expected: false, hidden: true }
      ]
    },
    {
      id: "max-profit",
      title: "Best Time to Buy and Sell Stock",
      difficulty: "Medium",
      topics: ["Array", "Dynamic Programming"],
      statement: "Given `prices` where prices[i] is the price on day i, return the maximum profit from one buy followed by one sell. Return 0 if no profit is possible.",
      starterCode: "function maxProfit(prices) {\n  // your code here\n}",
      cases: [
        { name: "classic", call: "maxProfit([7, 1, 5, 3, 6, 4])", expected: 5 },
        { name: "falling market", call: "maxProfit([7, 6, 4, 3, 1])", expected: 0 },
        { name: "single day", call: "maxProfit([5])", expected: 0, hidden: true },
        { name: "buy at the dip", call: "maxProfit([2, 4, 1, 7])", expected: 6, hidden: true },
        { name: "late rally", call: "maxProfit([3, 3, 5, 0, 0, 3, 1, 4])", expected: 4, hidden: true }
      ]
    },

    /* ─── Original problems for this demo, same shape ─── */
    {
      id: "binary-search",
      title: "Binary Search",
      difficulty: "Easy",
      topics: ["Array", "Binary Search"],
      statement: "Given an array of integers `nums` sorted in ascending order with no duplicates, and an integer `target`, return the index of `target` in `nums`, or -1 if it is not present.\n\nAim for O(log n) time: repeatedly halve the range that could still contain the target instead of scanning the whole array.",
      starterCode: "function binarySearch(nums, target) {\n  // your code here\n}",
      cases: [
        { name: "middle hit", call: "binarySearch([-1, 0, 3, 5, 9, 12], 9)", expected: 4 },
        { name: "first element", call: "binarySearch([-1, 0, 3, 5, 9, 12], -1)", expected: 0 },
        { name: "last element", call: "binarySearch([-1, 0, 3, 5, 9, 12], 12)", expected: 5 },
        { name: "absent value", call: "binarySearch([-1, 0, 3, 5, 9, 12], 2)", expected: -1 },
        { name: "empty array", call: "binarySearch([], 5)", expected: -1, hidden: true },
        { name: "single element hit", call: "binarySearch([7], 7)", expected: 0, hidden: true }
      ]
    },
    {
      id: "reverse-linked-list",
      title: "Reverse Linked List (Array Form)",
      difficulty: "Easy",
      topics: ["Linked List", "Array", "Two Pointers"],
      statement: "A singly linked list is given in array form: `values[0]` is the head node's value, `values[1]` is the next node's value, and so on.\n\nReturn a NEW array holding the values in reverse order — the result of reversing the list's links. Do not rely on mutating the input array in place; the returned array is what is checked.",
      starterCode: "function reverseList(values) {\n  // your code here\n}",
      cases: [
        { name: "five nodes", call: "reverseList([1, 2, 3, 4, 5])", expected: [5, 4, 3, 2, 1] },
        { name: "two nodes", call: "reverseList([1, 2])", expected: [2, 1] },
        { name: "single node", call: "reverseList([42])", expected: [42] },
        { name: "empty list", call: "reverseList([])", expected: [], hidden: true },
        { name: "duplicate values", call: "reverseList([1, 1, 2, 1])", expected: [1, 2, 1, 1], hidden: true }
      ]
    },
    {
      id: "merge-intervals",
      title: "Merge Intervals",
      difficulty: "Medium",
      topics: ["Array", "Sorting", "Intervals"],
      statement: "Given an array of `intervals`, where each interval is `[start, end]`, merge every pair of intervals that overlap or touch (the next interval starts at or before the current merged interval ends).\n\nReturn the merged intervals sorted by start. An empty input returns an empty array.",
      starterCode: "function mergeIntervals(intervals) {\n  // your code here\n}",
      cases: [
        { name: "classic overlaps", call: "mergeIntervals([[1, 3], [2, 6], [8, 10], [15, 18]])", expected: [[1, 6], [8, 10], [15, 18]] },
        { name: "touching intervals merge", call: "mergeIntervals([[1, 4], [4, 5]])", expected: [[1, 5]] },
        { name: "unsorted input", call: "mergeIntervals([[8, 10], [1, 3], [2, 6], [15, 18]])", expected: [[1, 6], [8, 10], [15, 18]] },
        { name: "single interval", call: "mergeIntervals([[5, 7]])", expected: [[5, 7]] },
        { name: "fully nested", call: "mergeIntervals([[1, 10], [2, 5], [3, 4]])", expected: [[1, 10]], hidden: true },
        { name: "empty input", call: "mergeIntervals([])", expected: [], hidden: true }
      ]
    },
    {
      id: "word-frequency",
      title: "Word Frequency",
      difficulty: "Medium",
      topics: ["String", "Hash Table", "Counting"],
      statement: "Given a string `text`, return an object mapping each word to how many times it occurs.\n\nWords are separated by whitespace. Counting is case-insensitive, so every key is lowercase, and the punctuation characters . , ! ? ; : ' \" are stripped wherever they appear (so \"Hello,\" and \"hello\" are the same word). An empty string returns an empty object.",
      starterCode: "function wordFrequency(text) {\n  // your code here\n}",
      cases: [
        { name: "simple counts", call: "wordFrequency(\"the cat sat on the mat\")", expected: { "the": 2, "cat": 1, "sat": 1, "on": 1, "mat": 1 } },
        { name: "case insensitive", call: "wordFrequency(\"Dog dog DOG\")", expected: { "dog": 3 } },
        { name: "punctuation stripped", call: "wordFrequency(\"Hello, world! Hello.\")", expected: { "hello": 2, "world": 1 } },
        { name: "single word", call: "wordFrequency(\"hello\")", expected: { "hello": 1 } },
        { name: "empty string", call: "wordFrequency(\"\")", expected: {}, hidden: true },
        { name: "mixed case and punctuation", call: "wordFrequency(\"One fish, two fish; red fish, blue fish.\")", expected: { "one": 1, "fish": 4, "two": 1, "red": 1, "blue": 1 }, hidden: true }
      ]
    },
    {
      id: "lru-cache",
      title: "LRU Cache",
      difficulty: "Hard",
      topics: ["Hash Table", "Design", "Ordered Map"],
      statement: "Design a least-recently-used (LRU) cache with a fixed positive `capacity`, as a class:\n\n- `new LRUCache(capacity)` creates the cache.\n- `get(key)` returns the value stored under `key`, or -1 if the key is absent. A successful get makes that key the most recently used.\n- `put(key, value)` stores `value` under `key` (updating it if present) and makes the key the most recently used. If inserting a new key would exceed the capacity, evict the least recently used key first.\n\nBoth operations should run in O(1) average time. Hint: JavaScript's Map preserves insertion order.",
      starterCode: "class LRUCache {\n  constructor(capacity) {\n    // your code here\n  }\n\n  get(key) {\n    // your code here\n  }\n\n  put(key, value) {\n    // your code here\n  }\n}",
      cases: [
        {
          name: "classic eviction",
          call: "(() => { const c = new LRUCache(2); c.put(1, 1); c.put(2, 2); const a = c.get(1); c.put(3, 3); const b = c.get(2); c.put(4, 4); const d = c.get(1); const e = c.get(3); const f = c.get(4); return [a, b, d, e, f]; })()",
          expected: [1, -1, -1, 3, 4]
        },
        {
          name: "get on missing key",
          call: "(() => { const c = new LRUCache(2); return c.get(99); })()",
          expected: -1
        },
        {
          name: "put updates existing key",
          call: "(() => { const c = new LRUCache(2); c.put(1, 1); c.put(1, 10); return c.get(1); })()",
          expected: 10
        },
        {
          name: "get refreshes recency",
          call: "(() => { const c = new LRUCache(2); c.put(1, 1); c.put(2, 2); c.get(1); c.put(3, 3); return [c.get(1), c.get(2), c.get(3)]; })()",
          expected: [1, -1, 3],
          hidden: true
        },
        {
          name: "capacity one",
          call: "(() => { const c = new LRUCache(1); c.put(1, 1); c.put(2, 2); return [c.get(1), c.get(2)]; })()",
          expected: [-1, 2],
          hidden: true
        },
        {
          name: "update refreshes recency",
          call: "(() => { const c = new LRUCache(2); c.put(1, 1); c.put(2, 2); c.put(1, 100); c.put(3, 3); return [c.get(1), c.get(2), c.get(3)]; })()",
          expected: [100, -1, 3],
          hidden: true
        }
      ]
    }
  ];

  function byId(id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return undefined;
  }

  return { list: list, byId: byId };
})();

if (typeof globalThis !== "undefined") {
  globalThis.ICHProblems = ICHProblems;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = ICHProblems;
}
