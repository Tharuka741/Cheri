// Server-only: holds the OpenRouter API key. Only ever imported from
// app/api/chat/route.ts, never from client components.

const DEFAULT_MODEL = "google/gemma-4-31b-it";
const DEFAULT_TEMPERATURE = 1;
// Bumped from 400: structured JSON output (message array + occasional
// memoryUpdate) needs headroom beyond a single plain-text reply, or
// truncation mid-JSON becomes more likely — see the structured-output spike
// notes in PROGRESS.md.
const DEFAULT_MAX_TOKENS = 500;
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatCompletionUsage {
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  usage: ChatCompletionUsage;
}

export class OpenRouterConfigError extends Error {}
export class OpenRouterRequestError extends Error {}

function parseEnvNumber(value: string | undefined, fallback: number): number {
  const parsed = value ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function createChatCompletion(messages: ChatMessage[]): Promise<ChatCompletionResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new OpenRouterConfigError(
      "OPENROUTER_API_KEY is not set. Add it to .env.local (see .env.example) to enable real companion replies."
    );
  }
  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  const temperature = parseEnvNumber(process.env.OPENROUTER_TEMPERATURE, DEFAULT_TEMPERATURE);
  const maxTokens = parseEnvNumber(process.env.OPENROUTER_MAX_TOKENS, DEFAULT_MAX_TOKENS);

  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Purely informational (OpenRouter's own app-identification header,
      // not a redirect/callback target) — still env-configurable rather
      // than hardcoded, per the same "don't hardcode the domain" rule
      // applied everywhere else in this pass. Was hardcoded to a stale
      // placeholder domain before; fixed as part of this pass.
      "HTTP-Referer": process.env.OPENROUTER_APP_URL || "https://cheriai.co",
      "X-Title": "Chèri",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new OpenRouterRequestError(
      `OpenRouter request failed (${response.status}): ${body || response.statusText}`
    );
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new OpenRouterRequestError("OpenRouter returned an empty response.");
  }
  return {
    content: content.trim(),
    model,
    usage: {
      prompt_tokens: data?.usage?.prompt_tokens ?? null,
      completion_tokens: data?.usage?.completion_tokens ?? null,
      total_tokens: data?.usage?.total_tokens ?? null,
    },
  };
}
