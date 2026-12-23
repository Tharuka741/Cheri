"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/lib/auth/use-session";
import { useCompanionChatMeta } from "@/lib/chat/companions-provider";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { generateId, onDataChanged } from "@/lib/db/storage";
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
import { PageGlow } from "@/components/ui/page-glow";
import { useCoins } from "@/lib/coins/coins-provider";
import {
  COINS_PER_MESSAGE,
  LOW_BALANCE_THRESHOLD,
  MAX_USER_MESSAGE_LENGTH,
  isInsufficientCoinsError,
  isMessageTooLongError,
} from "@/lib/coins/packs";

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

interface LocalSend {
  /** Stable React key: the optimistic temp id, kept after the swap to the real row. */
  key: string;
  message: Message;
  persisted: boolean;
  /** The fetched `messages` list has contained this row at least once — from then on it renders from there. */
  seen: boolean;
}

export default function ChatConversationPage({
  params,
}: {
  params: Promise<{ companionId: string }>;
}) {
  const { companionId } = use(params);
  const t = useTranslations("chat");
  const tChats = useTranslations("chats");
  const tCoins = useTranslations("coins");
  const coins = useCoins();
  const locale = useLocale();
  const router = useRouter();
  const { profile } = useSession();

  // Reuse whatever the shared CompanionsProvider already knows (populated by
  // the chat list / nav / every other consumer of it) instead of always
  // independently re-fetching the companion and its conversation id — the
  // common case (arriving from the chat list, or any nav item) needs zero
  // extra network calls to know who this is. `rows` is already RLS-scoped
  // to the current session, same as the old direct getById() call was.
  // useCompanionChatMeta (not the plain useCompanionsWithChatMeta context
  // read) so this page only re-renders when ITS OWN companion's row
  // actually changes — not on every unrelated companion's message/edit,
  // which a plain useContext read of the shared provider would cause (see
  // that hook's own docs).
  const knownEntry = useCompanionChatMeta(companionId);
  const knownCompanion = knownEntry?.companion ?? null;
  const knownConversationId = knownEntry?.conversationId ?? null;

  // Fallback path — only actually fetches when the provider doesn't (yet)
  // know this companion (e.g. a hard/direct navigation straight to this URL
  // before the provider's own list has resolved, or a companion that
  // genuinely isn't reflected there). Once `knownCompanion` is truthy this
  // resolves to `null` with no network call at all, so `companion` below
  // always prefers the shared value.
  const [fetchedCompanion, reloadCompanionFallback, fallbackLoading] = useRefreshable<Companion | null>(
    () => (knownCompanion ? Promise.resolve(null) : companionsDb.getById(companionId)),
    [companionId, !!knownCompanion],
    null
  );
  const companion = knownCompanion ?? fetchedCompanion;
  // Only the TRUE first load (nothing resolved yet, from either source)
  // blanks the page — see the render guard below, unchanged in spirit from
  // the original fix. When the provider already has the companion, this is
  // false immediately: no loading flash at all for the common case.
  const companionLoading = !companion && fallbackLoading;

  const [learnedConversationId, setLearnedConversationId] = useState<string | null>(null);
  const conversationId = knownConversationId ?? learnedConversationId;

  // Only runs when the conversation id genuinely isn't already known from
  // anywhere (provider embed or a previous resolve/send in this session) —
  // in practice a companion almost always already has one (created
  // alongside the companion itself), so this fires rarely.
  useEffect(() => {
    if (!companion) return;
    if (conversationId) return;
    let cancelled = false;
    conversationsDb.getByCompanion(companion.id).then((conversation) => {
      if (!cancelled && conversation) setLearnedConversationId(conversation.id);
    });
    return () => {
      cancelled = true;
    };
  }, [companion, conversationId]);

  const [messages, reloadMessages] = useRefreshable<Message[]>(
    () => (conversationId ? messagesDb.listByConversation(conversationId) : Promise.resolve([])),
    [conversationId],
    []
  );
  // The user's own sends, shown before the fetched `messages` list has them.
  // Each starts as an optimistic "Sending…" bubble; when sendMessage()
  // resolves, it swaps to the real persisted row but stays on screen until
  // `messages` actually contains that row (`seen`). Removing it on resolve
  // instead left a gap before the refetch landed, and the bubble blinked out
  // (PROGRESS.md §47). `key` stays the temp id for the page's lifetime, so the
  // bubble isn't remounted (and its entrance animation replayed) on the swap.
  const [localSends, setLocalSends] = useState<LocalSend[]>([]);
  const [localSendsFor, setLocalSendsFor] = useState(companionId);
  if (localSendsFor !== companionId) {
    setLocalSendsFor(companionId);
    setLocalSends([]);
  }
  const fetchedIds = new Set(messages.map((m) => m.id));
  if (localSends.some((l) => l.persisted && !l.seen && fetchedIds.has(l.message.id))) {
    setLocalSends((prev) => prev.map((l) => (l.persisted && fetchedIds.has(l.message.id) ? { ...l, seen: true } : l)));
  }
  const [typing, refreshTyping] = useRefreshable<boolean>(
    () => Promise.resolve(isTyping(companionId)),
    [companionId],
    false
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // The header and composer float over the message list (see the render
  // below); the list's bottom padding and fade follow the composer area's
  // real height, which grows with multi-line input or an error banner.
  const [bottomBarHeight, setBottomBarHeight] = useState(128);
  const listRef = useRef<HTMLDivElement>(null);
  // Whether the list is scrolled to (near) the bottom — if so, it stays
  // pinned there when the composer grows or the list shrinks (the phone
  // keyboard opening), instead of the newest message ending up underneath.
  const atBottomRef = useRef(true);
  // Opening a conversation jumps straight to the newest message; only
  // later arrivals scroll smoothly.
  const scrolledForRef = useRef<string | null>(null);
  const measureBottomBar = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new ResizeObserver(() => setBottomBarHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const openingRequestedRef = useRef<string | null>(null);
  const companionWasLoadedRef = useRef(false);
  const catchUpRequestedRef = useRef<string | null>(null);

  // Scrolls the list itself, not scrollIntoView(): that also scrolls any
  // scrollable ancestor, and on iOS the page itself, which slid the chat
  // header out of view.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const first = scrolledForRef.current !== companionId || list.scrollTop === 0;
    scrolledForRef.current = companionId;
    list.scrollTo({ top: list.scrollHeight, behavior: first ? "auto" : "smooth" });
    atBottomRef.current = true;
  }, [messages, localSends, typing, companionId]);

  useEffect(() => {
    const list = listRef.current;
    if (list && atBottomRef.current) list.scrollTop = list.scrollHeight;
  }, [bottomBarHeight]);

  // The list's own height changes when the phone keyboard opens or closes
  // (AppShell follows the visible screen). Keep the newest message in view.
  const observeListSize = useCallback((el: HTMLDivElement | null) => {
    listRef.current = el;
    if (!el) return;
    let lastHeight = el.clientHeight;
    const observer = new ResizeObserver(() => {
      if (el.clientHeight !== lastHeight && atBottomRef.current) el.scrollTop = el.scrollHeight;
      lastHeight = el.clientHeight;
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      listRef.current = null;
    };
  }, []);

  // This page only reloads on data it mutates itself (send/clear/delete from
  // its own header) — a delete triggered elsewhere (the sidebar's own kebab
  // menu, while this exact conversation happens to be open) previously left
  // the deleted chat sitting on screen until a hard refresh. Subscribing
  // here catches any external mutation, not just delete — but now scoped:
  // a dispatch naming a DIFFERENT companion/conversation than this one is
  // ignored (no refetch, no re-render from this subscription), since it
  // provably can't affect anything on screen here. A dispatch with no
  // detail at all (any call site that hasn't been updated to pass one)
  // still always refreshes, same as before — never silently missing an
  // update just because a detail was omitted somewhere.
  useEffect(
    () =>
      onDataChanged((detail) => {
        if (detail?.companionId && detail.companionId !== companionId) return;
        if (detail?.conversationId && conversationId && detail.conversationId !== conversationId) return;
        reloadCompanionFallback();
        reloadMessages();
      }),
    [reloadCompanionFallback, reloadMessages, companionId, conversationId]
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
    void sendOpeningMessage(companion);
  }, [companion, messages.length]);

  // A companion the user actually sees (not one previewed elsewhere) is the
  // moment their unread messages become "seen" — marks read on mount, on
  // returning to this tab, and (via onDataChanged, guarded by visibility) the
  // instant a new message arrives while this conversation is already open and
  // in view — otherwise a message that lands while you're actively looking at
  // the chat would still show as unread in the sidebar's badge. Works for
  // guests too (read state is about the human viewing, not about auth).
  // Reuses the already-known `conversationId` instead of its own separate
  // getByCompanion() lookup.
  useEffect(() => {
    if (!companion || !conversationId) return;
    const activeConversationId = conversationId;

    function markAsRead() {
      void messagesDb.markRead(activeConversationId);
    }
    function markIfVisible() {
      if (document.visibilityState === "visible") markAsRead();
    }

    markAsRead();
    window.addEventListener("focus", markAsRead);
    document.addEventListener("visibilitychange", markIfVisible);
    const unsubscribe = onDataChanged((detail) => {
      if (detail?.conversationId && detail.conversationId !== conversationId) return;
      markIfVisible();
    });
    return () => {
      window.removeEventListener("focus", markAsRead);
      document.removeEventListener("visibilitychange", markIfVisible);
      unsubscribe();
    };
  }, [companion, conversationId]);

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
    const candidate = evaluateProactiveGate({ companion, messages, now: new Date() });
    if (candidate) {
      void scheduleProactiveMessage(companion);
    }
  }, [companion, messages]);

  // RLS is the real access boundary here, not this component — the
  // provider/getById() fallback only ever surfaces a row that already
  // belongs to the current session (anonymous or permanent alike), so
  // there's nothing left to gate beyond "is the fetch still in flight"
  // (avoid a false "not found" flash) vs. "genuinely nothing there" below.
  //
  // Only blank the page for the TRUE initial load (no companion resolved
  // yet at all) — not for every subsequent refresh. Blanking the whole
  // page — composer included — on every single message was a real,
  // reproduced regression (confirmed live: the composer and header
  // disappeared mid-send, matching "the page glitches out and reloads"),
  // not the intended behavior. Once a companion has resolved at least
  // once, keep rendering it — stale-while-revalidate — while a background
  // refresh is in flight.
  if (companionLoading && !companion) {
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
    if (!companion) return;
    setSendError(null);
    // The database is what actually charges (and refuses at 0); this only
    // saves a pointless round-trip when the balance is already known to be empty.
    if (coins.loaded && coins.balance.total < COINS_PER_MESSAGE) return;
    if (content.length > MAX_USER_MESSAGE_LENGTH) {
      setSendError(tCoins("tooLong", { max: MAX_USER_MESSAGE_LENGTH }));
      return;
    }
    const undoSpend = coins.spend(COINS_PER_MESSAGE);

    // Optimistic UI: render the bubble immediately, persist in the
    // background, then reconcile — never "render and forget to persist".
    // The database remains authoritative throughout: this is a rendering
    // optimization, not a trust change (sendMessage() still performs the
    // real, RLS-protected write; nothing here bypasses that).
    const tempId = `pending-${generateId()}`;
    const optimisticMessage: Message = {
      id: tempId,
      conversation_id: conversationId ?? "",
      sender: "user",
      content,
      created_at: new Date().toISOString(),
      read_at: null,
      group_id: null,
    };
    setLocalSends((prev) => [...prev, { key: tempId, message: optimisticMessage, persisted: false, seen: false }]);

    sendMessage(companion, content, conversationId)
      .then((persisted) => {
        setLocalSends((prev) => prev.map((l) => (l.key === tempId ? { ...l, message: persisted, persisted: true } : l)));
        if (!conversationId) setLearnedConversationId(persisted.conversation_id);
      })
      .catch((err) => {
        // Clean, explicit failure handling — the optimistic bubble is
        // removed rather than left showing a message that never actually
        // sent, and the existing send-error banner surfaces why.
        setLocalSends((prev) => prev.filter((l) => l.key !== tempId));
        undoSpend();
        if (isInsufficientCoinsError(err)) {
          // The shown balance was out of date: refetching flips the
          // composer to the out-of-Coins state, which explains itself.
          coins.refresh();
          return;
        }
        if (isMessageTooLongError(err)) {
          setSendError(tCoins("tooLong", { max: MAX_USER_MESSAGE_LENGTH }));
          return;
        }
        setSendError(err instanceof Error ? err.message : t("sendErrorFallback"));
      });
  }

  async function handleClear() {
    await conversationsDb.clearMessages(companionId);
    setClearOpen(false);
    setLocalSends([]);
    reloadMessages();
  }

  async function handleDelete() {
    await companionsDb.removeCascade(companionId);
    setDeleteOpen(false);
    router.push("/chats");
  }

  const shownLocal = localSends.filter((l) => !l.seen && !fetchedIds.has(l.message.id)).map((l) => l.message);
  const allMessages = shownLocal.length > 0 ? [...messages, ...shownLocal] : messages;
  const bubbleKeys = new Map(localSends.map((l) => [l.message.id, l.key]));
  const sections = groupByDay(allMessages, t, locale);

  return (
    <div className="relative isolate h-full">
      <PageGlow bleed={false} className="bg-[radial-gradient(800px_420px_at_30%_-10%,rgba(155,54,232,.22),transparent_70%)]" />

      {/* Header and composer float over the message list rather than
          sitting in bands of their own: messages scroll the full height and
          fade out as they pass under them, so it's all one surface. */}
      <div className="absolute inset-x-0 top-0 z-10">
        <ChatHeader companion={companion} onClear={() => setClearOpen(true)} onDelete={() => setDeleteOpen(true)} />
      </div>

      <div
        ref={observeListSize}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="h-full overflow-y-auto overscroll-contain px-4 pt-[calc(100px+env(safe-area-inset-top))] sm:px-8"
        style={{
          paddingBottom: bottomBarHeight + 8,
          maskImage: fadeMask(bottomBarHeight),
          WebkitMaskImage: fadeMask(bottomBarHeight),
        }}
      >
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
                <ChatBubble
                  key={bubbleKeys.get(message.id) ?? message.id}
                  message={message}
                  companionAvatar={companion.avatar}
                  pending={message.id.startsWith("pending-")}
                />
              ))}
            </div>
          ))}
          {typing && getPreferences().typingIndicator && (
            <TypingIndicator name={companion.name} avatar={companion.avatar} />
          )}
        </div>
      </div>

      <div ref={measureBottomBar} className="absolute inset-x-0 bottom-0 z-10">
        {sendError && (
          <div className="mx-4 mb-3 flex items-start justify-between gap-3 rounded-2xl border border-[rgba(255,90,90,0.32)] bg-[rgba(255,90,90,0.08)] px-4 py-3 text-sm text-danger-body sm:mx-8">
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

        <Composer
          companionName={companion.name}
          onSend={handleSend}
          outOfCoins={coins.hasAccount && coins.loaded && coins.balance.total < COINS_PER_MESSAGE}
          lowBalance={
            coins.hasAccount && coins.loaded && coins.balance.total <= LOW_BALANCE_THRESHOLD
              ? coins.balance.total
              : null
          }
        />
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

/**
 * Fades the message list out under the floating header (top) and composer
 * (bottom) instead of cutting it off in a hard line. The header pills end
 * at 68px, so messages are mostly gone by the time they reach them. `bottom` is the
 * composer area's height; messages are fully faded by the composer pill's
 * top edge (the area's top padding is 16px).
 */
function fadeMask(bottom: number) {
  return `linear-gradient(to bottom, transparent calc(56px + env(safe-area-inset-top)), #000 calc(100px + env(safe-area-inset-top)), #000 calc(100% - ${bottom + 36}px), transparent calc(100% - ${bottom - 12}px))`;
}
