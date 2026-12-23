import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { Companion, CompanionMemory, Conversation, Message } from "@/types/database";
import { isAppLocale } from "@/lib/i18n/config";
import { isPersonalityId } from "@/lib/personalities";
import { buildSystemPrompt } from "@/lib/chat/personas";
import {
  createChatCompletion,
  OpenRouterConfigError,
  OpenRouterRequestError,
  type ChatMessage,
} from "@/lib/chat/openrouter";
import { parseProactiveJson, parseReplyJson } from "@/lib/chat/structured-output";
import { createAdminClient } from "@/lib/supabase/admin";
import { countUnansweredProactive, evaluateProactiveGate, RATE_LIMIT_MS } from "@/lib/chat/proactive";
import {
  buildLocalTimeContext,
  buildProactiveTrigger,
  buildReadStateContext,
  formatMemoryBlock,
  formatReadStateBlock,
  formatTimeBlock,
  MAX_HISTORY_MESSAGES,
  normalizeForRepeatCheck,
  OPENING_MESSAGE_TRIGGER,
  PROACTIVE_CONTRACT,
  REPLY_CONTRACT,
  REPLY_CONTRACT_WITH_MEMORY,
  shouldDigestMemory,
} from "@/lib/chat/context";

/**
 * The server-authoritative core of /api/chat, per the approved architecture:
 * the browser only ever supplies {companionId, kind} (app/api/chat/route.ts).
 * Everything else — which companion/conversation this is, message history,
 * companion memory, the system prompt, and the OpenRouter call itself — is
 * resolved and verified here, from Supabase, using the request-scoped
 * server client (respects RLS exactly as if the request came from the
 * browser directly — see lib/supabase/server.ts). A row this module reads
 * back from Supabase is, by construction, one the caller is already allowed
 * to see; there is no separate "is this really theirs" check anywhere
 * below beyond that.
 *
 * The one thing NOT re-litigated here: rate limiting. That's checked by the
 * route handler (lib/rate-limit.ts) BEFORE this module is ever called, so
 * an over-limit request never reaches this file, let alone OpenRouter.
 */

export type GenerationKind = "reply" | "opening" | "proactive";

export interface GenerationResult {
  ok: true;
  skipped?: boolean;
  type?: string;
  model?: string;
  usage?: { prompt_tokens: number | null; completion_tokens: number | null; total_tokens: number | null };
  /** Included whenever a conversation was resolved — lets the client's telemetry stay accurate without a second round trip. Not sensitive: the client already knows this id via its own RLS-scoped reads. */
  conversationId?: string;
}

export class GenerationNotFoundError extends Error {}
export class GenerationBadRequestError extends Error {}

function toChatMessage(m: Message): { role: "user" | "assistant"; content: string } {
  return { role: m.sender === "user" ? "user" : "assistant", content: m.content };
}

async function getOrCreateConversation(
  supabase: SupabaseClient<Database>,
  userId: string,
  companionId: string
): Promise<Conversation> {
  const { data: existing, error: selectError } = await supabase
    .from("conversations")
    .select("*")
    .eq("companion_id", companionId)
    .maybeSingle();
  if (selectError) throw selectError;
  if (existing) return existing as Conversation;

  const { data: created, error: insertError } = await supabase
    .from("conversations")
    .insert({ user_id: userId, companion_id: companionId })
    .select()
    .single();
  if (insertError) throw insertError;
  return created as Conversation;
}

/**
 * Saves the companion's message(s) and marks the user messages they answer,
 * in one transaction (record_companion_messages). Browsers can't save
 * companion messages themselves, so this goes through the service-role
 * client; the caller has already confirmed, through the user's own
 * RLS-scoped session, that this conversation is theirs, and the function
 * checks the owner again. Each part still gets its own real timestamp.
 */
async function persistGroupedReply(
  userId: string,
  conversationId: string,
  texts: string[],
  answeredIds: string[] = []
): Promise<void> {
  const { error } = await createAdminClient().rpc("record_companion_messages", {
    p_user_id: userId,
    p_conversation_id: conversationId,
    p_texts: texts,
    p_answered_ids: answeredIds,
  });
  if (error) throw error;
}

/** Gives back the Coin for each listed message (once per message). Logged, never thrown: the reply error the user sees matters more. */
async function refundMessageCoins(userId: string, messageIds: string[]): Promise<void> {
  if (messageIds.length === 0) return;
  const { error } = await createAdminClient().rpc("refund_message_coins", {
    p_user_id: userId,
    p_message_ids: messageIds,
  });
  if (error) console.error("[/api/chat] coin refund failed", { count: messageIds.length, error: error.message });
}

async function touchConversation(supabase: SupabaseClient<Database>, id: string): Promise<void> {
  const { error } = await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

async function touchCompanion(supabase: SupabaseClient<Database>, id: string): Promise<void> {
  const { error } = await supabase.from("companions").update({ updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
}

export async function runChatGeneration(params: {
  supabase: SupabaseClient<Database>;
  userId: string;
  companionId: string;
  kind: GenerationKind;
  /** Already validated (resolveTimeZone) — the user's IANA timezone. */
  timeZone: string;
}): Promise<GenerationResult> {
  const { supabase, userId, companionId, kind, timeZone } = params;

  // RLS-scoped SELECT: returns a row only if it exists AND belongs to the
  // caller. A companion belonging to someone else, or a nonexistent id,
  // both come back as null here — deliberately indistinguishable, so a
  // client can't use this endpoint to probe which companion ids exist.
  const { data: companionRow, error: companionError } = await supabase
    .from("companions")
    .select("*")
    .eq("id", companionId)
    .maybeSingle();
  if (companionError) throw companionError;
  if (!companionRow) throw new GenerationNotFoundError("Companion not found.");
  const companion = companionRow as Companion;
  if (!isPersonalityId(companion.personality)) {
    // Can't happen against a healthy schema (personality is a DB enum) —
    // defensive only, never trust an assumption about DB content blindly.
    throw new GenerationBadRequestError("Companion has an invalid personality.");
  }

  const conversation = await getOrCreateConversation(supabase, userId, companionId);

  const { data: historyRows, error: historyError } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversation.id)
    .order("created_at", { ascending: true });
  if (historyError) throw historyError;
  const allMessages = (historyRows ?? []) as Message[];

  if (kind === "opening" && allMessages.length > 0) {
    // Already has messages — another request (or another tab) beat this one
    // to it. Not an error: the client-side pre-check is only an
    // optimization, this is the real, authoritative "already happened"
    // check.
    return { ok: true, skipped: true, conversationId: conversation.id };
  }

  // A reply needs at least one user message nothing has answered yet. These
  // are the messages this reply answers: marked answered if it succeeds,
  // their Coins returned if it fails. Without this, deleting a companion
  // reply and asking again would be a free re-roll.
  const unansweredIds =
    kind === "reply" ? allMessages.filter((m) => m.sender === "user" && !m.answered_at).map((m) => m.id) : [];
  if (kind === "reply" && unansweredIds.length === 0) {
    return { ok: true, skipped: true, conversationId: conversation.id };
  }

  let proactiveHint: string | undefined;
  let proactiveReason: "good_morning" | "good_night" | "check_in" | undefined;
  if (kind === "proactive") {
    const candidate = evaluateProactiveGate({ companion, messages: allMessages, now: new Date(), timeZone });
    if (!candidate) {
      // Rejected before any OpenRouter call, per the approved architecture
      // — this mirrors the identity/ownership checks above in spirit: the
      // request is well-formed and authenticated, but this specific
      // action isn't currently warranted, so it's declined at zero AI
      // cost. Still counts against the rate-limit clock the same way a
      // real ask does (touchCompanion below is skipped here — the
      // companion row's own last_proactive_at is only bumped once we
      // actually ask the model; see the proactive engine's own module
      // docs) — the caller's HTTP-level rate limit (lib/rate-limit.ts)
      // already bounds how often this can be tried in the first place.
      return { ok: true, type: "none", conversationId: conversation.id };
    }
    proactiveHint = candidate.hint;
    proactiveReason = candidate.reason;
    // Counts against the 20-minute proactive rate limit the moment we ask,
    // regardless of the eventual outcome (including "none" or a failure) —
    // otherwise a companion that just said "none" would get re-asked on
    // every poll tick. See lib/chat/proactive.ts.
    //
    // A conditional UPDATE, so it's also the lock: of several requests racing
    // for the same companion (two tabs, or a phone and a laptop, each running
    // the poller), only the first matches the "not asked recently" condition
    // and gets a row back. A plain read-then-write let two of them through
    // and sent two proactive messages 12 seconds apart (PROGRESS.md §44).
    const now = new Date();
    const cutoff = new Date(now.getTime() - RATE_LIMIT_MS).toISOString();
    const { data: claimed, error } = await supabase
      .from("companions")
      .update({ last_proactive_at: now.toISOString() })
      .eq("id", companionId)
      .or(`last_proactive_at.is.null,last_proactive_at.lt.${cutoff}`)
      .select("id");
    if (error) throw error;
    if (!claimed || claimed.length === 0) {
      return { ok: true, type: "none", conversationId: conversation.id };
    }
  }

  const priorMessages = allMessages.slice(-MAX_HISTORY_MESSAGES);
  const history: ChatMessage[] = priorMessages.map(toChatMessage);
  if (kind === "opening") {
    history.push({ role: "user", content: OPENING_MESSAGE_TRIGGER });
  }
  // Recent companion lines, used both to tell the model what it already said
  // and to reject a reply that repeats one of them anyway.
  const recentCompanionTexts = allMessages
    .filter((m) => m.sender === "companion")
    .slice(-6)
    .map((m) => m.content);
  if (kind === "proactive") {
    const last = allMessages[allMessages.length - 1];
    history.push({
      role: "user",
      content: buildProactiveTrigger({
        minutesSinceLastMessage: (Date.now() - new Date(last.created_at).getTime()) / 60_000,
        unansweredProactiveCount: countUnansweredProactive(allMessages),
        recentCompanionTexts,
      }),
    });
  }
  if (history.length === 0) {
    throw new GenerationBadRequestError("No conversation history to reply to.");
  }

  const { data: owner, error: ownerError } = await supabase
    .from("profiles")
    .select("preferred_language")
    .eq("id", companion.user_id)
    .maybeSingle();
  if (ownerError) {
    await refundMessageCoins(userId, unansweredIds);
    throw ownerError;
  }
  const locale = isAppLocale(owner?.preferred_language) ? owner.preferred_language : "en";

  const digestDue = kind === "reply" && shouldDigestMemory(companion, priorMessages);
  const readState = kind === "reply" ? buildReadStateContext(priorMessages) : undefined;
  // Every kind gets the time: without it a normal reply had to guess, and
  // could say "good night" in the afternoon.
  const localTime = buildLocalTimeContext(timeZone);

  const contextBlocks = [
    formatMemoryBlock(companion.memory as CompanionMemory | null),
    kind === "reply" ? formatReadStateBlock(readState) : "",
    formatTimeBlock(localTime),
    kind === "proactive" && proactiveHint ? `Why this moment might be worth reaching out: ${proactiveHint}` : "",
  ].filter(Boolean);

  const contract = kind === "proactive" ? PROACTIVE_CONTRACT : digestDue ? REPLY_CONTRACT_WITH_MEMORY : REPLY_CONTRACT;

  const systemPrompt = [
    buildSystemPrompt(companion.personality, companion.name, companion.backstory ?? "", locale),
    ...contextBlocks,
    contract,
  ].join("\n\n");

  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }, ...history];

  let completion;
  try {
    completion = await createChatCompletion(messages);
  } catch (err) {
    if (kind === "proactive") {
      // Silent by design — nothing the user did failed, and a proactive
      // attempt should never surface as a user-facing error.
      return { ok: true, type: "none", conversationId: conversation.id };
    }
    // Our failure, not the user's: their Coins come back (Terms 9.6).
    await refundMessageCoins(userId, unansweredIds);
    if (err instanceof OpenRouterConfigError || err instanceof OpenRouterRequestError) throw err;
    throw err;
  }

  if (kind === "proactive") {
    const decision = parseProactiveJson(completion.content);
    // Safety net: even with the note above, never send something the
    // companion already said recently. Repeated parts are dropped; if nothing
    // new is left, it counts as "none".
    const alreadySaid = new Set(recentCompanionTexts.map(normalizeForRepeatCheck));
    if (decision.messages) {
      decision.messages = decision.messages.filter((m) => !alreadySaid.has(normalizeForRepeatCheck(m)));
    }
    if (decision.type === "none" || !decision.messages || decision.messages.length === 0) {
      return { ok: true, type: "none", model: completion.model, usage: completion.usage, conversationId: conversation.id };
    }
    await persistGroupedReply(userId, conversation.id, decision.messages);
    await touchConversation(supabase, conversation.id);
    await touchCompanion(supabase, companionId);
    // Keyed on why the gate fired, not only on the model's label: a message
    // sent in the night window but labelled "check_in" used to leave the
    // greeting unmarked, so it fired again every 20 minutes all evening.
    const greeting =
      proactiveReason === "good_morning" || proactiveReason === "good_night"
        ? proactiveReason
        : decision.type === "good_morning" || decision.type === "good_night"
          ? decision.type
          : null;
    if (greeting) {
      const dateStr = localTime.dateStr;
      const patch =
        greeting === "good_morning" ? { last_morning_greeting_date: dateStr } : { last_night_greeting_date: dateStr };
      const { error } = await supabase.from("companions").update(patch).eq("id", companionId);
      if (error) throw error;
    }
    return { ok: true, type: decision.type, model: completion.model, usage: completion.usage, conversationId: conversation.id };
  }

  // reply / opening
  // An empty/garbled reply or a failed save also returns the Coins. Anything
  // after the save succeeded (touches, memory) doesn't: the reply was
  // delivered.
  let reply;
  try {
    reply = parseReplyJson(completion.content);
    await persistGroupedReply(userId, conversation.id, reply.messages, unansweredIds);
  } catch (err) {
    await refundMessageCoins(userId, unansweredIds);
    throw err;
  }
  await touchConversation(supabase, conversation.id);
  // A companion's own message (a reply, an opening line, or a proactive
  // check-in) is real activity too — see PROGRESS.md §17 for why an
  // earlier version that only bumped this on the user's own messages was a
  // real, user-reported bug.
  await touchCompanion(supabase, companionId);

  if (reply.memoryUpdate) {
    const cursor = priorMessages[priorMessages.length - 1]?.id;
    if (cursor) {
      const { error } = await supabase
        .from("companions")
        .update({
          memory: reply.memoryUpdate as unknown as Database["public"]["Tables"]["companions"]["Row"]["memory"],
          memory_digested_through: cursor,
        })
        .eq("id", companionId);
      if (error) throw error;
    }
  }

  return { ok: true, model: completion.model, usage: completion.usage, conversationId: conversation.id };
}
