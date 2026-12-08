// THROWAWAY DIAGNOSTIC SCRIPT — delete after diagnosis.
// Replicates the Ollama Cloud call from src/app/actions/generate-palette.ts but
// prints the FULL response/error instead of swallowing it. Use to debug key/
// endpoint/auth issues on first run after the provider swap.
// Also queries /api/show first to print the model's thinking metadata —
// verifies whether `reasoning_effort: "none"` can actually disable thinking
// for this model (see ADR-0007).

import { readFileSync } from "node:fs";

const OLLAMA_MODEL = "glm-5.3-flash";
const OLLAMA_CHAT_ENDPOINT = "https://ollama.com/v1/chat/completions";
const OLLAMA_SHOW_ENDPOINT = "https://ollama.com/api/show";

// Load key from .env.local
const envContent = readFileSync(".env.local", "utf-8");
const match = envContent.match(/OLLAMA_API_KEY=(.+)/);
const apiKey = match ? match[1].trim() : null;

console.log("[DEBUG] Key present:", apiKey ? `yes (${apiKey.length} chars)` : "NO");
if (!apiKey) {
  console.error("[DEBUG] No OLLAMA_API_KEY found in .env.local");
  process.exit(1);
}

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${apiKey}`,
};

// 1. Inspect the model's thinking metadata (best-effort).
console.log(`\n[DEBUG] Querying /api/show for thinking metadata (model: ${OLLAMA_MODEL})...`);
try {
  const showRes = await fetch(OLLAMA_SHOW_ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ model: OLLAMA_MODEL }),
  });
  if (showRes.ok) {
    const show = await showRes.json();
    console.log("[DEBUG] thinking metadata:", JSON.stringify(show.thinking, null, 2));
  } else {
    console.warn(`[DEBUG] /api/show returned HTTP ${showRes.status} (non-fatal)`);
  }
} catch (err) {
  console.warn("[DEBUG] /api/show failed (non-fatal):", err?.message);
}

const body = {
  model: OLLAMA_MODEL,
  messages: [
    {
      role: "system",
      content:
        'Return ONLY a JSON object with keys primary, secondary, accent, background, surface, each a hex color like "#FF5733".',
    },
    { role: "user", content: 'Mood: "warm sunset"' },
  ],
  temperature: 0.7,
  max_tokens: 256,
  // Matches production (ADR-0007): minimal supported reasoning level, JSON mode on.
  reasoning_effort: "low",
  response_format: { type: "json_object" },
};

console.log(
  `\n[DEBUG] Calling Ollama Cloud (model: ${OLLAMA_MODEL}, endpoint: ${OLLAMA_CHAT_ENDPOINT})...`
);

try {
  const res = await fetch(OLLAMA_CHAT_ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  console.log("[DEBUG] HTTP status:", res.status, res.statusText);
  const text = await res.text();

  if (!res.ok) {
    console.error("[DEBUG] === NON-OK RESPONSE BODY ===");
    console.error(text);
    process.exit(2);
  }

  console.log("[DEBUG] SUCCESS — response text:");
  console.log(text);
} catch (err) {
  console.error("\n[DEBUG] === ERROR CAUGHT ===");
  console.error("Name:   ", err?.name);
  console.error("Message:", err?.message);
  if (err?.cause) console.error("Cause:  ", err.cause);
  process.exit(3);
}
