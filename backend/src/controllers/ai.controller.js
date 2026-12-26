import { completeCodeWithAI, explainCodeWithAI } from "../utils/openai.js";

const handler = (fn, key) => async (req, res, next) => {
  const code = req.body?.code ?? req.body?.prompt;
  if (!code?.trim()) {
    return res.status(400).json({ error: "Code input is required" });
  }
  try {
    return res.status(200).json({ [key]: await fn(code) });
  } catch (err) {
    return next(err);
  }
};

export const completeCode = handler(completeCodeWithAI, "completion");
export const explainCode = handler(explainCodeWithAI, "explanation");
