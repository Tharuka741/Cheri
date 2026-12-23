import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Development-only backend for the 🧪 Dev Lab (components/dev/testing-lab-panel.tsx).
 * Browsers can only change a message's read_at and can only save messages as
 * the user (Coins lock-down, PROGRESS.md §53), so the two Lab actions that
 * rewrite message timestamps or fake a companion message run here instead.
 *
 * 404s outside `next dev`. Ownership is checked through the caller's own
 * RLS-scoped session before the service-role client writes anything.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return new NextResponse(null, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: unknown;
    companionId?: unknown;
    ms?: unknown;
    content?: unknown;
  };
  if (typeof body.companionId !== "string" || !UUID_RE.test(body.companionId)) {
    return NextResponse.json({ error: "Invalid companionId." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  // RLS: only returns the conversation if it's the caller's.
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .eq("companion_id", body.companionId)
    .maybeSingle();
  if (!conversation) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const admin = createAdminClient();

  if (body.action === "age") {
    const ms = typeof body.ms === "number" && body.ms > 0 ? body.ms : 0;
    const { data: rows, error } = await admin
      .from("messages")
      .select("id, created_at, read_at")
      .eq("conversation_id", conversation.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const shift = (iso: string) => new Date(new Date(iso).getTime() - ms).toISOString();
    for (const m of rows ?? []) {
      const { error: updateError } = await admin
        .from("messages")
        .update({ created_at: shift(m.created_at), read_at: m.read_at ? shift(m.read_at) : null })
        .eq("id", m.id);
      if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, shifted: rows?.length ?? 0 });
  }

  if (body.action === "inject") {
    const content = typeof body.content === "string" && body.content ? body.content.slice(0, 1000) : "[dev test]";
    const { data, error } = await admin
      .from("messages")
      .insert({ conversation_id: conversation.id, sender: "companion", content, user_id: user.id })
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: data });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
