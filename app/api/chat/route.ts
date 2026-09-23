import { NextResponse } from "next/server";
import {
  createChatCompletion,
  OpenRouterConfigError,
  OpenRouterRequestError,
  type ChatMessage,
} from "@/lib/chat/openrouter";
import { buildSystemPrompt } from "@/lib/chat/personas";
import { isPersonalityId } from "@/lib/personalities";
import { isAppLocale } from "@/lib/i18n/config";
import {
  formatMemoryBlock,
  formatReadStateBlock,
  formatTimeBlock,
  PROACTIVE_CONTRACT,
  REPLY_CONTRACT,
  REPLY_CONTRACT_WITH_MEMORY,
  type LocalTimeContext,
  type ReadStateContext,
} from "@/lib/chat/context";
import { parseProactiveJson, parseReplyJson } from "@/lib/chat/structured-output";
import type { CompanionMemory } from "@/types/database";

type RequestKind = "reply" | "proactive";

interface ChatRequestBody {
  name: string;
  personality: string;
  backstory: string;
  locale: string;
  history: { role: "user" | "assistant"; content: string }[];
  kind?: RequestKind;
  memory?: CompanionMemory | null;
  memoryDigestDue?: boolean;
  readState?: ReadStateContext;
  localTime?: LocalTimeContext;
  proactiveHint?: string;
}

export async function POST(request: Request) {
  let body: ChatRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { name, personality, backstory, locale, history } = body;
  const kind: RequestKind = body.kind === "proactive" ? "proactive" : "reply";

  if (!name || !personality || !isPersonalityId(personality) || !Array.isArray(history) || history.length === 0) {
    return NextResponse.json({ error: "Missing or invalid fields." }, { status: 400 });
  }

  const contextBlocks = [
    formatMemoryBlock(body.memory),
    kind === "reply" ? formatReadStateBlock(body.readState) : "",
    kind === "proactive" ? formatTimeBlock(body.localTime) : "",
    kind === "proactive" && body.proactiveHint ? `Why this moment might be worth reaching out: ${body.proactiveHint}` : "",
  ].filter(Boolean);

  const contract =
    kind === "proactive" ? PROACTIVE_CONTRACT : body.memoryDigestDue ? REPLY_CONTRACT_WITH_MEMORY : REPLY_CONTRACT;

  const systemPrompt = [
    buildSystemPrompt(personality, name, backstory ?? "", isAppLocale(locale) ? locale : "en"),
    ...contextBlocks,
    contract,
  ].join("\n\n");

  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...history];

  try {
    const completion = await createChatCompletion(messages);

    if (kind === "proactive") {
      const decision = parseProactiveJson(completion.content);
      return NextResponse.json({
        type: decision.type,
        messages: decision.messages,
        model: completion.model,
        usage: completion.usage,
      });
    }

    const reply = parseReplyJson(completion.content);
    return NextResponse.json({
      messages: reply.messages,
      memoryUpdate: reply.memoryUpdate,
      model: completion.model,
      usage: completion.usage,
    });
  } catch (err) {
    if (err instanceof OpenRouterConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    if (err instanceof OpenRouterRequestError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    if (kind === "proactive") {
      // A malformed/failed proactive decision should never surface as a user-facing
      // error — it just means "say nothing this time".
      return NextResponse.json({ type: "none" });
    }
    return NextResponse.json({ error: "Unexpected error contacting the AI model." }, { status: 500 });
  }
}
