# ADR 0007: Ollama Cloud for AI Mood Generation

## Status

Accepted (2026-12-07)

## Context

ADR-0005 chose Z.AI (Zhipu) for the AI mood-generation feature. The Z.AI account is no longer in use; the team now holds an Ollama Cloud API key. The feature's contract is unchanged: a natural-language mood in, a validated 5-role hex palette out. Only the provider and transport details change.

## Decision

Use Ollama Cloud's OpenAI-compatible endpoint via plain `fetch` (no SDK):

- **Model:** `glm-5.3-flash` — the same GLM family and flash tier as the departing `glm-4.7-flash`: cheap and fast for a trivial "mood → 5 hex codes as JSON" task. 18B active parameters. Deeper models (`glm-5.3`, `minimax-m3-pro` etc.) are overkill for a ~80-token JSON payload.
- **Endpoint:** `https://ollama.com/v1/chat/completions`, authenticated with an API key from `https://ollama.com/settings/keys` as a `Bearer` token. Direct cloud access — no local Ollama install involved.
- **Transport:** plain `fetch`, no `openai` SDK. Same rationale as ADR-0005: the flow is a thin "send prompt → read text → strip fences → Zod-validate" wrapper, and the 5-key JSON contract is owned entirely by our Zod schema. Ollama Cloud's response is standard OpenAI shape (`choices[0].message.content`), so the existing parse-and-validate pattern carries over unchanged.
- **Env var:** `OLLAMA_API_KEY` (matches Ollama's own documentation recommendation).
- **Reasoning guard:** `reasoning_effort: "low"` replaces Z.AI's `thinking: { type: "disabled" }`. Ollama's OpenAI-compat endpoint has no `thinking` field, and `glm-5.3-flash` **cannot disable thinking at all** — verified 2026-12-07 via `/api/show`: thinking levels are `"low"`, `"high"`, `"max"`, default `"max"`. Per Ollama's documented resolution rules, an unsupported level resolves to the model default — so `"none"` would silently select `"max"` thinking, the opposite of intent and the exact shape of the 2026-06-16 glm-4.7-flash incident (reasoning consumed the token budget → `content` empty → `INVALID_FORMAT`); live evidence showed reasoning traces present under `"none"`. `"low"` is a supported, minimal level. Residual bad parses remain handled by Zod + the single retry.
- **JSON mode:** `response_format: { type: "json_object" }` is now used — JSON mode is documented-supported on Ollama Cloud's `/v1` endpoint, where it was unconfirmed on Z.AI and deliberately omitted. Schema-enforced *structured outputs* are NOT supported in the cloud, so the Zod `PaletteResponseSchema` remains the load-bearing wall (ADR-0006) and the code-fence strip stays as a safety net.

ADR-0004 (English-only system prompt for English JSON keys) remains provider-independent and carries over unchanged. ADR-0006 (Upstash rate limiting) is unaffected — the provider call sits behind the limiter exactly as before, and Ollama's documented rate-limit signal is the same HTTP 429 already mapped to `QUOTA_EXCEEDED`.

## Considered Options

- **Ollama Cloud `glm-5.3-flash` via `fetch` (chosen)** — same family/flash tier as the previous provider; zero new dependencies; JSON mode now available.
- **Ollama Cloud `gpt-oss:20b`** — rejected: thinking cannot be fully disabled (`"none"` → `"low"`), recreating the token-budget failure mode we explicitly guard against.
- **Ollama Cloud `gemma4:31b` / `mimo-v2.6-flash`** — viable fallbacks, but slower or less aligned with the prior model's behavior than glm-5.3-flash.
- **`openai` npm SDK against Ollama** — rejected again: adds a dependency for unused surface while the response contract is fully owned by Zod.
- **Keep Z.AI** — rejected: the account is no longer in use.

## Consequences

- Application requires an `OLLAMA_API_KEY` environment variable (replaces `ZAI_API_KEY`); the same value must be set on Vercel for Production + Preview.
- Ollama Cloud model IDs occasionally get retired (see Ollama's cloud model lifecycle page). The model is pinned as a constant; a retired ID surfaces as HTTP 404 → `GENERIC` (retryable), so monitoring/swap responsibility is manual and deliberate.
- Privacy upgrade: Ollama Cloud operates under a zero-data-retention policy (prompts/responses processed transiently, not stored or used for training).
- Supersedes ADR-0005.
