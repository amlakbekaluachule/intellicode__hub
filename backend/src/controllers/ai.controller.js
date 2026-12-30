import { completeCodeWithAI, explainCodeWithAI } from "../utils/openai.js";

// The type check must run before any string method is called on the
// input: `code.trim()` on a number/object used to throw here, before
// the try/catch, and an async Express 4 handler that throws outside a
// try/catch rejects unhandled — which is fatal to the Node process.
const handler = (fn, key) => async (req, res, next) => {
  try {
    const code = req.body?.code ?? req.body?.prompt;
    if (code !== undefined && code !== null && typeof code !== "string") {
      return res.status(400).json({ error: "Code input must be a string" });
    }
    if (!code?.trim()) {
      return res.status(400).json({ error: "Code input is required" });
    }
    return res.status(200).json({ [key]: await fn(code) });
  } catch (err) {
    return next(err);
  }
};

export const completeCode = handler(completeCodeWithAI, "completion");
export const explainCode = handler(explainCodeWithAI, "explanation");
