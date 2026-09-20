"use client";

import { use, useEffect, useRef, useState } from "react";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "@/lib/auth/use-session";
import * as companionsDb from "@/lib/db/companions";
import * as conversationsDb from "@/lib/db/conversations";
import * as messagesDb from "@/lib/db/messages";
import { onDataChanged } from "@/lib/db/storage";
import { sendMessage, sendOpeningMessage } from "@/lib/chat/service";
import { getPreferences } from "@/lib/preferences";
import { GUEST_USER_ID } from "@/lib/guest";
import type { Companion, Message } from "@/types/database";
import { ChatHeader } from "@/components/chat/chat-header";
import { ChatBubble } from "@/components/chat/chat-bubble";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { Composer } from "@/components/chat/composer";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { buttonClasses } from "@/components/ui/button";
import { useRefreshable } from "@/lib/use-refreshable";
import { dayDividerKind, dayKey, formatFullDate, formatWeekday } from "@/lib/utils";

function loadMessagesFor(companionId: string): Message[] {
  const conversation = conversationsDb.getByCompanion(companionId);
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

  const [companion, reloadCompanion] = useRefreshable<Companion | null>(
    () => companionsDb.getById(companionId) ?? null,
    [companionId]
  );
  const [messages, reloadMessages] = useRefreshable<Message[]>(
    () => loadMessagesFor(companionId),
    [companionId]
  );
  const [typing, setTyping] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const openingRequestedRef = useRef<string | null>(null);
  const companionWasLoadedRef = useRef(false);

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
  // isn't fired twice while its reply hasn't landed yet.
  useEffect(() => {
    if (!companion) return;
    if (messages.length > 0) return;
    if (openingRequestedRef.current === companion.id) return;
    openingRequestedRef.current = companion.id;
    setTyping(true);
    sendOpeningMessage(companion.id)
      .catch(() => {
        // Silent: nothing the user did failed, the chat just starts blank
        // as before and they can send the first message themselves.
      })
      .finally(() => {
        reloadMessages();
        setTyping(false);
      });
  }, [companion, messages.length, reloadMessages]);

  // A guest-owned preview companion (see lib/guest.ts) is viewable without
  // a real session — anything else still needs one, same as before.
  if (!profile && companion?.user_id !== GUEST_USER_ID) {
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

  async function handleSend(content: string) {
    // Guests can see the companion's opening hook message, but sending a
    // reply is the sign-up prompt moment — the exact companion they were
    // just previewing carries over via `next` and gets claimed on success
    // (see login/signup pages and companionsDb.claimGuestCompanions).
    if (!profile) {
      router.push(`/signup?next=/chats/${companionId}`);
      return;
    }
    // sendMessage persists the user's message synchronously before it
    // returns its (pending) reply promise, so reloading right after the
    // call — not after awaiting it — shows the user's bubble immediately.
    const reply = sendMessage(companionId, content);
    reloadMessages();
    setTyping(true);
    setSendError(null);
    try {
      await reply;
    } catch (err) {
      setSendError(err instanceof Error ? err.message : t("sendErrorFallback"));
    } finally {
      reloadMessages();
      setTyping(false);
    }
  }

  function handleClear() {
    conversationsDb.clearMessages(companionId);
    setClearOpen(false);
    reloadMessages();
  }

  function handleDelete() {
    companionsDb.removeCascade(companionId);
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
        <Composer companionName={companion.name} disabled={typing} onSend={handleSend} />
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
    </div>
  );
}
