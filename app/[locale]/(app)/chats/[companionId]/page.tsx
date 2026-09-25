"use client";

import { use, useEffect, useRef, useState } from "react";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { onDataChanged } from "@/lib/db/storage";
import {
  isTyping,
  onChatError,
  onGenerationChanged,
  scheduleProactiveMessage,
  sendMessage,
  sendOpeningMessage,
} from "@/lib/chat/service";
import { evaluateProactiveGate } from "@/lib/chat/proactive";
import { getPreferences } from "@/lib/preferences";
import type { Companion, Message } from "@/types/database";
import { DevTestingLabPanel } from "@/components/dev/testing-lab-panel";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatBubble } from "@/components/chat/chat-bubble";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { Composer } from "@/components/chat/composer";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { buttonClasses } from "@/components/ui/button";
import { useRefreshable } from "@/lib/use-refreshable";
import { dayDividerKind, dayKey, formatFullDate, formatWeekday } from "@/lib/utils";

async function loadMessagesFor(companionId: string): Promise<Message[]> {
  const conversation = await conversationsDb.getByCompanion(companionId);
  return conversation ? messagesDb.listByConversation(conversation.id) : [];
}

interface DaySection {
  key: string;
  divider: string;
  messages: Message[];
}

function groupByDay(messages: Message[], t: (key: string) => string, locale: string): DaySection[] {
  const sections: DaySection[] = [];
  for (const message of messages) {
    const key = dayKey(message.created_at);
    const last = sections[sections.length - 1];
    if (last && last.key === key) {
      last.messages.push(message);
      continue;
    }
    const kind = dayDividerKind(message.created_at);
    const divider =
      kind === "today"
        ? t("today")
        : kind === "yesterday"
          ? t("yesterday")
          : kind === "weekday"
            ? formatWeekday(message.created_at, locale)
            : formatFullDate(message.created_at, locale);
    sections.push({ key, divider, messages: [message] });
  }
  return sections;
}

export default function ChatConversationPage({
  params,
}: {
  params: Promise<{ companionId: string }>;
}) {
  const { companionId } = use(params);
  const t = useTranslations("chat");
  const tChats = useTranslations("chats");
  const locale = useLocale();
  const router = useRouter();
  const { profile } = useSession();

  const [companion, reloadCompanion, companionLoading] = useRefreshable<Companion | null>(
    () => companionsDb.getById(companionId),
    [companionId],
    null
  );
  const [messages, reloadMessages] = useRefreshable<Message[]>(
    () => loadMessagesFor(companionId),
    [companionId],
    []
  );
  const [typing, refreshTyping] = useRefreshable<boolean>(
    () => Promise.resolve(isTyping(companionId)),
    [companionId],
    false
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const openingRequestedRef = useRef<string | null>(null);
  const companionWasLoadedRef = useRef(false);
  const catchUpRequestedRef = useRef<string | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  // This page only reloads on data it mutates itself (send/clear/delete from
  // its own header) — a delete triggered elsewhere (the sidebar's own kebab
  // menu, while this exact conversation happens to be open) previously left
  // the deleted chat sitting on screen until a hard refresh. Subscribing
  // here catches any external mutation, not just delete.
  useEffect(
    () =>
      onDataChanged(() => {
        reloadCompanion();
        reloadMessages();
      }),
    [reloadCompanion, reloadMessages]
  );

  // Typing state is now driven by lib/chat/service.ts's per-companion
  // generation queue (isTyping — deliberately not isGenerating, which also
  // covers silent proactive evaluations that shouldn't visibly flash typing
  // if they end in nothing), not by awaiting a single send promise — a
  // burst of user messages can produce zero, one, or several reply cycles,
  // so "is it replying right now" has to be read reactively instead.
  useEffect(
    () =>
      onGenerationChanged((id) => {
        if (id === companionId) refreshTyping();
      }),
    [companionId, refreshTyping]
  );

  // sendMessage/sendOpeningMessage are fire-and-forget; a failed reply
  // surfaces here instead of via a caught promise rejection.
  useEffect(
    () =>
      onChatError(({ companionId: errCompanionId, message }) => {
        if (errCompanionId === companionId) setSendError(message);
      }),
    [companionId]
  );

  // If the companion we're actively viewing gets deleted from somewhere
  // else, leave this conversation instead of continuing to show it — but
  // only for that transition, not for a bad/stale URL that never resolved
  // to a companion in the first place (that still shows the "not found"
  // state below, unchanged).
  useEffect(() => {
    if (companion) {
      companionWasLoadedRef.current = true;
    } else if (companionWasLoadedRef.current) {
      router.push("/chats");
    }
  }, [companion, router]);

  // Every companion speaks first: the moment a conversation is opened with
  // no messages yet, have it send an opening line instead of leaving a blank
  // chat. Guarded by ref (not just messages.length) so an in-flight request
  // isn't fired twice while its reply hasn't landed yet. Fire-and-forget —
  // typing/error state is picked up by the effects above; a failure here is
  // swallowed silently by the service (nothing the user did failed).
  useEffect(() => {
    if (!companion) return;
    if (messages.length > 0) return;
    if (openingRequestedRef.current === companion.id) return;
    openingRequestedRef.current = companion.id;
    void sendOpeningMessage(companion.id);
  }, [companion, messages.length]);

  // A companion the user actually sees (not one previewed elsewhere) is the
  // moment their unread messages become "seen" — marks read on mount, on
  // returning to this tab, and (via onDataChanged, guarded by visibility) the
  // instant a new message arrives while this conversation is already open and
  // in view — otherwise a message that lands while you're actively looking at
  // the chat would still show as unread in the sidebar's badge. Works for
  // guests too (read state is about the human viewing, not about auth).
  useEffect(() => {
    if (!companion) return;
    let cancelled = false;
    let conversationId: string | null = null;

    function markAsRead() {
      if (conversationId) void messagesDb.markRead(conversationId);
    }
    function markIfVisible() {
      if (document.visibilityState === "visible") markAsRead();
    }

    conversationsDb.getByCompanion(companion.id).then((conversation) => {
      if (cancelled || !conversation) return;
      conversationId = conversation.id;
      markAsRead();
    });

    window.addEventListener("focus", markAsRead);
    document.addEventListener("visibilitychange", markIfVisible);
    const unsubscribe = onDataChanged(markIfVisible);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", markAsRead);
      document.removeEventListener("visibilitychange", markIfVisible);
      unsubscribe();
    };
  }, [companion]);

  // Opening an idle conversation is also a natural moment to check whether
  // the companion should pick things back up — the same gate the ambient
  // poller (use-proactive-messages.ts) uses, just evaluated once immediately
  // instead of waiting up to a minute for the next poll tick. Guarded so it
  // only ever runs once per companion per mount.
  useEffect(() => {
    if (!companion) return;
    if (messages.length === 0) return; // the opening-message effect above owns this case
    if (catchUpRequestedRef.current === companion.id) return;
    catchUpRequestedRef.current = companion.id;
    const lastMessage = messages[messages.length - 1];
    const candidate = evaluateProactiveGate({ companion, lastMessage, now: new Date() });
    if (candidate) {
      void scheduleProactiveMessage(companion.id);
    }
  }, [companion, messages]);

  // RLS is the real access boundary here, not this component — getById()
  // only ever returns a row that already belongs to the current session
  // (anonymous or permanent alike), so there's nothing left to gate beyond
  // "is the fetch still in flight" (avoid a false "not found" flash) vs.
  // "genuinely nothing there" below.
  if (companionLoading) {
    return <div className="p-8" />;
  }

  if (!companion) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="font-display text-2xl font-bold text-text-1">{t("notFoundTitle")}</div>
        <p className="text-text-4">{t("notFoundBody")}</p>
        <Link href="/chats" className={buttonClasses("secondary")}>
          {t("backToChats")}
        </Link>
      </div>
    );
  }

  function handleSend(content: string) {
    // Guests (a real anonymous Supabase session, per lib/auth/session.ts)
    // can see the companion's opening hook message, but sending a reply is
    // the sign-up prompt moment — `profile` alone is non-null for an
    // anonymous session too now, so the check is specifically
    // "not signed in, OR signed in but only anonymously". The exact
    // companion they were just previewing carries over via `next` and gets
    // atomically claimed into the real account on successful verification
    // (see /api/auth/signup, /auth/confirm, claim_pending_signup()).
    if (!profile || profile.is_anonymous) {
      router.push(`/signup?next=/chats/${companionId}`);
      return;
    }
    // Fire-and-forget: sendMessage persists the user's message synchronously
    // (the onDataChanged subscription above picks it up immediately) and
    // schedules a reply through the generation queue. The user can call this
    // again before that reply lands — see lib/chat/service.ts.
    setSendError(null);
    void sendMessage(companionId, content);
  }

  async function handleClear() {
    await conversationsDb.clearMessages(companionId);
    setClearOpen(false);
    reloadMessages();
  }

  async function handleDelete() {
    await companionsDb.removeCascade(companionId);
    setDeleteOpen(false);
    router.push("/chats");
  }

  const sections = groupByDay(messages, t, locale);

  return (
    <div className="flex h-full flex-col bg-[radial-gradient(800px_420px_at_30%_-10%,rgba(155,54,232,.22),transparent_70%)]">
      <ChatHeader companion={companion} onClear={() => setClearOpen(true)} onDelete={() => setDeleteOpen(true)} />

      <div className="flex-1 overflow-y-auto px-5 pb-6 pt-4 sm:px-8">
        <div className="flex flex-col gap-5">
          {sections.length === 0 && (
            <div className="mx-auto rounded-full bg-white/5 px-4 py-1.5 text-xs font-medium text-text-6">
              {t("today")}
            </div>
          )}
          {sections.map((section) => (
            <div key={section.key} className="flex flex-col gap-5">
              <div className="mx-auto rounded-full bg-white/5 px-4 py-1.5 text-xs font-medium text-text-6">
                {section.divider}
              </div>
              {section.messages.map((message) => (
                <ChatBubble key={message.id} message={message} companionAvatar={companion.avatar} />
              ))}
            </div>
          ))}
          {typing && getPreferences().typingIndicator && (
            <TypingIndicator name={companion.name} avatar={companion.avatar} />
          )}
          <div ref={scrollRef} />
        </div>
      </div>

      {sendError && (
        <div className="mx-5 mb-3 flex items-start justify-between gap-3 rounded-2xl border border-[rgba(255,90,90,0.32)] bg-[rgba(255,90,90,0.08)] px-4 py-3 text-sm text-danger-body sm:mx-8">
          <span>{sendError}</span>
          <button
            type="button"
            onClick={() => setSendError(null)}
            className="shrink-0 text-danger-body/70 hover:text-danger-body"
            aria-label={t("dismiss")}
          >
            ✕
          </button>
        </div>
      )}

      <div className="w-full">
        <Composer companionName={companion.name} onSend={handleSend} />
      </div>

      <ConfirmationDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={handleClear}
        severity="neutral"
        title={tChats("clearTitle")}
        description={tChats("clearBody", { name: companion.name })}
        confirmLabel={tChats("clearConfirm")}
      />
      <ConfirmationDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        severity="danger"
        title={tChats("deleteTitle", { name: companion.name })}
        description={tChats("deleteBody")}
        confirmLabel={tChats("deleteConfirm")}
      />
      <DevTestingLabPanel companionId={companion.id} />
    </div>
  );
}
