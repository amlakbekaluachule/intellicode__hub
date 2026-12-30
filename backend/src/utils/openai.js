// AI helper. With OPENAI_API_KEY set it calls the OpenAI chat API; without
// one it falls back to a local heuristic so the editor still works offline.

const callOpenAI = async (system, user) => {
  // Bound the wait: a hung upstream used to hold the request (and its
  // socket) open forever. OPENAI_TIMEOUT_MS overrides the 15s default.
  const timeoutMs = Number(process.env.OPENAI_TIMEOUT_MS) || 15000;
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`OpenAI API error (${response.status})`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || "";
};

const localExplain = (code) => {
  const lines = code.split("\n").filter((l) => l.trim()).length;
  const functions = (code.match(/function\s+\w+|const\s+\w+\s*=\s*(\(|async)/g) || []).length;
  const imports = (code.match(/^\s*(import|const .*require\()/gm) || []).length;
  return (
    `This snippet has ${lines} non-empty line(s), ${functions} function definition(s), ` +
    `and ${imports} import(s). Set OPENAI_API_KEY in backend/.env for a full AI explanation.`
  );
};

const localComplete = (code) =>
  `${code.trimEnd()}\n// TODO: continue here — set OPENAI_API_KEY in backend/.env for AI completions.\n`;

export const explainCodeWithAI = async (code) => {
  if (!process.env.OPENAI_API_KEY) return localExplain(code);
  return callOpenAI("You explain code clearly and concisely for a developer.", `Explain this code:\n\n${code}`);
};

export const completeCodeWithAI = async (code) => {
  if (!process.env.OPENAI_API_KEY) return localComplete(code);
  return callOpenAI(
    "You complete code. Reply with only the completed code, no markdown fences.",
    `Complete this code:\n\n${code}`
  );
};
