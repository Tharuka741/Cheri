import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { OpenRouterConfigError, OpenRouterRequestError } from "@/lib/chat/openrouter";
import { resolveTimeZone } from "@/lib/chat/context";
import { GenerationBadRequestError, GenerationNotFoundError, runChatGeneration, type GenerationKind } from "@/lib/chat/generate";

/**
 * Server-authoritative chat endpoint — see lib/chat/generate.ts for the full
 * design rationale. This handler's only jobs: parse the minimal request,
 * verify the session, enforce rate limits, and translate the result into an
 * HTTP response. It never reads companion/conversation/message/memory data
 * itself, and never sees anything from the client beyond companionId + kind
 * (+ the browser's timezone, which only shapes this user's own companion's
 * sense of time) — everything else is resolved server-side, from Supabase, in
 * runChatGeneration.
 */

const VALID_KINDS: GenerationKind[] = ["reply", "opening", "proactive"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ChatRequestBody {
  companionId?: unknown;
  kind?: unknown;
  /** The browser's IANA timezone. Only affects this user's own companion's sense of time; validated, with a Sri Lanka fallback. */
  timeZone?: unknown;
}

export async function POST(request: Request) {
  let body: ChatRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const companionId = body.companionId;
  const kind = body.kind;
  if (typeof companionId !== "string" || !UUID_RE.test(companionId)) {
    return NextResponse.json({ error: "Missing or invalid companionId." }, { status: 400 });
  }
  if (typeof kind !== "string" || !VALID_KINDS.includes(kind as GenerationKind)) {
    return NextResponse.json({ error: "Missing or invalid kind." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  // Rejected before any DB read beyond identity, and well before any
  // OpenRouter call — satisfies "unauthorized/over-limit requests must be
  // rejected before an OpenRouter request is made" for the cost-abuse case
  // the same way the ownership checks below satisfy it for the
  // cross-user-access case.
  const rateLimit = await checkRateLimit({
    userId: user.id,
    isAnonymous: user.is_anonymous ?? false,
    ip: getClientIp(request),
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429, headers: rateLimit.retryAfterSeconds ? { "Retry-After": String(rateLimit.retryAfterSeconds) } : undefined }
    );
  }

  try {
    const result = await runChatGeneration({
      supabase,
      userId: user.id,
      companionId,
      kind: kind as GenerationKind,
      timeZone: resolveTimeZone(body.timeZone),
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof GenerationNotFoundError) {
      // Deliberately the same shape/status whether the companion doesn't
      // exist or belongs to someone else — see generate.ts.
      return NextResponse.json({ error: "Companion not found." }, { status: 404 });
    }
    if (err instanceof GenerationBadRequestError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof OpenRouterConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    if (err instanceof OpenRouterRequestError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    // Never log message content/history/memory — only structural metadata.
    console.error("[/api/chat] unexpected error", { companionId, kind, error: err instanceof Error ? err.message : err });
    return NextResponse.json({ error: "Unexpected error contacting the AI model." }, { status: 500 });
  }
}
