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

interface ChatRequestBody {
  name: string;
  personality: string;
  backstory: string;
  locale: string;
  history: { role: "user" | "assistant"; content: string }[];
  message: string;
}

export async function POST(request: Request) {
  let body: ChatRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { name, personality, backstory, locale, history, message } = body;
  if (!name || !personality || !isPersonalityId(personality) || !message?.trim()) {
    return NextResponse.json({ error: "Missing or invalid fields." }, { status: 400 });
  }

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: buildSystemPrompt(personality, name, backstory ?? "", isAppLocale(locale) ? locale : "en"),
    },
    ...(Array.isArray(history) ? history : []),
    { role: "user", content: message },
  ];

  try {
    const reply = await createChatCompletion(messages);
    return NextResponse.json({ reply });
  } catch (err) {
    if (err instanceof OpenRouterConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    if (err instanceof OpenRouterRequestError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json({ error: "Unexpected error contacting the AI model." }, { status: 500 });
  }
}
