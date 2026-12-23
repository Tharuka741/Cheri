# Chèri — Build Progress Log

Read this first in any new session on this project. It's the record of what's
been built, why, and what's still ahead — written so a fresh Claude session
(or a human) can pick this up without re-reading the whole prior conversation.

`INSTRUCTIONS.md` is the original product brief (still accurate for scope/intent).
This file is the as-built log layered on top of it.

## Current status

**Frontend UI: essentially complete** (all pages, flows, responsive, bilingual).
**AI: wired up and working** (OpenRouter, real replies, persona system).
**Routing: locale-prefixed, statically rendered** (`/en|si/...` under
`localePrefix: "as-needed"`) — see §4, this replaced the original
cookie-based non-prefixed setup after a production latency investigation.
**Nav: Explore/Create/Chats, no separate landing or Discover page** — see
§7, this replaced the original marketing-landing-page + gated-app-shell
structure; Explore (`/`) is now the public home page for signed-out and
signed-in users alike, and Discover was folded into it. The Explore hero
carousel and roster grid were then matched exactly to the live design
canvas (fixed-height crossfade banner, 5-column grid) — see §8, then
resized and restyled twice more (§10, §14) once real photography and
feedback arrived. `/create` now sits under the persistent nav bar too,
not a full-viewport takeover — see §13.
**Companion model: Personality vs FeaturedCompanion vs UserCompanion is now
a real, finalized architecture, not conflated** — see §9–§11. Six
predefined characters (`content/featured-companions/companions.json`, a
build-time content file, not Supabase) each reference one of the six
Personalities; a user's own instance of one is a normal `Companion` row
like any wizard-created one, with no special-casing anywhere in the chat
system.
**Signed-out visitors can now preview a Featured Companion or complete the
whole Create wizard before ever signing up** — see §12, with a real
duplicate-companion bug found and fixed after shipping it (also in §12).
**Conversational engine: chat now has real short-term/long-term memory,
natural multi-message texting, non-blocking double-texting both ways, read
receipts, an unread-count badge + a proper typing indicator on the chat
list, and a proactive engine (good morning/night, check-ins, tuned to a
45-minute idle threshold after it initially shipped too conservative) — all
foreground-only, no Supabase/cron/push** — see §17. Several real bugs were
found (mostly by the user, one by the testing lab surfacing its own) and
fixed along the way — chat-list sort order using the wrong timestamp field
(twice, two different root causes), and a typing indicator that could flash
for a proactive check that ends up sending nothing — all documented in
§17. A development-only testing lab (`🧪 Dev Lab`, bottom-right of any open
chat) exercises the real read-receipt and proactive-messaging code paths on
demand instead of waiting on real timing; kept as a permanent tool, not
removed. `content/personas/**` was deliberately not touched as part of any
of this — read §17 before going near that directory.
**Companions have a real profile page, view-only for Chèri Originals** —
`/profile/[companionId]` (own top-level route, sibling to `/chats/[id]`, not
nested under it) shows avatar/personality/backstory/stats and, for a user's
own wizard-created companions only, lets them edit all of it; Featured
Companions show a prominent "Chèri Original" badge instead of an edit
button. All under §18 — the page itself, then two same-section follow-ups
(edit locked to own companions + the prominent badge, then the move to its
own top-level URL with the back button removed).
**Bilingual now goes deeper than UI chrome** — Featured Companion names/
taglines/descriptions (§19) and all 6 core Personality names/taglines/traits
(§20–21) switch between English and author-supplied/translated Sinhala with
the existing language toggle, the same mechanism every other translated
string in the app uses. `content/personas/**` (the AI's actual system
prompts) is unrelated to this and still off-limits — see §17.
**In-app notifications** (§23 and its follow-ups): an unread-message badge
on the Chats nav item (desktop and mobile), a real notification bell with a
floating dropdown list (flush against the right edge of the screen, not a
full-height panel), and a glassy toast that appears under the bell when a
companion messages while that conversation isn't open, then clears on its
own — derived entirely from existing unread-message data, no new database
table.
**Backend: real Supabase now, localStorage mock fully retired** — Postgres +
Auth + RLS live in production, not a placeholder. See §24: a
security-first architecture was designed and approved before any code was
written (four review revisions), then built in three further sub-phases —
the data layer (`lib/db/*`, 43/43 integration tests), the Auth cutover
(real Supabase Anonymous Sign-in replacing the old `GUEST_USER_ID`
sentinel, server-orchestrated signup, atomic anonymous→permanent claim,
31/31 real-browser E2E tests, three genuine bugs found and fixed along the
way), and email configuration (custom SMTP on `cheriai.co`, corrected
verification/reset email templates). `/api/chat` is now also
server-authoritative with real three-layer Upstash rate limiting live and
verified — see §25. A verification pass on that work is still mid-flight
(paused deliberately, not blocked) — see §25's "Still open" note and §5.
**Performance: the redundant-Supabase-calls problem from the Auth
migration is fixed** — shared `SessionProvider`/`CompanionsProvider`
replaced what had been 5–10 independent copies of the same queries per
page, and a real page-blanking bug (the chat page reloading/glitching on
every message) was found and fixed first — see §26. A follow-up,
measurement-only investigation (§27) found further real, evidenced
latency, and **all of it has since been implemented and measured**:
optimistic user-message rendering (§28) cut the user's own bubble from a
1.7s refetch-driven delay to ~40ms; two real, user-reported bugs (§29) —
companions occasionally duplicating on wizard double-click, and a rare
garbled-repetition AI reply — were found, root-caused, and fixed; and two
more real, measured production-latency fixes (§30) — an edge-middleware
`getUser()` call that was running on every single navigation regardless of
route, and a `SessionProvider` fetch-coalescing fix — cut real signed-in
chat-open TTFB from **267ms to 16ms**. §31 then closed the loop, re-
measuring everything §27–§30 had flagged but not re-verified: the general
navigation table now reads single-digit-to-low-double-digit milliseconds
across every route except the one (`/you`) that's supposed to still pay
for a real auth check, and cold chat-open dropped from ~2.8s/22 calls to
**~495ms/7 calls**. Streaming AI replies was explicitly considered and
**deliberately declined** as a lever, not deferred for lack of time — see
§30's closing note for why it doesn't fit this product.
**Sign in with Google** (§32): "Continue with Google" on `/login` and
`/signup`, reusing the existing guest-claim functions (no SQL changes),
with an app-wide 18+ gate for Google accounts that haven't confirmed
their age. A real Google consent round-trip still needs a manual check.
**Policy pages** (§33): Terms / Privacy Policy / Refund Policy / Safety
Guidelines / Support — five URLs rendered as one shared page with tab
links, public, English-only by design (US-based business). The body text
is still placeholder copy.
**Navigation chrome redesigned** (§34–§37): a site menu that doubles as
the footer (desktop side panel from a button left of the logo; mobile
"More" tab), with a blur behind it and click-outside-to-close; a mobile
top header (logo + bell, or a Sign up pill); a full-width labelled mobile
tab bar with one sliding pink highlight; headers with **no background of
their own** whose controls turn into dark pills once the page scrolls;
page glows that flow up behind the see-through header (`PageGlow`); and
an open chat whose header and composer float over the messages. The
create wizard got a proper phone layout and keeps the bottom tab bar.
**Auth error messages** (§39): login shows one "Incorrect email or
password" message for a wrong password or an unknown email; signup with an
existing email stays deliberately vague on screen and instead emails that
address a "you already have an account" link (Resend, needs
`RESEND_API_KEY` — not yet set).
**Real account deletion** (§40): "Delete account" on `/you` deletes the
Supabase Auth user itself (everything else cascades), confirmed by
password, or by an emailed one-time link for Google-only accounts. The
old "Delete everything" (data only, account kept) is gone.
**Favicons + web manifest** (§38), generated from the full-resolution
logo with the padding trimmed so the tab icon is as large as possible.
Nothing from §32 onward has been committed.

Stack: Next.js 16 (App Router, Turbopack) + TypeScript + Tailwind CSS v4 +
next-intl (EN/Sinhala) + OpenRouter. Package manager: npm.

---

## 1. Frontend build (UI-only phase)

Built the full site from an imported Claude Design canvas
(`design-import/Cheri Website UI.dc.html` + `support.js` — the original
design reference; not app code). Every page/flow from that design exists and
works, backed by a typed localStorage data layer shaped like the eventual
Supabase schema, so the schema itself doesn't need to change later.

### Data layer (`lib/db/`)
- `storage.ts` — the only file touching `localStorage` directly. Generic
  `readTable`/`writeTable`/`clearAllTables`, plus `onDataChanged()` — every
  write dispatches a `cheri:data-changed` window event so independent
  components (e.g. the chat list sitting beside an open conversation) can
  stay in sync without prop-drilling or a shared store.
- `profiles.ts`, `companions.ts`, `conversations.ts`, `messages.ts` — repo
  modules mirroring the 4 real tables (`profiles`, `companions`,
  `conversations`, `messages` — see `types/database.ts`). Supabase-shaped
  function signatures (`getById`, `listByUser`, `create`, `removeCascade`,
  etc.) so swapping the internals for real Postgres queries later shouldn't
  require call-site changes.
- `lib/use-refreshable.ts` — a `useMemo` + manual-refresh hook used instead
  of the classic "load in a `useEffect`, `setState`" pattern, specifically
  because Next 16's stricter `react-hooks/set-state-in-effect` lint rule
  flags that pattern. Pages compute derived data during render and call
  `refresh()` after a mutation to force recomputation.

### Auth (mock, client-only)
- `lib/auth/session.ts` — a "session" is just a `profiles` row id in
  `localStorage`, mirrored to a non-httpOnly `cheri_session` cookie purely so
  `proxy.ts` (see below) can do a cheap presence check.
- `lib/auth/use-session.ts` — `useSyncExternalStore`-based hook. **Watch
  out**: `getSession()` must return a referentially stable value when
  nothing changed (cached by a `id|rawTableJSON` key internally) — an
  earlier version re-parsed JSON on every call, which triggered React's
  "getSnapshot should be cached" infinite-loop error.
- `proxy.ts` at the project root — **not** `middleware.ts`. Next.js 16
  renamed the convention; the file/export must be named `proxy`/`proxy.ts`.
  Does a cookie-presence check only (fast path); `app/[locale]/(app)/layout.tsx`'s
  `AppShell` is the real gate via `useSession()`.
- **A real bug that got fixed**: on a hard navigation/reload, `AppShell`'s
  redirect effect could fire before `useSyncExternalStore` resynced from the
  server's null snapshot to the real client value, falsely bouncing a
  signed-in user to `/login`. Fixed by re-checking `getSession()` directly
  inside the effect instead of trusting the `profile` closure value.

### i18n (`lib/i18n/`, `messages/`)
- next-intl, **locale-prefixed routing** (`localePrefix: "as-needed"` — see
  §4 for the full migration and why this replaced the original non-prefixed,
  cookie-only setup). English stays at bare paths (`/chats`), Sinhala gets
  `/si/...`. All navigation goes through `lib/i18n/navigation.ts`'s
  `Link`/`useRouter`/`usePathname` (not `next/link`/`next/navigation`
  directly) — `usePathname` from there is already locale-stripped, so
  existing exact-path comparisons (active-nav-item checks, the chat
  conversation vs. list detection, etc.) didn't need to change.
- `messages/en.json` / `messages/si.json` — full bilingual coverage of all
  UI chrome (nav, forms, empty states, confirmations, wizard, settings,
  errors). Personality flavor text (taglines/quotes in `lib/personalities.ts`)
  is intentionally English-first — machine-translating character voice
  felt worse than leaving it for a native speaker's pass later.
- `components/ui/language-toggle.tsx` (compact pill) and
  `language-settings-cards.tsx` (larger settings-page variant) both call
  `lib/i18n/locale-client.ts`'s `changeLocale()`, which now navigates to the
  same path under the other locale via the locale-aware router (`router.
  replace(pathname, { locale })`) instead of setting a cookie and calling
  `router.refresh()` — the router sets the `cheri_locale` cookie itself as
  part of that navigation (next-intl's `syncLocaleCookie`).

### Design tokens (`app/globals.css`)
Tailwind v4 CSS-first config (`@theme { --color-*, --radius-*, --shadow-*,
--animate-* }`) — no `tailwind.config.ts`, that's the standard v4 approach.
Full palette/radius/shadow/motion scale extracted from the design canvas.
**A real bug that got fixed**: `body`/`a` base styles were written
*outside* any `@layer` block, which in CSS-cascade-layer terms makes them
unlayered and gives them priority over ALL of Tailwind's layered utility
classes regardless of specificity — every `<Link>`/button-styled-as-link
across the whole site was silently rendering in the wordmark pink instead of
its intended color. Fixed by wrapping them in `@layer base { ... }`.

### Layout (`components/layout/`)
> **Historical** — this describes the original build. The nav has since
> been reworked several times: Explore/Create/Chats (§7), the site menu
> and mobile "More" tab (§34), the mobile top header and labelled tab bar
> (§35), background-less headers (§36) and the floating chat header (§37).
> The `backdrop-filter` stacking-context lesson below still applies.

- **Top nav, not a sidebar** (changed after initial build, per user
  request to match a reference app): `TopNav` — 3-column CSS grid
  (`grid-cols-[1fr_auto_1fr]`) so the centered nav (Chats/Discover/You) stays
  truly centered regardless of the width of the logo or the right-side
  controls (language toggle, `NotificationButton`, `UserMenu` avatar
  dropdown). Desktop only (`hidden lg:grid`).
- `BottomTabBar` — mobile only. **Hidden specifically while a chat
  conversation is open** (`pathname.startsWith("/chats/")`), matching
  WhatsApp: the tab bar only shows at the chat list / Discover / You level,
  not inside an open conversation. `AppShell` also drops the reserved
  bottom padding in that state so the composer uses the full height.
  `/create` is a full-viewport takeover with neither TopNav nor
  BottomTabBar (centered modal on desktop, full-screen on mobile).
- **A real, subtle CSS bug that got fixed**: `UserMenu` and
  `NotificationButton` (both live directly inside `TopNav`'s `<header>`,
  which uses the `.glass-panel` class → `backdrop-filter: blur(24px)`) had
  dropdowns that visually rendered on top of the page correctly but were
  **not clickable** — clicks on menu items silently did nothing, on every
  route except (by chance) ones where the page content underneath happened
  to be empty at that screen position. Root cause: `backdrop-filter` on an
  ancestor creates a new CSS stacking context, which traps a descendant's
  `z-index` so it only wins against *siblings within that same context* —
  it can't out-rank later, unrelated page content elsewhere in the DOM, even
  though it paints on top. Confirmed via Playwright's error output, which
  named the exact element stealing the click (a `<div>` from the page
  content area, not anything in the header). Standard fix, same one Radix/
  Headless UI use for this exact class of bug: portal the dropdown to
  `document.body` instead of positioning it `absolute` inside the header.
  See `components/ui/dropdown-portal.tsx` (position computed from
  `getBoundingClientRect()`, not CSS nesting) — reused by both components.
  `ChatHeader`'s and `ChatList`'s own kebab-menu dropdowns were checked and
  are *not* affected: their trigger buttons have `backdrop-blur` on
  themselves, but as siblings of their dropdown (not ancestors), which
  doesn't trap anything. If a future dropdown is added anywhere nested
  inside `.glass-panel` (or any `backdrop-filter`/`filter`/`transform`
  ancestor), reuse `DropdownPortal` rather than plain `absolute` positioning.

### Chats — master-detail layout (`app/[locale]/(app)/chats/`)
- `layout.tsx` renders `ChatList` (left pane, `components/chat/chat-list.tsx`)
  beside `{children}` (right pane) on desktop; on mobile it shows exactly
  one pane at a time based on route + whether there are any companions yet
  (`lib/chat/use-companion-count.ts` — shared by the layout, the list, and
  the detail placeholder so all three agree without prop-drilling).
- `page.tsx` (bare `/chats`) is the detail-pane placeholder: "Create your
  first Chèri" (zero companions) or "Select a companion" (some exist, none
  open) — both share the same borderless `EmptyState` component
  (`tone: "accent" | "muted"` prop) so they look visually identical apart
  from icon/CTA color, per explicit user request.
- `[companionId]/page.tsx` is the actual conversation.
- **A real layout bug that got fixed**: the list/detail pane wrappers in
  `layout.tsx` used `flex`/`hidden lg:flex` purely to toggle visibility —
  but making a single-child wrapper `display:flex` turns that child into a
  flex item sized by shrink-to-fit content instead of stretching to fill
  the pane. That's what caused a large dead empty area next to the chat/
  placeholder content at wide viewports. Fixed by using `block`/
  `hidden lg:block` instead (no flex behavior needed for one child).
- **A real UX bug that got fixed**: `sendMessage()`'s user bubble didn't
  appear until the AI reply arrived (only the typing dots showed) — caused
  by calling `reloadMessages()` *before* invoking `sendMessage()` rather
  than right after. Fixed by capturing the pending reply promise first,
  then reloading immediately (the user message is persisted synchronously
  inside `sendMessage` before it returns).

### Chat UI polish
- `ChatHeader` — floating avatar+name pill (not a full-width bar), separate
  floating kebab-menu button, per a reference-image request.
- `Composer` — auto-resizing `<textarea>` (grows downward, caps at 160px
  then scrolls) instead of a single-line `<input>`; Enter sends, Shift+Enter
  inserts a newline. Cleaner borderless pill styling.
- Day-divider pills ("Today"/"Yesterday"/weekday/date) — messages are
  grouped by calendar day (`dayKey`/`dayDividerKind`/`formatWeekday`/
  `formatFullDate` in `lib/utils.ts`), locale-aware.
- Message bubbles preserve line breaks (`whitespace-pre-wrap`) for the
  multi-line composer.
- Subtle entrance/ambient animations added throughout (`app/globals.css`
  `@theme` keyframes: `fade-in`, `fade-slide-up`, `scale-in`, `sheet-up`,
  `pop-in`, `ripple`, `breathe`, `float`) — used for chat bubbles, dialogs,
  dropdown menus, and a staggered reveal + ripple/sparkle treatment on the
  wizard's "Meet {name}" completion screen.

### Wizard (`app/[locale]/(app)/create/page.tsx`)
Single route, `useReducer` state machine (not sub-routes) — step number
synced to the URL via `router.replace` for back-button sanity, draft data
kept in memory only. `?personality=X` deep link from Discover pre-fills
step 2. Completion screen writes `companions` + `conversations`, then the
user clicks through to `/chats/[newId]` (no auto-redirect).

### Confirmation dialogs (`components/ui/confirmation-dialog.tsx`)
Three severity tiers (neutral/danger/severe) with escalating visual
treatment; `severe` (Delete All Data) gates on typing "DELETE". Desktop
modal / mobile bottom-sheet via responsive classes, not two components.

### Other pages
Landing (`app/[locale]/(marketing)/page.tsx`), `/login`, `/signup` (18+ checkbox
gate), `/privacy`, `/terms`, `/discover` (personality grid, deep-links to
wizard), `/you` (stats, companion grid, danger zone), `/you/settings`
(language cards, account, preference toggles) — all built, bilingual,
responsive.

### Verification approach
No real browser was pre-installed and there's no general outbound internet
in this environment except specific reachable hosts — `npx playwright
install` failed (couldn't reach its CDN), so screenshots/interaction tests
run via Playwright pointed at the **system's installed Google Chrome**
(`executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google
Chrome"`), not a Playwright-managed browser. This works fine and was used
throughout for real end-to-end verification (signup → wizard → chat →
delete flows → mobile widths), not just static code review.

---

## 2. AI integration (OpenRouter)

### Architecture
- `app/api/chat/route.ts` — server Route Handler, the only place that ever
  sees `OPENROUTER_API_KEY`. Client never calls OpenRouter directly.
- `lib/chat/openrouter.ts` — the actual OpenRouter HTTP call
  (`/api/v1/chat/completions`, OpenAI-compatible schema). Model/temperature/
  max_tokens are all env-configurable with sane defaults (see `.env.example`).
- `lib/chat/service.ts` — `sendMessage(companionId, content)` is the one
  seam the whole chat UI depends on. Persists the user message
  synchronously, gathers conversation history + the companion's owner's
  `preferred_language`, POSTs to `/api/chat`, persists the reply. **No mock
  fallback** — if the key isn't configured or the call fails, it throws and
  the chat page shows a dismissible inline error banner (explicit user
  choice: fail loudly, don't silently degrade). `lib/chat/mock-replies.ts`
  (the old canned-reply system) was deleted.

### Model
Default: `google/gemma-4-31b-it` (user's choice). **Note**: this model was
released after this Claude's training cutoff — verified it's real and
current by querying OpenRouter's live `/api/v1/models` catalog directly
rather than trusting the name blindly (256K context, ~$0.09/$0.34 per M
tokens prompt/completion, `is_moderated: false`). Swappable via
`OPENROUTER_MODEL` with zero code changes.

### Persona/prompt system (`content/personas/`) — the part designed for frequent editing
User wanted to iterate on personality prompts "very frequently" without
needing Claude in the loop each time. Solution: plain text files, read
fresh from disk on **every** request (not imported/bundled) — edit, save,
next message uses the new wording immediately, no restart.

- `_base.md` — shared rules for every personality: 18+ framing, tone
  (flirty-not-explicit, never cruel), reply length, language handling.
- `sweetheart.md`, `companion.md`, `flirt.md`, `slow-burn.md`, `tsundere.md`,
  `brat.md` — one file per personality, filename must match the
  `PersonalityId` value. Adding/renaming a personality still requires a code
  change too (`types/database.ts`'s `PersonalityId` union +
  `lib/personalities.ts`'s UI metadata: name/tagline/icon/gradient) — the
  file-based system only covers the *prompt wording*, not the fixed 6-slot
  UI identity.
- `_language-en.md` / `_language-si.md` — language-specific instruction
  (formality, script conventions). See "Language selection" below for how
  the choice between these two is made — **this went through a design
  change, read that section, don't re-derive it from first principles.**
- `README.md` inside that folder documents all of this for whoever edits it.
- `lib/chat/personas.ts` — `buildSystemPrompt(personality, name, backstory,
  locale)` composes the final system prompt from these files.

**Deployment gotcha, already handled**: `next.config.ts` sets
`outputFileTracingIncludes: { "/api/chat": ["./content/personas/**/*"] }`.
Next's build-time file tracer can't statically resolve a dynamically-built
path (`` `${personality}.md` ``), so without this a serverless deploy
(Vercel) could ship the function without these files even though it works
fine locally — verified by inspecting `.next/server/app/api/chat/
route.js.nft.json` after a real build and confirming all persona files
appear in the trace.

### Language selection — went back and forth, final answer below
1. First built: detect Sinhala from the Unicode script of the *current
   message* (`containsSinhala()` in `lib/utils.ts`, also used for the
   `font-sinhala` CSS class on chat bubbles — that UI usage is correct and
   unchanged).
2. Then added: a curated romanized-Sinhala word list
   (`_romanized-sinhala-words.txt`) to also catch Sinhala spelled in English
   letters ("kohomada"), since the script-only check missed the *exact*
   example from `INSTRUCTIONS.md` ("Ada mata hari tired...").
3. **User rejected this direction as impractical** — romanized-Sinhala
   detection is inherently fuzzy/error-prone, not worth chasing. **Reverted
   both changes.** The word-list file was deleted.
4. **Final design**: language is decided by `profiles.preferred_language`
   (the same EN/සිංහල toggle used for the UI), sent explicitly as `locale`
   in the `/api/chat` request body — not detected from message text at all.
   `_base.md` still tells the model it's fine to follow the user if they
   clearly write in the other language anyway, so an occasional mixed-in
   Sinhala phrase from an English-UI user doesn't get ignored — but the
   toggle is the deciding signal, not per-message guessing.

If a future session is tempted to re-add message-based language detection:
**don't, this was already tried and explicitly rejected.** The account
setting is the intended design.

### Environment
`.env.example` (committed-safe template, real key must never go here) vs
`.env.local` (gitignored, holds the real key — already configured on this
machine as of this writing). Vars: `OPENROUTER_API_KEY` (required),
`OPENROUTER_MODEL`, `OPENROUTER_TEMPERATURE`, `OPENROUTER_MAX_TOKENS`
(all optional, documented defaults in the file itself).

---

## 3. Next.js 16 / Tailwind v4 specifics (newer than typical training data)

This project scaffolded onto Next.js 16.3.5 / React 19.2 / Tailwind v4,
which is newer than what most training data covers. Things confirmed by
reading the actual bundled docs (`node_modules/next/dist/docs/`) and/or by
testing directly, not assumed:

- **`middleware.ts` → `proxy.ts`**: the file convention and exported
  function were renamed. `middleware.ts` still works as a deprecated alias
  but this project uses `proxy.ts`/`export function proxy`.
- **`params`/`searchParams` are always `Promise`s** now — the Next 15-era
  synchronous compat shim is fully removed. Use `await params` in async
  Server Components or React's `use(params)` in Client Components.
- **Turbopack is the default bundler** for both `next dev` and `next build`
  — no flag needed.
- **Tailwind v4 is CSS-first** — `@import "tailwindcss"` +
  `@theme { ... }` in `globals.css`, no `tailwind.config.ts`. Content
  detection is automatic.
- **`outputFileTracingIncludes`/`outputFileTracingExcludes`** in
  `next.config.ts` — route-glob keyed, project-root-relative glob values —
  used to fix the persona-files deployment gotcha above.
- React 19.2 ships `useSyncExternalStore` hydration-mismatch handling that
  requires the snapshot to be referentially stable — see the auth session
  bug above.
- ESLint's `react-hooks` plugin now has stricter rules
  (`set-state-in-effect`, `purity`, `use-memo` wanting inline literal
  callbacks) that shaped the `useRefreshable` pattern and a couple of
  `Date.now()`-in-render fixes.

---

## 4. Production latency investigation & locale-prefixed routing migration

User reported production clicks (on Vercel) felt laggy in a way that wasn't
reproducible locally. This was chased down properly rather than guessed at —
worth reading in full if navigation performance ever regresses again, so the
same dead ends aren't re-explored.

### Audit (read-only, no changes) — root cause identified
- Every one of the 12 routes was `ƒ Dynamic` in the build output, caused by
  exactly one `cookies()` call, in `lib/i18n/request.ts`, reading the
  `cheri_locale` cookie for next-intl's `getRequestConfig`. Since the root
  layout wraps every route, this single call forced `Cache-Control: private,
  no-store` on the entire site — no route had a genuine per-request data
  need otherwise (auth is client-side/localStorage; there's no real SSR data
  fetching anywhere).
- A `x-vercel-id` header from production read `bom1::iad1::...` — edge POP
  in Mumbai (close to Sri Lanka), but the actual serverless function running
  in Washington D.C. (`iad1`, Vercel's unconfigured default region, since no
  `vercel.json` existed). Every request was hairpinning across that
  distance, un-cacheable, every time.

### First fix tried: region pinning — insufficient alone
Added `vercel.json` with `"regions": ["bom1"]` to pin the function region to
Mumbai. **Caveat surfaced during this**: function region selection is a
Vercel Pro/Enterprise feature — silently ignored on Hobby. Confirmed via a
fresh `x-vercel-id` after deploy (protected preview URL required disabling
Vercel Deployment Protection to test — that protection was specific to the
preview alias, not a production-traffic issue, but worth double-checking
whenever a new "why can't I reach the deployment" question comes up).
Region pin **did** take effect (`bom1::bom1::...` confirmed), but the user
reported no meaningful improvement — the network hairpin was real but wasn't
the dominant cost.

### Second experiment: `loading.tsx` / prefetching — also not the fix, but instructive
Added a throwaway `loading.tsx` to `/chats` to test whether dynamic routes
were failing to prefetch (a claim from Next's own docs). **Correction to
that assumption**: raw network logs showed prefetching was already
happening automatically on viewport-entry, with or without `loading.tsx` —
that specific doc guidance didn't hold up in this build. The actual problem:
because every route was `no-store`, the prefetched response couldn't be
reused — clicking a link fired a completely fresh request regardless of any
prior prefetch, every time. `loading.tsx` couldn't fix this; it can only
mask a slow response with a skeleton, not make anything cacheable.

### Root fix: removed `cookies()`, migrated to locale-prefixed routing
The only way to let routes be genuinely static/cacheable was to stop
reading a per-request cookie for locale — which means the locale has to
come from the URL instead. Migrated to next-intl's locale-prefixed routing:

- `lib/i18n/routing.ts` (new) — `defineRouting({ locales, defaultLocale,
  localePrefix: "as-needed", localeCookie: { name: "cheri_locale", ... } })`.
  `"as-needed"` means English (default locale) stays at bare paths (no
  `/en` prefix ever shown/required) — only Sinhala gets `/si/...`. This
  preserved essentially all existing English URLs/bookmarks unchanged.
- `lib/i18n/navigation.ts` (new) — `createNavigation(routing)` exporting
  `Link`, `useRouter`, `usePathname`, `redirect`. Every file that imported
  `next/link` or `useRouter`/`usePathname` from `next/navigation` was
  switched to import from here instead (~27 files). `useSearchParams` stays
  from `next/navigation` — it's not locale-related, next-intl doesn't wrap it.
- `lib/i18n/request.ts` — no longer calls `cookies()` at all; reads the
  locale from next-intl's `requestLocale` (resolved from the URL segment by
  the routing middleware), falling back to `defaultLocale` via `hasLocale()`.
- `proxy.ts` — now composes `next-intl/middleware`'s `createMiddleware
  (routing)` with the existing auth-redirect check. The auth check strips
  a leading `/si` before comparing against `PROTECTED_PREFIXES` (English has
  no prefix to strip under "as-needed"), and redirects to the
  locale-correct login path (`/login` or `/si/login`). Matcher widened to
  `/((?!api|_next|_vercel|.*\..*).*)`  so the locale middleware sees
  everything it needs to.
- `app/[locale]/layout.tsx` is now the actual root layout (contains
  `<html>`/`<body>`) — there's no separate `app/layout.tsx` above it; this
  matches next-intl's own canonical App Router structure, not a two-tier
  layout. All existing route groups (`(app)`, `(auth)`, `(marketing)`) moved
  down one level, under `app/[locale]/`, unchanged internally.
- `generateStaticParams` (returning `routing.locales`) added to the root
  `[locale]` layout so both locale variants get prerendered.

**The non-obvious gotcha that cost the most debugging time**: after the
initial move, only the `(app)` group's routes (`/chats`, `/discover`,
`/create`, `/you`, `/you/settings`) went static — `(auth)`/`(marketing)`
stayed `ƒ Dynamic`, even `/privacy`/`/terms`, which have zero i18n calls at
all. **`setRequestLocale(locale)` must be called in *every* Server Component
layout/page along a route, not just once at the root** — next-intl's static
rendering pattern requires this per-segment call for Next's static analysis
to trust the whole chain. Added it to `(auth)/layout.tsx`,
`(marketing)/layout.tsx`, and the landing page (which also calls
`getTranslations` and needed its own call for that specific reason too). If
a future route added under `[locale]` mysteriously won't go static despite
having no obvious dynamic dependency, check this first before assuming
something else is wrong.
- `lib/i18n/locale-client.ts`'s `changeLocale()` no longer writes the cookie
  manually — it navigates to the current (locale-stripped) `pathname` via
  the locale-aware router's `{ locale }` option, which sets the cookie
  itself as a side effect of that navigation.

### Verified results (not just built — checked with curl + Playwright)
- Build output: all routes now `●` (SSG) except `/[locale]/chats/
  [companionId]` (correctly still `ƒ` — companion IDs are user-generated
  localStorage data with no enumerable set, genuinely can't be static) and
  `/api/chat` (correctly still `ƒ` — a Route Handler). **Nothing was forced
  static that didn't earn it.**
- `curl` headers: `/`, `/privacy`, `/login`, `/si`, `/si/privacy` etc. now
  return `Cache-Control: s-maxage=31536000` (was `private, no-store`
  everywhere before).
- Protected-route redirects still locale-aware: `/chats` → `/login`,
  `/si/chats` → `/si/login`.
- Prefetch reuse (the actual point of the migration): re-ran the earlier
  click-time network-request test — clicking a `<Link>` to a static route
  now fires **zero** fresh requests (previously: always fired one, even
  right after a prefetch). The prefetching that was already happening is
  now actually paying off instead of being wasted.
- Full functional pass: signup → Discover deep-link → wizard (step number
  still syncs to the URL correctly through all 4 steps) → chat send/receive
  → mobile layout (bottom tab bar still correctly absent inside an open
  conversation, present at the chat list — checked via screenshot, not just
  DOM presence, since `hidden` classes keep elements in the DOM) → language
  toggle (switches `/chats/<id>` ↔ `/si/chats/<id>`, path preserved) — all
  passed, zero console errors.

This is merged to `main` as of this writing. `vercel.json`'s region pin
was kept (still a real, if secondary, improvement) alongside this fix.

## 5. What's not done yet (next phases, per `INSTRUCTIONS.md`)

- **`/api/chat` verification pass — paused mid-flight, not blocked.** The
  rewrite + rate limiting itself is done and the core of it is verified
  (§25) — `data-layer.integration.mjs` was re-confirmed clean since (26/26,
  see §26), but `supabase/tests/chat-api.e2e.mjs` still needs a fresh
  re-run after the rate-limit pass's heavy account creation, and the
  production-domain/email real-world-flow checks (signup, verify, claim,
  reset, login, logout, unauthorized-access, rate limiting — all against
  the real `cheriai.co`-configured Supabase project) haven't been run yet.
  Explicitly paused by direct instruction ("let's not keep the entire
  project on hold for this") rather than left incomplete by accident — pick
  this back up before considering the verification pass done.
- ~~Chat responsiveness~~ — **done**: investigated in §27, implemented
  and measured in §28 and §30–§31.
- **Anonymous-account cleanup job** — designed in §24.1's architecture (a
  30+ day sweep, conditioned on no live/unclaimed `guest_claim_tickets` row
  still pointing at the account) but not yet built. Anonymous `auth.users`
  rows currently accumulate with no expiry.
- **Proactive messages while Chèri is closed** — planned, not built, open
  decisions pending. See §45.
- **Realtime / cross-device sync** — out of scope by design for the Auth
  migration (§24.1's client-cache-handling section); a claimed account's
  other open devices/tabs pick up the new state on their next request/
  refresh, not instantly. Full realtime wasn't asked for and wasn't built.
- Supabase's default mailer rate limit is no longer a blocker — custom SMTP
  (Resend, `cheriai.co`) is configured, see §24.4 — but the verification/
  reset-password **email templates are still English-only**, no Sinhala
  variant. Supabase's mailer templates aren't locale-aware by default, so
  this needs a custom email-sending path to fix, not a dashboard setting —
  flagged, not built.
- ~~Streaming AI replies~~ — **declined**, not deferred: rejected for
  product fit in §30 (real people's messages arrive whole). Don't
  re-propose without a new reason.
- **Policy text** (§41) — Terms, Privacy, Refund and Safety now have the
  user's real text (2026-09-27). The Support page is still the short
  original. The text describes things the app doesn't do yet (Coins and
  payments, the 30-day guest cleanup); see §41's "Mismatches". (`support@cheriai.co` now exists, as of 2026-09-27.)
- **Google sign-in** (§32) — a real Google sign-in, including carrying
  over a guest chat, was checked by hand on the live site (2026-09-27).
  Still unchecked: how Supabase links a Google sign-in to an *unverified*
  email/password account with the same address.
- **Sinhala copy for the §39/§40 emails and dialogs** has not been
  checked by a native speaker.
- **Account deletion follow-ups** (§40): deployed, the drop migration is
  applied, and it was checked by hand on the live site (2026-09-27), along
  with the §39 emails. Still open: the Privacy Policy wording (being drafted
  by the user; Supabase backups are kept 7 days), and OpenRouter data
  retention. Prompt logging is off, but whether prompts are kept depends
  on which upstream provider serves each request. It isn't restricted yet
  (see §40's "OpenRouter data retention" note).
- **Site menu extras** (§34) — social icons were left out (no accounts or
  URLs known yet); easy to add once the links exist.
- **Favicon at 16px** (§38) — now as large as the logo allows, but the
  full lips-and-cherry logo is a lot of detail for a tab icon. A
  simplified tab-only mark (e.g. just the cherry) would read better; a
  design decision, not done.
- Voice, AI image generation, payments/subscriptions, push notifications,
  PWA install — all explicitly out of scope per `INSTRUCTIONS.md`.
- Loading/error skeleton states from the original design spec aren't wired
  up. This was deferred while data was localStorage-only; Supabase is live
  now (§24), but §28–§31's caching/optimistic work keeps most loads fast
  enough that it hasn't been needed — revisit if real users see blank
  loading states.
- Personality `quote` (a per-personality sample line, currently unused by
  any component — confirmed via grep) is still English-only; `name`/
  `tagline`/`traits` were localized in §20–21. If `quote` ever gets a real
  consumer, it doesn't yet have Sinhala text the way the rest of
  `lib/personalities.ts` now does.

## 6. Known rough edges / things worth revisiting

- Tablet (640–1023px) uses the same bottom-tab pattern as mobile rather
  than a distinct third layout (`INSTRUCTIONS.md` allowed either).
- No automated test suite exists — verification has been manual/scripted
  Playwright runs against the system Chrome, not CI-integrated tests.
- Gemma models are generally safety-tuned fairly conservatively by Google;
  the flirtier personalities (Flirt, Brat) haven't been evaluated against a
  real API key yet (none was available during the build) — worth a
  deliberate check now that a key is configured, since that was flagged as
  a risk before the key existed.
- **The three hero banner images currently in `public/hero-images/`
  (`hero-image-1/2/3.jpg`, referenced by Rashi/Imasha/Sydney's `heroImage`
  in `content/featured-companions/companions.json`) are watermarked
  DeviantArt preview downloads** (`veivetwaifu.deviantart.com` and
  `999digitalarts.deviantart.com` visibly baked into the images) — the
  kind of mark that only shows up on unlicensed free/preview downloads, not
  a purchased or rights-cleared version. Flagged to the user directly when
  found; they chose to proceed with them as placeholders for layout work,
  on the explicit understanding they'd be swapped for licensed,
  watermark-free replacements (same filenames) before this goes anywhere
  near production. **Don't ship these files as-is** — if a future session
  is asked to prepare this for deployment, this is a blocking item, not a
  nice-to-have. `public/images/image-1.jpg` (the "AI Generator" tile
  background) was checked too and has no visible watermark, so no same
  concern was raised for that one specifically — that's not the same as it
  being confirmed licensed, just that the one concrete red flag (a baked-in
  artist watermark) wasn't present.

## 7. Explore-as-home / nav restructure (marketing landing + Discover removed)

The marketing landing page and the gated app-shell-only structure were
replaced with a single public "Explore" home page, per a direct request to
match a reference screenshot. Read this in full before touching nav,
routing groups, or the root page again.

### What changed
- **`app/[locale]/(marketing)/page.tsx` deleted** — there's no separate
  marketing landing page anymore. (The rest of `(marketing)` —
  privacy/terms, `MarketingHeader`/`MarketingFooter`, the `landing.nav`
  strings — was later removed too; see §33.)
- **`app/[locale]/(app)/discover/page.tsx` deleted** — Discover's concept
  (browse personalities, deep-link into the wizard) was folded into Explore
  rather than kept as a separate page/nav item.
- **New `app/[locale]/(app)/page.tsx`** — this is now the root route (`/`,
  `/si`). Public: featured-companion hero carousel (3 slides, dot/arrow
  controls, cycling through `lib/showcase-companions.ts` entries), a search
  box + personality filter chips, a grid of curated example companions
  (see below), the "Create your perfect girl" tile, and the 18+ notice.
  **The initial version of this carousel/grid was a loose approximation
  from a screenshot — it was reworked to match the live design canvas
  exactly afterward. See §8, read that before changing the hero banner or
  grid card layout.**
- **`lib/showcase-companions.ts` (new)** — one curated example companion
  per personality (`HERO_SHOWCASE_COMPANION` for the hero banner + 5 more in
  `SHOWCASE_COMPANIONS`), each with a name, mood `tag`, `greeting` line,
  and `likes`/`messages` counts. **This is flavor/marketing content, not
  real user data** — there's no backend for a multi-companion social
  catalog with real likes/comments, so these are static seed data, the same
  pattern as the personality quotes in `lib/personalities.ts`. Clicking a
  card deep-links into the creation wizard pre-filled with that companion's
  personality (`/create?personality=<id>`) — same mechanism Discover used.
  `image` is intentionally left unset on all of them — the card
  (`components/ui/showcase-companion-card.tsx`) renders a placeholder
  portrait box until real images are uploaded; no design-tool placeholder
  text ("Portrait 300×466...") was carried into production UI.
- **Nav is now Explore / Create / Chats** (`components/layout/top-nav.tsx`,
  `bottom-tab-bar.tsx`, `nav-icon.tsx`) — "Discover" and "You" were removed
  as top-level items. **"You" moved under the avatar**: on desktop it's in
  `UserMenu`'s dropdown (already had the links, just no longer duplicated
  as a nav pill). On mobile there's no header to hold a dropdown, so
  `BottomTabBar` now also renders the user's avatar as a 4th chip (linking
  straight to `/you`, not a dropdown) when signed in — **since replaced by
  the "More" menu, which carries these links instead; see §34** — **without this,
  mobile signed-in users would have had zero way to reach `/you`,
  `/you/settings`, or sign out**, since the old mobile "You" tab was their
  only path there. If a future change touches `BottomTabBar`, keep this in
  mind rather than re-removing it as apparent dead code.
- **Explore is public, `/create` and `/chats` still require sign-in**:
  - `proxy.ts`'s `PROTECTED_PREFIXES` dropped `/discover` and `/you` isn't
    reachable as a bare nav route anymore, but is still listed (it's still
    a real protected page, just reached via the avatar) — `/` was never in
    the list and still isn't.
  - `AppShell` (`components/layout/app-shell.tsx`) used to redirect to
    `/login` for the entire `(app)` group whenever there was no session.
    It now special-cases `pathname === "/"` (`isPublicRoute`) to skip both
    the redirect effect and the "loading" blank-screen gate, so Explore
    renders immediately for signed-out visitors. `TopNav` similarly no
    longer returns `null` when signed out — it renders Log in/Sign up
    links in place of the notification bell + avatar.
- Old, now-orphaned pieces deleted alongside this: `components/ui/
  personality-card.tsx`, `components/marketing/feature-icon.tsx` (both
  landing-page-only), and `components/ui/personality-discover-card.tsx`
  (Discover-only; Explore uses `ShowcaseCompanionCard` instead — the create
  wizard's own personality picker uses `PersonalityOptionCard`, untouched).
- `chats/page.tsx`'s "select a companion" empty state CTA now points to
  `/` instead of `/discover`.

### If picking this up later
- Six personalities → six showcase companions, one each, kept 1:1 on
  purpose so every filter chip has at least one result. Adding a 7th
  personality means adding a matching showcase companion too, or the new
  chip will show an empty grid.
- "Any creator" / "Any age" dropdowns and "Bilingual"/"Sinhala only" chips
  from the reference screenshot were deliberately **not** built — there's
  no per-companion creator/age/language attribute in the data model, and
  building filter UI with nothing real to filter would just be dead
  decoration. Age specifically was confirmed as something the product does
  not track. Don't re-add these without new data to back them.

## 8. Explore hero/grid redesign — matched to the live design canvas exactly

§7's first pass at Explore was built from a screenshot and was a loose
approximation (padded/airy hero, plain 3-column grid). This pass replaced
it with an exact match to the actual canvas spec, pulled live from the
source of truth rather than eyeballed. Read this before touching the hero
banner or the roster grid again — the numbers below aren't arbitrary, they
come directly from the design file.

### How the design was actually retrieved (worth knowing for next time)
The user asked to import a specific canvas
(`claude.ai/design/p/<id>?file=Cheri+Website+UI.dc.html`) via a
"claude_design MCP" — no such MCP server exists; the only design-related
tool available is `DesignSync`. Its own tool description frames it as
scoped to **design-system** projects (component libraries) via the
`/design-sync` skill, and `list_projects` does filter to that type only
(returned empty for this account, since this canvas isn't one). **But its
`get_project`/`list_files`/`get_file` read methods do not actually
hard-block on project type** — calling `get_project` with the project ID
straight from the URL worked despite the project being
`PROJECT_TYPE_PROJECT` (a regular canvas), not `PROJECT_TYPE_DESIGN_SYSTEM`,
and `list_files`/`get_file` on it worked too. So: if a future session needs
to read an arbitrary design canvas (not a design-system project) and
`/design-login` has been run (grants the design scopes), `DesignSync`
can still be used directly against that project's ID/path — just don't
expect `list_projects` to surface it. The local `design-import/Cheri
Website UI.dc.html` in this repo is a stale snapshot from the original
import (still the old marketing-landing-page version) — don't treat it as
current; re-pull via `DesignSync` if the canvas has moved on again.

### What the canvas actually specifies (artboard "3a — Homepage · gallery
layout", desktop 1440 + mobile 390 frames) vs. what §7 had built
- **Hero banner is a fixed-height auto-advancing crossfade carousel**, not
  a static card with manual-only dot/arrow controls: `height:368px` desktop
  / `248px` mobile, `border-radius:22px`, background `#140C1A`. Slides are
  stacked `position:absolute; inset:0`, each cross-fading via `opacity`
  over `.7s` — implemented in `app/[locale]/(app)/page.tsx` as
  `HERO_SLIDES.map(...)` with `opacity-0`/`opacity-100` +
  `transition-opacity duration-700`, driven by a `setInterval` every
  **4200ms** (`SLIDE_INTERVAL_MS`) that's set up once on mount (deliberately
  not reset on manual dot/arrow clicks — matches the spec's flat "rotates
  every 4.2s", no pause-on-interaction was specified or built).
- Each slide layer: a full-bleed background image slot (still a blank
  placeholder — no real photos yet, per the earlier decision), a fixed
  left-to-right dark scrim (`linear-gradient(90deg, rgba(8,5,10,.92) 0%,
  rgba(8,5,10,.72) 28%, rgba(8,5,10,.08) 62%, transparent 100%)`) so text
  stays readable over any future image, and a per-slide color tint
  (`mix-blend-mode: screen`, opacity `.35`) — **sourced from that
  companion's own `personality.gradient` in `lib/personalities.ts`**, not a
  new hardcoded color, so it stays in sync if personality colors ever
  change.
- The badge pill above the name is **per-slide dynamic text** (`{{b.tag}}`
  in the canvas), not a constant "Team pick" — now renders each showcase
  companion's own `tag` field (e.g. Rashi → "Bilingual & bold"). The
  `explore.featuredBadge` translation key this replaced was deleted from
  both `messages/en.json` and `messages/si.json` as genuinely dead.
- The name has a glow: `text-shadow: 0 0 44px rgba(255,46,147,.55)` at
  `700 64px/.95` desktop, `32px` mobile — set via inline `style` since
  arbitrary text-shadow isn't a Tailwind utility.
- **Text position differs by breakpoint, not just size**: desktop is
  vertically centered on the left (`left:44px`, `top:0;bottom:0`,
  `justify-content:center`); mobile is bottom-anchored
  (`left/right:16px; bottom:16px`) with no separate "MEET" eyebrow line at
  all (mobile only shows the tag pill, name, line, CTA — the eyebrow is
  `hidden sm:block`).
- **Controls also differ by breakpoint, not just style**: desktop has dots
  *and* prev/next arrows, bottom-right (`right:36px; bottom:30px`); mobile
  has dots only, top-right (`top:14px; right:14px`), no arrows at all.
  Built as two separate absolutely-positioned blocks (`sm:hidden` /
  `hidden sm:flex`) rather than one block with responsive repositioning,
  since the mobile variant drops the arrows entirely.
- **Roster grid is 5 columns at desktop, not 3** (`grid-template-columns:
  repeat(5, 1fr)`), 2 columns at mobile — `lg:grid-cols-5` /
  `grid-cols-2` in `ExplorePage`. This alone is most of what "scale down
  the content" meant: the original 3-column build made cards much wider
  than intended.
- **Card image is a fixed height per breakpoint, not an aspect-ratio
  box**: `466px` desktop / `216px` mobile (`216px`→`466px` via
  `h-[216px] sm:h-[300px] lg:h-[466px]` in
  `ShowcaseCompanionCard` — the canvas only defines the two endpoints, an
  intermediate `sm:` step was added for tablet). This was a real fix, not
  just a style tweak: the card previously used `aspect-[300/466]` to match
  the *recommended upload asset's* aspect ratio, but at a narrow 5-up
  column the image is meant to be cropped taller via `object-fit: cover`
  at a **fixed height regardless of column width** — aspect-locking it
  produced a visibly shorter image than the design at narrow columns.
- **Mood tag and likes/messages stats are overlaid directly on the image**
  (`position:absolute`, white text with a drop-shadow-style
  `text-shadow: 0 1px 10px rgba(0,0,0,.8)` for legibility over any future
  photo), not in a separate row above/below the image like the first pass
  had it. Mobile hides the messages/chat-count stat (`hidden sm:inline-flex`)
  and hides the "Chèri Original" caption entirely (`hidden sm:block`) —
  both are real content simplifications in the spec, not just spacing.
- A small circular person-icon button next to the companion's name
  (purely decorative — no creator-profile system exists to link to) is
  back in the card; it was cut during the first pass as an unnecessary
  decorative element, but since this pass is specifically about visual
  fidelity to the canvas, it was worth the ~10 lines to include. It's a
  `<span>`, not a `<button>`/`<Link>` — the whole card is already an
  `<a>` via `Link`, so a nested interactive element would be invalid HTML.

### Verified
Full rebuild + `tsc --noEmit` + `eslint` clean, plus Playwright screenshots
(system Chrome) at 1440 desktop and 390 mobile confirming: the crossfade
slides render and the per-slide tag/color-tint change correctly, the
5-column desktop / 2-column mobile grid, the overlaid tag+stats on card
images, and the mobile-specific simplifications (dots-only controls, no
chat-count stat, no "Chèri Original" caption) all match the canvas.

## 9. Featured Companion architecture — Personality vs FeaturedCompanion vs UserCompanion

Before this, a "showcase companion" card on Explore was really just a
personality wearing a name: clicking one deep-linked into the Create wizard
pre-filled with that `personality`, which spun up a brand-new generic
companion — there was no persistent character identity, and two users
"meeting April" got two unrelated, coincidentally-similarly-named
companions. This section formalizes four concepts as genuinely distinct so
that doesn't happen. Read this before touching Explore, the wizard, or
`lib/db/companions.ts` again.

### The four concepts
- **Personality** (`types/database.ts`, `lib/personalities.ts`) — unchanged.
  The reusable behavioural archetype (one of the 6 `PersonalityId`s), the
  base every companion — featured or custom — ultimately runs on.
- **FeaturedCompanion** (new, `lib/featured-companions.ts`) — a predefined
  fictional character Chèri ships (April Perera, Sydney Fernando, Imasha,
  Abby Silva, Devindi, Rashi — the same 6, still 1:1 with the 6
  personalities per §7's note). Each one *references* a `PersonalityId`
  rather than embedding its own prompt — no AI text is duplicated
  per-character. Adds `avatar` (assigned 1:1 from the existing
  `AVATAR_OPTIONS`, since there are no real portraits yet — same
  placeholder-avatar approach the wizard already uses) and `description` (a
  short in-character backstory, distinct from the punchy `greeting`/`tag`
  marketing copy already on the Explore card, which is left as-is).
- **Companion / UserCompanion** (`types/database.ts`) — gained exactly one
  field: `featured_companion_id: string | null`. Null for wizard-created
  companions (unchanged path); set when an instance originated from a
  FeaturedCompanion. This is a pure link for dedup — nothing else in the
  app branches on it. Existing localStorage rows read this as `undefined`
  (falsy, same as `null` for every check here) — no migration needed.
- **Conversation / Message** — untouched. Already correctly scoped to
  `companion_id`, never to the featured character, so two users' instances
  of April already had fully independent history by construction.

### Meeting a Featured Companion
`lib/db/companions.ts` gained `getByFeatured(userId, featuredId)` and
`getOrCreateFromFeatured(userId, featured)` — the latter returns the user's
existing instance if one exists, otherwise creates a `Companion` (backstory
seeded from `featured.description`) plus its `Conversation`. This is the
only place featured→user logic lives; `/chats/[companionId]`, `/you`,
delete/clear, etc. all keep operating on a plain `Companion` exactly as
before — no `if (companion is featured)` anywhere in the chat system.

**Entry point**: considered a dedicated profile page vs. a direct action
(see the original assessment) and went with a thin **resolver route**,
`app/[locale]/(app)/companions/[featuredId]/page.tsx` — no profile UI, it
just resolves session → `getOrCreateFromFeatured` → redirects to
`/chats/[companionId]`. Explore's hero CTA and grid cards
(`components/ui/featured-companion-card.tsx`, renamed from
`showcase-companion-card.tsx`) link straight there instead of to
`/create?personality=...`. This still gives a clean, stable,
shareable per-character URL (`/companions/april-perera`) without building a
profile screen nothing in the design calls for.

**Auth continuity, generic not featured-specific**: `proxy.ts`'s existing
cookie-presence redirect (already used for `/chats`, `/you`, `/create`) now
also protects `/companions`, and sets `?next=<locale-stripped-path>` on the
bounce to `/login`. `login`/`signup` (`app/[locale]/(auth)/*/page.tsx`) read
`next` via `useSearchParams` (wrapped in `Suspense`, same pattern the wizard
already used for its own `useSearchParams` call) and push there instead of
hardcoding `/chats` after auth succeeds. This is a general "return to where
you came from" mechanism, not something bolted on only for Featured
Companions — any future protected deep link gets it for free.

### Verified
`tsc --noEmit` and `eslint` both clean. Manually walked: Explore card/hero
→ `/companions/april-perera` while signed out → redirected to
`/login?next=/companions/april-perera` → signed in → landed on
`/chats/[id]` with a fresh April companion; clicking April again from
Explore opened the *same* companion (no duplicate); the Create wizard's own
custom-companion flow is untouched and still works; existing companions
(no `featured_companion_id` in their stored row) load fine.

## 10. Companion sends the first message — deliberately separate from §9

Every companion (wizard-created or Featured-derived) should message the
user first rather than opening on a blank chat — but this is a genuinely
separate feature from the Featured Companion work above, and was kept that
way on purpose (explicit instruction, not an assumption): it doesn't touch
`lib/db/companions.ts`, doesn't know about `featured_companion_id`, and
doesn't run at companion-*creation* time at all.

Instead it lives entirely in the chat layer: `lib/chat/service.ts` gained
`sendOpeningMessage(companionId)`, which reuses the exact same
persona/model pipeline as a normal reply (`buildSystemPrompt` +
`/api/chat`) — the only difference is the "message" sent is a fixed
out-of-character trigger (`OPENING_MESSAGE_TRIGGER`, not shown to the user
and never persisted) instead of real user text, and only the companion's
reply gets saved. `app/[locale]/(app)/chats/[companionId]/page.tsx` calls
it from a `useEffect` the moment a conversation is opened with zero
messages, showing the existing typing indicator while it resolves.

Why chat-open time and not creation time: it means the wizard's completion
screen and the Featured Companion resolver's redirect stay exactly as fast
as before (no AI call blocking either), and both origins get identical
behavior for free since the trigger only cares "does this conversation have
any messages yet" — not how the companion came to exist. A ref
(`openingRequestedRef`) guards against firing twice while the first request
is still in flight; once the reply lands, `messages.length > 0` short-circuits
the effect permanently for that conversation. Failure is swallowed silently
(not surfaced as the existing send-error banner) — nothing the user did
failed, so the chat just starts blank and they can send the first message
themselves, same as before this feature existed.

## 11. Featured Companion content moved to content/featured-companions/

§9's Featured Companions started as a plain array literal in
`lib/featured-companions.ts` — fine while there were 6 fixed characters, but
per a direct request this became content the user wants to edit directly
(swap characters, retire/re-add one, reorder or change hero-rotation
membership, set separate hero-vs-card images) without a code change each
time, mirroring how `content/personas/*.md` already works for prompt text.

### What changed
- **`content/featured-companions/companions.json`** (new) is now the single
  source of truth for every character — read this folder's own `README.md`
  before editing it or adding a 7th field; it documents the schema and,
  importantly, **why this is not the same mechanism as personas** (see
  below, and read the README before assuming otherwise).
- **`lib/featured-companions.ts`** is now just a thin typed loader: imports
  the JSON, drops any entry with an unrecognized `personality` (logged to
  the console instead of crashing the page — a typo in hand-edited content
  shouldn't take down Explore), and derives `FEATURED_COMPANIONS` (grid,
  `showInGrid: true`) and `HERO_SLIDES` (hero rotation, `showInHero: true`,
  sorted by `heroOrder`) from one flat list. `getFeaturedCompanion(id)`
  unchanged externally.
- **Hero rotation is now data-driven, not hardcoded**: `page.tsx` used to
  hand-pick `[HERO_FEATURED_COMPANION, FEATURED_COMPANIONS[2],
  FEATURED_COMPANIONS[1]]` by array index — fragile, and not something
  anyone could change without editing that file. It's now just `HERO_SLIDES`
  from the loader; changing who's in the hero, and in what order, is a JSON
  edit (`showInHero`/`heroOrder`), not a page.tsx edit.
- **Hero image is a separate field from the card's portrait (`heroImage` vs
  `avatar`)** — a direct request after the hero banner briefly used the same
  square portrait `avatar` stretched across the wide banner, which looked
  distorted. `heroImage` is `null` for every character right now (no real
  wide-format photography exists yet) — a `null` renders the original
  clean gradient-only slide instead of a bad stretched crop; it does **not**
  fall back to `avatar`. Add real photography per character by dropping the
  file under `public/` and setting `heroImage` to its path.
- A character the user had already hand-added directly to the old array
  (Amayah, a second `flirt`-personality character) was carried over into the
  JSON rather than dropped — confirms the 1:1-personality note in §7 is a
  soft default, not enforced.

### The dynamism/performance question — flagged, not silently traded away
Explicitly asked whether this would create a speed problem. Short answer:
**no, because this is a build-time bundled import, not a disk read** — same
cost as importing any other `.ts` data file, and the JSON is small (a few KB
for a handful of characters). The tradeoff is on the *editing workflow*, not
runtime performance:

- `content/personas/*.md` is read with `fs.readFileSync` on **every**
  request, server-side, inside `/api/chat` — deliberately, so a prompt
  wording edit is live on the very next chat message with no redeploy. That
  works there because the read happens on the server, inside a route that's
  already doing a multi-second network call to the model — a sub-millisecond
  file read is free in that context.
- `content/featured-companions/companions.json` **cannot** work that way
  even if we wanted it to: Explore (`page.tsx`) is a **client component**
  (`fs` doesn't exist in the browser), and it's the public home page that
  §4 spent a full investigation making statically prerendered and
  cacheable. Reading this content per-request would mean either making
  Explore dynamic again (reintroducing exactly the `no-store` cost §4
  eliminated, on the single most-hit route in the app) or a client-side
  fetch from an API route (a network waterfall + loading flash before the
  hero/grid can render, on top of still needing its own caching story).
  Neither is worth it for content that changes occasionally.
- **Net effect**: editing `companions.json` behaves like editing
  `lib/personalities.ts` or any other data file always has — instant via
  Turbopack Fast Refresh in dev, live in production after a normal
  `git push` → rebuild → redeploy (about a minute on Vercel). It is *not*
  "edit the file, see it live in prod with zero deploy" the way persona
  prompt wording is. If that specific property turns out to be a real
  requirement (e.g. a non-developer needs to publish changes without a
  deploy), the right fix is a small CMS-backed table once Supabase lands —
  not forcing the personas' disk-read trick onto a page it structurally
  doesn't fit.

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean; build output's route
shape unchanged (Explore still prerendered per locale). Confirmed via a
headless browser that all three hero slides (Rashi, Imasha, Sydney
Fernando) render the gradient-only treatment with no `<img>` (matching
every `heroImage: null` in the content file), and that the roster grid
reflects exactly the 6 `showInGrid: true` characters from the JSON.

## 12. Signed-out conversion flows — guest-owned preview companions

Two deliberately different gates for signed-out visitors, per explicit
product direction: a Featured Companion shows its hook message *before*
asking for an account (the AI reply is the hook); the Create wizard shows
nothing until sign-up (the four steps of personalization *are* the hook).
Read this in full before touching auth gating, `/create`, `/companions/*`,
or `/chats/[id]` again — it changes what "protected route" means in this
app.

### The core idea: a reserved guest `user_id`, not a parallel chat system
`lib/guest.ts` exports `GUEST_USER_ID = "guest"` — a sentinel `Companion.
user_id` for a signed-out visitor's preview companion. When a signed-out
visitor meets a Featured Companion, `companionsDb.getOrCreateGuestCompanion
(featured)` creates a **real** `Companion` + `Conversation` row owned by
that sentinel (via `getOrCreateFromFeatured(GUEST_USER_ID, featured)` —
same function real users go through, just a different `userId`). Because
it's a real row, every existing mechanism works completely unmodified:
`/chats/[id]`, the opening-message-on-zero-messages effect
(`sendOpeningMessage`), `ChatHeader`, message grouping, the clear/delete
dialogs — none of it needed to change or duplicate. This was the whole
point of choosing this design over a bespoke "preview mode" UI: the guest
experience *is* the real chat experience, just gated one action later
(sending).

### Where each route's protection actually lives now
`proxy.ts`'s edge-level `PROTECTED_PREFIXES` is now just `["/you"]`. It
can't be anything more, structurally: `/chats`, `/create`, and
`/companions` are only conditionally public (a *specific* companion being
guest-owned, or the route being usable by anyone regardless of auth), and
that distinction depends on localStorage data the edge middleware
genuinely cannot see. So the real gate — as it already was, per this file's
own earlier notes — is `AppShell`'s client-side check
(`components/layout/app-shell.tsx`), now widened from a single
`isPublicRoute` boolean into `skipAuthGate`:
- `/` (unchanged), `/create` (any step — gated internally, not by route),
  and `/companions/*` (the resolver handles both cases itself) are always
  usable signed-out.
- `/chats/[id]` is usable signed-out **only** when
  `companionsDb.getById(id)?.user_id === GUEST_USER_ID` — anyone else's
  real companion still bounces to `/login?next=...`, checked via the new
  `isGuestOwnedChat()` helper in that file. Bare `/chats` (the list) still
  requires a real session, since "list all your companions" has no guest
  meaning.
- The client-side redirect now sets `?next=` itself
  (`router.replace(\`/login?next=${encodeURIComponent(pathname)}\`)`)
  instead of just `/login` — needed because some redirects that used to
  happen at the edge (which always set `next`) now happen here instead;
  without this, an anonymous visit to someone else's real chat URL would
  silently drop the `next` param a moment before this fix, since only the
  edge-level path used to set it.
- `/chats/[companionId]/page.tsx` itself also relaxed its own
  `if (!profile) return <blank>` guard to
  `if (!profile && companion?.user_id !== GUEST_USER_ID)` — the same
  distinction, enforced again at the page level as defense in depth.

### Featured Companion flow: gate at send, not at arrival
`app/[locale]/(app)/companions/[featuredId]/page.tsx` no longer requires a
session at all. It reads `getSession()` directly (not the `useSession()`
hook — same stale-first-render concern as `AppShell`, see that file's own
comment) and branches: signed in → `getOrCreateFromFeatured` as before;
signed out → `getOrCreateGuestCompanion`. Either way it redirects to
`/chats/[id]` — the caller never needs to know which happened.

The gate itself lives in `ChatConversationPage`'s `handleSend`: if
`!profile`, redirect to `/signup?next=/chats/${companionId}` instead of
calling `sendMessage` — the user has already seen the opening hook message
by this point (it fired the moment the guest-owned chat page mounted, same
as for any other companion with zero messages). No new UI, no disabled
composer, no preemptive banner — the prompt is the natural next screen
when they try to reply.

### Create wizard flow: gate at the last step, nothing exists until sign-up
Deliberately the opposite shape. `lib/pending-companion.ts` is a tiny
localStorage-backed stash (`savePendingCompanion`/`getPendingCompanion`/
`clearPendingCompanion`) for the wizard's four collected fields. The
wizard's own `if (!profile) return <blank>` guard at the top of
`CreateWizard` was removed entirely — every step renders for anyone — and
`handleCreate()` (the step-4 "Create companion" action) now branches: no
profile → stash the fields and `router.push("/signup")` (no `next` needed,
see below); real profile → create for real exactly as before, straight to
the "Meet {name}" completion screen. **No guest `Companion` row is ever
created for the wizard path** — this is the intentional asymmetry the
product direction called for.

### Claiming, on both sign-up and sign-in
Both `app/[locale]/(auth)/signup/page.tsx` and `.../login/page.tsx` do, in
this order, right after `createSession(profile)`:
1. `companionsDb.claimGuestCompanions(profile.id)` — reassigns **every**
   guest-owned companion on this browser (and its conversation, via the new
   `conversationsDb.reassignOwner`) to the real profile id. Plural and
   unconditional on purpose: a visitor may have previewed more than one
   Featured Companion before deciding to sign up, and all of them convert,
   not just whichever one triggered the sign-up prompt. Messages carry over
   untouched since `Message` rows are keyed by `conversation_id`, not
   `user_id` — nothing to migrate there.
2. Check `getPendingCompanion()` — if a wizard was completed signed-out,
   create the real `Companion`/`Conversation` from the stashed fields now,
   clear the stash, and redirect straight to `/chats/[newId]` (skipping the
   completion screen — landing in the actual chat, where the opening
   message fires normally, was judged close enough to the same payoff
   without re-deriving the reducer state needed to replay the completion
   animation post-redirect). This branch returns early, taking priority
   over `next` — it's the more specific "what the user was just doing".
3. Otherwise, fall back to `next` (unchanged behavior) or `/chats`.

Login resolves pending state identically to signup — a returning user who
had a guest browsing session (previewed a companion, or completed the
wizard, on a shared/previous browser) gets the same claiming/creation
regardless of which form they used.

### A deliberately accepted gap
If a wizard is completed signed-out and the resulting `pending-companion`
stash is never consumed (visitor abandons the tab instead of signing up,
comes back and signs up unrelatedly weeks later on the same browser), a
surprise companion gets created from stale data. Not worth guarding against
for a pre-launch product — flagged here rather than silently ignored.

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean (route shape
unchanged — `/create` still prerendered). Full end-to-end runs via a
headless browser (not just unit-level reasoning):
- Signed-out Featured Companion click → landed on `/chats/[guestId]`
  without touching `/login` → opening message arrived → send attempt →
  `/signup?next=/chats/[guestId]` → after signup, same companion id, same
  preserved opening message, `user_id` reassigned from `guest` to the real
  profile, and a real message send afterward worked end-to-end.
- Signed-out wizard completion → all 4 steps usable with no session →
  "Create companion" → `/signup` (confirmed *not* showing the completion
  screen) → pending fields confirmed in storage → after signup, real
  companion created with the exact stashed name/personality/backstory/
  avatar, pending storage cleared, opening message fired normally.
- Regression/security checks: a signed-in user's Featured Companion
  dedup still works (second click reopens the same companion, no
  duplicate); an anonymous visit to a *different, real* user's
  `/chats/[id]` still redirects to `/login?next=...`; bare `/chats` and
  `/you` still redirect signed-out visitors correctly.

### A real duplicate found after shipping the above, and its fix
Reported scenario: sign up and claim April → log out → meet April again as
a guest → instead of signing up again, log back into the *same* account →
now has two Aprils. Root cause: `getByFeatured` only dedups *within* one
`user_id`, so it has no way to see that the fresh guest-owned row (created
because the first one is no longer guest-owned — it was already claimed)
represents the same character the account already has. `claimGuestCompanions`
was blindly reassigning every guest row it found, blind to that collision.

Fixed in `claimGuestCompanions` (`lib/db/companions.ts`): for each
guest-owned companion being claimed, check whether the real account already
has one for the same `featured_companion_id` via the existing
`getByFeatured(realUserId, ...)`. If so, the *new* one is discarded
(`removeCascade`, dropping its lone opening message) rather than reassigned
— the original survives with its full history intact, on the reasoning
that whatever's already there is strictly older and more likely to matter
than a row that's at most one opening message old. The function now
returns a `Map<discardedId, survivorId>` so the caller can fix up a
redirect that was aimed at the just-discarded id — `login`/`signup` both
resolve their eventual `router.push` target through the new
`resolveClaimedChatPath()` (`lib/guest.ts`) for exactly this. Custom
(non-featured) companions have no `featured_companion_id` to collide on and
are unaffected.

Verified by reproducing the exact reported sequence end-to-end (guest →
sign up → claim → log out → guest again → log back in instead of signing
up again): final state is one companion, the original's message history
intact, and the user lands on that original conversation rather than the
discarded duplicate.

## 13. Create wizard now sits under the persistent nav bar

`/create` used to be a deliberate full-viewport takeover — `AppShell`
special-cased it to skip `TopNav`/`BottomTabBar` entirely (see §1's layout
notes). Per a direct request, that's gone: `/create` now renders inside the
same shell as every other route, `TopNav` included. `BottomTabBar` still
stays hidden there on mobile — its own Back/Continue footer would collide
with it — so `AppShell`'s `hideBottomTabBar` check now covers `/create` in
addition to an open chat conversation. **(Since reversed — the bottom tab bar shows on `/create` again, with
the wizard's Back/Continue bar sticking just above it; see §35.)**

The one knock-on fix needed: `WizardShell` and the wizard's own completion
screen (`app/[locale]/(app)/create/page.tsx`) both centered themselves with
`min-h-screen` (100vh), which assumed they owned the whole viewport. Now
that they're embedded below a real TopNav, that overshoots the actually
available height by the nav's height, leaving the modal off-center by
roughly half that (~33px) inside the scrollable region. Changed both to
`min-h-full`, which resolves against the flex-computed height of `AppShell`'s
content wrapper instead of the raw viewport — same trick already used
elsewhere in this codebase (e.g. `ChatConversationPage`'s `h-full` chain),
not a new pattern. Verified: nav bar renders correctly (and stays correctly
`hidden lg:grid`, i.e. absent below `lg`) on every wizard step and the
"Meet {name}" completion screen; mobile is untouched — TopNav was already
desktop-only there, so nothing changed for that layout at all.

## 14. Explore visual polish pass — hover, the create tile, hero overlay, per-slide CTA copy

Four related requests handled together since they touch the same file
(`app/[locale]/(app)/page.tsx`) and the roster card
(`components/ui/featured-companion-card.tsx`). Read this before touching
Explore's visual treatment again.

### Interactive hover on roster cards
Both the companion cards and the "Create your perfect girl" tile now share
one hover treatment: a slight lift (`hover:-translate-y-1`), a soft pink
glow shadow, and the card's photo zooming in gently inside its clipped
frame (`group` on the `<Link>`, `group-hover:scale-110` on the `<Image>`).

**A real verification trap hit while confirming this worked**: checking
`getComputedStyle(el).transform` before/after a hover reported `none` both
times — including on a *pre-existing, previously-shipped* button
(`hover:scale-[1.03]` on the wizard's "Start chatting" CTA), which briefly
looked like a serious regression. It wasn't: **Tailwind v4 emits the
standalone CSS `scale`/`translate` properties** (`scale: 1.03`,
`translate: var(--tw-translate-x) var(--tw-translate-y)`), not the legacy
`transform` property — confirmed by grepping the compiled CSS directly,
since the browser's own `CSSStyleSheet.cssRules` walk was *also*
misleadingly reporting zero matches (a `@layer` block reports as one giant
concatenated rule under naive iteration; walking it recursively found the
real rules fine). Checking `getComputedStyle(el).translate` /
`.scale` instead confirmed everything was working correctly the whole
time. If a future hover/animation check on this codebase seems to silently
fail, check the modern properties before assuming the CSS itself is broken.

### "Create your perfect girl" tile redesign
Was a flat gradient-tinted card with no photo; then (once
`public/images/image-1.jpg` was added) briefly had a full-tile dark/pink
wash over the photo per an initial pass, which per feedback hid the image
almost entirely. Now: the photo is fully visible, with a scrim confined to
the bottom band (`transparent → rgba(8,5,10,.92)`, same shape as the
companion cards' own image scrim) so only the overlaid copy needs the
contrast help. To still make the tile read as distinct from the roster
cards next to it (the original ask behind the wash), it now has a vivid
pink border + outer glow (intensifying further on hover), a solid-fill "AI
GENERATOR" badge (was outline-only), and the old full-width primary button
became a small pill with a `+` icon — the whole tile is one `<Link>` now
(matching how the companion cards work), not just the button.

### Hero banner overlay no longer washes the whole photo
The gradient scrim + personality-color tint used to cover the entire hero
banner (`absolute inset-0`, no spatial falloff on the color tint), tinting
the *whole* photo pink/purple even on the side with no text sitting over
it. Replaced with a single combined gradient per breakpoint that fades to
fully transparent by ~56% of the width (desktop, left-anchored text) / 72%
of the height (mobile, bottom-anchored text) — `${p.gradient[0]}` etc. get
an appended alpha hex suffix (`4d`, `59`) directly in the gradient stops
rather than a separate `opacity-35 mix-blend-screen` layer. Split into two
`sm:hidden` / `hidden sm:block` divs since mobile's bottom-anchored text
needs the opposite gradient direction from desktop's left-anchored text,
and the color values are per-slide (`p.gradient`, a runtime variable) so
this couldn't be done as static Tailwind arbitrary-value classes — inline
`style` was already the right tool here, same as before.

### Per-slide hero CTA copy
Was one shared `t("heroCta")` string ("Chat with her") for every hero
slide. `content/featured-companions/companions.json` gained an optional
`hero.cta` field (documented in that folder's README) — Rashi/Imasha/Sydney
now say "Text Her" / "Say Hi" / "Make Her Yours" respectively, each
character's own tone rather than one repeated label. Falls back to the
shared translation string when a hero-enabled character doesn't set one
(`s.heroCta ?? t("heroCta")` in `page.tsx`), so this is optional, not a
migration every future hero-enabled entry needs to do.

### Also: the "AI Generator" tile's photo
`public/images/image-1.jpg` — no watermark on this one (unlike the hero
images flagged in §6, which are the real known issue), so no licensing
concern was raised for it specifically; still worth a human glance before
this goes anywhere near production, same as everything else under §6.

## 15. Two "external change doesn't reach the open chat" bugs

Both bugs share one root cause and were found back to back: `ChatConversationPage`
(`app/[locale]/(app)/chats/[companionId]/page.tsx`) only ever reloaded its
own `messages`/`companion` state in response to actions *it* performed
itself (send, clear, delete via its own header). It never subscribed to
`onDataChanged`, so a mutation from a *sibling* component — the chat list
sitting right next to it — never reached it. Two symptoms, one fix:

- **Signed-out visitors saw a blank sidebar** next to a real, working
  conversation. Traced to `ChatList` and `useCompanionCount` both having a
  flat `if (!profile) return null` / `return 0`, left over from when
  `/chats` was fully auth-gated and no signed-out visitor could ever reach
  it at all. Now that a guest can legitimately be on `/chats/[id]` viewing
  their own guest-owned preview companion (§12), that early-out just
  silently hid the list instead of showing it. Fixed by having both look up
  companions by `profile?.id ?? GUEST_USER_ID` instead of bailing out —
  the sidebar now correctly shows the guest's own preview companion(s).
- **Deleting the open chat from the sidebar's own kebab menu left it on
  screen** until a hard refresh — the list correctly dropped the row, but
  nothing told the detail pane anything had happened. Fixed by having
  `ChatConversationPage` subscribe to `onDataChanged` (reloading both
  `companion` and `messages` on any external mutation, not just its own),
  plus an effect that leaves the conversation (`router.push("/chats")`) the
  moment the actively-viewed companion transitions from present to gone —
  guarded by a ref so this only fires on that transition, not on a
  stale/bad companion id that never resolved in the first place (which
  still correctly shows the existing "not found, back to chats" screen,
  unchanged).

Verified both with a real browser: a signed-out preview now shows its own
companion in the sidebar instead of empty space; deleting the currently-open
chat from the sidebar (not the header) immediately clears the detail pane
and navigates back to the chat list with no reload, while a second,
unrelated companion stays untouched. Also re-confirmed the original
delete-from-the-header path still works with no console errors or
double-navigation from the new effect.

## 16. Small polish — bigger logo on the login panel

`app/[locale]/(auth)/login/page.tsx`'s desktop split-panel logo was sized
the same as the compact nav-bar instance (`size={36}`, default `text-2xl`
wordmark), leaving a lot of dead space above "Your companions are waiting."
Bumped to `size={72}` with `wordmarkClassName="text-4xl"` — double the icon
size, proportionally larger wordmark, still comfortably inside the panel's
width at the `lg` breakpoint where this split-panel layout first appears.

## 17. Conversational engine — memory, multi-message texting, double-texting, read receipts, proactive messaging

Chat went from "single request in, single reply out" to something closer to
a real ongoing texting relationship: the companion remembers durable things
about the user beyond raw history, can split a reply into 2–3 short texts
the way a person actually texts, no longer blocks the user from sending more
messages while it's replying, knows (and can optionally reference) whether
its last message was read, and can message first — a check-in, a good
morning/night, or genuinely nothing — when that's warranted. Read this
section in full before touching `lib/chat/service.ts`, `app/api/chat/route.ts`,
or anything under `lib/chat/`.

### Read this first: `content/personas/**` is intentionally off-limits
`.claude/settings.json` denies `Read`/`Edit` on `content/personas/**` again
(it was briefly opened for this work, then the user clarified the real
reason and it should stay denied going forward). **This is deliberate, not
an oversight**: the versions of `_base.md` and the six personality files
currently on disk are sanitized placeholders — the user does not want Claude
to have access to the actual persona content, which lives only in git
history/`HEAD` and is meaningfully different (a git diff during this work
showed the real `sweetheart.md`, for example, is a much longer, explicit,
"already in a committed relationship" roleplay persona with Sinhala pet
names — not the short generic text visible on disk). **Do not** read, edit,
restore-from-`HEAD`, checkout, or otherwise try to reconstruct the real
persona files, and do not treat the git-committed versions as a reference
for anything. Everything in this section was built around that constraint
as a first-class design requirement, not a workaround — see the next point.

### Where the new behavior actually lives (and why that split is safe)
Two clean layers, enforced by the permission boundary above rather than by
convention alone:
- **Persona layer** (`content/personas/*.md`, via `buildSystemPrompt` in
  `lib/chat/personas.ts`, unchanged) — voice, tone, character. Claude never
  needs to see this content to build or reason about the conversational
  engine.
- **Code/mechanics layer** (`lib/chat/context.ts`, assembled into the system
  prompt by `app/api/chat/route.ts`) — the general capabilities every
  personality gets: texting in 1–3 natural messages, memory/read-state
  awareness, when it's allowed to initiate. This is where the "give every
  companion these capabilities" instructions from the original plan ended up
  living, instead of in `_base.md` as first planned — a direct instruction
  after the persona-file boundary was clarified. `REPLY_CONTRACT`,
  `REPLY_CONTRACT_WITH_MEMORY`, and `PROACTIVE_CONTRACT` in `context.ts` are
  the actual wording; `route.ts` concatenates
  `buildSystemPrompt(...) + dynamic context blocks + contract` per request.
  The persona text and the mechanics text never need to know about each
  other's content — this is what makes "the conversational system works
  with whatever persona is supplied at runtime" true in practice, not just
  in principle.

### Data model (`types/database.ts`) — additive only
- `Message` gained `read_at: string | null` (set when the user actually
  sees a companion message — see read receipts below) and
  `group_id: string | null` (links the parts of one multi-message reply;
  `null` for a standalone message).
- `Companion` gained `memory: CompanionMemory | null`,
  `memory_digested_through: string | null` (the digest cursor — a message
  id), `last_proactive_at: string | null` (rate-limit timestamp), and
  `last_morning_greeting_date` / `last_night_greeting_date` (local-date
  strings, so a greeting isn't repeated the same day).
- New `CompanionMemory` type: `facts` / `preferences` / `interests` /
  `importantDetails` / `relationshipContext` / `runningJokes` /
  `openThreads` (deliberately structured, not one generic summary blob —
  `openThreads` folds in what would otherwise have been a separate
  "current conversation state" tracker, on purpose, to avoid a third
  parallel extraction system).
- All nullable/additive, same pattern as `featured_companion_id` before it
  — no migration needed for the mock DB, and maps directly to new nullable
  Postgres columns whenever Supabase lands.

### Structured-output spike (done before writing any production code)
Before building on the assumption that `google/gemma-4-31b-it` would
reliably follow a JSON contract, a throwaway script hit the real OpenRouter
endpoint directly (not wired into the app) across single/2-message/
3-message/malformed/memoryUpdate/proactive-decision scenarios, several runs
each. Findings, both incorporated below:
- **The first contract wording always split into 2–3 messages, 0/20 times
  staying at 1** — including for a deliberately mundane prompt ("just got
  home from work"). Fixed by rewording the contract to explicitly default
  to 1 message and reserve 2–3 for genuine multi-beat moments; retested at
  11/12 single-message on ordinary prompts and correctly split (2–3) on a
  "surprising news" prompt. The wording that achieved this is what's now in
  `REPLY_CONTRACT`.
- **memoryUpdate and the proactive decision (including `NO_MESSAGE`) were
  reliable** (5/5 and 5/5) once the wording above was right — including
  correctly returning `{"type":"none"}` for a "nothing unresolved, replied
  4 minutes ago" scenario every time, with no coaxing needed.
- **Malformed output does happen** (tested via an artificial max_tokens=12
  truncation) — confirms the fallback parser (see below) is load-bearing,
  not defensive-programming theater.

### Structured multi-message replies (`lib/chat/structured-output.ts`, `app/api/chat/route.ts`)
`app/api/chat/route.ts` now asks for
`{"messages": ["...", ...], "memoryUpdate"?: {...}}` (reply) or
`{"type": "none"|"good_morning"|...", "messages"?: [...]}` (proactive), and
`parseReplyJson`/`parseProactiveJson` parse it with tiered fallbacks: strip
code fences → straight `JSON.parse` → regex-salvage a partial string out of
truncated JSON → last resort, strip obvious JSON scaffolding and use the raw
text as one message. The reply path only throws (existing "empty reply"
behavior, unchanged) if literally nothing usable comes back; the proactive
path falls back to `"none"` on any failure, never a user-facing error.
Every parsed message array is capped at 3 regardless of what the model
returned. `OPENROUTER_MAX_TOKENS` default bumped 400→500 (`lib/chat/openrouter.ts`)
for JSON-structure headroom. `createChatCompletion` now returns
`{content, model, usage}` instead of a bare string — `usage` feeds telemetry
(below).

### Concurrency: single-flight-per-conversation queue, not a debounce (`lib/chat/service.ts`)
Per-companion in-memory state (`Map<companionId, {generating, dirty}>` —
intentionally keyed by companion id, matching the 1:1 convention
`lib/db/conversations.ts` already used, not by conversation id, which may
not exist yet on a brand-new companion). `sendMessage` always persists the
user's message immediately, then calls `scheduleGeneration`: if nothing is
generating for that companion, it fires immediately (no added delay for the
common case); if something already is, it just sets `dirty` and returns —
no second concurrent request. When a generation finishes, the loop checks
`dirty`: if a new message arrived mid-flight, it re-reads the now-current
history and generates again, once, before going idle. **Loop-safety is
structural, not a guard flag**: `dirty` is only ever set by a genuine new
user message via `sendMessage` — never by the generation loop's own
completion — so a companion's reply can never re-trigger another companion
reply. `components/chat/composer.tsx` no longer disables while a reply is
pending (the queue is what makes that safe, not a debounce — an explicit
requirement, since a fixed wait would itself produce the "reply to each
message separately" behavior it was meant to avoid).

Typing-indicator state used to come from awaiting a single promise; now that
`sendMessage`/`sendOpeningMessage` are fire-and-forget (a burst can produce
zero, one, or several reply cycles), it's read reactively:
`isGenerating(companionId)` plus a dedicated `onGenerationChanged` event
(deliberately separate from the existing `onDataChanged` — generation start
needs to be reflected in the UI before any message is persisted, and the two
events could otherwise arrive in the wrong order within the same
synchronous tick). Send errors similarly moved from a caught promise
rejection to `onChatError`; opening/proactive failures stay silent on their
first attempt (nothing the user did failed) but surface normally if a
*later* queued iteration fails (the user is actively engaged by then).
`app/[locale]/(app)/chats/[companionId]/page.tsx`'s `typing` state uses the
existing `useRefreshable` pattern (see §1) rather than `setState` inside an
effect body, to satisfy the same `react-hooks/set-state-in-effect` rule
noted there — the fix is to subscribe and call the refresh callback from
inside the event handler, not the effect body directly.

A multi-message reply is persisted with real, staggered delays between each
part (`persistGroupedReply` + `naturalTypingDelayMs`, roughly proportional
to the next message's length) — each bubble gets its own genuine
`created_at`, never a faked one, per an explicit requirement. Verified via a
real browser run that accidentally became a good concurrency test: sending
a rapid triple-text before a slow-to-arrive opening message had even landed
resulted in exactly 2 `/api/chat` calls (not 4), all 3 user messages
persisted immediately and in order, and a coherent second reply addressing
the burst using the now-current history including the opening line. The one
side effect worth knowing about — not a bug — is that in that specific
race, the user's messages ended up timestamped *before* the companion's own
opening line, since they really were typed first; display order follows
real timestamps rather than "whichever request was sent first."

### Long-term memory (`lib/chat/memory` logic lives in `service.ts` + `context.ts`)
No dedicated `memory.ts` file ended up necessary — the digest trigger
(`shouldDigestMemory`) and context formatting (`formatMemoryBlock`) were
small enough to live directly in `service.ts`/`context.ts`. Trigger is pure
local arithmetic (message count since `memory_digested_through`, threshold
14 — `MEMORY_DIGEST_THRESHOLD_MESSAGES`), zero AI cost to check. When due,
the digest doesn't fire as a separate round-trip: the *next* normal reply's
request adds one instruction ("also include memoryUpdate") via
`REPLY_CONTRACT_WITH_MEMORY`, and the model returns an updated memory object
in the same call. It's a **full rewrite** each time (old memory + new
messages in, complete replacement object out), not a diff/merge — this is
what gives "supersede outdated info" and de-dup for free instead of
hand-rolled merge logic. Verified end-to-end with a real conversation
crossing the threshold: `memoryDigestDue: true` correctly appeared on the
triggering request, and the returned memory was compact and genuinely
selective (captured "software engineer", "hates mornings", "allergic to
peanuts", "trip to the Azores" as an open thread; did not capture filler
lines). One run's digest came back without a `memoryUpdate` field at all —
model non-determinism, not a bug — and self-heals for free, since the
cursor only advances on a successful digest, so the next threshold crossing
retries automatically.

### Read receipts (`lib/db/messages.ts` `markRead`, `lib/chat/context.ts` `formatReadStateBlock`)
`markRead(conversationId)` flips `read_at` on every unread companion
message in a conversation; the chat page calls it on mount and on
window/`visibilitychange` focus (works identically for a signed-in user or
a guest previewing their own guest-owned companion — read state is about
the human looking at the screen, not about auth). The read-state context
fed into the model is plain arithmetic (minutes since read, whether the
user has replied since) computed fresh per request in `service.ts` and
never baked into static persona text, so "you can call out being left on
read" stays genuinely optional per the model's own judgment rather than a
forced behavior. Verified live: both opening-message bubbles picked up a
real `read_at` within moments of the page mounting.

### Proactive engine — two-stage, cheap-gate-first (`lib/chat/proactive.ts`, `lib/chat/use-proactive-messages.ts`)
**Stage 1** (`evaluateProactiveGate`, pure, zero AI calls): rate-limits to
once per 20 minutes per companion regardless of outcome (touched the moment
stage 2 is *asked*, not only on a successful send — otherwise a "none"
answer would just get re-asked every single 60s poll tick); requires ≥5
minutes of idle time as a floor; flags a morning/night candidate only
within a broad local-hour window and only if that greeting hasn't already
been sent today (`last_morning_greeting_date`/`last_night_greeting_date`,
only actually recorded when the model *sends* that greeting, not merely
when asked — a "none" answer during the morning window shouldn't block a
real greeting later that same morning); otherwise flags a generic check-in
candidate after 3 hours idle. **Stage 2**: only for an actual candidate, one
AI call via the existing `kind: "proactive"` path in `service.ts` — the
model gets the gate's reason as a hint (not a command) and can still
legitimately answer `"none"`. Both stages route through the same
single-flight generation queue as everything else (`scheduleProactiveMessage`
→ `scheduleGeneration`), so a proactive attempt can never collide with an
in-flight reply for that companion.

Two entry points, both cheap-gate-first: `use-proactive-messages.ts` is
mounted once in `AppShell` (app-wide, not tied to any open chat, no-ops
while signed out) and polls every 60s, evaluating the gate for every one of
the user's companions but only actually invoking stage 2 for the
most-idle qualifying one per tick (so several companions never message
simultaneously). The chat page separately runs the same gate once on
mount when opening a conversation that already has messages and has been
idle a while — the same "should this companion pick things back up"
check, just evaluated immediately instead of waiting up to a minute for the
next poll tick, not a separate mechanism. Per the explicit foreground-only
constraint (no Supabase/cron/push in this task), a proactive message
genuinely cannot arrive while the tab is closed — the best available
approximation is evaluating fresh the moment the app is reopened, which
both entry points do.

Verified live end-to-end (not just the gate function in isolation): a real
conversation's timestamps were shifted 4 hours into the past in
`localStorage` and the page reloaded — the on-open check correctly fired a
`kind: "proactive"` request carrying the check-in hint, and the model
returned `{"type":"check_in", "messages": ["Hey love, it's been a
while!..."]}`, which persisted correctly. (One earlier attempt at this same
test produced a false negative — aging only the array-last message instead
of shifting every message uniformly meant the app's own chronological
re-sort put a genuinely-recent message back in the "last message" position;
a test-harness bug, not an app bug, worth remembering if this scenario ever
needs re-testing.)

### AI-call-efficiency by design, not by afterthought
Every point above where an AI call could have been used to check a
condition uses a local/deterministic check instead: the memory-digest
trigger, the proactive gate, and the queue's dirty-flag coalescing (a rapid
triple-text produces at most 2 requests — the in-flight one plus exactly
one re-run for whatever arrived during it — never one request per message).
The one place two logical asks share a single call on purpose is the memory
digest piggybacking onto a normal reply's request instead of firing its own
round-trip.

### Usage telemetry (`lib/chat/telemetry.ts`)
Client-only, separate from the `cheri:*` data tables on purpose (`cheri:usage_events`,
own localStorage key) — this is operational/diagnostic data, not user
content, so it's deliberately **not** cleared by "Delete all data" and
doesn't dispatch `cheri:data-changed`. Every OpenRouter-backed call records
`request_type` (reply/opening/proactive), `trigger` (user_message/
queued_user_messages/opening/proactive), model, companion/conversation id,
and prompt/completion/total token counts (from OpenRouter's real `usage`
field, not estimated). Capped at the last 500 events. No UI reads this yet
— it exists so usage can actually be measured later, per an explicit
requirement; a small `/you/settings` or debug panel to surface it would be
the natural next step if that becomes useful.

### Verified
`tsc --noEmit`, `eslint`, and `next build` clean after every phase (route
shape unchanged — nothing that was static before went dynamic). Beyond the
scenario-specific verification noted above throughout this section, a full
signup → wizard → chat flow was re-confirmed working via a real headless
Chrome session (same approach as §1) with zero console/page errors.

### A real bug found (by the user) and fixed — chat list sorted by the wrong timestamp
Reported directly: some companions sat higher in the chat sidebar than
others with visibly newer last-message previews. Root cause:
`components/chat/chat-list.tsx` (and `/you`'s companion grid, same
mechanism) orders companions via `companionsDb.listByUser()`, which sorts
by `Companion.updated_at` — but `companions.touch()` (the only thing that
bumps it) was only ever called from `sendMessage`, i.e. only when the
**user** sent something. A companion's own message — a reply, an opening
line, or (newly, since §17) a proactive check-in — never touched it. The
row's *displayed* timestamp comes from the actual last message and was
always correct, so the two could visibly diverge: a companion that
messaged first (proactive) showed the newest preview text while still
sorting by whenever the user last personally texted it, weeks ago in some
cases. This bug technically predates this session's work (the old
single-reply code had the same gap), but was invisible before since a
reply used to land within seconds of the user's message — proactive
messages made the gap obvious by introducing a real time delta.

Fixed by adding `companions.touch(companion.id)` in
`generateAndPersistReply` (`lib/chat/service.ts`), right alongside the
existing `conversations.touch()` call after a reply/opening
line/proactive message is persisted — so `updated_at` now means "last
activity in this companion's conversation" regardless of who sent it,
which is what both consumers (`chat-list.tsx` and `/you`'s grid) actually
want. Checked for side effects first (via a targeted search) before
changing it: `companions.touch()` had exactly one prior call site, and the
only two consumers of the sort order are those same two UI surfaces —
`/you`'s grid wasn't previously known to depend on it either, and now
gets the same correct behavior instead of a second, differently-broken
ordering.

### A second, related bug found immediately after — a companion could jump the list without saying anything
Right after the fix above shipped, a follow-up report: sometimes a chat
moved to the top of the list with no new message at all. Root cause was in
`lib/db/companions.ts`'s `update()` helper, not in the fix just made:
`update()` unconditionally stamped `updated_at: nowIso()` on **every**
call, regardless of what was actually being patched. `touchProactive()`
fires at the very start of every proactive evaluation — deliberately,
*before* knowing the outcome, specifically so a "say nothing" answer still
counts against the 20-minute rate limit (see §17's proactive-engine
section) — and because it went through the same `update()`, merely
*attempting* a proactive check silently bumped `updated_at` too, moving the
companion to the top of the list even when the model decided there was
nothing worth saying. Same root mechanism as the fix above (an implicit,
over-broad `updated_at` bump), different call path.

Fixed by making `update()` no longer touch `updated_at` on its own —
`touch()` now passes it explicitly (`update(id, { updated_at: nowIso() })`).
`touchProactive()`, `recordGreeting()`, `updateMemory()`, and
`claimGuestCompanions()`'s direct `update()` call are unaffected in
practice: none of them need `updated_at` bumped as their own side effect
(the two that lead to a real message being sent — `recordGreeting` and
`updateMemory` — are always called alongside an explicit `companions.touch()`
elsewhere in that same request already). Verified live: aged a
conversation 4 hours into the past, reloaded to trigger the on-open
proactive check, confirmed the request fired (`kind: "proactive"`) and the
model chose not to send anything that run — and `updated_at` stayed
exactly where it was aged to, with the message count unchanged. If a
future patch to `Companion` genuinely needs a silent field update to also
bump list position, it must now do so explicitly via `touch()` or by
passing `updated_at` itself — that's the point of the change.

### Unread-message badge on the chat list
A direct follow-up request, straightforward given `Message.read_at` already
existed from the read-receipts work above: `lib/db/messages.ts` gained
`unreadCompanionCount(conversationId)` (companion messages with
`read_at === null`), and `components/chat/chat-list.tsx` renders it as a
pink `gradient-primary` count pill next to the preview line (capped at
"99+"), with the preview text itself going bold/brighter while unread —
same visual language as the rest of the app, not a new pattern.

**A real gap this surfaced and fixed at the same time**: the read-marking
effect on `ChatConversationPage` (added earlier for read receipts) only
ran on mount and on regaining window/tab focus — it never accounted for a
new message arriving *while the conversation was already open and in
view* (e.g. a proactive check-in landing while you're mid-conversation).
Before this fix, that would've left the sidebar badge stuck showing an
unread count for the exact chat on screen. Fixed by also marking read on
`onDataChanged`, guarded by `document.visibilityState === "visible"` so it
doesn't fire for a background tab. `markRead` only writes (and
re-dispatches `cheri:data-changed`) when there's actually something unread,
so this can't loop.

Verified visually with a real screenshot: 3 injected unread companion
messages showed a "3" badge with bolded preview text on `/chats`; opening
that conversation cleared it, and it stayed cleared on returning to the
list.

### Sidebar typing indicator
`components/chat/chat-list.tsx` now shows "Typing…" with the same pulsing
three-dot treatment as the in-conversation indicator, in place of the
preview line, whenever `isGenerating(companion.id)` — reused directly from
the concurrency queue's own state (§17), not a separate tracker. Since that
state lives in-memory (not localStorage), it doesn't ride along with the
existing `onDataChanged` subscription, so `ChatList` now also subscribes to
`onGenerationChanged` and calls the same `reload()`; `ChatListRow` reads
`isGenerating(companion.id)` fresh on every render rather than storing it in
`rows`. Respects the existing typing-indicator preference toggle (the same
one the conversation view already honors), and suppresses the unread badge
while showing (the badge reappears once the reply actually lands, if
unread). Added `chats.typing` to both `messages/en.json` and `messages/si.json`
("Typing…" / "ටයිප් කරමින්…") — this is UI chrome, not personality flavor
text, so it needed both locales per the project's bilingual-coverage
standard. Verified visually: the sidebar row and the open conversation's
own indicator appeared in sync during a real opening-message generation,
and the sidebar reverted to the normal preview the moment the reply landed.

### Dev-only testing lab — for verifying read receipts + proactive messaging without waiting on real timing
Both features are inherently hard to click-test manually (read receipts
need a second viewer's perspective; proactive messaging needs hours of real
idle time or specific local-clock windows). Added a development-only tool
that exercises the *real* production functions directly — nothing
reimplemented or mocked — so both can be verified on demand:
- `lib/dev/testing-lab.ts`: three small fixture helpers
  (`ageConversation`, `resetProactiveState`, `injectUnreadCompanionMessage`),
  each asserting `process.env.NODE_ENV === "development"` and throwing
  otherwise. `ageConversation` is the one piece that can't go through an
  existing exported function (no production code ever legitimately needs to
  rewrite a message's timestamp after creation, correctly — so no such
  function exists) and uses `lib/db/storage.ts`'s own `readTable`/`writeTable`
  primitives directly instead; everything else goes through the same
  `companionsDb.update()`/`messagesDb.create()` production code already
  calls.
- `components/dev/testing-lab-panel.tsx`: a collapsible floating panel
  (bottom-right, `🧪 Dev Lab`), mounted only in `ChatConversationPage`,
  rendering `null` outside development (confirmed via a real `next build` —
  the string doesn't appear anywhere in the production JS bundle, only in
  its source map and the separate dev-server build). Calls the actual
  `evaluateProactiveGate`, `scheduleProactiveMessage`, `buildReadStateContext`
  (newly exported from `lib/chat/service.ts` — it already existed, just
  wasn't visible outside the module before), `formatReadStateBlock`, and
  `messagesDb.markRead` — the same functions/pipeline every real message
  goes through — and surfaces `lib/chat/telemetry.ts`'s usage log so it's
  visible whether an AI call actually fired.

**Verified against the real running app** (clicking the actual panel
buttons, not calling functions from a script): injecting an unread message
and immediately marking it read persisted `read_at` correctly each time;
the exact `buildReadStateContext`/`formatReadStateBlock` output shown in
the panel matched what a real request would send (and came back empty
before there was anything notable, as designed); the gate correctly
reported "not eligible" before aging and a real candidate with a specific
hint after aging 4 hours + resetting the rate limit; clicking "run proactive
check" fired exactly one real `kind: "proactive"` request, persisted the
model's reply through the normal message-creation path, and set
`last_proactive_at`; an immediate second click correctly made zero further
AI calls (rate-limited) with the gate reporting "not eligible" again.

**NO_MESSAGE**: this branch is a hard *code* guarantee, not a hope — `if
(kind === "proactive" && (!data.type || data.type === "none")) return;` in
`generateAndPersistReply` never persists anything for it, unconditionally.
It was also observed for real during this session's earlier verification of
the `companions.touch()` fix (a genuine `{"type":"none"}` response, no
message added, `updated_at` correctly unchanged). Repeated attempts to
reliably reproduce it on demand just now (same sweetheart persona, a
"missed you, it's been a while" check-in candidate, 5 repeated runs)
consistently got a real reply instead — a legitimate reflection of that
persona's character (warm/eager, unlikely to stay quiet) and the model's
own judgment, not a code path that can be forced without weakening the
actual decision logic, which wasn't done. Worth trying a less
eager-to-reach-out personality (tsundere/brat) if a reliable on-demand
repro is ever needed.

**Kept as a permanent dev tool**: the instruction was to remove this after
tests pass unless it's genuinely useful long-term. It's zero-cost in
production (confirmed above) and ended up directly useful beyond the
original ask — it was what surfaced the typing-indicator bug and the
proactive-threshold tuning issue below, both found by using the panel
itself. Kept in place; not something a future session should remove
without checking first.

### A real bug the testing lab itself surfaced — typing indicator flashing for silent proactive checks
Reported directly after using the panel: sometimes a companion would show
as "typing…" and then the indicator would just vanish with nothing sent.
Root cause: every UI typing indicator (the sidebar row and the
in-conversation one) read the same `isGenerating(companionId)` flag, which
flips true for **any** in-flight generation — including a proactive stage-2
evaluation that might well end in the model choosing to say nothing. So the
sequence was: gate passes → `generating` true → typing shows → model
returns `{"type":"none"}` → `generating` false → typing vanishes, no
message. This isn't a dev-panel-only artifact — the same thing can happen
to a real user in production if the ambient poller (or the on-open
catch-up check) evaluates a companion whose chat they happen to have open
at that moment. A real texting app doesn't show "typing…" for a message
you weren't already expecting a reply to, so this reads as broken rather
than just unlucky timing.

Fixed by splitting the single `generating` flag into two in
`lib/chat/service.ts`'s per-companion `RunState`: `generating` (unchanged —
"is anything in flight", still what the queue's dirty-coalescing and the
proactive poller's own skip-if-busy check use) and a new `uiTyping`
("should this visibly show as typing"), re-evaluated at the top of every
`runGenerationLoop` iteration rather than fixed once — so a silent
proactive attempt stays invisible, but if a real user message arrives
mid-flight (making the loop dirty and looping again with trigger
`"queued_user_messages"`), that follow-up iteration correctly starts
showing typing normally. New export `isTyping(companionId)`; `chat-list.tsx`
and `ChatConversationPage` now read that instead of `isGenerating` for
their indicators. `use-proactive-messages.ts` and the dev panel's own
"is anything in flight" check correctly kept reading `isGenerating` — they
need the true internal state, not the UI-facing one.

While fixing this, also closed a diagnostic gap the testing lab itself had:
clicking "Run proactive check now" gave no indication of the actual
outcome (message sent vs. `NO_MESSAGE` vs. a possible failure — production
deliberately never surfaces a proactive attempt's error via `onChatError`,
so the panel can't tell `NO_MESSAGE` apart from "request failed before
completing" by that channel). Fixed by comparing message count and
telemetry-event count before/after the call completes and logging an
explicit `RESULT:` line. Also fixed the panel's telemetry timestamps to
display in local time instead of raw UTC, matching the Log section's
format (a real but harmless inconsistency, not a bug, just confusing side
by side).

Verified live: polled for the actual `TypingIndicator`/sidebar "Typing…"
elements (not just any element containing the substring "typing" — an
early version of this check false-positived on the panel's own new
`isTyping (UI-facing): ...` debug label) throughout an entire proactive
check and confirmed neither ever appeared; the panel correctly logged
`RESULT: a message WAS sent and persisted.` for that run.

### Proactive messaging felt too strict in practice — tuned the idle threshold
Reported directly: proactive check-ins barely seemed to happen. Not a bug —
`evaluateProactiveGate` (`lib/chat/proactive.ts`) was logically correct, just
tuned too conservatively for real usage: the generic "it's been a while"
check-in required a full 3 real hours of idle time. Combined with this
whole system being foreground-only (a genuine constraint, not something
this session changed — it can only fire while the app happens to be open,
or the instant a chat is reopened *after* the threshold has already
passed), ordinary usage gaps almost never crossed 3 hours, so outside the
narrow morning/night hour windows the feature was rarely eligible to even
ask the model, let alone message. `CHECK_IN_IDLE_MS` lowered to 45 minutes.
`RATE_LIMIT_MS` (20 minutes between asks per companion, unrelated to this —
it bounds AI-call frequency/cost, not eligibility) was left unchanged.

Worth knowing if this ever comes up again: because the rate limit — not the
idle threshold — is what governs re-asking, a companion that proactively
reaches out and gets no reply will keep becoming eligible again every 20
minutes for as long as the user stays silent (idle time only grows). That
behavior already existed before this change; lowering the idle threshold
just means it can start kicking in sooner. If that ever reads as naggy
rather than natural, the fix would be a separate "don't keep re-nudging
after N unanswered attempts" guard — not built now, since it wasn't asked
for and would be new complexity rather than a tuning change.

Added an "Age 50m" button to the dev testing lab (alongside the existing
"Age 4h") specifically to make this threshold easy to test going forward.
Verified live: with the morning/night branches deliberately isolated out
(both greeting-date fields set to today), the gate correctly stayed "not
eligible" at zero idle time and became a real candidate after aging 50
minutes — a gap this same test would have failed before this change, since
50 minutes is nowhere near the old 3-hour bar.

### What's still open
- Phase 8 ("give every persona these capabilities") ended up folded into
  the code-level contracts in `context.ts` rather than being a separate
  step — see "Where the new behavior actually lives" above. Nothing further
  is planned there unless the persona-file boundary changes.
- No UI yet surfaces `lib/chat/telemetry.ts`'s usage log, structured memory,
  or read receipts to the user directly (e.g. a "seen" indicator on a
  bubble, or a memory summary on `/you`) — all the underlying data exists,
  this would be a presentation-layer follow-up, not a data-model change.
- The proactive poller and the in-memory generation queue are both
  necessarily per-tab/foreground — multiple tabs open on the same
  conversation could each independently queue a generation (a pre-existing
  gap even before this work, not a new regression). True background
  delivery needs the Supabase + push phase noted in §5.
- Proactive re-asking is governed only by the 20-minute rate limit, not by
  how many times in a row a companion has messaged with no reply — so an
  ignored companion can keep checking in every 20 minutes indefinitely. Not
  a bug, just an accepted gap (see the threshold-tuning note above) — a
  "stop after N unanswered attempts" guard would be the fix if this ever
  reads as naggy in practice.

## 18. Companion profile page — view and edit

`chat.menuProfile` ("View companion profile") and `chat.menuBackstory`
("Edit backstory") had existed as translation strings and menu items in
`ChatHeader`'s kebab menu since the very first UI build, but were never
wired to anything — clicking them did nothing. This gave both a real,
already-designed-for entry point.

- **New route**: `app/[locale]/(app)/chats/[companionId]/profile/page.tsx`,
  nested under the existing `/chats/[companionId]` segment rather than a
  new top-level route — this means it renders inside the same master-detail
  `ChatsLayout` as the conversation itself (chat list still visible
  alongside it on desktop, hidden in favor of the detail pane on mobile),
  with no new layout needed. `ChatsLayout`'s own `isConversationOpen`
  check (`pathname !== "/chats"`) and `AppShell`'s `isGuestOwnedChat`
  check (`pathname.split("/")[2]`) both already resolve correctly for the
  extra `/profile` path segment — neither needed a change.
- **View mode**: large avatar, name, personality badge, a "Chèri Original"
  marker (reusing `explore.originalBadge`, not a new string) when
  `featured_companion_id` is set, two `StatTile`s (live message count via
  `messagesDb`, and a "Companion since" date from `created_at`), and the
  backstory as plain text (with an explicit empty state rather than a blank
  gap).
- **Edit mode**: name, personality (reuses `PersonalityOptionCard` in the
  same grid the wizard's step 2 uses), avatar (same 3-column grid/checkmark
  markup as the wizard's step 4 — intentionally duplicated rather than
  extracted into a shared component, since it's used in exactly two places
  and extracting it would mean touching the working wizard for no
  behavioral gain), and backstory — all editable together, not gated
  per-field. **Personality is included as an editable field**, not just
  name/avatar/backstory — it's a normal `Companion` column with no
  migration-style concerns tied to it (the system prompt is rebuilt fresh
  from `companion.personality` on every request), and the profile page is
  meant to show/edit "all its details" per the request that prompted this.
  Saving calls the existing `companionsDb.update()` directly — deliberately
  **not** `companions.touch()` — since editing a profile isn't "the
  companion said something," and §17 already established `touch()` as the
  one place that's allowed to bump `updated_at` for chat-list ordering;
  reusing plain `update()` keeps that invariant intact for free rather than
  needing a new special case.
- **Entry points**: `menuProfile` now navigates to the plain profile URL
  (view mode); `menuBackstory` navigates to the same URL with `?edit=1`,
  opening straight into edit mode instead of being a separate field-level
  deep link — simplest thing that satisfies "edit backstory" without a
  second edit surface, since all fields are already presented together.
- **Auth/guest rules**: identical to the conversation page's own rule, not
  a new one — a guest-owned preview companion (§12) is viewable *and*
  editable signed-out, anything else requires the owning session. No
  separate "can this user edit this companion" check was added beyond
  that; this mirrors the conversation page's own current scope (which
  likewise doesn't check that a signed-in `profile.id` actually owns the
  companion being viewed) rather than introducing new, inconsistent
  ownership enforcement in one corner of the app.
- New `profile` message namespace added to both `messages/en.json` and
  `messages/si.json` (labels, empty-state text, back/edit/save/cancel
  affordances) — placeholders for the name and backstory fields reuse the
  existing `wizard.namePlaceholder`/`wizard.backstoryPlaceholder` strings
  rather than duplicating them.

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean (`/chats/[companionId]/profile`
appears correctly as its own dynamic route). Full flow re-verified with a
real headless-Chrome/Playwright run against the dev server (signup → wizard
→ chat → kebab menu → profile view → edit name/personality/avatar/backstory
→ save → confirmed the change reflected both on the profile page and back
in the chat header/sidebar/composer placeholder) at both desktop (1280px,
list-plus-detail) and mobile (390px, detail-only) widths.

### Follow-up, same session: full-page route + edit locked to user-created companions

Two direct pieces of feedback right after the above shipped:

- **The profile page moved out of the `/chats` route tree entirely.**
  Nested under `/chats/[companionId]/profile` it inherited `ChatsLayout`'s
  master-detail split, so it rendered squeezed into the detail pane with
  the chat list still sitting beside it on desktop — reported as feeling
  like "a popup in the chat page" rather than its own page. It's now
  `app/[locale]/(app)/companion/[companionId]/profile/page.tsx` — note
  **singular** `companion`, not the existing plural `companions/[featuredId]`
  resolver route (§9): Next.js requires every dynamic segment at the same
  directory level to share one parameter name, so a sibling
  `companions/[companionId]/...` next to the existing `companions/[featuredId]`
  would have been a hard build error, not just a style clash. The singular
  segment sidesteps that entirely rather than renaming the existing
  resolver's param. The page now renders full-width under the persistent
  `TopNav`/`BottomTabBar`, the same "whole page" pattern `/you` and
  `/create` already use (§13) — no chat list, no master-detail split.
  `ChatHeader`'s two menu links were repointed at the new path.
  `AppShell`'s guest-route guard (`isGuestOwnedChat`, checking whether a
  signed-out visitor is looking at their own guest-owned preview companion
  — see §12) was generalized to `isGuestOwnedCompanionRoute` and now
  recognizes both `/chats/[id]` and `/companion/[id]/profile`, so a guest's
  own preview profile is still reachable signed-out; anyone else's
  companion still isn't.
- **Editing is now locked to the user's own, wizard-created companions.**
  Chèri Originals (Featured Companions, `featured_companion_id !== null`)
  are predefined characters shared by every user who meets them (§9) —
  letting one user's edits rename/reflavor a character that other users
  also have an instance of never made sense once actually built, and
  wasn't the intent. `canEdit = !companion.featured_companion_id` now
  gates three things at once: the "Edit profile" button doesn't render at
  all in view mode; the `?edit=1` query param (ChatHeader's "Edit
  backstory" shortcut) can't force edit mode open even if linked to
  directly; and `ChatHeader` itself no longer shows the "Edit backstory"
  menu item for a Featured Companion in the first place, so there's no
  path to a dead-end edit action.
- **The "Chèri Original" indicator became a real badge**, not a small
  caption line: a solid `gradient-primary` pill with a sparkle icon
  (reusing `explore.originalBadge`, still not a new string) plus a new
  one-line explanatory note (`profile.originalNote`, added to both
  `messages/en.json` and `messages/si.json`) making explicit *why* there's
  no Edit button for this profile, rather than leaving its absence
  unexplained.

Verified live: a wizard-created companion's profile has no chat list
beside it, keeps its Edit button, and edits still save and propagate
exactly as before. A Featured Companion's profile (reached via Explore's
roster grid → its chat → kebab menu) has no Edit button, no "Edit
backstory" menu item in the first place, and shows the new prominent
badge + note instead. `tsc --noEmit`, `eslint`, and `next build` all clean
after the move — `/[locale]/companion/[companionId]/profile` and
`/[locale]/companions/[featuredId]` both build correctly as distinct
routes with no dynamic-segment collision.

### Second follow-up, same session: profile gets its own top-level URL, "Back to chat" removed

Two more direct pieces of feedback: the profile route should mirror the
conversation's own URL shape (`/chats/<id>` and `/profile/<id>`, sibling
top-level paths sharing the same id — not `/companion/<id>/profile`,
which reads as "a sub-page of the chat"), and the page's own "Back to
chat" link was unwanted now that it's a standalone page.

- **Route moved again**: `app/[locale]/(app)/companion/[companionId]/profile/page.tsx`
  → `app/[locale]/(app)/profile/[companionId]/page.tsx`. This is a plain
  top-level dynamic segment (`/profile/[companionId]`), not nested under
  anything else, so it has no dynamic-slug-name constraint to route around
  this time (unlike the `/companions/[featuredId]` collision the previous
  move had to dodge) — `/profile` was a free, unused top-level segment.
  `ChatHeader`'s two links and `AppShell`'s `isGuestOwnedCompanionRoute`
  guard (§18) were updated to match — the guard's id-extraction
  (`pathname.split("/")[2]`) already worked unchanged, since `/profile/<id>`
  puts the id at the same path index `/companion/<id>/profile` did.
- **"Back to chat" removed.** The top control row (previously
  `justify-between` with the back link on the left, edit controls on the
  right) is now just the edit controls, right-aligned, and — since that's
  the *only* thing in that row — the row itself is only rendered at all
  when `canEdit` is true. A Chèri Original's profile (no edit controls)
  now starts straight into the avatar/name content with just extra top
  padding, rather than showing an empty control row with nothing in it.
  The now-unused `profile.backToChat` string was removed from both
  `messages/en.json` and `messages/si.json` rather than left dead.
  Getting back to the conversation is unchanged: `TopNav`/`BottomTabBar`
  (Chats) are still present, same as every other full page in this app
  (`/you`, `/create` etc. have never had their own explicit back link
  either).

Verified live: profile URLs now render as `/profile/<companionId>`
alongside `/chats/<companionId>` for the same companion, no "Back to chat"
text/link exists anywhere on the page, the Chèri-Original-only badge/note
still renders correctly with no edit controls, and editing a user-created
companion (name/personality/avatar/backstory, save) still works end-to-end
and still propagates back into the chat header/sidebar. `tsc --noEmit`,
`eslint`, and `next build` all clean — `/[locale]/profile/[companionId]`
builds as its own route with no collision.

## 19. Featured Companions localized into Sinhala

Every Featured Companion (§9, `content/featured-companions/companions.json`)
had English-only `name`/`tag`/`greeting`/`description`/`hero.cta` — toggling
the site to Sinhala translated all the surrounding UI chrome (nav, buttons,
filters) but left these characters' own names and copy in English. Direct
request to fix that, scoped to this content file specifically — **not**
`lib/personalities.ts`'s 6 core Personality taglines/quotes, which remain
the deliberately-English-only "leave it for a native speaker's pass" text
from the original build (still true, still a separate decision, unchanged
by this) — and **not** `content/personas/*.md` (the AI's actual system
prompt/voice), a completely different mechanism that's off-limits to even
read, per §17.

### What changed
- **Schema**: `name`, `tag`, `greeting`, `description`, and the optional
  `hero.cta` are now each `{ "en": "...", "si": "..." }` objects instead of
  plain strings, for all 7 characters (Rashi, April Perera, Sydney
  Fernando, Imasha, Abby Silva, Devindi, Amayah). `id`, `personality`,
  `avatar`, `heroImage`, `likes`, `messages`, and the `explore`/`hero`
  placement config are unchanged — those were never display text. The
  folder's `README.md` (schema reference + "adding a new character"
  template) was updated to match, including a new "Localized text fields"
  section spelling out that both languages are required per field, with no
  automatic fallback the way an *omitted* `hero.cta` object still falls
  back to the shared translation string.
- **`lib/featured-companions.ts` loader is now locale-aware.** The
  `FEATURED_COMPANIONS`/`HERO_SLIDES` static exports became functions —
  `getFeaturedCompanions(locale)` / `getHeroSlides(locale)` — plus
  `getFeaturedCompanion(id, locale)` gained the same parameter. Each
  resolves the raw per-locale objects down to the plain-string
  `FeaturedCompanion` shape components already expect, via a small `pick()`
  helper (falls back to `en` if a locale's text is ever missing, rather
  than rendering blank). Components never see the raw localized object —
  same abstraction-boundary principle the README already documents for a
  future Supabase swap.
- **Callers re-derive on locale change**, the same pattern as re-running
  `useTranslations`: Explore (`app/[locale]/(app)/page.tsx`) now calls
  `useLocale()` and wraps both lists in `useMemo(() => ..., [locale])`; the
  hero auto-advance `setInterval` effect's dependency array was corrected
  from `[]` to `[heroSlides.length]` in the process (harmless before since
  the list was static, but was already technically the more correct
  dependency). The `/companions/[featuredId]` resolver
  (`app/[locale]/(app)/companions/[featuredId]/page.tsx`) also now reads
  `useLocale()` and passes it to `getFeaturedCompanion` — meaning **a
  user's own Companion row is seeded (name + backstory) in whichever
  language was active the moment they first met that character**, then
  stays exactly that from then on (it's a real, independent `Companion`
  row per §9 — never re-derived from the content file again), the same way
  a wizard-created companion's name never changes if the UI language is
  switched afterward. This wasn't a design decision made in isolation — it
  falls directly out of the existing "a Featured Companion instance is a
  normal Companion row, no special-casing" architecture, so no new
  mechanism was needed to get it.
- `useLocale() as AppLocale` is the existing codebase pattern for this cast
  (already used in `LanguageToggle`/`language-settings-cards.tsx`), reused
  here rather than inventing a second convention — `AppLocale`
  (`lib/i18n/config.ts`) and `Locale` (`types/database.ts`) are the same
  `"en" | "si"` union under two names from two different layers of the
  app, so they're interchangeable at the type level.
- No change to *how* Sinhala text renders — this reuses the exact same
  path every other `messages/si.json`-driven UI string already takes
  (plain body font, natural glyph-fallback to the OS's Sinhala font via the
  CSS font stack), not the separate `font-sinhala`/`containsSinhala()`
  treatment that's specific to detecting Sinhala inside raw chat message
  *content* — this is pre-translated UI copy, not user-typed text, so that
  heuristic doesn't apply and wasn't touched.

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean. Live in a real
headless-Chrome/Playwright run: toggled Explore to Sinhala and confirmed
the hero banner (name, tag, greeting, CTA) and every roster card (name,
tag, description) render in Sinhala; met Rashi ("රාෂි") from the Sinhala
hero banner and confirmed the resulting chat — header, sidebar row,
composer placeholder, typing indicator — all show the Sinhala name
end-to-end, while the Personality subtitle ("The Flirt") correctly stayed
English, confirming the two systems stayed properly decoupled. Re-checked
English mode afterward and confirmed it's pixel-for-pixel unchanged.

## 20. The 6 core Personality names localized — with author-supplied Sinhala, not machine-translated

Immediate follow-up to §19: the "Personality subtitle correctly stayed
English" note above was exactly the remaining gap — `lib/personalities.ts`'s
6 archetype names ("The Sweetheart", "The Companion", etc.) were still the
one piece of the app not responding to the language toggle at all, English
in both modes. Asked to localize these too — but with real, author-supplied
Sinhala names, not a machine-translation attempt like the rest of this
content has been.

**Scope, confirmed explicitly before building**: only the `name` field
(what shows on badges, the wizard's picker, Explore's filter chips, etc.)
gets a Sinhala version. `tagline`/`traits`/`quote` stay English-only —
that's the pre-existing, deliberate "leave it for a native speaker's pass"
decision from the original build (see this file's §2), still true, not
reopened by this change. And explicitly confirmed with the user which of
two real options this should be: **(a)** the Sinhala names replacing the
English ones everywhere, permanently, regardless of the language toggle,
or **(b)** the same EN/සිංහල toggle behavior every other piece of
translated content in this app already has (English in English mode,
Sinhala in Sinhala mode) — **(b) is what was chosen.** If a future session
is asked to touch this again and the request sounds like "always show the
Sinhala names," that's option (a) and would be a real behavior change from
what's live now — don't assume it was silently meant the first time.

### The names
| id | English | Sinhala (author-supplied) |
|---|---|---|
| `sweetheart` | The Sweetheart | ආදරවන්තී |
| `companion` | The Companion | හුරතලී |
| `flirt` | The Flirt | සුන්දරී |
| `slow-burn` | The Slow Burn | කටකාරී |
| `tsundere` | The Tsundere | හිතුවක්කාරී |
| `brat` | The Brat | දඟකාරී |

### What changed
- **`lib/personalities.ts`** restructured the same way §19 restructured
  `lib/featured-companions.ts`: the flat `PERSONALITIES` array (plain
  `name: string`) became a private `RAW_PERSONALITIES` array with
  `name: Record<Locale, string>`, resolved to a plain string by a small
  `toPublic()` at read time. The two exports are now `getPersonalities(locale)`
  (replacing the old `PERSONALITIES` constant) and `getPersonality(id, locale)`
  (same function, now taking a second parameter). **`locale` defaults to
  `"en"`** rather than being required — deliberately, since a couple of
  existing call sites (the Explore hero slide's gradient lookup,
  `chat-list.tsx`'s empty-conversation tagline fallback) only ever needed
  `.gradient`/`.tagline`, never `.name`, so they were left untouched rather
  than being forced to import `useLocale` for a value they don't use. Every
  call site that *does* render `.name` was updated to pass a real locale:
  Explore's filter chips, the wizard's step-2 picker, the profile page's
  edit-mode picker, `ChatHeader`'s personality subtitle, and
  `PersonalityBadge`. `isPersonalityId` is unaffected — it only checks
  `id`, never touches the localized text.
- **`PersonalityBadge` (`components/ui/personality-badge.tsx`) now calls
  `useLocale()` itself** (gained a `"use client"` directive) rather than
  taking a `locale` prop — it's used from 3 different pages (profile,
  `/you`, the wizard's completion screen) and none of them needed to
  change their own call site as a result; the same "small presentational
  component grabs its own locale context" pattern the rest of the app's
  `next-intl`-driven components already use.
- Every other call site (`app/[locale]/(app)/page.tsx`,
  `app/[locale]/(app)/create/page.tsx`,
  `app/[locale]/(app)/profile/[companionId]/page.tsx`) added
  `useLocale() as AppLocale` (existing codebase cast pattern — see §19) and
  a `useMemo(() => getPersonalities(locale), [locale])`, replacing direct
  reads of the old `PERSONALITIES` constant.

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean. Live in a real
headless-Chrome/Playwright run: English mode's Explore filter chips and a
fresh wizard still read "Sweetheart"/"The Sweetheart" etc. with zero stray
Sinhala; toggling to Sinhala shows all 6 names correctly
(ආදරවන්තී/හුරතලී/සුන්දරී/කටකාරී/හිතුවක්කාරී/දඟකාරී) on both the Explore
filter chips and the wizard's step-2 personality picker — with `traits`
directly underneath each card correctly staying in English
("WARM · REASSURING" etc.), confirming the scope boundary held. Created a
real companion with "සුන්දරී" (Flirt) selected while in Sinhala mode and
confirmed the chat header's personality subtitle shows "සුන්දරී" end to
end.

## 21. Personality tagline/traits localized too — same toggle mechanism

Immediate follow-up to §20: with `name` now localized, `tagline` ("Warm,
affectionate, endlessly reassuring.") and `traits` ("WARM · REASSURING")
were the two remaining English-only fields on the same 6 personalities.
Direct request to localize those too, via the same locale-toggle
mechanism already built — this time without author-supplied Sinhala text,
so these are a translation pass done here rather than provided directly
(unlike `name` in §20). `quote` was deliberately left out — a grep
confirmed it has no consumer anywhere in the app right now, so there was
nothing to localize.

### What changed
`lib/personalities.ts`'s `RawPersonality.tagline`/`.traits` changed from
plain `string` to the same `Record<Locale, string>` shape `name` already
used (renamed the type from `LocalizedName` to `LocalizedText` since it's
no longer name-specific) — resolved through the same `toPublic()`/`pick()`
already in place, no new mechanism. `getPersonality`/`getPersonalities`'s
signatures are unchanged (still `(id, locale = "en")` / `(locale = "en")`).

Only one call site needed an update beyond §20's: `chat-list.tsx`'s
`ChatListRow` calls `getPersonality(companion.personality)` to get
`.tagline` as the empty-conversation preview-line fallback (shown when a
companion has no messages yet) — this previously didn't matter with
`.tagline` being English-only regardless of the argument, but now does, so
it gained `useLocale() as AppLocale` and passes it through, same pattern
as every other call site in §19–§20.
`components/ui/personality-option-card.tsx` (`.traits`) needed **no
change** — it already receives a fully-resolved `Personality` object from
its caller (the wizard/profile edit-mode pickers, both already passing
`locale` since §20), so localizing the field it reads was transparent to
that component.

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean. Live in a real
headless-Chrome/Playwright run: the wizard's step-2 picker in Sinhala mode
shows all 6 trait pairs correctly
(උණුසුම් · සැනසිලිදායක, සරල · පහසු, නිර්භීත · විශ්වාසවන්ත, ඉවසිලිවන්ත ·
මෘදු, සීතල · පසුව උණුසුම්, පොළඹවන · දුෂ්ට) alongside the §20 names; a
fresh, cookie-clean English-mode session still shows the original
"WARM · REASSURING" wording with zero Sinhala leakage.

## 22. A real bug found — in-conversation typing indicator had "type" left untranslated

Reported directly: the in-conversation typing indicator showed
"Maya type කරමින්…" — the English Latin-script word "type" sitting inside
an otherwise-Sinhala sentence. **Not a code bug** — `TypingIndicator`
(`components/chat/typing-indicator.tsx`) just renders whatever
`t("typing", { name })` resolves to; the string itself was wrong.
`messages/si.json` has two separate `"typing"` keys for the two different
typing indicators in the app (`chats.typing`, the sidebar row's version
added in §17, and `chat.typing`, this one, `{name}`-interpolated) and they
'd been translated inconsistently: `chats.typing` correctly spells out the
loanword phonetically in Sinhala script (**ටයිප්**), but `chat.typing` had
the raw English word typed in literally — `"{name} type කරමින්…"` — instead
of the same transliteration. Fixed by changing it to
`"{name} ටයිප් කරමින්…"`, matching the sidebar's version.

Verified live: created a real companion in Sinhala mode and caught the
opening-message typing state — both the sidebar row and the in-conversation
bubble now show "Maya ටයිප් කරමින්…" consistently, no stray Latin-script
word in either.

## 23. Unread-message notifications — nav badge, real notification bell, and a toast

Direct request: some indication on the top nav's Chats item when a
companion sends a message while the user doesn't have that chat open, plus
a real in-app notification system (the bell was pure static UI shell
before this — see below), including a toast that appears briefly under the
bell and then lives on in the bell's dropdown.

### No new table — notifications are derived from unread messages
`lib/chat/notifications.ts` is the whole data model: `getUnreadNotifications(userId)`
walks the user's companions (`companionsDb.listByUser`), and for each one
with `messagesDb.unreadCompanionCount(conversationId) > 0` builds one entry
(avatar, name, latest unread message's text + id + timestamp, unread
count). `getTotalUnreadCount(userId)` sums those. **Deliberately not a new
`notifications` table** — a notification here *is* an unread companion
message, the same `Message.read_at` field §17's read-receipts work already
introduced, and the same primitive `chat-list.tsx`'s per-row unread badge
already reads. This means there's exactly one way a notification clears:
opening the conversation marks it read (already-existing behavior, §17) —
no separate dismiss state to keep in sync with message read state, and the
nav badge/bell/toast/sidebar badge are all just different views onto the
same underlying data, updating together for free via the existing
`onDataChanged` event every `messages`/`companions` write already fires.

### The toast-worthy moment: a new small event, following the existing convention
Knowing there's unread mail isn't the same as knowing *a new one just
arrived while you weren't looking* — that's what actually deserves a
toast. `lib/chat/use-unread-watcher.ts` (mounted once in `AppShell`,
alongside `useProactiveMessages` — same "app-wide, not tied to one open
page" precedent) subscribes to the existing generic `onDataChanged` and
diffs each companion's *latest unread message id* against what it saw on
the previous tick. A changed id means a genuinely new message; a
companion dropping off the list (read elsewhere) or an unrelated write
(the user's own message, a memory digest, a companion edit) produces no
diff, so no false toast. The very first snapshot (at mount/reload) is
captured before subscribing, so pre-existing unread state never toasts —
only messages that arrive *while this is watching*. When a diff is real
**and** the user isn't actively looking at that exact conversation
(`openCompanionId` — derived from the route in `AppShell`, `pathname.startsWith("/chats/")`
— doesn't match, or the tab isn't `visibilityState === "visible"`/focused),
it calls `dispatchNotification()` — a `cheri:notification` `CustomEvent`,
the same `dispatchGenerationChanged`/`onGenerationChanged` shape
`lib/chat/service.ts` already established, added here rather than
overloading `onDataChanged` (which doesn't carry a payload) — matching why
that module has its own separate events too.

### The bell (`components/layout/notification-button.tsx`) — real content, not a shell
Was previously always-empty (`<p>{t("noNotifications")}</p>`, no data,
no badge). Now: a small dot on the bell icon when `unreadCount > 0`; the
dropdown lists every `UnreadNotification` (avatar, name, relative
timestamp via the existing `formatRelativeDay`, message preview, a count
pill via the same `unreadCount` reused from `chat-list.tsx`, factored out
into a shared `NotificationBadge` component both now use); clicking an
entry navigates to `/chats/[id]` and closes the dropdown — reading the
conversation (already-existing mark-read-on-mount behavior) is what clears
it from the list, nothing bespoke needed. Subscribes to `onDataChanged`
directly (via `useRefreshable`), same as every other list in this app.

### The nav badge — both surfaces, one hook
`lib/chat/use-total-unread.ts` (`useTotalUnreadCount(userId)`, `onDataChanged`-subscribed)
backs a small count pill next to "Chats" in `TopNav` (desktop) and a plain
dot on the Chats icon in `BottomTabBar` (mobile) — same underlying number,
two presentations matching each nav's existing visual language (the
desktop nav already has room for text + a pill; the icon-only mobile tabs
don't, hence a dot rather than forcing a number into an 11px icon).

### The toast (`components/layout/notification-toast.tsx`) — anchored to the real bell, decoupled from where it lives
Mounted once, globally, in `AppShell`. On `onNotification`, it finds the
actual bell button via `document.getElementById("notification-bell")` and
positions itself from its real `getBoundingClientRect()` — deliberately
not prop-drilled from `NotificationButton`, so the toast stays decoupled
from wherever that component happens to sit in the tree. Reuses
`DropdownPortal`'s exact "flip upward if there's more room above the
anchor than below" rule (that same rule was factored into `DropdownPortal`
itself in this same change, since a bell that ever lives in a
bottom-anchored bar would need it too) for the anchored case, and falls
back to a full-width top-of-screen banner when the bell isn't actually
visible — which is the mobile case right now, since `NotificationButton`
only renders inside `TopNav` (`hidden lg:grid`); the button still exists
in the DOM there (just collapsed to a zero-size rect), which is exactly
what the toast's "is there a real anchor" check detects. Visuals: a
`glass-panel`-style card (`backdrop-blur-2xl`, `border-white/14`,
`shadow-modal` — the same shell language every dropdown/menu in this app
already uses) plus a diagonal `rgba(255,46,147,…) → rgba(155,54,232,…)`
gradient wash unique to the toast, giving it the requested "glassy,
gradient" look without introducing a new visual language. Animation reuses
the existing `animate-fade-slide-up` keyframe for entrance (no new
keyframe added); the exit is a plain `transition-all duration-200` toggled
via a `leaving` flag before unmount 220ms later — there's no exit keyframe
anywhere else in this codebase to reuse, so this is a new-but-minimal
technique rather than a new CSS animation. Auto-dismisses after 5s;
clicking navigates to the conversation and dismisses immediately; stacks
up to 3 at once (newest closest to the bell), each with its own
independent timer.

### `DropdownPortal` gained upward-flip positioning
A small, additive change (`components/ui/dropdown-portal.tsx`): previously
always positioned `top: rect.bottom + 10` unconditionally. Now flips to
`bottom: ...` (opening upward) whenever there's more room above the anchor
than below — harmless for every current use (`UserMenu`, `NotificationButton`,
both always near the top of the viewport in `TopNav`, where this never
triggers) and is what makes the toast's own upward-flip rule (above) share
one already-tested piece of math instead of a second copy of it.

### Scope, deliberately
**(Superseded by §35: mobile now has a top bar with its own bell and
dropdown.)** The full notification **dropdown/list** is desktop-only for now — mobile
gets the nav badge (bottom tab bar dot) and the toast banner (which is
real, working notification delivery), but no bell/dropdown entry point,
since `BottomTabBar`'s icon-only pill design has no natural slot for one
without a larger mobile-nav redesign that wasn't asked for. If a mobile
notification history becomes a real requirement later, the pieces are
already in place to add it (`DropdownPortal`'s new upward-flip support was
specifically added with this in mind).

### Verified
`tsc --noEmit`, `eslint`, and `next build` all clean. Live in a real
headless-Chrome/Playwright run (using the existing dev-only unread-message
injection path to simulate an incoming message without spending a real AI
call, same as §17's testing lab does): a message injected into the
currently-open conversation produced **no** toast (confirmed via the
toast's own DOM container, not just text matching — text matching alone
false-positived against the real chat bubble the same injected message
also renders as, a test-script artifact, not an app bug); a message
injected into a different, not-open companion's conversation correctly
produced a toast anchored directly under the bell with the right
avatar/name/preview, a "1" pill on both `TopNav`'s Chats item and the
bell, and a matching dot on `BottomTabBar`'s Chats icon; the toast
auto-dismissed after 5s; the bell's dropdown showed the same notification
with an unread-count pill; clicking it navigated to the real conversation
and cleared the badge/bell-dot/dropdown entry together, immediately. Also
confirmed the mobile fallback (390px viewport): no visible bell, toast
renders as a top-of-screen banner instead, and the bottom tab bar's Chats
icon shows its dot.

**One known, accepted rough edge**: if a toast is still visible right as
the user opens the bell dropdown (a narrow timing window), the toast
(z-[110]) visually sits on top of the dropdown (z-[101]) since they share
the same on-screen area under the bell — cosmetic overlap only, both are
still fully functional and clicking either navigates correctly. Not fixed
now since it's a rare, self-resolving (toast clears in ≤5s) timing
coincidence, not a functional bug — flagged here rather than silently
ignored, in case a future session wants to give the dropdown priority
(e.g. suppressing/clearing in-flight toasts the moment the bell is
clicked) if it turns out to bother real users in practice.

### Immediate follow-up: notification panel redesigned as a flush right-docked drawer

Direct feedback with a reference screenshot right after §23 shipped: the
notification dropdown and the toast both floated with visible dead space
between them and the actual right edge of the browser window (the dropdown
was aligned to the *bell's* right edge via `DropdownPortal`'s
`translateX(-100%)` math, which sits well inside the header's own
`px-7` padding — not the viewport edge). The reference showed the panel
should be a full-height drawer flush against the screen's right edge, more
like a slide-in sidebar than a floating card.

- **`NotificationButton`'s dropdown no longer uses `DropdownPortal`.**
  `DropdownPortal` is a generic anchor-relative "small card below a
  button" primitive (still exactly right for `UserMenu`, left untouched) —
  a full-height edge-docked drawer isn't the same shape of UI, so
  `NotificationButton` now builds its own portal directly (`createPortal`
  to `document.body`, same backdrop-click-to-close pattern). It's
  positioned `fixed right-0` (flush, zero gap) with `top` measured from
  the real header's height (`document.getElementById("app-top-nav")`,
  `TopNav`'s `<header>` gained that id for this) down to `bottom: 0` —
  filling the entire remaining viewport height, not just enough room for
  its content. Rounded only on the bottom-left corner
  (`rounded-bl-[28px]`), square everywhere else, since top/right/bottom
  are all flush against real screen edges. New entrance animation
  (`animate-slide-in-right`, a small addition to `globals.css` alongside
  the existing `sheet-up`/`scale-in`/etc. — horizontal slide-in didn't
  have an existing keyframe to reuse, the same situation `sheet-up` was
  presumably added for originally).
- **The toast is now flush-right too**, not aligned under the bell's own
  edge — `notification-toast.tsx`'s anchor calculation dropped its
  `right` computation entirely (was `window.innerWidth - rect.right`,
  reproducing the same header-padding gap) in favor of a plain `right-0`
  class; the bell's rect is now used only to decide the *vertical*
  position (and the existing upward-flip / mobile-fallback logic), not
  horizontal.
- Both changes are visual/positioning only — the underlying data
  (`lib/chat/notifications.ts`), the arrival-detection watcher, the badges,
  and the click-to-navigate/mark-read behavior from §23 are all unchanged.

Verified live against the reference: the toast now sits with its right
edge exactly at the viewport edge (no visible gap), and opening the bell
produces a full-height panel running from just below the header to the
bottom of the screen, flush right, showing the same notification list as
before. `tsc --noEmit`, `eslint`, and `next build` all clean.

### Second immediate follow-up: full-height drawer walked back to a floating card

Direct correction right after the above: the full-height right-docked
drawer went further than intended — the actual ask was only "no gap on
the right edge," not "make it a full-height panel." `NotificationButton`'s
dropdown is now a **floating, content-sized card again** (back to
`rounded-menu`, full rounding on all corners, `max-h-[360px]` scrolling
list, `animate-scale-in` — i.e. genuinely reverted to the original
pre-drawer shape/animation), with exactly one change kept from the
previous attempt: it's still positioned `right: 0` (flush against the
viewport edge, matching the toast) instead of aligned under the bell's own
edge. Vertical position is back to being measured from the bell button's
own `getBoundingClientRect()` (not the header's), since a floating card
anchors to its trigger, not to the page chrome. The now-unused
`app-top-nav` id (added to `TopNav`'s `<header>` for the drawer's height
measurement) and the now-unused `animate-slide-in-right` keyframe (added
to `globals.css` for the drawer's entrance) were both removed rather than
left as dead code now that nothing references either.

Verified live: the dropdown is a compact card again — rounded corners,
sized to its content, not stretching to the bottom of the screen — while
still sitting flush against the right edge with zero gap, matching the
toast's horizontal position exactly. `tsc --noEmit`, `eslint`, and
`next build` all clean.

## 24. Supabase backend migration — security architecture, data layer, Auth cutover, and email configuration

The single biggest phase since the original UI build: the entire backend
moved off the typed localStorage mock (§1) onto real Supabase (Postgres +
Auth + RLS). Done as four separate, user-approved passes, each reviewed
before the next began — security architecture first, then data layer, then
Auth, then email configuration — with an explicit standing rule throughout:
no insecure workaround "to make TypeScript compile," no weakened RLS for
convenience, no unrelated refactors, and no implementation before the
relevant design was approved. Read this section in full before touching
anything under `lib/supabase/`, `lib/auth/`, `lib/db/`, `app/api/auth/`,
`app/auth/`, `proxy.ts`, or `supabase/`.

### 24.1 Security architecture — designed and approved before any code was written

A 12-area security review (RLS, ownership-chain authorization, auth,
secrets, Next.js trust boundaries, storage, API/AI security, cascade
deletes, Postgres grants, testing, production hardening) went through four
revisions before approval — each revision closing a specific gap raised in
review, not a rubber-stamp. The standing architectural principle that
survived every revision: **five concerns, never substituting for one
another** — normal access is RLS; AI requests are server-side authorization
+ RLS + rate limiting; anonymous→permanent ownership transfer is narrowly-
scoped claim RPCs + server-issued transition proofs; email ownership is
Supabase's own verification; abuse/cost protection is layered rate
limiting.

**Core invariant, closed by the final revision**: no function reachable by
a browser/client ever accepts a raw identity id it must simply trust.
Ownership transfer happens only through short-lived, single-use tokens a
function resolves server-side from the caller's own verified session —
with one deliberate exception (`register_signup_claim`, see below), made
safe by removing client-reachability entirely rather than by trusting the
values passed to it.

**The one open question that drove revision 4**: could
`register_signup_claim(p_anonymous_user_id, p_permanent_user_id)` avoid
trusting a client-supplied `p_permanent_user_id` at all? Resolved by
relocating the `signUp()` call itself from the browser to a server Route
Handler (`/api/auth/signup`) — the server verifies the caller's anonymous
session from request cookies, then makes the real `signUp()` call itself in
the same request, so it isn't trusting anyone's report of the resulting
account id, it produced that id itself. With that in place,
`register_signup_claim`'s `EXECUTE` grant was revoked from both
`authenticated` and `anon` entirely — it's unreachable via PostgREST or a
direct RPC call by any client, ever; the Route Handler (via the
service-role client) is the only caller that can exist. This closed the
residual risk rather than merely mitigating it.

**Why standard `signUp()` over anonymous-identity-linking**
(`updateUser()`-style): checked against Supabase's docs and issue tracker at
design time — two open issues reported the "must click link before
verified" guarantee not reliably holding for that specific path, while
`signUp()` is the mature, heavily-tested path. Using it means every
anonymous→permanent transition needs an explicit claim step (below), which
is one mechanism to get right instead of two.

### 24.2 Data model — what moved to Supabase, what deliberately stayed static

**Moved**: `profiles`, `companions`, `conversations`, `messages` (the same
four shapes the localStorage mock already mirrored, per §1's original
design), plus two new small support tables — `guest_claim_tickets`
(signup-path claim tickets, 48h expiry) and `login_claim_tokens`
(existing-account login-path tokens, single-use, 5-minute expiry). Auth
itself moved to Supabase Auth (`auth.users`, managed) — `profiles` is a
1:1 extension table, not a parallel identity store.

**Deliberately did not move** — no database-driven CMS, no migration:
`content/personas/*.md`, `content/featured-companions/companions.json`,
`lib/personalities.ts`. These stay build-time/disk-read content exactly as
§2 and §11 already established; the Supabase migration didn't reopen that
decision.

`messages.user_id` is denormalized (populated by a trigger on insert, and
explicitly rewritten by both claim functions when ownership changes later —
a trigger that only fires on `INSERT` does nothing for a later ownership
change, so this had to be handled explicitly in the claim functions
themselves, not left to fire automatically). RLS is enabled on all six
tables; `guest_claim_tickets`/`login_claim_tokens` have **zero client-facing
policies** — every touch goes through a `SECURITY DEFINER` function, never
direct client `SELECT`/`INSERT`/`UPDATE`. Six migration files under
`supabase/migrations/` carry the full schema, triggers, RLS policies, and
functions, plus two follow-up migrations that locked down trigger-function
grants after a Security Advisor pass surfaced them.

### 24.3 Data layer migration

`lib/db/companions.ts`, `lib/db/conversations.ts`, `lib/db/messages.ts`
were fully rewritten: async, Supabase-backed, and — critically — no longer
take a `userId` parameter at all. Ownership is derived from
`supabase.auth.getUser()` inside each call, never passed in and trusted;
this is what makes "a client can't just pass a different user's id" true
structurally rather than by convention. `lib/db/profiles.ts` was deleted
outright once every caller (login, signup, `service.ts`, `locale-client.ts`)
was rewired to query Supabase directly — confirmed zero remaining callers
before deleting, not assumed. `lib/db/storage.ts` shrank to just
`onDataChanged`/`dispatchDataChanged`/`generateId`, the only pieces that
were never localStorage-specific to begin with.

**A real bug found by the test suite, not by TypeScript**:
`listMineWithChatMeta()` assumed the embedded `conversations` relation
came back as an array (`convRows?.[0]`) — but `conversations` has
`UNIQUE(companion_id)`, and PostgREST returns a one-to-one embed as a
single object, not an array. Fixed by treating it as
`{ id, messages } | null` directly. Caught by
`supabase/tests/data-layer.integration.mjs`, which also had its own
authoring bug in the same pass — a fixture assertion expected 1 unread
message where the fixture data actually had 2 — fixed in the test, not the
app.

**Verified**: `supabase/tests/claim-mechanism.integration.mjs` (17/17) and
`supabase/tests/data-layer.integration.mjs` (26/26), 43/43 combined,
against real Postgres/Supabase, not mocked. `tsc --noEmit`, `eslint`, and
`next build` clean, route shape unchanged.

### 24.4 Supabase Auth cutover

**The old `GUEST_USER_ID` string sentinel (§12) is gone.** A signed-out
visitor now gets a real Supabase Anonymous Sign-in (`signInAnonymously()`)
— a genuine `auth.users` row with `is_anonymous: true`, completely
RLS-indistinguishable from a permanent account. `lib/guest.ts` lost
`GUEST_USER_ID` and its two data-layer functions entirely once every
caller was confirmed migrated; `resolveClaimedChatPath` (still genuinely
needed) was kept and extended to also match `/profile/[id]` paths.

**Server-orchestrated signup** (`app/api/auth/signup/route.ts`): the
browser never calls `supabase.auth.signUp()` itself anymore — it POSTs
`{email, password, locale, next}`, and the server verifies the caller's
session is currently anonymous, calls `signUp()` itself, and registers the
claim ticket (`register_signup_claim`, via the service-role client — the
only caller that can reach it, per §24.1). `emailRedirectTo` is built as
`${origin}/auth/confirm?locale=..[&next=..]` — deliberately omitting
`type`, since the email template itself supplies that (see §24.5).

**The claim mechanism, two paths**: signup (async, possibly cross-device) —
click the emailed link → `/auth/confirm` interstitial (a real click-to-
confirm page, not an auto-verify-on-GET, specifically to defend against
email-scanner link-prefetch consuming the token before the real user
clicks) → `verifyOtp({token_hash, type:"signup"})` → `claim_pending_signup()`
atomically reassigns companions/conversations/messages from the anonymous
session to the newly verified account. Existing-account login — mint a
single-use `login_claim_tokens` row while still anonymous, sign in for
real, then redeem the token as the now-authenticated user. **Duplicate
Featured Companions are never merged**: the destination account's existing
instance always survives untouched; the incoming anonymous duplicate
(conversation, messages, memory) is discarded. Both claim functions return
a `discardMap` so a pending redirect resolves to the surviving companion,
never a dead link to the discarded one — reusing the same
`resolveClaimedChatPath` mechanism §12 already built for this exact
problem.

**Three real, previously-undiscovered bugs found via actual end-to-end
browser testing** (not inferred from code reading):
- **`/auth/confirm` 404'd** — `curl -v` showed
  `x-middleware-rewrite: /en/auth/confirm...`; next-intl's middleware
  unconditionally rewrites any path it doesn't recognize as already
  locale-prefixed, even under `localePrefix: "as-needed"`, and there's no
  `app/[locale]/auth/confirm` route to rewrite to. Fixed by
  `isLocaleIndependentAuthRoute()` in `proxy.ts`, skipping the intl
  middleware entirely for `/auth/*` — preserving one canonical
  `/auth/confirm` URL regardless of locale (the link has to work no matter
  which language the recipient reads the email in), rather than moving the
  route into the locale tree.
- **The confirm interstitial rendered completely unstyled** — `/auth/confirm`
  sits outside `app/[locale]/layout.tsx` (this project's real root
  layout), so there was no `<html>`/`<body>`/fonts/`globals.css` for that
  segment tree at all; confirmed via `curl` showing zero
  `<link rel="stylesheet">` tags, and via Playwright showing a tiny 98×21px
  button. Fixed by adding `app/auth/layout.tsx`, mirroring the font/CSS
  setup from the real root layout.
- **A 100%-reproducible session race in `useSession()`** — a real,
  successful `signInWithPassword()` login consistently still rendered
  signed-out UI, confirmed across 3 fresh test runs, not flaky. Root cause:
  a parallel `supabase.auth.getUser()` call raced against
  `onAuthStateChange`'s own `INITIAL_SESSION` event with no defined
  winner — whichever resolved last silently overwrote the other's result.
  Fixed by removing the redundant `getUser()` call and relying solely on
  `onAuthStateChange`, Supabase's own recommended pattern for exactly this
  reason. `getSession()` in `lib/auth/session.ts` still uses `getUser()`
  directly, correctly — that's a genuine one-shot server-revalidation
  before a redirect decision, a different use case from this hook's
  continuously-reactive state.

Downstream rewiring: `AppShell` now gates on a uniform
`!profile && !skipAuthGate` (anonymous sessions are non-null `profile`
now, so the old per-route `GUEST_USER_ID` comparison was deleted outright);
`TopNav`/`BottomTabBar` had to add an explicit `!profile.is_anonymous`
check to keep showing Log in/Sign up links for a guest instead of the real
`UserMenu` — a real gap caught before shipping, not after; `proxy.ts`'s
`/you` check now does a real `getUser()` revalidation, not a cookie-presence
check, and treats an anonymous session the same as no session.

**Verified**: `supabase/tests/auth-cutover.e2e.mjs`, a real Playwright
suite driving the system-installed Google Chrome (this project's
established verification approach, §1) — 31/31 passing, covering anonymous
preview, anonymous-send-redirects-to-signup, real signup submission, a
full verify+claim via an actual button click, invalid/garbage token
handling, session persistence across reload, existing-account login+claim,
logout, the full password-reset flow, `/en`/`/si` locale flows, and `/you`
edge protection. Real `signUp()` calls hit Supabase's default mailer rate
limit repeatedly during this pass — disclosed honestly each time rather
than worked around silently; fixture setup was adapted to use
`admin.auth.admin.createUser()`/`generateLink()` (which bypass the mailer)
where the email-sending path itself wasn't what was being tested, while
still validating the real path at least once per suite.

### 24.5 Email configuration — templates, custom SMTP, and the production domain

Supabase's default email templates use `{{ .ConfirmationURL }}`, which
points at Supabase's own hosted verify-then-redirect endpoint — it never
delivers `token_hash`/`type` to this app's own `/auth/confirm` route at
all, so the migration wasn't functionally complete until this was fixed.
Both the "Confirm signup" and "Reset Password" templates (Supabase
Dashboard → Authentication → Emails → Templates) were changed to build
their link as `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=<signup|
recovery>` instead — `{{ .RedirectTo }}` resolves to exactly the
`/auth/confirm?locale=..[&next=..]` URL the app's own `emailRedirectTo`/
`redirectTo` already constructs (§24.4), so no application code needed to
change; the app already omitted `type` specifically because the template
was expected to supply it.

**Also required, beyond the templates themselves** (confirmed via the
read-only Supabase Management API before and after, not assumed):
Authentication → URL Configuration's **Redirect URLs allow list** — empty
by default, which makes Supabase silently fall back to the Site URL for
any `emailRedirectTo` that doesn't match — now holds
`http://localhost:3000/**` and `https://cheriai.co/**`; **Site URL**
updated from the placeholder `http://localhost:3000` to the real
production domain, `https://cheriai.co`, once it existed.

**Custom SMTP**: Resend (`smtp.resend.com:465`, sender
`noreply@cheriai.co`, sender name "Cheri"), replacing Supabase's shared
built-in mailer — the same mailer whose few-per-hour rate limit was hit
repeatedly during the Auth cutover E2E pass (§24.4). Domain verification
(SPF/DKIM/DMARC on `cheriai.co`) done on Resend's side; Supabase's own
independent `rate_limit_email_sent` cap (separate from Resend's own
limits, stays in effect even with custom SMTP) was raised from the default
30/hour to 200/hour to give real testing headroom.

**Email testing, two tracks — because dev and production share one
Supabase project**: there's no separate "test mode" for SMTP/rate limits
here, `fsufuyllqgmrwdcqvvxj` is the only project, used by both `localhost:3000`
and `cheriai.co`. Repeated/automated testing (any Playwright suite run more
than once or twice) should never send real email — `admin.auth.admin.
generateLink()` (service-role) already does this correctly in
`auth-cutover.e2e.mjs`, producing a real, valid `token_hash` without
touching Resend or the rate limit, while still driving the real
`/auth/confirm` click-through end to end. Real deliverability/rendering
checks (does the email actually land in inbox, not spam; do the links
work) are done manually and sparingly instead — a handful of real sends to
real inboxes, run through mail-tester.com once to catch SPF/DKIM/DMARC
alignment issues before real users hit them.

**Known gap, not yet fixed**: both templates are English-only. Supabase's
mailer templates aren't locale-aware by default — fixing this would need a
custom email-sending path (calling Resend directly instead of through
Supabase's built-in mailer, or a template-selection layer), not a
dashboard setting. Flagged in §5 as a deferred item, not silently dropped.

### What's explicitly deferred out of this migration

See §5 for the authoritative list — restated briefly here since it's the
direct continuation of this section: the anonymous-account cleanup job
designed in §24.1 but not built; realtime/cross-device sync (deliberately
out of scope, not asked for); Sinhala email templates. `/api/chat`'s own
server-authoritative rewrite + three-layer rate limiting — stopped-before
at the time this section was written — is done; see §25.

## 25. `/api/chat` server-authoritative rewrite + three-layer rate limiting

The one piece §24 deliberately stopped short of: `/api/chat` used to trust
the browser for everything (name/personality/backstory/locale/history/
memory), the same way it always had, even after the rest of the app moved
onto real Supabase Auth + RLS. This closes that gap, plus adds the
three-layer rate limiting the original security architecture (§24.1) called
for. Done in two passes — implementation, then a dedicated Upstash-backed
verification pass — reviewed and approved between them, per your standing
instruction not to implement past an unreviewed boundary.

### 25.1 Architecture — the browser now sends almost nothing

Client → `POST /api/chat {companionId, kind: "reply"|"opening"|"proactive"}`
— no `content`, no history, no memory, no personality/name/backstory/locale.
Server (`lib/chat/generate.ts`, new): verifies the session via `getUser()`;
checks rate limits; resolves the companion via the request-scoped Supabase
client (RLS means a row comes back only if it exists **and** belongs to the
caller — nonexistent and belongs-to-someone-else are deliberately
indistinguishable, both a plain 404); resolves/creates the conversation the
same way; loads the real message history and the companion's real `memory`
column from Supabase, never from the request; for `proactive`, **re-runs
the exact same gate function** (`evaluateProactiveGate`, already pure/
portable) server-side against fresh data instead of trusting the client's
own hint string; builds the system prompt via the existing, untouched
`buildSystemPrompt`; calls OpenRouter; persists the reply; returns only
`{ok, model, usage, conversationId}` — no content ever comes back either.

`app/api/chat/route.ts` shrank to a thin shell: parse the two fields,
verify auth, check rate limits, delegate to `generate.ts`, map errors to
status codes. The former request body's entire attack surface (arbitrary-
size history/memory JSON) is gone, not just capped.

`lib/chat/context.ts` gained the pure, framework-agnostic pieces that used
to live only in the client's `service.ts` (`shouldDigestMemory`,
`buildReadStateContext`, `buildLocalTimeContext`, `MAX_HISTORY_MESSAGES`,
`OPENING_MESSAGE_TRIGGER`) — both the server module and the client's dev
testing lab panel (display-only now, see below) import from this one
shared place instead of duplicating the logic.

**Two deliberate deviations from the exact suggested shape, both reasoned
through, not shortcuts:**
- **The user's own message is still inserted client-side**, directly via
  Supabase (`lib/db/messages.ts`, unchanged), not routed through
  `/api/chat` too. RLS's chained `WITH CHECK` already makes that write
  fully safe regardless of what the client sends — routing it through the
  API as well would add no security benefit, only the latency of waiting
  for the full OpenRouter round-trip before the user's own message bubble
  even appears, which is the exact bug §1 documents fixing once already.
  The server never trusts client-supplied `content` for generation either
  way — it always re-reads history fresh from Supabase.
- **Multi-message replies no longer visually trickle in one bubble at a
  time while generating.** They used to, via real staggered client-side
  `sleep()`s between inserts. Holding a serverless function open for
  several seconds of artificial delay (on top of OpenRouter's own 30s
  timeout) was judged a real production risk not worth taking. The server
  now inserts each message immediately — still genuinely distinct
  timestamps, never faked, just closer together — and the client reveals
  the whole group at once when the response lands. Grouping (`group_id`)
  and real per-message timestamps are fully preserved; only the live-
  trickle animation during the wait is gone. A real, user-visible UX
  change, flagged rather than silently shipped.

### 25.2 Rate limiting — Upstash, three layers, fails open when unconfigured

`lib/rate-limit.ts` (new): `@upstash/ratelimit` + `@upstash/redis`, three
independent `Ratelimit.slidingWindow` instances with their own Redis key
prefixes — per permanent user (`RATE_LIMIT_USER_MAX`/`WINDOW`, default
30/1m), per anonymous user (`RATE_LIMIT_ANON_MAX`/`WINDOW`, default
10/1m), and a coarse per-IP backstop (`RATE_LIMIT_IP_MAX`/`WINDOW`, default
60/1m — deliberately higher than the identity limits, same NAT/shared-
Wi-Fi reasoning as the original architecture doc). Checked in the route
before any DB read beyond identity and before any OpenRouter call.

**Fails open** (logs a loud, repeated console warning, lets requests
through) when `UPSTASH_REDIS_REST_URL`/`TOKEN` aren't set — a deliberate
choice, not an oversight: RLS + ownership checks are what actually prevent
unauthorized cross-user access regardless of this layer; failing closed
would mean the whole app can't run locally without a paid third-party
service, for zero security gain against the thing RLS already stops. This
was flagged as a production blocker in the implementation-pass report and
closed in the verification pass below.

Also fixed while auditing for hardcoded domains (per direct instruction):
`lib/chat/openrouter.ts`'s outbound `HTTP-Referer` header was hardcoded to
a stale `https://cheri.app` (never `cheriai.co` — predates that domain
entirely) — now `OPENROUTER_APP_URL`, env-configurable, defaulting to
`https://cheriai.co`.

### 25.3 Implementation-pass testing

New `supabase/tests/chat-api.e2e.mjs` (real Playwright + system Chrome):
**22/22, twice clean** — unauthenticated → 401 before DB work; malformed
`companionId`/missing field/invalid `kind` → 400; a real anonymous opening
message end-to-end via genuine UI interaction; `opening` is a safe no-op
once messages exist; `proactive` rejects with zero OpenRouter calls when
the gate says no; a real permanent-account reply through the actual
composer; cross-user authorization (B can't touch A's companion, zero DB
mutation, identical 404 even with fabricated `history`/`memory`/`content`
fields attached — proving they're never reached, not just unused);
nonexistent companion → 404. `data-layer.integration.mjs` (26/26) and
`claim-mechanism.integration.mjs` (25/25) re-run clean, no regression.
`tsc`/`eslint`/`next build` clean; client-bundle secret scan clean.

**One real bug found while writing this pass's own tests** (not in the new
code — in the *test's* first draft): a composer-driven reply test failed
because anonymous sessions are correctly *not* allowed to send a real
message (pre-existing §12 behavior, unrelated to this pass) — fixed by
testing that flow with a real permanent account instead, and turning the
anonymous-can't-send case into its own explicit assertion.

### 25.4 Verification pass — Upstash live, full regression, two real test bugs found and fixed

A second, separate, user-approved pass once real Upstash credentials
existed. Confirmed live: `curl .../ping` against the configured Upstash
REST endpoint returns `PONG`; a real authenticated request through the app
no longer logs the "not configured" warning.

**`supabase/tests/rate-limit.e2e.mjs`** (new): tests every layer against
the real Redis instance, at the real configured defaults (not loosened for
convenience, per direct instruction) — **11/12 on the first run**:
anonymous identity limit (exactly 10 allowed, 11th blocked with 429 +
`Retry-After`), permanent-user identity limit (exactly 30 allowed, 31st
blocked, confirmed as a genuinely separate bucket from the anon one),
OpenRouter-never-called-once-blocked (a real, owned companion's reply
attempt while over-limit returns 429 with zero new messages persisted),
and window-reset (waited out a real 65s window, the same identity is
allowed through again) all passed. The one failure was the IP-backstop
test.

**Real diagnosis, not a re-run-and-hope**: queried Upstash directly
(`GET .../cheri:ratelimit:ip:ip:::1:<window>`) and found the raw counts
were exactly right (54 + 9 = 63, matching every request actually sent) —
the counting was correct. The test's own burst had straddled a 60-second
window boundary; Upstash's `slidingWindow` approximates a true sliding
window by interpolating between two fixed windows and **decaying the older
window's weight as the newer one progresses** — correct, documented
behavior, but it means a slow, sequential burst (this test's first version
took ~50s for 63 requests) can straddle a boundary and legitimately dodge
a threshold the raw total exceeds. Fixed by firing the probe burst
concurrently instead of sequentially (a few seconds instead of ~50),
comfortably inside one window — re-run clean: tripped at request 62 (right
around the configured 60), with the blocked identity's own count nowhere
near its 30-request cap, conclusively proving the IP layer is a real,
separate backstop. This was a test-timing artifact, not a rate-limiter
defect — the identity-tier tests never hit this confound because they
complete in a few seconds regardless (far fewer requests needed).

**Full regression re-run**, in the same pass:
- `supabase/tests/auth-cutover.e2e.mjs`: **31/31 clean**, after finding and
  fixing a second real test bug (not an app bug): a fixed 2-second wait
  after submitting the real signup form had gone from reliable to flaky
  now that real Resend SMTP (§24.5) actually sends the confirmation email
  synchronously as part of `signUp()`, adding genuine latency a hardcoded
  sleep no longer reliably covers. Fixed by polling for the outcome
  instead (same pattern already used elsewhere in that file for this exact
  class of issue) rather than guessing a longer fixed number.
- `supabase/tests/claim-mechanism.integration.mjs`: **25/25 clean**.
- `supabase/tests/data-layer.integration.mjs`: hit Supabase's own external
  anonymous-sign-in rate limit repeatedly (it needs 7 sequential anonymous
  sessions; the identity-tier rate-limit tests above had just created
  several real accounts of their own) — confirmed via direct `curl` probes
  to Supabase's signup endpoint that this is the platform's own limit
  recovering slowly, not a regression. Not yet re-confirmed clean.

**Also confirmed, important context for anyone testing against "production"
later**: the live `cheriai.co` deployment is running old, already-shipped
code as of this writing — its `/api/chat` still returns the pre-rewrite
validation error message, proving nothing from this migration (data layer,
Auth cutover, email config, or this pass) has been pushed/deployed yet.
"Production configuration" testing in this project currently means the
real linked Supabase project + real Resend SMTP + the real `cheriai.co`
domain settings, exercised via the local dev server — not the live site,
which would require a push this project's standing rules don't allow
without explicit approval.

### Still open, as of this writing

Deliberately paused mid-verification, not abandoned — picked up here
rather than silently left out: `data-layer.integration.mjs` needs one more
clean re-run once Supabase's external rate limit has fully settled;
`chat-api.e2e.mjs` needs a fresh re-run (its accounts are cheap/few, just
hasn't been re-run since the heavier rate-limit pass); the production-
domain/email real-world-flow checklist (signup/verify/claim/reset/login/
logout/anonymous-creation/authenticated-chat/unauthorized-access/rate-
limiting, all against the real `cheriai.co`-configured project) hasn't
been run as its own explicit pass yet, though several of those flows were
already exercised incidentally by the suites above. See §5.

**Update**: `data-layer.integration.mjs` was re-confirmed clean (26/26) in
the very next pass (§26) once the external rate limit had settled — no
longer open.

## 26. Redundant Supabase calls — `SessionProvider`/`CompanionsProvider` performance pass

Direct report right after §25 shipped: "the entire website is now really
laggy and also... the chat seems broken — when either the user or the
companion sends a message the entire page glitches out, disappears and
reloads again." Two genuinely different problems, found and fixed in two
stages — read this section before touching `useSession()`,
`useRefreshable`, `lib/db/*.ts`'s dispatch behavior, or anything that reads
companion/unread/notification data more than once per page.

### 26.1 The acute bug — page blanking on every message, found and fixed first

Root cause, confirmed live (Playwright, not guessed): `ChatConversationPage`
and the profile page both had `if (companionLoading) return <blank div>` —
correct for the TRUE first load under the old localStorage data layer
(synchronous, so "loading" only ever happened once, invisibly), but wrong
now that every read is a real Supabase round-trip: `companionLoading`
flips `true` again on *every* background refresh, and sending or receiving
a message triggers one (`onDataChanged`). Confirmed by instrumented
network+DOM tracing: the composer visibly disappeared and the blank div
appeared on every send/receive cycle.

Fixed by gating the blank state on `companionLoading && !companion` in both
`app/[locale]/(app)/chats/[companionId]/page.tsx` and
`app/[locale]/(app)/profile/[companionId]/page.tsx` — once a companion has
resolved once, the page keeps showing it (stale-while-revalidate) instead
of blanking on every background refresh. Re-verified live: 0 blank flashes,
composer stays mounted throughout a real send+reply cycle. **This specific
fix is a hard, standing acceptance criterion for every pass since** — it
must never regress.

### 26.2 The deeper cause — measured, then fixed with an approved plan

Measured before touching anything (Playwright network tracing, same
methodology as §25 later reused): navigating to `/chats` fired **~39
Supabase REST calls**, the same query repeated 6–8 times in a row. Root
cause, confirmed by reading the code, not assumed:

1. **No caching/dedup layer existed anywhere.** Every `useRefreshable`
   call and every `useSession()` call ran its own independent Supabase
   query. Confirmed: 5 independent components (`ChatList`,
   `NotificationButton`, `useTotalUnreadCount` ×2 via `TopNav`+
   `BottomTabBar`, `useUnreadWatcher`) each ran their own copy of
   `companionsDb.listMineWithChatMeta()` simultaneously on `/chats/[id]`;
   up to 10 independent `useSession()`/`onAuthStateChange` subscriptions
   were active at once.
2. **Dispatch fan-out multiplied it.** `sendMessage()` did 3 sequential
   writes (`messages.create` → `conversations.touch` → `companions.touch`),
   each dispatching `cheri:data-changed` independently — 3 broadcasts for
   one user message, before the reply's own dispatch added a 4th — and
   each broadcast triggered every one of the 5 subscribers above to
   refetch. `ChatList` additionally refetched the same query on every
   `onGenerationChanged` (typing-indicator) flip, 2–3 more times per reply,
   for data that hadn't actually changed.

**Planned before implementing** (plan-mode, user-approved, scoped
explicitly to this and nothing broader — no React Query/SWR, no other
data-fetching redesign):

- **`lib/auth/session-provider.tsx`** (new) — one shared
  `onAuthStateChange` subscription + profile fetch, replacing up to 10
  independent ones. `lib/auth/use-session.ts`'s `useSession()` became a
  thin `useContext` read with its *exact* prior external shape
  (`{profile, loading, signOut}`) — zero call-site changes needed anywhere.
- **`lib/chat/companions-provider.tsx`** (new) — one shared
  `listMineWithChatMeta()` query, refetched only on `onDataChanged`
  (deliberately never on `onGenerationChanged` — a typing flip changes no
  row this query returns), with memoized derived `unreadNotifications`/
  `totalUnreadCount` so consumers share one computation instead of four.
  `lib/chat/notifications.ts` gained pure `deriveUnreadNotifications()`/
  `deriveTotalUnreadCount()` functions the provider calls directly, with
  the old async `getUnreadNotifications()`/`getTotalUnreadCount()` kept as
  thin wrappers for any non-React caller. Mounted in
  `app/[locale]/(app)/layout.tsx`, wrapping `AppShell` **from the
  outside** — not inside `AppShell`'s own render, which matters:
  `AppShell` calls `useUnreadWatcher()` directly in its own function body
  before returning JSX, so a provider that only wrapped its return value
  couldn't be consumed by that hook.
- `ChatList`, `NotificationButton`, `useTotalUnreadCount`,
  `useCompanionCount`, `useUnreadWatcher` all migrated to read from the
  shared provider instead of their own independent queries.
  `useUnreadWatcher` needed an explicit nullable-baseline-ref reset on
  identity change, since it no longer owns its own fetch-on-mount (it used
  to implicitly get a fresh baseline every time its per-identity effect
  re-ran its own fetch).
- `ChatList`'s `onGenerationChanged` handler changed from calling the
  network-fetching `reload()` to a local, network-free re-render bump
  (`useReducer` tick) — `isTyping()` is already read fresh per-render from
  an in-memory map, so the old refetch was provably unnecessary.
- `lib/db/{messages,conversations,companions}.ts`'s write functions
  (`create()`/`touch()`/`update()`) gained an optional
  `{silent?: boolean}` param so `sendMessage()` could fire its 3 writes
  silently and dispatch once, coalesced, instead of 3 times.

**Measured after** (same methodology): the `listMineWithChatMeta` join
collapsed to exactly 1 call per dispatch in every scenario tested (was 5).
Real client-side navigation to `/chats` (how the app is actually used day
to day, not a hard reload) dropped to as little as **1 REST call total**.
A full send+reply cycle's dispatch count dropped from up to 6–7 to 2–3.
Confirmed via mount-instrumented testing that `ChatConversationPage`
**never remounts** during a send/reply cycle (0 remounts, composer stays
the same live DOM node throughout) — the explicit hard acceptance
criterion for this pass, verified directly, not assumed.

**Verified**: `tsc --noEmit`, `eslint`, `next build` all clean.
`data-layer.integration.mjs` (26/26), `claim-mechanism.integration.mjs`
(25/25), `auth-cutover.e2e.mjs` (31/31), `chat-api.e2e.mjs` (21/22 — the
one failure is a pre-existing, unrelated placeholder assertion from before
this pass, not a regression) all re-run clean. Full incremental
per-phase checklist (login/logout/signup/anonymous-flow/hard-refresh;
chat list/search/delete/unread-badges-everywhere/toast-positive-and-
negative/typing-indicator) all passed live.

### 26.3 Corrective follow-up — `sendMessage()`'s dispatch must be success-gated, not `finally`-gated

Direct correction after reviewing the implementation report: the approved
requirement was "`dispatchDataChanged()` must fire exactly once, only
after all 3 writes complete **successfully**." The shipped version used
`try { ...3 silent writes... } finally { dispatchDataChanged(); }` — which
fires the dispatch even after a failed write, not matching "only on
success."

Fixed by removing the `try/finally` — the 3 silent writes are now plain
sequential `await`s followed by one unconditional `dispatchDataChanged()`
call, reached only if all 3 resolved. On failure, the function throws
immediately (identical, unmodified propagation to the pre-§26 original
code, which also had no try/catch — `sendMessage()`'s only caller,
`handleSend` in the chat page, has always invoked it fire-and-forget with
no `.catch()`, so an error has always surfaced as an unhandled rejection,
not a silently swallowed one). `scheduleGeneration()` is correctly skipped
on any failure.

**A real, deliberately-not-"fixed" trade-off, stated explicitly rather
than hidden**: if `messages.create()` succeeds but a later write in the
same batch (`conversations.touch()`/`companions.touch()`) fails, the
persisted message won't itself trigger this dispatch. No existing broader
error-refresh mechanism was found to preserve (checked directly — none
exists for this path), and none was invented per direct instruction; the
data isn't lost or hidden, just not proactively re-broadcast for this
narrow, low-probability failure window (three back-to-back writes on the
same already-authenticated connection). The error still surfaces, and any
subsequent real write naturally reconciles the UI.

**Verified live**: success path — exactly 1 dispatch (confirmed via a real
`cheri:data-changed` listener). Failure path — forced `conversations.touch()`'s
request to fail via route interception mid-send: 0 dispatches fired, the
error surfaced (not swallowed), and the first write's real persisted row
was confirmed to genuinely exist in the database. Re-confirmed no
typing-indicator refetch was reintroduced and `ChatConversationPage` still
never remounts.

## 27. Phase 5 — app-wide performance investigation (measurement-only, nothing implemented)

Direct instruction after §26 shipped: a dedicated, **measurement-only**
pass to find out why the app still feels "somewhat laggy" beyond what §26
already fixed — explicitly no source changes, no refactors, no
optimizations, using real Playwright browser tracing (same methodology as
§26) across navigation, chat-open, chat-send, render behavior, images, and
dev-vs-production. Two pieces of temporary instrumentation were used and
immediately reverted (confirmed via `git diff` after each): server-side
`console.log` timing markers in `app/api/chat/route.ts`/`lib/chat/generate.ts`
for the parts of the send/reply cycle that aren't client-observable
(non-streaming — the whole server pipeline happens inside one
request/response, so there's no intermediate signal without this), and
render-count `console.log`s in 4 components. Read this section before
starting any implementation work that touches chat-open, `sendMessage()`,
or the `cheri:data-changed` event shape — it's the evidence base a
follow-up implementation phase should work from.

### Navigation (real client-side clicks, not hard reloads, from a stable prior page)

| Route | Click→content | Notes |
|---|---|---|
| `/chats` | 332ms, **0** network calls | Fully served from §26's shared `CompanionsProvider` state. |
| Explore `/` | 293ms, 3 calls | Session-related only (`auth/user` ×2, `profiles` ×1). |
| `/you` | 578ms, 1 call | Unrelated to this pass, unchanged. |
| `/profile/[id]` | 1188ms first visit → **547–554ms repeated** | First-visit number is dev-only Turbopack cold-compile, confirmed by 3 repeated visits stabilizing — not a real cost. |
| `/chats/[id]` | 1093ms first → **829–854ms repeated, dev** → **829–853ms repeated, production** | **Confirmed a genuine runtime cost, not dev noise** — production shows the same number. |

`/discover` no longer exists as a route (removed in §7, folded into
Explore) — confirmed via a direct 404 check rather than assumed; `/` was
measured in its place.

### Chat-send timestamps (T0–T11)

One representative real run (a second run matched within ~5%):

T0 (press Send) → **+660ms** messages INSERT starts → +836ms INSERT
completes (176ms DB round-trip) → +1292ms `/api/chat` request starts →
+1368ms server receives it → **+1709ms = T1, the user's own bubble becomes
visible** (already *after* the AI request had started) → +2851ms server
context built, OpenRouter call starts (1483ms of auth+rate-limit+DB-reads
server-side prep) → +6585ms OpenRouter response received (3734ms — the
generation itself) → +7311ms `/api/chat` response received by client
(726ms server-side persistence + network) → **+7892ms = T9, the
companion's reply becomes visible**.

**The headline finding**: T0→T1 (1709ms) is dominated by `sendMessage()`'s
own sequential `companions.getById()` → `conversations.getOrCreate()`
reads (660ms, before the INSERT even fires) and by the fact the UI update
is a **refetch-driven** one (`dispatchDataChanged()` → `onDataChanged` →
fresh network fetch → re-render), not an optimistic one — the real INSERT
itself is only 176ms of that 1709ms.

### A precise render-cascade finding — not what it first looked like

Isolated test (not assumed): while viewing companion A's conversation,
mutating a **different, closed** companion B's row still caused
`ChatConversationPage` and `Composer` to re-render (6 times each).
**Confirmed causal attribution, not guessed**: this is *not*
`CompanionsProvider` forcing a non-consumer to re-render —
`ChatConversationPage` doesn't call `useCompanionsWithChatMeta()` at all.
It's `ChatConversationPage`'s own **pre-existing** `onDataChanged`
subscription (unchanged by §26) reacting to the same global, payload-less
`cheri:data-changed` event every write in the app fires — it has no way to
know a given change was irrelevant to it. `ChatList` (a real
`CompanionsProvider` consumer) correctly re-rendered only for actually
relevant data.

Also confirmed live: `ChatConversationPage` **never remounts** during a
send/reply cycle (0 mount/unmount events during the measured window,
composer stays the same DOM node) — §26's hard acceptance criterion still
holds.

### Images — checked, not a real bottleneck despite large raw files

Raw source assets are unusually large (`public/logo-nobg.png` 2.2MB,
avatars 130–650KB each), but Next's built-in image optimization correctly
serves 2–25KB WebP versions regardless — measured total image payload for
a full Explore page load was **103KB**. Flagged for completeness, not
treated as a finding requiring action.

### Dev vs. production — explicitly distinguished, not assumed

Simple client-side navigation is genuinely slower in dev (293–335ms) than
production (69–81ms) — dev-only tooling overhead, not a production
concern. Chat-open (~830–850ms) is **identical** in dev and production —
proving that specific cost is real, not dev noise. Hard-reload on
`/chats/[id]` in production measured 2497–2751ms, likely dominated by
`proxy.ts`'s per-request `getUser()` call (300–450ms observed separately
in dev server logs) plus genuine per-request SSR work for a route that's
correctly dynamic — measured but not fully root-caused within this pass's
explicitly measurement-only scope.

### Remaining bottlenecks identified (ranked by measured impact, no fix implemented)

1. `sendMessage()`'s sequential pre-write reads + refetch-driven UI update
   — the T0→T1 finding above. Files: `lib/chat/service.ts`,
   `app/[locale]/(app)/chats/[companionId]/page.tsx`.
2. `ChatConversationPage`'s own uncoalesced companion/conversation/
   messages/unread-count fetches on every chat-open (~830–850ms, 6–15 REST
   calls) — the same pattern §26 already fixed for cross-component
   duplication, not yet applied within this one component's own three
   independent reads. Explicitly flagged as out of scope in §25, now has
   real cost evidence.
3. Server-side context-prep before the OpenRouter call (~1483ms) — real,
   but partly inherent to the approved rate-limit + RLS-scoped-read
   security requirements from §25, not pure waste.
4. The global, payload-less `cheri:data-changed` event causing
   `ChatConversationPage`/`Composer` to re-render for entirely unrelated
   companions' data changes — the render-cascade finding above.
5. Production hard-reload cost on `/chats/[id]` — measured, not yet
   root-caused.

### Candidate optimizations listed — evidence-backed, none implemented

Optimistic rendering of the user's own message bubble; parallelizing
`sendMessage()`'s independent writes (`conversations.touch()`/
`companions.touch()` have no dependency on each other); coalescing
`ChatConversationPage`'s own 3 independent fetches into one bootstrap;
giving `cheri:data-changed` a minimal payload so consumers can judge
relevance instead of always refetching; reducing server-side context-prep
time (with the security-requirement caveat above). Streaming was
deliberately *not* added to this list as a concrete recommendation —
noted as conceptually likely important for perceived AI-reply latency
(3734ms of the cycle is the OpenRouter call itself) but out of scope for
this measurement pass, and any future streaming work should be evaluated
and implemented as its own separate, isolated pass so its effect can be
measured on its own — not folded into a general "critical path" pass.

### What happens next — not yet started, stated explicitly

A follow-up implementation phase (optimistic UI, critical-path trimming,
chat-open bootstrap coalescing, a scoped `cheri:data-changed` payload) was
drafted and discussed in detail after this investigation, but **as of
this writing had not been started** — no code for it exists yet. If a
future session finds this section, check `git status`/`git diff` before
assuming any of §27's candidate optimizations were acted on; §26 is the
last pass that actually shipped code changes as of this writing.

**Update**: implemented and measured in §28 (T0→T1 optimism + critical-path
trimming + the `cheri:data-changed` scoping) and §30 (the production
hard-reload cost — item 5 above — was root-caused and fixed there:
`proxy.ts`'s unconditional `getUser()` call, not just "SSR work"). Item 3
(server-side context-prep) was left alone, per its own note above about
being partly inherent to the approved security requirements. No longer
open as of §30.

## 28. Phase 6 — chat responsiveness & critical-path optimization (implemented)

The direct implementation follow-up to §27's evidence, done under the same
standing constraints repeated through every phase of this project: `prod`
branch only, `main` untouched, no commits, preserve the `companionLoading
&& !companion` blank-state fix, preserve all RLS/Auth/rate-limiting
behavior unchanged, no streaming (kept as its own separate future
decision — see §30), no new state-management library. Four principles:
optimistic UI, separate the visual critical path from background work,
keep frequently-used state in the browser, don't fetch data already known.

### What changed
- **`lib/db/storage.ts`** — `dispatchDataChanged()`/`onDataChanged()` now
  carry an optional `{companionId?, conversationId?}` payload (backward-
  compatible — a zero-arg callback still works, and a dispatch with no
  detail is always treated as "could be relevant" by any filtering
  consumer, never silently dropped). Every `lib/db/{messages,conversations,
  companions}.ts` write's `dispatchDataChanged()` call now passes the
  relevant id(s).
- **`lib/db/companions.ts`** — `CompanionWithChatMeta` gained
  `conversationId: string | null`, populated from the conversation embed
  `listMineWithChatMeta()` was already fetching and discarding.
- **`lib/chat/service.ts`** — `sendMessage()` rewritten: takes the
  already-known `Companion` object and optional known `conversationId`
  (skips `companions.getById()`/`conversations.getOrCreate()` reads
  entirely when the caller already has them — the common case), returns
  the persisted `Message` as soon as the INSERT resolves (the critical
  path an optimistic caller awaits), and runs `conversations.touch()`/
  `companions.touch()` in the background via `Promise.all` — not on the
  critical path, and their coalesced dispatch only fires if that batch
  succeeds (preserving §26.3's "success-gated, not `finally`-gated" rule,
  extended to the parallel case). `sendOpeningMessage()`/
  `scheduleProactiveMessage()` similarly take `Companion` objects instead
  of re-fetching — updated at both call sites
  (`lib/chat/use-proactive-messages.ts`, the dev testing lab panel).
  **A deliberate, stated behavior change**: a background-touch failure no
  longer rejects `sendMessage()`'s own promise (the message itself already
  succeeded, independently) — logged, not surfaced as a send error, since
  nothing the user typed was actually lost.
- **`lib/chat/companions-provider.tsx`** — gained
  `useCompanionChatMeta(companionId)`, a `useSyncExternalStore`-based
  selector (module-level pub-sub + a content-addressed snapshot cache) that
  only re-renders its caller when *that specific* companion's row changes
  — unlike the existing `useCompanionsWithChatMeta()` (a plain
  `useContext` read), which re-renders every consumer on *any* companion's
  change. See "A real regression found mid-pass" below for why this
  existed.
- **`app/[locale]/(app)/chats/[companionId]/page.tsx`** — rewritten:
  prefers `useCompanionChatMeta()` over independent fetches for the
  companion object and conversation id (falling back to a direct fetch
  only when genuinely unknown yet); a new `pendingMessages` local state
  holds optimistic bubbles, created synchronously in `handleSend()` with a
  `generateId()`-based temp id (prefixed `pending-`, never colliding with
  a real UUID) and reconciled — removed — the moment `sendMessage()`'s
  returned promise resolves with the real persisted row; on failure, the
  pending bubble is removed and the existing `sendError` banner surfaces
  why (never silently pretending success, never leaving a lost-looking
  bubble on screen). The `onDataChanged` subscription and the read-receipt
  effect are both now scoped to the active companion/conversation via the
  new detail payload — a dispatch naming a different companion is ignored
  outright; a dispatch with no detail at all still always refreshes.
  `companionLoading && !companion` preserved exactly.
- **`components/chat/chat-bubble.tsx`** — optional `pending` prop (subtle
  opacity + a localized "Sending…" timestamp in place of the real one —
  new `chat.sending` key added to both `messages/en.json` and
  `messages/si.json`, "Sending…" / "යවමින්…").

### A real regression found mid-pass — and how it was caught
Making `ChatConversationPage` consume `useCompanionsWithChatMeta()`
directly (the straightforward way to "reuse already-known browser state")
introduced exactly the re-render problem §27 had just diagnosed and
supposedly fixed, for a different reason: React Context re-renders *every*
consumer on *any* Provider value change, regardless of which row actually
changed — confirmed via the same render-count instrumentation §27 used
(~16 re-renders of `ChatConversationPage`/`Composer` for an unrelated
companion's dispatch, isolated via a synthetic same-tab `dispatchEvent`
rather than a second browser tab, specifically to rule out cross-tab
Supabase auth-event churn as a confound). Fixed by the
`useCompanionChatMeta()` selector described above — re-verified at
**0** re-renders for the same synthetic unrelated-dispatch test.

### Before vs after (real measurements, not estimates)
| Metric | Before (§27) | After (measured) |
|---|---|---|
| User bubble, T0→T1 | ~1709ms | **~40ms** |
| Chat-open, warm (client-side nav from the chat list, providers already resolved) | ~830–850ms, 6–15 calls | **~289ms, 0 additional REST calls** |
| Unrelated-companion dispatch → active chat re-renders | ~6 (§27 finding) | **0** |

**Honestly flagged, not hidden**: a *cold* chat-open (literally the first
navigation right after establishing a session, before either provider has
ever resolved) still measured ~2.8s/22 calls in this pass — worse than the
warm number, and not directly comparable to §27's baseline (which didn't
isolate cold-vs-warm). This wasn't the scenario Part 4/5 of the plan
targeted ("the common case — arriving from the chat list, or any nav
item"), and its main remaining cost (repeated `SessionProvider`
profile-fetches) is exactly what §30 fixed next.

### Verification
`tsc --noEmit`, `eslint`, `next build` clean throughout, route shape
unchanged. `data-layer.integration.mjs` 26/26, `claim-mechanism.integration.mjs`
25/25, `chat-api.e2e.mjs` 21/22 (one pre-existing, unrelated self-flagging
placeholder assertion about rate-limit live-enforcement testing — not a
regression from this pass, confirmed by re-diagnosing it against the
untouched `/api/chat` code path), `rate-limit.e2e.mjs` 11/12 clean in a
properly isolated run (the one failure is the same Upstash sliding-window
boundary-straddle timing artifact already documented in §25.4 — this
file's section 3 still fires its probe burst sequentially rather than
concurrently, unlike the fix applied elsewhere in that section at the
time), `auth-cutover.e2e.mjs` 31/31 in a clean isolated run (degraded on a
run immediately following heavy same-session test volume purely from
Supabase's own external anonymous-sign-in rate limit — the same
documented, pre-existing constraint from §25.4/§5, not a code issue;
confirmed via dev-server logs showing the exact `Request rate limit
reached` error, and re-confirmed clean after a cooldown wait).

No commits made; no temporary instrumentation left behind (confirmed via
`grep -r "PHASE6-MEASURE"` returning zero matches and a final `git status`
check).

## 29. Two real bugs found and fixed — duplicate companions on double-click, garbled-repetition AI replies

Two bugs reported directly by the user right after §28 shipped, both
investigated to a confirmed root cause (not guessed at) before any fix was
written.

### Bug 1 — a companion occasionally duplicates when created
Root cause: `app/[locale]/(app)/create/page.tsx`'s `handleCreate()` had no
guard against being invoked twice. The "Create companion" button was only
`disabled` on `avatarIndex === null` — never while the async create itself
was in flight. A double-click (or any repeat click before the button
visually updates) fired `handleCreate()` twice, and `companionsDb.create()`
has no dedup check of its own (unlike `getOrCreateFromFeatured`), so two
identical rows got created. **A genuinely new risk from the Supabase
migration specifically** — the old localStorage write was synchronous, so
there was no in-flight window for a second click to land in; this class of
bug couldn't have existed before §24.

Fixed with a `creating` boolean state: checked and set synchronously at
the top of `handleCreate()` (guards even if the button's own `disabled`
attribute hasn't visually updated yet — a same-tick JS check, not a DOM
state a fast double-click could race), button disabled while true, reset
in a `finally` block so a thrown error can't wedge it stuck.

**Verified by reproducing the exact bug first, then confirming the fix**:
a real Playwright test double-clicking "Create companion" with
`{force: true}` (bypassing Playwright's own actionability wait, which
would otherwise politely refuse to click a disabled button — the point was
to simulate two real, near-instantaneous clicks both landing before React
re-renders) against the pre-fix code produced **2** duplicate rows, 83ms
apart, confirmed via a direct database query. The identical test against
the fix produced exactly **1** row. The other two async-creation paths
with the same shape (`components/auth/confirm-interstitial.tsx`'s pending-
companion creation, `login/page.tsx`'s submit) were checked too and
already had correct `disabled={status === "loading" ...}` guards — this
bug was isolated to the wizard's own button.

### Bug 2 — a companion reply occasionally showed as a wall of one repeated word
Not a model swap — `.env.local` confirmed unchanged (`google/gemma-4-31b-it`).
Root cause: the model occasionally degenerates into a repetition loop (a
real, known LLM failure mode, not hypothetical), and
`lib/chat/structured-output.ts`'s tiered fallback JSON parser
(`salvagePlainText`, used when the model's structured JSON output gets
truncated mid-generation) had no sanity check for pathological output — if
the truncation landed mid-repetition-loop, the salvaged raw text was
persisted and shown to the user verbatim.

Fixed by adding `isPathologicalRepetition()` — flags 6+ identical
consecutive words (deliberately narrow: legitimate stylistic repetition
like "no no no" or "please please please" at 5 or fewer repeats is
unaffected) and rejects the message, falling through to the existing
"model returned an empty response" error path (the chat page's existing
dismissible error banner) instead of displaying garbage. Applied at
`sanitizeMessages()` (the single choke point both `parseReplyJson` and
`parseProactiveJson` route through) and again at the salvage-path result
specifically. Verified against the exact reported pattern plus several
legitimate-repetition edge cases, all correctly classified.

**A real, related config drift also fixed**: `.env.local`/`.env.example`
still capped `OPENROUTER_MAX_TOKENS` at 400, while the code's own default
(`lib/chat/openrouter.ts`'s `DEFAULT_MAX_TOKENS`) was bumped to 500 back in
§17 specifically because structured JSON output needs headroom beyond a
single plain-text reply — `.env.example`'s own comment already said "500,"
contradicting its own value line, confirming this was a stale value that
just never got updated, not a deliberate setting. Lower `max_tokens` means
more frequent mid-generation truncation, which is a direct contributing
factor to how often bug 2's underlying failure mode gets hit. Fixed both
files to 500; dev server restarted so the change took effect (Next.js only
reads `.env.local` at server start).

**On why bug 2 wasn't noticed before**: the fallback-parser gap has
existed since §17, predating the Supabase migration — not introduced by
it. The most likely reason it surfaced now: this is a probabilistic
failure mode, and this session alone generated an unusually high volume of
real AI calls (dozens, across §24–§28's automated test suites), which
mechanically increases the odds of hitting a rare failure within a short
window, independent of anything the migration changed functionally. Not
verified with certainty — `content/personas/**` is off-limits to this
Claude by standing project rule, so a persona-content change can't be
ruled out from this side, though the symptom (pure single-word repetition)
is far more characteristic of a raw truncation artifact than a persona
issue.

### Verification
`tsc --noEmit`, `eslint`, `next build` clean. No commits made; the scratch
verification scripts used to reproduce both bugs were deleted after use.

## 30. Two more real, measured production-latency fixes — and streaming/model-swap explicitly declined

Direct follow-up after §28/§29: asked for concrete options to improve app
speed further. Four were laid out (streaming AI replies, `SessionProvider`
fetch coalescing, root-causing the production hard-reload cost §27 flagged
but didn't diagnose, and a cheaper model/lower `max_tokens`) — the user
explicitly **declined streaming** ("doesn't match what we are going for
with a companion platform — messages from people don't appear as they
type, they get the entire message at once") and **declined the model/
token lever** ("we have decided this is the AI model we want to go for"),
directing work at the other two. Both are now implemented and measured.
**Read this before ever proposing streaming again for this app** — it was
considered and explicitly rejected for product-fit reasons, not
deprioritized for lack of time; re-proposing it needs a new reason, not a
re-run of the old pitch.

### The bigger fix — `proxy.ts` was calling `getUser()` on every request, not just protected ones
Root cause of the production hard-reload cost §27 measured (2497–2751ms)
but explicitly didn't root-cause: `proxy.ts` created a Supabase server
client and called `supabase.auth.getUser()` — a real network round-trip to
Supabase Auth — **unconditionally, on every single matched request**,
regardless of route. But per §12's redesign, `/you` is the *only*
edge-protected route left (`/chats`, `/create`, `/companions` are gated
client-side by `AppShell` instead) — so every navigation to `/chats/[id]`,
`/`, `/create`, `/profile/[id]`, etc. was paying for that round-trip for a
result that gets thrown away for every route except one.

Confirmed safe to skip before touching it (not assumed): a dedicated
investigation across every Server Component, layout, and Route Handler in
`app/` found zero server-side code that reads Supabase auth cookies or
depends on this middleware having refreshed them within the same request,
for any route other than `/you` — `/api/chat` and the other Route Handlers
are excluded from the middleware's own matcher entirely and read their own
cookies fresh regardless; every `(app)`/`(auth)`/`(marketing)` page/layout
is a client component using the browser Supabase client, not server-side
auth. The client's own Supabase browser client independently manages its
own token refresh on its own schedule regardless of what middleware does.

Fixed by reordering `proxy.ts`: the (cheap, synchronous, no-network)
`isProtected` path check now runs first, and the entire
`createServerClient`/`getUser()` block — and its cost — only executes when
`isProtected` is true.

**Measured directly** (real signed-in session, `next start` production
build, not dev — 8 samples each, stashing/restoring the fix to get a
clean isolated before/after on the exact same code otherwise): document
TTFB for `/chats/[id]` went from **267.4ms average → 16.1ms average**.
`/you`'s protection re-confirmed intact (`curl` still shows a 307 redirect
to `/login?next=%2Fyou` for an unauthenticated request).

### The smaller fix — `SessionProvider` wasn't coalescing concurrent duplicate fetches
Supabase fires `onAuthStateChange` multiple times per sign-in
(`INITIAL_SESSION`, `SIGNED_IN`, sometimes a `TOKEN_REFRESHED` shortly
after) — `SessionProvider` (§26) called `fetchProfile()` (2 real network
calls: `getUser()` + a `profiles` SELECT) on every single one of these,
even when they didn't represent an actual identity change.

**A real gap found while implementing the first attempt**: an initial fix
that only skipped a fetch if the profile for that user id had *already
successfully resolved* measured **zero improvement** — several of these
events fire in a tight burst, close enough together that they all land
*before* the first fetch even resolves, so a "skip if already fetched"
guard alone doesn't stop a burst of near-simultaneous duplicates from each
independently kicking off their own fetch. Fixed properly by coalescing:
a ref tracks the in-flight promise for the currently-fetching identity, and
a duplicate event for that same identity piggybacks on the same promise
instead of firing a new request; only marks the identity as
successfully-fetched on a non-null result, so a transient failure (e.g. a
race where the `profiles` row isn't written yet right after signup) still
allows a later duplicate event to retry rather than being skipped forever.

**Measured directly** (real sign-in flow, request-counted via Playwright):
`profiles` SELECT calls dropped from 5 → 3, `getUser` calls from 8 → 5.
**Smaller and more honest than it might sound** — the remaining calls
aren't a leftover bug in this fix; they come from `AppShell`'s own,
separate `getSession()` revalidation check (documented in §26 as a
deliberate, already-reviewed security check — a genuine server-side
session-revocation catch that a stale local JWT wouldn't reveal — and
explicitly left alone there for exactly that reason). This pass didn't
reopen that decision; only `SessionProvider`'s own `onAuthStateChange`-
driven duplicate-fetch pattern was in scope, and it's now fully coalesced
onto one request per real identity change.

### Verification
`tsc --noEmit`, `eslint`, `next build` clean throughout (verified after
each of the two fix iterations on `SessionProvider`, not just the final
one). Full regression re-run against the production build (`next start`,
not dev) after both fixes were in their final state:
`data-layer.integration.mjs` 26/26, `claim-mechanism.integration.mjs`
25/25, `auth-cutover.e2e.mjs` 31/31 (this specifically exercises the real
`proxy.ts` middleware path end to end — anonymous preview, `/you`
protection, locale flows — not just the isolated TTFB measurement above),
`chat-api.e2e.mjs` 21/22 (the same pre-existing, unrelated placeholder
failure noted in §28/§29, re-confirmed not a regression). No commits
made; dev server restored afterward (`next dev`, not left on `next start`);
scratch measurement scripts deleted after use.

### What's still open
- `AppShell`'s own separate `getSession()` call (the residual cost noted
  above) was deliberately left untouched — it's a different, already-
  reviewed mechanism, not part of what this pass was asked to fix.
- Cold chat-open (right after establishing a brand-new session, before any
  provider has resolved once) still costs more than the warm case §28
  measured — not re-measured in this pass; the `SessionProvider` fix
  should help it somewhat (fewer duplicate fetches during that exact
  window) but wasn't specifically isolated and re-verified for that
  scenario.
- Streaming AI replies remains a real, viable future option if the product
  direction on it ever changes, but is explicitly not on the roadmap right
  now — see the framing note at the top of this section before
  reconsidering it.

**Update**: both open items above (cold chat-open, and whether the general
navigation table improved) were closed out in §31 — re-measured with real
numbers, not assumed.

## 31. Closing the loop — re-measuring what §30 left unverified

Direct follow-up: asked what had been measured as slow at some point but
never re-checked after #2/#3 (§30) landed. Answered honestly first (the
full §27 navigation table — likely stale, since Next.js middleware runs on
client-side/soft navigations too, not just hard reloads; cold chat-open —
explicitly flagged open in §30; the full hard-reload wall-clock number —
only its TTFB portion was isolated and re-verified in §30), then re-
measured all of it on request.

### A real methodology finding along the way
The first re-measurement attempt, in dev mode using Playwright's
`networkidle` wait condition (matching what the original §27 table's
numbers look most consistent with), produced clearly-wrong results —
every route reading a suspiciously uniform ~2000–2600ms regardless of how
much real work that route actually does. Root cause: Next.js dev mode
keeps a persistent WebSocket open for Turbopack's Fast Refresh/HMR —
Playwright's `networkidle` (no network connections for 500ms) can never
genuinely settle while that connection stays open, so it was consistently
riding out either its own default timeout or a bounded fallback timeout,
not measuring real page-readiness at all. Confirmed by testing the
alternative, `waitUntil: "load"`, which went too far the other way (fires
before these client components' own post-hydration Supabase data fetches
even start, reading ~50ms with 0 REST calls captured — clearly premature).

Neither extreme is usable in dev mode for this kind of measurement.
Switched to the same technique that already cleanly verified the
`proxy.ts` fix in §30: real document TTFB, measured against a production
build (`next start`, not `next dev`) — no HMR socket to confound idle
detection, and it's what real users actually experience regardless.

### Results (production build, real signed-in session)
| Route | Before (dev, §27) | Now (production TTFB) |
|---|---|---|
| `/chats` | 332ms | **~2–4ms** |
| `/` (Explore) | 293ms | **~3–5ms** |
| `/chats/[id]` | ~830–850ms | **~5–8ms** |
| `/profile/[id]` | ~547–554ms | **~4–13ms** |
| `/you` | 578ms | **~350–380ms** |

`/you` correctly staying slower isn't a gap — it's the one route that's
still supposed to pay for a real `getUser()` check (per §30's fix), and
it's doing exactly that; re-confirmed via `curl` that it still 307-redirects
an unauthenticated request to `/login?next=%2Fyou`.

| | Before (§28, pre-§30-fixes) | Now |
|---|---|---|
| Cold chat-open, wall-clock | ~2.8s | **~495ms** (≈5.7× faster) |
| Cold chat-open, REST/auth calls | 22 | **7** (68% fewer) |

Cold chat-open specifically exercises both fixes at once (a brand-new
session *and* several navigations happening close together), which is
consistent with it improving by more than either fix's isolated number
would suggest alone.

**Honestly caveated, not overclaimed**: this doesn't reproduce §27's exact
original "click→content" wall-clock methodology byte-for-byte (that
original measurement script no longer exists to re-run as-is, and dev-mode
`networkidle` is now known to be unreliable for it regardless). Document
TTFB is a narrower but more precise, unambiguous signal for exactly what
these two fixes changed — the actual server round-trip cost — and is a
fair substitute for confirming the fix, even if it isn't a like-for-like
re-run of the original table's exact numbers.

### Verification
No commits made. Scratch measurement script deleted after use
(`supabase/tests/_remeasure-scratch.mjs`), confirmed via `git status`. Dev
server restored afterward (production server used only for this
measurement, then stopped).

### What's still open
- The general navigation table and cold chat-open are no longer open
  items — both closed out with real numbers in this section.
- `AppShell`'s own separate `getSession()` call remains the one known,
  deliberately-untouched residual cost (see §30) — not reopened here.
- Streaming AI replies remains explicitly declined, not deferred — see
  §30's framing note.

## 32. Sign up / log in with Google

"Continue with Google" on `/login` and `/signup`, designed and approved
before implementation (same rule as §24). **No SQL/migration changes** —
it reuses the existing, reviewed claim functions as-is.

### Flow
- `components/auth/google-button.tsx` → `lib/auth/google-sign-in.ts`:
  if the visitor is anonymous, mints a `begin_guest_claim_for_login()`
  token first and stores it in a first-party cookie
  (`cheri_oauth_claim`, `lib/auth/oauth.ts` — Path=/auth, 10 min,
  SameSite=Lax), **never in the redirect URL**; then
  `signInWithOAuth({provider:"google"})` with
  `redirectTo=/auth/callback?locale=..&next=..[&age=1]`.
- `app/auth/callback/route.ts` (under `/auth/*`, so `proxy.ts` skips the
  intl rewrite, same as `/auth/confirm`): `exchangeCodeForSession` (PKCE)
  → redeem the cookie token via `claim_via_login_token()` (the same
  function the password login uses — one mechanism for new *and*
  returning Google accounts) → own-row profile fix-ups (records
  `age_confirmed_at` when `age=1`; seeds `preferred_language` for an
  account created in the last 10 min, since `handle_new_user()` can't know
  the locale for an OAuth signup) → `/auth/finish`. Any failure (cancelled
  consent, bad code) → `/login?oauth_error=1`, which shows a message.
- `app/auth/finish` + `components/auth/oauth-finish.tsx`: 18+ gate if
  still unconfirmed (checkbox + Continue; pressing Continue unticked shows
  an inline message; "I'm under 18 — sign out"), then creates any pending
  signed-out wizard companion, then hard-navigates to `next`.

### The 18+ gate
- `/signup`: the Google button stays clickable; pressed with the 18+ box
  unticked it shows an inline "tick the 18+ box above, then continue with
  Google" message and highlights the checkbox, instead of starting the
  flow (explicit product request). Ticking clears it.
- `/login`: no checkbox — a brand-new Google account created from there
  lands on `/auth/finish`'s gate instead.
- `Profile.needs_age_confirmation` (derived in `lib/auth/session.ts`:
  permanent && `age_confirmed_at` null) makes `AppShell` send such an
  account back to `/auth/finish` from **any** app route, so leaving the
  gate page doesn't bypass it. Deliberately **not keyed on the provider**:
  GoTrue rebuilds `app_metadata.providers` from real identities on every
  sign-in (verified directly), so a provider check couldn't be tested, and
  "any permanent account without confirmation" also covers future
  providers. Email accounts can't reach this state (`/api/auth/signup`
  requires the confirmation).
- **Consequence for test fixtures**: any admin-seeded permanent account
  must now pass `age_confirmed: true` in its user metadata
  (`user_metadata` for `createUser`, `options.data` for
  `generateLink({type:"signup"})`), exactly as real signup does —
  otherwise it's (correctly) held at the gate. Updated in
  `auth-cutover.e2e.mjs`, `rate-limit.e2e.mjs`, `chat-api.e2e.mjs`.

### External setup (done by the user, not in code)
Google Cloud OAuth client (Web; redirect URI
`https://fsufuyllqgmrwdcqvvxj.supabase.co/auth/v1/callback`) + Supabase
Dashboard → Authentication → Providers → Google (client id/secret). The
Redirect URLs allow list already covers `/auth/callback`.

### Verified
`tsc`, `eslint`, `next build` clean; route shape unchanged (new
`/auth/callback`, `/auth/finish` are `ƒ`). New
`supabase/tests/google-oauth.e2e.mjs` **28/28** — covers the signup age
message, the authorize request (provider, redirect_to, locale, age flag),
the claim cookie + its real `login_claim_tokens` row (and that the token
is not in the URL), callback failure redirects (en/si), the app-wide
18+ gate end to end, and pass-through for confirmed accounts.
`auth-cutover.e2e.mjs` 31/31, `chat-api.e2e.mjs` 21/22 (the known
placeholder). **Not covered automatically**: a real Google consent +
code exchange (Google blocks automated browsers) — needs a manual check
once the provider is enabled, including a guest → Google claim.

### Open
- Manual real-Google verification (above).
- Same-email linking: Supabase auto-links a Google sign-in to an existing
  email/password account with the same verified address. Behaviour
  against an *unverified* email account wasn't verified here — check
  before relying on it.
- `claim-mechanism`/`data-layer` integration suites weren't re-run clean
  in this pass — Supabase's anonymous sign-in rate limit (§25.4) tripped
  after back-to-back suites. No SQL changed, so no regression expected,
  but re-run once it settles.

## 33. Policy pages — one shared page, five URLs, under the app nav

Terms, Privacy Policy, Refund Policy, Safety Guidelines and Support, built
from a reference screenshot: they share one page layout (big uppercase
title, "Last updated", underlined tab links, a large rounded content
card), but each has its own URL — `/terms`, `/privacy`, `/refund-policy`,
`/safety-guidelines`, `/support` (plus `/si/...`).

- They live in `app/[locale]/(app)/(legal)/`, a route group inside
  `(app)`, so they get the normal `TopNav`/`BottomTabBar` like every other
  page. No footer, per request. The shared frame is
  `(legal)/layout.tsx` + `components/legal/legal-header.tsx`; the page
  list (tab order, keys, last-updated dates) is `lib/legal.ts`.
- `AppShell`'s `skipAuthGate` includes them (`isLegalPath`), so they're
  public. All ten routes are statically prerendered.
- The whole `(marketing)` group was removed: its only remaining pages were
  privacy/terms, so `MarketingHeader`, `MarketingFooter` and the
  `landing.nav` strings became dead code and were deleted.
- **English-only by design** (the business is US-based): the policy
  content — title, tabs, date, body — doesn't follow the language toggle,
  so its text lives in `lib/legal.ts`/the page files, not `messages/`.
  `/si/terms` etc. still exist (the nav above follows the toggle as
  everywhere else), but show the same English policy. Don't add Sinhala
  translations here. The body text is still placeholder copy, marked as
  such on every page. **The real policy text still needs to be written, and
  `support@cheriai.co` on the Support page needs confirming** — it isn't
  known to exist (only `noreply@` is set up, §24.5).
- The date is formatted by hand, not with `Intl`, so server and client
  always agree (an earlier Sinhala `Intl` version caused a hydration
  mismatch).
- `/you`'s "Help" link now goes to `/support` (was `/terms`).

### Follow-up: policy links stack vertically on phones

`components/legal/legal-header.tsx`: below `sm` the five policy links are
a centred vertical list (`flex-col`, 16px text) instead of a sideways-
scrolling row; from `sm` up they're the same wrapping centred row as
before. The old "scroll the active tab into the middle of the row" effect
was removed along with the horizontal scroll it existed for.

## 34. Site menu — desktop side panel + mobile "More", doubling as the footer

Built from reference screenshots. One component,
`components/layout/site-menu.tsx`, two presentations. (The desktop panel's
shape, the blur, the footer line and the close behaviour changed in the
follow-ups below and in §35 — read those for the current state.)
- **Desktop**: a round sidebar-icon button left of the logo in `TopNav`
  opens a floating panel on the left (closed by default). It's portaled to
  `document.body`, same reason as `DropdownPortal` (§1: the trigger sits
  inside the header's `backdrop-filter`).
- **Mobile**: `BottomTabBar` gained a 4th item, **More** (four-dot icon),
  opening the same content as a sheet above the bar. **It replaced the
  avatar chip**, so the sheet has an extra Account section (email, You,
  Settings, Sign out; or Log in / Sign up when signed out) plus a language
  toggle. Mobile had no other way to reach these.
- Contents: Companions (Explore, Create, My chats), Safety Guidelines +
  Support, then the footer: Terms of Service / Privacy Policy / Support /
  Refund Policy links and a `© {year} Chèri` line. There's no page footer
  anywhere, so this is the footer.
- Closes on Escape, on clicking the dimmed backdrop, and on clicking any
  link.
- Menu chrome is bilingual (`menu` namespace, plus `nav.more`/`openMenu`/
  `closeMenu`). The policy link names stay English on purpose, matching
  the English-only policy pages (§33).
- Left out of the reference on purpose: "Earn with us"/affiliate/about/
  advisory sections (no such pages exist), social icons (no accounts or
  URLs known yet), and a build/version string.

### Follow-up: full-bleed desktop panel, blur, footer line, mobile active state

- **Footer line**: `© {year} Lif3 Style Solutions LLC. Chéri™. All rights
  reserved.` — exactly as supplied, including the acute **é** (the brand
  elsewhere uses è). English-only legal entity text, hardcoded in
  `site-menu.tsx`, not in `messages/`.
- **Desktop panel is flush**: `left:0`, from the header's bottom edge to
  the screen's bottom edge, 320px wide, rounded only on its right corners,
  sliding in from the left (`animate-slide-in-left` keyframe in
  `globals.css`).
- **Blur**: while open, a `backdrop-blur-xl` + dim layer covers the page.
  The nav that opened it stays sharp and clickable above it: `TopNav`'s
  header / `BottomTabBar` get `z-[102]` only while the menu is open (not
  always, so header dropdowns' own click-catchers keep working normally).
  On desktop the blur starts below the header; on mobile it covers the
  whole screen except the tab bar.
- **Open state is keyed to the route it was opened on** (`menuOpenOn ===
  pathname`), so any navigation — menu link, nav link, back button —
  closes it, with no effect needed.
- **Mobile active state**: while More is open it's the only pink tab;
  the route's own tab un-highlights until the menu closes.
- Verified in the browser (desktop 1440, mobile 390): panel box is exactly
  x=0, top = header bottom, to the screen bottom; the header's toggle and
  nav links still work while open and close the menu; on mobile exactly
  one pink tab while open, and the tab bar stays clickable above the blur.

## 35. Mobile chrome — top header, labelled full-width tab bar, click-outside menu close, mobile create wizard

- **Menu closes on any outside press** (desktop and mobile):
  `SiteMenu` listens for `pointerdown` (capture) on the document and closes
  unless the press is inside the panel, on the backdrop, or on the toggle
  button (new `triggerRef` prop). So pressing anything on the nav bar above
  the blur — a link, the language toggle, the bell, empty space — closes
  the menu and the click then carries on (a link still navigates). The
  backdrop closes via its own `onClick`, so a tap on the blurred page only
  closes the menu and never also activates what's underneath.
- **`MobileTopBar`** (`components/layout/mobile-top-bar.tsx`, `lg:hidden`,
  mounted in `AppShell`): slim 56px glass strip — logo left; right side is
  the notification bell (`NotificationButton compact`) when signed in, or a
  small **Sign up** pill for signed-out/anonymous visitors (they have no
  notifications).
- **Two bells now**: TopNav's and MobileTopBar's. The bell's
  `id="notification-bell"` became `data-notification-bell`, and
  `NotificationToast` anchors to whichever one is visible (the hidden
  one's rect is 0), falling back to the top banner if neither is.
- **`BottomTabBar`** is now a wide pill (`inset-x-3`, capped at `max-w-xl`
  for tablets) with a label under each icon (Explore / Create / Chats /
  More, bilingual via `nav.*`; 24px icons, 12.5px labels). The active
  item — icon *and* label together — sits on **one pink-gradient pill that
  slides between items** (an absolutely positioned span translated by
  `activeIndex * 100%`); it fades out on pages with no tab (e.g. policy
  pages). Sits above the phone's safe-area inset.
- **Highlight glitch fixed**: tapping a link in the More menu used to
  flash the *current* page's tab (the menu closed instantly, before the
  new route rendered) before landing on the right one. The bar now keeps
  a `pendingHref` — set by tab taps and by `SiteMenu`'s new `onNavigateTo`
  callback — and highlights that immediately; it's cleared the moment
  `pathname` changes (adjusting state during render, no effect), so a
  later back-navigation highlights correctly. Verified by recording every
  position of the highlight pill: Explore → More → Create goes 0 → 3 → 1,
  never back to 0.
- **Where the mobile bars show**: everywhere except an open conversation
  (`/chats/[id]`, which has its own ChatHeader) — so `/create` has both
  bars now (`AppShell`'s `hideMobileChrome`). `AppShell`'s bottom padding
  includes the safe-area inset so content always clears the tab bar.
- **Create wizard on mobile** (`WizardShell`): no floating card below
  `lg` — steps start at the top, slightly smaller heading. The
  Back/Continue bar is a glass bar that sticks just above the tab bar
  (`sticky -bottom-4`: sticky offsets are measured *inside* the scroll
  container's bottom padding, which already clears the tab bar), so
  Continue stays reachable on the long personality list. Desktop is
  unchanged (centred card, inline footer). The completion screen's
  heading/quote are smaller on phones.
- Verified in the browser: desktop menu closes on a blurred-page click
  (no navigation), on a TopNav link (then navigates), and on the language
  toggle (then switches); mobile closes on a blur tap and on another tab
  (then navigates). All four wizard steps at 390px; desktop create
  unchanged. Signed in (throwaway admin-created account, deleted after):
  the mobile bell is the visible one, its dropdown opens, and More shows
  the email/You/Settings/Sign out.
- Not changed: Explore's personality filter chips wrap to three rows at
  390px — noticed, not part of this request.

## 36. Headers without a background — controls turn into pills on scroll

- `TopNav` (desktop) and `MobileTopBar` no longer have a background or
  bottom border (the old `.glass-panel` look is gone from TopNav). Both are
  `absolute` over the top of `AppShell`, and the scroll area is padded by
  their height (`lg:pt-[68px]`; mobile `3.5rem` + safe-area, only where the
  mobile bar shows), so content starts below them and scrolls *under* them.
  `h-full` children (chats layout, wizard) are unaffected — percentage
  heights resolve against the padded content box.
- `AppShell` tracks `scrolled` (scroll area `scrollTop > 4`) and passes it
  to both headers. When scrolled, each control gets a dark translucent pill
  with a blur and shadow (`components/layout/nav-pill.ts`): desktop —
  menu button + logo together, the Explore/Create/Chats group, the
  language toggle, bell, avatar, Log in (Sign up is already a solid pink
  pill); mobile — logo and bell. `navPill()` is for groups with no resting
  background, `raisedPill()` layers the pill over controls that have their
  own resting look. The padding the pills need is always present, so
  nothing shifts when they appear.
- The desktop side menu's blur now covers the whole screen (it used to
  start below the header), since the header no longer hides what's behind
  it; the header stays above it at `z-[102]` as before.
- Pages whose content scrolls inside their own pane (the chats list, an
  open conversation) never set `scrolled`; nothing passes under the header
  there, so it stays in its resting state.
- Follow-up: the mobile header logo was too small — bumped from a 30px
  mark / `text-xl` wordmark to a 40px mark / 26px wordmark
  (`mobile-top-bar.tsx`). Still fits the 56px bar (the pill is 50px tall).

### Follow-up: background glows no longer stop in a hard line under the header

With the headers see-through, any page glow anchored to the top of the
page content cut off in a hard horizontal line at the header's bottom
edge (create wizard, companion profile, open chat, and the wizard's
"Meet {name}" screen). Fixed with `components/ui/page-glow.tsx`:
- `AppShell`'s scroll area now defines `--app-header-h` (68px at `lg`,
  3.5rem + safe-area on mobile, 0 on mobile where the top bar is hidden)
  and uses it for its top padding.
- `PageGlow` (default `bleed`) is an absolute layer that extends up by
  `--app-header-h`, so the glow flows behind the header — used by
  `WizardShell`, the profile page and the completion screen (which moved
  from `overflow-hidden` to `overflow-x-clip` so the upward bleed isn't
  clipped). Works because the scroll area's top padding is inside its
  scrollport, so the bleed stays visible.
- `bleed={false}` fades the glow in from transparent at its top edge on
  desktop instead — used by the open chat, whose glow only covers the
  right-hand pane; bleeding up there would leave a vertical cut in the
  header strip above the chat list.
- Parents are `relative isolate` and the layer sits at `-z-10`, so it's
  above the page background but below the content. Any new page with a
  top-anchored glow should use `PageGlow` rather than a `bg-[radial…]`
  on its root.
Verified by screenshot: desktop create/profile/chat and mobile create show
no edge at the header.

## 37. Chat header and composer float over the conversation

The open chat's header (avatar/name pill + kebab button) and composer used
to sit in their own bands above/below a separately scrolling message box,
so messages were cut off in a hard line under the header and above the
composer — reading as two extra backgrounds. Now
(`app/[locale]/(app)/chats/[companionId]/page.tsx`):
- The message list fills the whole pane (`h-full overflow-y-auto`); the
  header and the composer (plus the send-error banner) are `absolute`
  overlays at the top and bottom, `z-10`.
- The list is padded to clear them: `pt-[100px]` for the header, and a
  bottom padding that follows the composer area's **measured** height (a
  `ResizeObserver` via a React 19 cleanup-returning callback ref), since
  it grows with multi-line input or an error banner.
- A `mask-image` on the list (`fadeMask()`) fades messages out as they
  pass under the header (transparent → opaque between 56px and 100px) and
  under the composer (fully faded by the composer pill's top edge), so
  there's no cut line anywhere.
- When the composer grows while the list is at (near) the bottom, the
  list stays pinned to the bottom (`atBottomRef` from `onScroll`), so the
  newest message never ends up hidden behind the composer; if the user
  has scrolled up to read history, it's left alone.
- §26's `companionLoading && !companion` blank-state rule is untouched.
Verified by screenshot with a seeded 24-message conversation (throwaway
admin-created account, deleted after) on desktop and mobile, at rest and
with a four-line draft in the composer.

## 38. Favicons and web manifest

From the supplied set in `Assets/favicons/`, wired up with Next's metadata
file conventions (so both root layouts — `app/[locale]/layout.tsx` and
`app/auth/layout.tsx` — get them, no `metadata.icons` needed):
- `app/favicon.ico` (replaced the old default), `app/icon1.png` (16×16),
  `app/icon2.png` (32×32), `app/apple-icon.png` (180×180). Next generates
  the `<link>` tags with the right `sizes`/`type`.
- `app/manifest.ts` → `/manifest.webmanifest`, pointing at
  `public/android-chrome-192x192.png` / `-512x512.png`. Based on the
  supplied `site.webmanifest`, but with the empty `name`/`short_name` set
  to "Chèri" and the white `theme_color`/`background_color` changed to the
  site's canvas `#08050a`. The supplied `site.webmanifest` itself isn't
  served.
- `proxy.ts`'s matcher already skips any path with a dot, so none of these
  go through the locale middleware.
Verified: all four icon links + the manifest link render on `/`, `/si`,
`/terms` and `/auth/confirm`, and every file returns 200 with the right
content type.
- Follow-up: the tab icon was hard to see. Browsers draw it at a fixed
  16/32px, so the only lever is how much of that square the logo fills.
  All sizes were regenerated from the full-resolution
  `Assets/logo - no bg.png` (trimmed of its transparent padding, then
  Lanczos-downscaled) instead of using the supplied files: the tab icons
  (`favicon.ico` 16/32/48, `icon1.png`, `icon2.png`) now run edge to edge
  (logo 100% of the width, was ~88%); the home-screen icons (apple 180,
  android 192/512) keep a 6% margin since launchers round the corners.
  The logo is wider than tall, so it can't fill the height too. A bolder
  simplified mark (e.g. just the cherry) would read better at 16px if it's
  still not visible enough — not done, it's a design decision.

## 39. Auth error messages — existing email on signup, wrong credentials on login

- **Signup with an already-registered email** — deliberately still shows
  "Check your email", so the form can't be used to find out who has an
  account (this matters more than usual for an 18+ companion app). A
  version that said "This address is already linked to an existing
  account" was built first and then reverted for that reason. Instead:
  Supabase returns a fake user with an empty `identities` array (no error,
  no email) for a confirmed existing address; `/api/auth/signup` detects
  that (or the `user_already_exists` code), skips `register_signup_claim`
  (the fake id doesn't exist), sends its own **"you already have an
  account" email** to that address, and returns the exact same
  `{ok:true, emailConfirmationRequired:true}` a new signup gets. The
  send is awaited so both cases take a similar time.
  - `lib/email/account-exists.ts` — sends via Resend's HTTP API (Supabase's
    mailer has no template for this). English + Sinhala (the Sinhala copy
    is a translation pass, not native-checked). Links to `/login` and
    `/reset-password` under `SITE_URL` — **never** built from the request
    Host header, which a caller controls. Skipped with a warning when
    `RESEND_API_KEY` is unset.
  - `allowAccountExistsEmail()` in `lib/rate-limit.ts` — at most 2 of
    these per recipient address per hour (env-tunable), so the form can't
    flood an inbox. Fails open without Upstash, like the chat limits.
  - The "Check your email" copy (`auth.signup.checkEmailBody`) now covers
    both cases ("If {email} is new… If you already have an account…").
  - An existing but *unconfirmed* signup is unaffected: Supabase re-sends
    its confirmation email.
  - The screen's second line ("You can keep chatting in this tab while you
    wait…", `checkEmailAnonymousNote`) was removed. It wasn't true: a guest
    can read a companion's opening message but can't reply without an
    account (§12). Guest data still carries over on confirmation.
  - New env vars: `RESEND_API_KEY`, `SITE_URL`, optional `EMAIL_FROM` and
    `RATE_LIMIT_ACCOUNT_EXISTS_EMAIL_*` (see `.env.example`). Must be set
    on Vercel too.
- **Login with a wrong password or an unknown email** shows one message:
  "Incorrect email or password. New to Chéri? Sign up." ("Sign up" links
  to `/signup`, keeping `next`) via next-intl `t.rich`. Replaced
  `auth.login.notFound`, which wrongly claimed no account existed even
  when only the password was wrong. "Chéri" (acute) used as supplied.
- Verified: an existing confirmed email gets `200 {ok:true,
  emailConfirmationRequired:true}` from the signup API, identical to a new
  one; login messages checked in the browser for en and si.

## 40. Real account deletion

`/you`'s "Delete everything" only ran `delete_all_my_data()` (deleted
companions, kept the account, swallowed errors, then signed out) while its
copy said it deleted "account data". Replaced with real deletion, designed
and approved before building.

### How it works
- **One deletion step**, `lib/account/delete.ts` `deleteAccount(userId)`:
  records email + language, clears `guest_claim_tickets` /
  `login_claim_tokens` rows for the id (they have no FK to `auth.users`),
  then `admin.auth.admin.deleteUser(id)` — a hard delete. `profiles`,
  `companions`, `conversations` and `account_deletion_tokens` cascade from
  `auth.users`; `messages` cascade from `conversations` (`messages.user_id`
  has no FK of its own). Then sends the "account deleted" email (failure
  only logged — the account is already gone).
- **Confirmation depends on the account**, decided server-side from the
  user's own identities (`hasPasswordIdentity`: has an `email` identity):
  - Password accounts → `POST /api/account/delete {password}`. The password
    is checked with a throwaway, cookie-less `signInWithPassword` client
    (and must sign in as the *same* user id). 5 attempts / 15 min per user.
  - Google-only accounts → `POST /api/account/delete/request` emails a
    one-time link (`/auth/delete-account?token=…&locale=…`), 3 / hour per
    user. Only a SHA-256 hash is stored in the new `account_deletion_tokens`
    table (RLS on, no policies, no client grants), 30-minute expiry. The
    request route works for any permanent account (inbox control could
    reset the password anyway), which is also what makes it testable; the
    UI only offers it to accounts without a password. If the email fails
    to send, the token row is removed and the UI shows an error.
  - Guests get 403, no session 401 (`lib/account/caller.ts`).
- **The link page** `/auth/delete-account` (under `/auth/*`: locale-
  independent, same layout as `/auth/confirm`) deletes nothing on load —
  only on the "Delete my account" press (email scanners open links). It
  calls `POST /api/account/delete/confirm {token}`, which redeems the
  token with one conditional UPDATE (unused + unexpired → used), so it
  can't be redeemed twice; if deletion then fails, the token is un-used so
  the link can be retried. Works from any device, signed in or not; the
  page signs the browser out only if it was signed in as the deleted
  account (the API returns that `userId`). `?done=1` is the "Your account
  has been deleted" screen every deletion lands on.
- **Browser cleanup** (`lib/account/clear-local.ts`): local sign-out +
  remove every `cheri:*` localStorage key, then a hard navigation.
- **UI**: `components/account/delete-account-dialog.tsx` — type DELETE +
  password, or type DELETE → "Email me the link" → "Check your email".
  Account type is looked up when `/you` mounts, so fields are there on
  open. Errors keep the user signed in. Copy in `you.deleteAccount.*`
  (en/si); the link page and emails carry their own en/si strings.
- **Emails** (`lib/email/account-deletion.ts`): "Confirm account deletion"
  and "Your account has been deleted" (mentions backup copies expiring,
  and `support@cheriai.co`). The Resend sending and HTML shell were
  factored out of §39's email into `lib/email/send.ts` / `layout.ts`;
  `getSiteUrl()` moved to `lib/site-url.ts`. Rate limiters share one
  `namedLimiter()` helper in `lib/rate-limit.ts`.
- **Migrations**: `20260927100000_account_deletion_tokens.sql` is
  **applied**. `20260927100100_drop_delete_all_my_data.sql` is **not yet
  applied on purpose** — the old deployed `/you` still calls that function;
  apply it after deploying (see §5). **Applied after deploy, 2026-09-27.**
  `types/supabase.ts` already reflects both. `lib/supabase/admin.ts`'s "one call site" comment updated.

### Also fixed
- `ConfirmationDialog` (and the new dialog) now portal to `document.body`:
  rendered inside the page, the scroll area's stacking context let the
  mobile tab bar cover the bottom of the sheet (Cancel was hidden) — this
  affected deleting a companion from the chat list on mobile too.
- `auth-cutover.e2e.mjs` §5c's logout selector (`header button` last) had
  gone stale since §35's mobile top bar added hidden header buttons; now
  `header button:visible`.

### Verified
New `supabase/tests/account-deletion.e2e.mjs` **38/38** (test accounts
use `delivered+…@resend.dev` so real sends reach no inbox): 401/403 for
no session/guest; the real `/you` dialog (DELETE gating, wrong password
keeps the account and session, right password → deleted screen, auth user
gone, zero rows in profiles/companions/conversations/messages/tokens/
tickets, `cheri:*` storage and auth cookies cleared, same email reusable);
password rate limit (6th → 429, even with the right password); link
request stores only a 64-hex hash with ~30 min expiry; link page deletes
nothing on load, deletes on press and signs out the same browser; a
bystander browser stays signed in (Sinhala page); reused / expired /
made-up / missing tokens rejected. `auth-cutover` 31/31, `google-oauth`
28/28, `tsc`/`eslint`/`next build` clean. Screenshots checked for both
dialog variants on mobile. **Not automatable**: a real Google-only
account (admin-created accounts always get an `email` identity, so the
Google variant was checked by faking the identities response in the
browser, and the link flow itself was tested end to end with a password
account).

### OpenRouter data retention (checked 2026-09-27, not changed)
Prompt logging is off in the OpenRouter account. Whether prompts are kept
still depends on the upstream provider OpenRouter picks for each request.
`google/gemma-4-31b-it` was served by about 15 providers (Reka, DeepInfra,
CoreWeave, Venice, Chutes, Crusoe, Friendli, Novita, Parasail, Io Net and
others), and OpenRouter's public `/models/.../endpoints` data doesn't say
what each keeps. Two ways to limit this were identified, **neither applied**
(the user chose to only record them for now):
- OpenRouter's account privacy settings: exclude providers that may store
  or train on data, or require Zero Data Retention.
- Per-request provider routing in `lib/chat/openrouter.ts`
  (`provider: { data_collection: "deny" }`, optionally `zdr: true`). This
  holds even if the account setting changes later.

Both option names are from memory of OpenRouter's docs, not checked here.
Either could leave no qualifying provider for this model, which would make
every reply fail. Test with a real message before relying on it. Until then,
the Privacy Policy shouldn't promise that AI providers keep nothing.

### Notes for the Privacy Policy (user drafting)
- Deletion from the account page is immediate and permanent: account,
  profile, companions, conversations, messages. Google-only accounts
  confirm by email first.
- Supabase backups are kept 7 days, so backup copies are gone within
  7 days.
- Resend keeps a record of emails sent (recipient, content) for its own
  retention period. Check it in the Resend dashboard.
- Chat messages go to OpenRouter and an upstream model provider. The app
  can't delete anything held there (see above).

## 41. Real policy text, rendered from Markdown

The user supplied final text for Terms, Privacy Policy, Refund Policy and
Safety Guidelines (2026-09-27), replacing the placeholder copy from §33.

- **The text lives in `content/legal/*.md`**, verbatim from the supplied
  documents minus their `#` title and "Last updated" line: the page header
  shows both from `lib/legal.ts`, where the four dates are now 2026-09-27.
  Update `lastUpdated` there when a policy changes. `content/legal/README.md`
  documents this.
- **`components/legal/legal-markdown.tsx`** is a small server-side
  renderer for exactly the Markdown these files use: `##`/`###`,
  paragraphs (two trailing spaces = line break, for the address blocks),
  `- ` lists, tables, `---`, `**bold**`, `*italic*`, `[text](/path)` and
  bare emails (which become `mailto:`). It builds React elements, no
  `dangerouslySetInnerHTML`, and adds no new dependency. Links starting
  with `/` use the locale-aware `Link` (`/si/terms` on the Sinhala site).
  Anything else (numbered `1.` lists, images, HTML) shows as plain text.
- **Files are read at build time.** The pages are still prerendered, so
  edits need a rebuild/redeploy. They aren't live like the persona files.
  `next.config.ts`'s `outputFileTracingIncludes` also lists
  `content/legal/**` for the four routes, in case one is ever rendered on
  demand.
- **Styling** (`(legal)/layout.tsx`): added h3, hr, table and link-wrapping
  styles. Tables wrap to the screen width instead of scrolling sideways, so
  the Safety page's helpline numbers are always visible on phones; bold
  cells (the numbers) don't wrap. Contextual alternates/ligatures are
  turned off on the article (`calt`/`liga` 0) because the body font turned
  "(c)" in lettered lists into "©".
- **Support page**: placeholder note removed, and "all of your data" →
  "your whole account" (§40). Its text is otherwise unchanged; no new text
  was supplied.
- Verified: each page has the same number of `##`, `###` and list items as
  its source file, no leftover `**`, links correct in en and si, no
  sideways scroll at 390px, no console errors, all ten policy routes still
  prerendered, `tsc`/`eslint`/`next build` clean.

### Mismatches between the policy text and the app (flagged, not changed)
Legal text is the user's call, so it went in as written. These are the
places where it describes the app differently from how it works today:
- **Coins and payments don't exist yet.** Terms 2.1 and §9, the whole
  Refund Policy, Privacy 2.2/2.3/4(d)/5/7/8 and Safety 3/5/8 describe
  Chèri Coins, paid packs, payment providers, 1 Coin per message and
  automatic Coin refunds on failed messages. None of that is built:
  messaging is free and there's no payment integration. Terms 9.12 also
  promises a Coins reminder before account deletion, which the §40 dialog
  doesn't show (there are no Coins to mention yet).
- **The 30-day guest cleanup isn't built.** Privacy §7 says inactive guest
  sessions are deleted after 30 days. That job is still only designed
  (§5, "Anonymous-account cleanup job"), so guest accounts currently never
  expire.
Everything else checked against the code matched: data stored in Singapore
(`ap-southeast-1`), hosting in India (`bom1`), 7-day backups, the cookie
list (including `cheri_oauth_claim`'s 10 minutes), deletion behaviour,
usage limits, read receipts, memory and proactive messages.

## 42. Policy links in the 18+ box, and the Google "One last step" bounce

- **Signup's 18+ box had no links.** "Terms" and "Privacy Policy" were
  plain styled text. Both screens with this box (`/signup` and Google's
  `/auth/finish` "One last step") now use one component,
  `components/auth/age-confirm-box.tsx`. It's a real checkbox (visually
  hidden) inside a `<label>`, with the two policy links in the sentence,
  opening in a new tab (`target="_blank"`, locale-prefixed, so `/si/terms`
  on the Sinhala site). Clicking a link inside a label opens the link
  without toggling the box. The old markup was a `<button>`: links inside a
  button are invalid HTML, and on `/auth/finish` the click also toggled
  it. Space toggles it from the keyboard, with a focus ring on the box.
- **The bounce.** On `/auth/finish`, a policy link opened in a new tab and
  then jumped back to "One last step" a moment later. Cause: the new tab
  is an ordinary app page for a signed-in account that still
  `needs_age_confirmation`, and `AppShell` sends such accounts to
  `/auth/finish` from every route. `AppShell` now exempts the policy pages
  (`holdForAgeConfirmation = needs_age_confirmation && !isLegalPath(...)`):
  they're public and have to be readable before accepting them. Every
  other route still sends the account back to the gate.
- Tests: `auth-cutover`/`google-oauth` now click the box as a `label`, at
  a fixed point near the tick square. Clicking the middle can land on a
  policy link now that the sentence has links. Both pass (31/31, 28/28).
  Checked by hand in the browser: links open the right page in a new tab
  without ticking the box; Sinhala links go to `/si/...`; the policy tab
  opened from `/auth/finish` is still on `/terms` after 4 seconds, with the
  text showing; `/chats` still goes back to the gate; Continue without
  ticking still shows the message, and ticking + Continue finishes.

## 43. Notification toasts no longer replay on reload

After a reload, every unread message showed up again as a toast. Cause:
`useUnreadWatcher` takes its first value as the "already unread" baseline,
but on a reload `CompanionsProvider` first resolves an empty list (the
session isn't known yet, so it fetches nothing), then the real rows. The
empty list became the baseline, so every existing unread message then
looked new. The provider now exposes `rowsUserId` (which user the rows
were fetched for), and the watcher only sets its baseline once
`rowsUserId === userId`. Checked in the browser with an account holding
two unread messages: 2 toasts on load and on each reload before the fix,
0 after, and a message that really is new still shows 1 toast.

## 44. Proactive messages repeating themselves

Reported with screenshots: maya sent "Hey babo, what are you doing? I was
just thinking about you." seven times in one day, then repeated "Omg sorry
babo 🙈 / I just really wanted your attention!" four times across two days.
The stored rows showed three separate problems:

- **Echo.** Every repeat was an exact copy of the companion's latest turn,
  including two-part groups. A proactive request's history ended on the
  companion's own last message, with no user turn after it, and the model
  copied that message as its "new" one. Once one copy existed, the pattern
  reinforced itself. The prompt shape was the same before the Supabase
  migration (`git show 1921e6d`), so the migration didn't introduce this.
  It more likely just showed up more once the poller ran from every open
  tab and device against shared data.
- **No stop for being ignored.** §17 already flagged this: with the 45-minute
  idle rule and the 20-minute rate limit, an ignored companion checked in
  roughly hourly for as long as a tab was open.
- **A race.** Two proactive messages landed 12 seconds apart (19:41). The
  rate limit was a read, then a separate write, so two concurrent requests
  (two tabs or devices) both passed.

Fixes:
- `buildProactiveTrigger()` (`lib/chat/context.ts`) is appended as the last
  user-role turn of every proactive request (never persisted), like
  `OPENING_MESSAGE_TRIGGER`. It says how long it has been, how many times the
  companion has already reached out unanswered, and quotes its recent
  messages with "never repeat or lightly reword these".
- `lib/chat/generate.ts` drops any proactive message part that matches one of
  the last 6 companion messages (`normalizeForRepeatCheck`: lower-cased,
  punctuation and emoji stripped, Sinhala vowel signs kept). If nothing new is
  left, the result is "none".
- ~~`MAX_UNANSWERED_PROACTIVE = 2`~~ — **removed in the follow-up below**.
  `countUnansweredProactive()` (`lib/chat/proactive.ts`) still exists and
  feeds the model's note; it infers which messages were proactive from timing, since there's no column
  for it: a proactive message always follows at least 5 minutes of silence,
  while a reply lands within seconds. `evaluateProactiveGate` now takes
  `messages` (recent, chronological) instead of `lastMessage`. The poller
  fetches the last 12 per companion (`messagesDb.recentByConversation`).
- Server rate limit is now one conditional UPDATE (`last_proactive_at is null
  or < now - 20 min`, returning the row), so only one of several racing
  requests gets through.

Verified against the dev server and the real model, with a throwaway account
(deleted after): the "Omg sorry babo" history produced a new line and never
the echo. A history seeded with five identical lines, plus four rounds with
the user replying between them, gave four different messages and no repeats.
With two unanswered proactive turns, the gate returned "none" with no AI call.
Two concurrent requests produced one message. `chat-api.e2e.mjs` 21/22 (the
known placeholder). Existing repeated messages in real conversations were
left as they are.

### Follow-up: no cap, messages written to get a reply

Direct product decision: the companion's goal is to get the user to text
back, so there's **no limit on unanswered nudges**. Don't re-add one without
being asked. The cap is gone; an ignored companion keeps checking in at the
existing pace (45 minutes of silence, 20 minutes minimum between attempts) for
as long as Chèri is open. `PROACTIVE_CONTRACT` and the gate's hints were
rewritten from "it's fine, often correct, to say nothing" to "your goal is to
get them to text back". They list hooks: a question only they can answer,
following up on what they told you, a tease or challenge, a curiosity gap, a
small story that begs a reaction, a bold line in character. They also say to
change approach when the last messages were ignored. The unanswered count
still goes into the note ("whatever you tried didn't land, try a clearly
different angle"), and the repeat filter and race fix stay. "none" is still a
valid answer, but only when texting would clearly feel wrong.

Verified: 5 back-to-back rounds with no user reply all sent a message, each a
different approach (teasing about going quiet, suggesting food, a mock
threat), with 0 duplicates.

Proactive messaging is still foreground-only (§17): it runs only while a
Chèri tab is open. Reaching a user who has closed the site would need a
server-side scheduler plus push or email, which isn't built.

### Follow-up: the gap grows with each ignored check-in

Once an hour felt like too much. The check-in idle threshold now depends on
how many check-ins in a row went unanswered (`checkInIdleMs()` in
`lib/chat/proactive.ts`): 45 minutes, then 2 hours, then 4 hours, then every
8 hours. It resets to 45 minutes as soon as the user replies. Still no cap, so
an ignored companion ends up at about 3 check-ins a day, plus the daily
greetings. Checked directly against the gate at fixed idle times for 0, 1, 2,
3 and 6 unanswered.

Also fixed: a greeting was only marked done when the model labelled its reply
`good_morning`/`good_night`. A message sent in the greeting window but
labelled `check_in` left it unmarked, so with only the 5-minute idle floor it
fired again every 20 minutes all evening (maya, 20:39 then 21:06). The gate's
candidate now carries a `reason`, and `generate.ts` marks the greeting done
from that.

**Fixed in §46.** ~~The gate and `buildLocalTimeContext()` run on the
server and use the server's clock. That's fine on the dev Mac. On Vercel it's
UTC, so in production the morning window (6–10) is 11:30–15:30 in Sri Lanka,
and the model is told the wrong local time. Fixing it needs the user's
timezone stored (e.g. `profiles.timezone`), which is part of the
background-proactive plan.~~

## 45. Proactive messages while Chèri is closed — PLAN ONLY, TO BE DECIDED, NOT IMPLEMENTED

**Status: nothing here is built.** This is a proposal agreed in discussion
(2026-09-27), with open decisions listed at the end. Don't start building it
until those are answered. Today proactive messaging is foreground-only (§17,
§44): it runs only while a Chèri tab is open.

### Two parts
1. **Writing the message** while nobody has the site open (server-side, on a
   timer).
2. **Telling the user** it's there (push notification, or email).

### Timer: Supabase `pg_cron`, not Vercel Cron
- Vercel is on **Hobby**. Checked in Vercel's docs (page updated 2026-07-15):
  every plan allows 100 cron jobs per project, but on Hobby each job runs **at
  most once a day**, up to 59 minutes late. Anything more frequent fails to
  deploy. Per-minute scheduling needs Pro. So Vercel Cron can't drive this on
  Hobby. (24 daily jobs, one per hour, would be a workaround with ±59 min
  timing; rejected.)
- Plan: Supabase `pg_cron` (free plan) runs every 5–10 minutes and uses
  `pg_net` to POST to a new Vercel route, `/api/cron/proactive`. A shared
  secret in the header is stored in Supabase Vault, not in the SQL. The route
  does the work with the existing code in `lib/chat/generate.ts` (persona
  files, repeat filter and rate limits unchanged). Supabase only fires the
  timer.
- Alternatives considered: a Supabase Edge Function would need the generation
  code ported to Deno and the persona files deployed there (two copies of the
  logic). GitHub Actions schedules are often delayed. Upstash QStash (already
  an Upstash user) is a reasonable backup if `pg_net` proves unreliable.

### Step 1: messages written on the server (no notification yet)
- **Picking who's due:** one indexed query, not the in-tab poller's
  one-query-per-companion loop. `conversations.updated_at` already changes on
  every message and can stand in for the last-message time. Same rules as the
  in-tab gate: the growing gap (45m → 2h → 4h → 8h), the 20-minute minimum,
  greetings. Skip anonymous users. At most one companion per user per run.
- **Small batches:** about 5 companions per run, in parallel, so a run
  finishes inside Vercel Hobby's function time limit and `pg_net`'s timeout.
  The rest wait for the next run. Check both limits in the docs at build time.
- **Security (needs its own review before code):** today generation runs as
  the signed-in user under RLS. A timer has no session, so this path uses the
  service-role client, and every query must filter by `user_id` explicitly. The
  route must reject any request without the secret.
- **Timezone:** §46 already sends the browser's timezone with each chat
  request. A timer has no browser, so this step still needs it saved (e.g.
  `profiles.timezone`, updated whenever it changes). Add quiet
  hours, e.g. no check-ins between midnight and 8am local time.
- **Duplicates:** the atomic `last_proactive_at` claim (§44) already stops the
  timer and an open tab both sending. Once this works, the 60s in-tab poller
  (`use-proactive-messages.ts`) can go; keep the on-open check.
- **Settings:** a "Message me while I'm away" switch per user, plus an env
  kill switch.
- **Upkeep:** `pg_cron` logs every run in `cron.job_run_details` (288 rows a
  day at 5 min), so add a daily cleanup job. `pg_net` clears its own responses
  after a few hours. Supabase suggests at most about 8 concurrent jobs, each
  under 10 minutes; this needs one short job plus the cleanup.
- **Cost:** the timer itself is close to free. The real cost is OpenRouter
  tokens per message sent. Add a daily spend ceiling as a safety net. That's
  a cost guard, not a limit on nudges; the no-cap decision from §44 stands.
- **Later optimisation (not planned yet):** check who's due in SQL inside the
  cron job and only call Vercel when someone is. That's fewer calls, but the
  scheduling rules would exist twice (SQL and TypeScript).

### Step 2: web push notifications
- Service worker + VAPID keys + a `push_subscriptions` table. After step 1
  writes a message, the Vercel route sends "maya: <preview>" (`web-push`
  package, free to send). Tapping opens the chat.
- Ask for permission at a good moment (e.g. after the first real
  conversation), not on first visit.
- **iPhone:** web push only works once the site is added to the home screen
  (iOS 16.4+), which means making Chèri installable (PWA). `INSTRUCTIONS.md`
  lists PWA install as out of scope; needs a decision.
- **Privacy (18+ app):** previews show on lock screens. Offer "hide message
  text" ("You have a new message").

### Step 3 (optional): email fallback
- Resend is already set up. Its free plan allows about 100 emails a day and
  3,000 a month, shared with account emails (signup, reset, deletion). At
  most about one a day per user, only after a long absence, with a discreet
  subject and an unsubscribe link (US anti-spam law requires one).

### Also needed
Privacy Policy and Terms wording for push/email. Tests: only due companions
are picked, no cross-user data, timezones and quiet hours, the timer and a
tab never both send. Cost tracking per run.

### Related notes
- Vercel Hobby is, as far as known, limited to non-commercial use. Once Coins
  or payments ship, Pro is likely needed regardless of this feature. Check the
  terms.
- §4's `bom1` region pin is a Pro feature. On Hobby it may be ignored
  (functions in `iad1`). Check with the `x-vercel-id` header on a live
  response.
- §40 says Supabase backups are kept 7 days. Daily backups are normally a
  paid Supabase feature, so confirm which plan the project is on. Free
  projects also pause after about a week of inactivity.

### Open decisions
1. Notification route: push only, push with an email fallback, or email only
   for now.
2. Make Chèri installable (PWA) for iPhone push?
3. Quiet hours, and whether "Message me while I'm away" is on or off by
   default.
4. Timer interval (5 or 10 minutes) and batch size.

## 46. Companion's sense of time now follows the user's timezone

The bug flagged in §44, plus one that wasn't known then:
- `formatTimeBlock()` told the model `new Date().toISOString()` as "current
  local time for the user". That's always UTC, even on the dev Mac, so the
  model was told a time 5½ hours behind Sri Lanka.
- The proactive gate's morning/night windows, and the "already greeted today"
  date, used the server's clock. That's UTC on Vercel, so in production 1:30 PM
  in Colombo counted as "good morning".
- Normal replies got no time at all, so the model guessed.

Fix:
- The browser sends its IANA timezone (`browserTimeZone()`) as `timeZone` in
  the `/api/chat` body. It's the one extra field besides `companionId`/`kind`,
  and it only shapes that user's own companion's sense of time.
  `resolveTimeZone()` checks it via `Intl` and falls back to
  `DEFAULT_TIME_ZONE = "Asia/Colombo"` for anything missing or invalid.
- `zonedClock(date, timeZone)` gives the hour and YYYY-MM-DD date in that zone.
  The gate (`evaluateProactiveGate`, new optional `timeZone`) and the greeting
  dates use it. In the browser the parameter is omitted, and the browser's own
  zone is already right.
- `buildLocalTimeContext(timeZone)` gives a readable time ("Sunday, 27
  September 2026 at 2:27 pm (Asia/Colombo)"). It now goes into **every**
  request (reply, opening, proactive), with a line asking the model to keep
  time-related talk consistent with it.
- No database change. The §45 background timer still needs the timezone
  saved, since there's no browser to send it.

Verified with the process clock forced to UTC (`TZ=UTC`, the Vercel case):
02:00Z → 7:30 am Colombo → good_morning; 16:00Z → 9:30 pm → good_night;
08:00Z → 1:30 pm → nothing (the old server-clock path said good_morning). The
greeting date rolls over at Colombo midnight (20:00Z on the 27th →
2026-09-28). Invalid, empty and non-string timezones fall back to
Asia/Colombo. `chat-api.e2e.mjs` 21/22 (the known placeholder).
`tsc`/`eslint` clean.

## 47. Sent message no longer blinks out after "Sending…"

Reported: a sent bubble showed "Sending…", vanished for a split second, then
came back. Two causes in `chats/[companionId]/page.tsx` (from §28's
optimistic send):
- The optimistic bubble was removed the moment `sendMessage()` resolved,
  but the real row only appears after `messages` refetches (the dispatch from
  the background touches, then a network read). Nothing was on screen in
  between.
- Bubbles were keyed by message id, and the id changed from `pending-…` to the
  real UUID. React remounted the bubble and replayed `animate-fade-slide-up`,
  which looks like a disappear/reappear on its own.

Fix: `localSends` replaces `pendingMessages`. On success the entry swaps to the
persisted row (the timestamp replaces "Sending…") and stays on screen until
the fetched `messages` contains that row, then is marked `seen` and renders
from there. The React key stays the original temp id for the page's lifetime
(`bubbleKeys`), so the swap never remounts it. Failure still removes the
bubble and shows the error banner. Clear-chat and switching companion reset
the list.

Verified in the browser, recording every animation frame for 4s per send,
3 sends each: the old code had 17–28 frames with no bubble and 2 distinct
bubble elements per send (a remount); the new code had 0 missing frames and
1 element. `tsc`/`eslint` clean.

## 48. Mobile pass — chat header and composer always on screen

Reported: on phones the open chat wasn't usable — the composer (or the
header, once typing) was off screen and had to be scrolled to. Causes:
- `AppShell` was `h-screen` (100vh). On mobile browsers that's the height
  with the toolbars hidden, so the page ran taller than the screen and the
  composer sat below the fold.
- iOS Safari doesn't shrink the page when the keyboard opens; it slides the
  whole page up, pushing the chat header off the top.
- The composer text was 15px. iOS zooms the page when a field under 16px is
  focused.
- Auto-scroll used `scrollIntoView`, which also scrolls ancestors (and on
  iOS the page itself).
- There was no `viewport` export, so `env(safe-area-inset-*)` was always 0.

Fixes:
- `lib/viewport.ts` (`viewportFit: "cover"`, `interactiveWidget:
  "resizes-content"`, theme colour), exported from both root layouts. Zoom
  is still allowed.
- `lib/use-visual-viewport.ts`, used by `AppShell`: keeps `--app-vh` /
  `--app-vv-top` equal to the visual viewport (the part above the keyboard).
  The shell is now `fixed`, `top: var(--app-vv-top, 0)`, `height:
  var(--app-vh, 100dvh)`. Cleared while pinch-zoomed, so zooming doesn't
  resize the layout. On Android the keyboard already resizes the page, so
  this changes nothing there.
- `globals.css`: text inputs are 16px on touch screens (`pointer: coarse`,
  unlayered so it beats `text-[15px]`); body has no overscroll bounce or
  tap highlight.
- Chat page: scrolls the list element itself; jumps to the newest message on
  open, smooth after that; a `ResizeObserver` on the list keeps it pinned to
  the bottom when the keyboard opens or closes. The list has
  `overscroll-contain`, and its top padding/fade include the safe-area inset.
- `ChatHeader`: safe-area top padding, a 40px back-button tap target with an
  aria-label.
- `Composer`: safe-area bottom padding; on phones, while typing, the
  disclaimer and that inset are hidden (more room above the keyboard); Send
  keeps focus (`onPointerDown` preventDefault) so the keyboard doesn't close
  after each message; `enterKeyHint="send"`.
- Elsewhere: Explore's filter chips are one sideways-scrolling row on phones
  (were three wrapped rows); `StatTile` labels no longer spill out of their
  tile at 390px; `/you`'s email wraps cleanly; Settings uses less nested
  padding on phones.

Verified with Playwright (system Chrome, 390px, touch, keyboard simulated by
shrinking the viewport, throwaway account deleted after): header and
composer inside the viewport at rest, with the keyboard open, after tapping
Send (textarea still focused) and after closing it; page scroll stays 0; list
stays at the bottom; no sideways scroll on `/`, `/chats`, `/create`, `/you`,
`/you/settings`, `/profile/[id]`, `/terms`, `/support`. Desktop chat
unchanged. `tsc`/`eslint`/`next build` clean. **Not verified on a real
iPhone** — Chrome can't emulate Safari's keyboard behaviour, which is what
`useVisualViewport` is for; check it on a device.

### Follow-up: notification toasts can be swiped away or closed with ×

`components/layout/notification-toast.tsx`: each toast is now a `ToastCard`
with its own × button (`notifications.dismissToast`, en/si) and pointer-event
swipe handling. Dragging more than 80px sideways (either way) or 40px up
flies it off in that direction. A shorter drag springs back, and a drag
never counts as a tap. A tap still opens the chat. The 5s auto-dismiss timer
lives in the card and pauses while a finger or mouse is on it, so it can't
disappear mid-swipe. `touch-none` on the card stops the page scrolling under
a swipe. The unread dot moved next to the name to make room for the ×. The
top-of-screen fallback banner now clears the notch (safe-area inset).
Verified with real CDP touch events at 390px: swipe right, swipe up and ×
all close it; a 30px drag springs back without opening the chat; held 6s it
stays, released it clears 5s later; a tap navigates to the chat.

### Follow-up: toast hidden while typing on iPhone, More menu clipped, tab bar under the blur

- **Toast never showed while typing (iOS).** With the keyboard open Safari
  slides the page up, and the `fixed` toast sat above the visible area.
  The toast is now `absolute` inside AppShell (which follows the visible
  screen, §48), with the bell anchor measured relative to the shell. For the
  chat you're actively viewing there's still no toast, by design.
- **More menu text clipped.** The menu content was a shrinkable flex item of
  the scrolling panel, so on short screens it got squeezed and the truncated
  email line (overflow hidden) collapsed to a sliver. Now `shrink-0`.
- **Tab bar hidden under the menu blur, a regression from §48.** The now-`fixed`
  AppShell is its own stacking context, so the nav bars' `z-[102]` no longer
  beat the menu portaled to `<body>`. `SiteMenu` now portals into
  `[data-app-shell]` instead. Dialogs and dropdowns still portal to `<body>`,
  above the whole shell, which also means the bell dropdown now covers a
  toast (the §23 rough edge).
Verified at 390px signed in: email line full height, footer fully visible
when scrolled, tab bar hit-tested on top of the blur; with the visible area
forced to 180–520px the toast lands at 196px. Desktop: header link above
the side-menu blur is still clickable and closes the menu.

## 49. Phone number in every policy contact section

`+1 (559) 523-1395` (tap-to-call, `tel:+15595231395`) added under the email in
each contact block: Terms §18, Privacy §1 and §13, Refund §12, Safety §10,
and the Support page. `legal-markdown.tsx` now renders `tel:`/`mailto:`
links without `target="_blank"` (other external links still open in a new
tab). All five `lastUpdated` dates in `lib/legal.ts` moved to 2026-09-29.

## 50. Password reset link fixed, and a real Change password page

- **Broken reset link ("invalid URL … cheriai.co&token_hash=…").**
  `cheriai.co` redirects to `www.cheriai.co`, so the browser's origin was
  www. The reset page passed `redirectTo` from `window.location.origin`;
  `https://www.cheriai.co/**` isn't on Supabase's Redirect URLs allow list,
  so Supabase fell back to the bare Site URL and the template's
  `{{ .RedirectTo }}&token_hash=…` became an invalid URL. Confirmed with
  `admin.generateLink`: a www `redirectTo` comes back as `https://cheriai.co`.
  Signup confirmation emails had the same bug. Fix:
  `getAuthRedirectOrigin()` (`lib/site-url.ts`) uses `SITE_URL` (fallback
  `https://cheriai.co`) outside development, the request origin in dev. The
  reset request moved to `POST /api/auth/reset-password` so it can use it;
  `/api/auth/signup` uses it too. Links now go to `cheriai.co/auth/confirm`,
  which redirects to www with the query kept. Dashboard follow-up (user):
  add `https://www.cheriai.co/**` to the allow list and consider making the
  Site URL the www address, so a fallback never produces a broken link.
- **Change password** (Settings row did nothing). New page
  `/you/settings/password` (edge-protected via `/you`) and
  `POST /api/account/password {currentPassword, newPassword}`: current
  password checked with a throwaway cookie-less sign-in (like §40),
  5 tries / 15 min per user (`allowChangePasswordAttempt`), then
  `updateUser({password})` **as the caller** — Supabase keeps this session
  and ends every other one. Don't switch to `admin.updateUserById` as the
  main path: it revokes all sessions, this device included (checked). It's
  only the fallback when Supabase returns `reauthentication_needed`, and the
  browser is then sent to `/login`. Google-only accounts see "Email me a
  link" (the reset email) instead of the form; "Forgot your current
  password?" sends the same email; it has a pointer cursor and underlines
  on hover, and while the request runs it reads "Sending link…" and is
  disabled, so it can't be clicked repeatedly. Copy in `settings.changePassword` (en/si;
  the Sinhala is a translation pass, not native-checked).
- Verified with a throwaway account against `next dev`: row opens the page,
  wrong current password and mismatch rejected, change works, old password
  fails, new works, this browser stays signed in, another session is
  revoked, the reset API answers 200, and a recovery link sets a new
  password. `auth-cutover` 31/31, `tsc`/`eslint`/`next build` clean.

## 51. Marketing landing page at `/welcome` (root unchanged)

A standalone marketing page, `/welcome` (+ `/si/welcome`). The root (`/`,
Explore) is deliberately untouched; whether `cheriai.co` should land here
is still to be decided.

- `app/[locale]/(landing)/` is its own route group, outside `(app)`: no
  AppShell, nav bars or session providers, so it's fully static (●) and
  loads no Supabase code. Its layout calls `setRequestLocale` (§4).
- Sections: hero ("She texts you first.") with a chat thread that writes
  itself on a loop (`components/landing/hero-chat.tsx`: typing dots,
  "Seen" receipt, a memory chip); a scrolling strip of the Chèri Originals
  from `companions.json` (pauses on hover, links to `/companions/[id]`);
  three feature cards with small live demos (memory, English/Sinhala,
  texts first: `feature-demos.tsx`); a personality picker that cycles until
  touched and re-tints itself, linking to `/create?personality=…`; a
  3-step "getting started"; a privacy note; a closing CTA; a footer with
  policy links and the language toggle.
- Ambient backdrop (`ambient-backdrop.tsx`): two drifting brand glows,
  grain, and a pointer-following light on mouse devices. Scroll reveals via
  `<Reveal>` + `.reveal` in `globals.css`. Everything animated respects
  `prefers-reduced-motion` (`.landing-motion`).
- Copy is in a new `landing` namespace in both message files. The Sinhala
  is a translation pass, not native-checked. The page re-points
  `--font-display`/`--font-sans` to fall back to Noto Sans Sinhala, so
  Sinhala headings don't use the OS font.
- Claims kept to what's true today: no pricing or "free" claims (Coins are
  planned, §41), privacy line matches §40's deletion.
- Verified: desktop 1440 + mobile 390, en + si, no console errors, no
  sideways scroll; `tsc`/`eslint`/`next build` clean.

## 52. Site-wide 18+ age gate for new visitors

A full-screen "Are you 18 or older?" gate on a visitor's first visit, on
every page under `app/[locale]/` (landing page, Explore, chats, create,
etc.).

- `components/age-gate.tsx`, rendered once in `app/[locale]/layout.tsx`.
  "I'm 18 or older, enter" remembers it per browser (localStorage
  `cheri:age-confirmed`, `lib/age-gate.ts`); "I'm under 18" leaves the site
  (`location.replace` to google.com). Copy in the `ageGate` namespace (en/si;
  the Sinhala is a translation pass, not native-checked).
- **No flash either way:** the gate is always in the server HTML. A tiny
  inline `<head>` script sets `data-age-ok` on `<html>` before first paint
  when the key is set, and CSS (`globals.css`) hides the gate. So new
  visitors never glimpse the page, and returning ones never see the gate
  flicker. Pages stay static. `<html>` has `suppressHydrationWarning` for
  that attribute.
- While it shows, the page behind can't scroll, focus starts on the enter
  button and Tab stays inside the gate.
- **Not shown on the policy pages** (`isLegalPath`): the gate links to Terms
  and Privacy (new tab), which must be readable before agreeing. Not on
  `/auth/*` either (email/OAuth links, separate root layout).
- Separate from the account-level 18+ confirmation: signup and Google's
  `/auth/finish` still record `age_confirmed_at` as before. Because the key
  is under `cheri:`, deleting an account (§40) also clears it.
- **Tests:** every e2e suite now calls `skipAgeGate(browser)`
  (`supabase/tests/_age-gate.mjs`) right after launch. It patches
  `newContext` to pre-set the key, so new suites need it too.
- Verified (desktop + mobile, en + si): shown on `/`, `/welcome`, `/create`;
  hidden on `/terms`, `/si/privacy`; no scrolling behind it; hidden after
  entering and absent at first paint on reload; under-18 leaves the site;
  no console errors. `google-oauth.e2e.mjs` 28/28 with the helper.
  `tsc`/`eslint`/`next build` clean.

## 53. Chèri Coins + Dialog Pay Business IPG — Coins LIVE, payments BUILT (not tested, not live)

Agreed with the user on 2026-12-05. Nothing is built yet. Payments go through
**Dialog Pay Business** (formerly Genie Business) IPG. The merchant account
exists; the API docs are still to be shared. One-time Coin packs only, **no
subscriptions**, charged in **LKR**. Refunds are handled manually in Dialog's
portal. The app is not public yet (the user and a few friends), so merchant
category review isn't a concern for now.

### Coin model (final)
- **1 Coin per message the user sends.** Three quick texts cost 3 Coins, even
  if the companion answers them in one reply.
- **Free:** opening messages and proactive check-ins. Check-ins carry on at
  0 balance.
- **Failed reply:** every Coin for the messages that reply was answering comes
  back automatically (Terms 9.6).
- **User messages capped at 1,000 characters** (the DB currently allows 4,000).
- **At 0 balance:** the composer becomes "You're out of Coins · Get more". The
  chat stays readable. Warn at 5 Coins or fewer; balance visible in the nav and
  in the chat.
- Companions never mention buying Coins (Terms 9.11).
- **Two kinds of Coin:** free/bonus Coins are spent first; purchased Coins never
  expire. Purchased Coins are tracked per pack, for the 14-day unused-pack
  refund rule.
- **Sign-up bonus:** 25 Coins once the account is verified (email or Google).
  Guests can't send. No daily bonus at launch. Bonus Coins don't expire at
  launch. Existing testers get a one-time grant.
- **Packs:** Starter 100 / LKR 490; Popular 300+30 / LKR 1,290;
  Value 800+120 / LKR 2,990; Big 2,000+400 / LKR 6,490.
- **AI cost:** estimated under LKR 0.30 per paid message (not measured; the
  persona files are off-limits). Check real per-request cost on OpenRouter's
  Activity page.
- **Enforcement idea:** a BEFORE INSERT trigger on `messages` (role = user)
  spends the Coin or rejects the insert. This keeps the client-side insert and
  the optimistic bubble. Refunds run in `/api/chat`.
- **Saved cards:** stored by Dialog only (we keep their reference), and only if
  Dialog's IPG supports tokenisation.

### Still open
Dialog's fee per transaction, and whether VAT applies (both change net revenue,
neither blocks the build).

### Step 2 (2026-12-23): Coins without payments. LIVE
**Live on cheriai.co since 2026-12-23**: both migrations applied by the user
in the SQL Editor, in this order, with the deploy (`prod` merged into `main`)
in between. A real live message took the user's balance from 525 to 524.
The order was (dev and prod share one Supabase project):
1. Apply `supabase/migrations/20261223100000_coins.sql` (additive). It's
   safe while the old code is live. The new code **needs** it:
   `/api/chat` saves replies through `record_companion_messages()`.
2. Deploy.
3. Apply `20261223100100_coins_enforce.sql` (charging + `messages` lockdown).
   Applied before the deploy, the old code's replies would break, because
   browsers can no longer insert `sender = 'companion'`.

How it works:
- **Charging is in the database**, an AFTER INSERT trigger on `messages`
  (user messages, JWT role `authenticated` only, so service-role inserts
  and SQL aren't charged). It runs after RLS's WITH CHECK, so the error can't
  probe other users' data. Raises `insufficient_coins` / `message_too_long`
  (over 1,000 characters). A per-user advisory lock serialises balance
  changes.
- **Batches** (`coin_lots`) + append-only **ledger** (`coin_ledger`). Free
  batches are spent first. Browsers can only SELECT their own rows; every
  change goes through SECURITY DEFINER functions. Internal helpers
  (`_spend_coins`, `_grant_coins`, `_lock_coin_owner`) aren't callable by
  anyone, service_role included.
- **Sign-up bonus** (25): a trigger on `auth.users`, fired on insert and when
  `email_confirmed_at`/`is_anonymous` change, once per account. Guests
  never get it. Migration A also gives every existing real account a
  500-Coin tester grant plus the 25.
- **Companion messages are saved only server-side**, via
  `record_companion_messages()` (service role, owner-checked, `group_id` for
  multi-part, `clock_timestamp()` per part). It also sets
  `messages.answered_at` on the user messages it answered. `/api/chat`
  (`lib/chat/generate.ts`) only replies while an unanswered user message
  exists (otherwise `{skipped:true}`), so deleting a reply and asking again
  is no free re-roll. Browsers may only UPDATE `read_at`.
- **Refunds**: on any reply failure (profile read, OpenRouter error,
  parse/save error) `refund_message_coins()` returns the Coins for the
  unanswered messages. It's idempotent (unique partial index), so a refund
  happens at most once per message. A refunded message stays unanswered, so
  a later successful retry answers it for free. That's accepted.
- **Accepted gaps** (agreed): no refund if the tab closes before the reply
  request is sent, or when the request is rate-limited (429); a deleted
  and re-created account gets the 25 again.
- **Dev lab**: the testing lab's "age" and "inject message" now go through
  `/api/dev/lab` (404 outside development, ownership checked via RLS first),
  since the browser can no longer write those.
- **UI**: `CoinsProvider`/`useCoins()` (`lib/coins/coins-provider.tsx`,
  mounted in the `(app)` layout; optimistic `spend()` that a refetch
  already in flight can't undo). A balance pill next to the bell (desktop +
  mobile, real accounts only). The composer has a 1,000-character limit
  with a counter from 900, a "N Coins left · Get more" note at 5 or fewer,
  and at 0 is replaced by "You're out of Coins · Get more". The chat page
  rejects sends at 0 locally and handles both database errors (removes the
  bubble, restores the balance). A `/coins` page (public; balance split
  free/purchased, the four packs with disabled "Coming soon" buttons,
  history with consecutive same-day message charges grouped). A Coins tile
  and link on `/you`, plus Coins in the site menu. Strings are in the
  `coins` namespace (Sinhala is a translation pass, not native-checked).
- **Admin**: `node scripts/coins-admin.mjs balance|grant|remove <email>
  [amount] "<note>"` (service role, `admin_adjust_coins()`, logged in the
  ledger with the note).
- **Tests**: `supabase/tests/coins.integration.mjs`. Part A (bonus, RLS,
  locked-down functions, admin adjust, `record_companion_messages`) runs
  after migration A; part B (charging, the 1,000 limit, free-first,
  10-concurrent-with-5-Coins, the `messages` lockdown, refunds) runs once B
  is applied and is skipped before that. **Not run yet** (no migration
  applied).
- **After B, the older suites need Coins.** `data-layer.integration.mjs`
  sends user messages from anonymous sessions, which have no Coins, so
  those inserts will now fail. Grant via `admin_adjust_coins`, or seed with
  the admin client. Admin-created confirmed accounts (most e2e suites)
  start with 25, which should be enough; re-run them all.
- Checked: `tsc`, `eslint`, `next build` clean (`/coins` prerendered);
  `/coins` signed out at 1440 and 390 px, no errors, no sideways scroll.
  Signed-in UI not yet checked in a browser (needs migration A).

**Verified after both migrations (2026-12-23):**
- `coins.integration.mjs` **53/53**, against the live database (charging,
  the 1,000 limit, free-first, 10 concurrent sends with 5 Coins, the
  `messages` lockdown, refunds).
- `data-layer` 26/26 and `claim-mechanism` 25/25. Both now seed messages
  through the admin client, since browsers can no longer save companion
  messages and guests have no Coins. `data-layer`'s old
  `delete_all_my_data()` check (that function was removed in §40) became an
  ownership-boundary check on the browser's own companion delete.
- `auth-cutover` 31/31, `google-oauth` 28/28, `chat-api` 21/22 (the known
  placeholder).
- Not re-run: `rate-limit.e2e.mjs` (heavy; creates many accounts) and
  `account-deletion.e2e.mjs`. The Coins tables cascade on account deletion;
  the Coins suite's cleanup confirms 0 batches left behind.
- A Vercel **Preview** deployment of the `prod` branch showed "This page
  couldn't load" while production with the same code worked. Most likely the
  environment variables aren't enabled for Preview. Not confirmed.

**Rolling back after change 2** needs change 2 undone first, since the old
code saves companion messages from the browser:
```sql
drop trigger spend_coin_on_user_message on public.messages;
drop policy messages_insert_own on public.messages;
create policy messages_insert_own on public.messages for insert with check (
  exists (select 1 from public.conversations conv
          where conv.id = conversation_id and conv.user_id = (select auth.uid())));
grant update on public.messages to authenticated;
```

### Step 3 (2026-12-23): buying Coins through Dialog Pay Business. BUILT, NOT TESTED, NOT LIVE
Agreed with the user: **cards are saved automatically** (no opt-in box).
Dialog's own payment page asks for the cardholder's name and billing
details. The user confirmed card-on-file (tokenisation) should be enabled on
their sandbox account.

**Dialog's API** (Genie Business Connect, read from
https://geniebusiness.stoplight.io/docs/genie-business-connect, 2026-12-23):
- Sandbox `https://api.uat.geniebiz.lk`, live `https://api.geniebiz.lk`. The
  raw API key goes in the `Authorization` header. Amounts are in **cents**.
- `POST /public/v2/transactions` returns `{id, url, state}`, where `url` is
  the hosted payment page.
- `GET /public/transactions/{id}` re-reads a transaction. Dialog says this
  check is mandatory before acting on a payment.
- Webhook signature: `X-Signature` = sha256 hex of `X-Signature-Nonce` +
  `X-Signature-Timestamp` + API key.
- Card on file: `tokenizationDetails {tokenize:true, paymentType:"UNSCHEDULED",
  recurringFrequency:"UNSCHEDULED"}` on the first payment. Later payments
  use a transaction with `tokenize:false` + `POST /public-customers/charge`.
  Saved cards are listed by `GET /public-customers/{id}/tokens` and deleted by
  `DELETE /public-customers/{id}/tokens/{tokenId}`. The merchant-initiated
  mode (needs Dialog to enable) isn't used: the user is always present.

**How it works:**
- `POST /api/coins/checkout {packId, locale, useSavedCard?, browser?}`. The
  price and Coins come from `lib/coins/packs.ts`, never from the browser. It
  creates a `payment_orders` row and a Dialog customer on the first purchase
  (`payment_customers`; Dialog needs a name, so the email's local part
  stands in). Then it creates the transaction (`localId` = order id, 30-min
  expiry, return URL `/coins?order=…`, webhook only when the site is https)
  and returns Dialog's page URL. With a saved card it charges the default
  token instead, and returns the status, or a `url` if Dialog needs a bank
  check.
- `syncOrder()` (`lib/payments/orders.ts`) always re-reads the transaction
  from Dialog and checks the transaction id and `localId`. On `CONFIRMED` it
  calls `fulfil_payment_order()`, which re-checks amount (cents) and currency,
  locks the order row, and adds a **purchased** batch (`coins`) plus a
  **free** `purchase_bonus` batch, at most once per order (status check +
  unique indexes). The webhook (`/api/payments/genie/webhook`) and the return
  page (`GET /api/coins/orders/[id]`, polled by `OrderStatusBanner` for up to
  2 min) both call it, so Coins arrive even without the webhook. That's also
  how it works on localhost, which Dialog can't reach.
- A webhook with a bad signature gets a 401. Unsigned ones are still
  re-checked with the API (the body is never trusted).
- Kill switch: buying only works where `PAYMENTS_ENABLED=true` (plus
  `GENIE_API_KEY`, `GENIE_API_BASE_URL`). Otherwise `/coins` keeps
  "Coming soon".
- **Manual refunds**: refund the money in Dialog's portal, then
  `node scripts/coins-admin.mjs refund-order <orderId> "<note>"`. That takes
  back what's left of the pack's Coins and marks the order refunded. It
  refuses if any of the pack's purchased Coins were spent (Refund Policy)
  unless `--force`. `orders <email>` lists a user's orders.
- Rate limits: 10 checkouts / 10 min and 60 status checks / min per user.
- Migration `20261223100200_payments.sql`: **not applied yet**. It's
  additive, so it's safe before deploy.
- Tests: `supabase/tests/payments.integration.mjs` covers the database side
  (RLS, amount/currency/txn checks, add-once under 6 concurrent confirmations,
  refunds, deletion cascade). **Not run yet.** The real Dialog round trip
  still needs the sandbox: a hosted payment, the card being saved, a
  saved-card charge (the 3-D Secure behaviour is unknown until tried), a
  failed and a cancelled payment, and the webhook on a deployed site.

**Paying with a saved card is switched off (2026-12-23).** In the sandbox,
the first purchase saved the card, but charging it later never completed.
Dialog marked the charge `threeDSecureRequired: true` (a bank check),
returned no link for that check (`threeDSecure: null`), and cancelled it
after 30 minutes (transaction `6b2b89dead4e9f137dffc089`). The only link it
returned was the normal payment page, which asks for the card again.
`savedCardChargingEnabled()` (`lib/payments/orders.ts`) returns false:
`/coins` never shows a saved card, and checkout ignores `useSavedCard`.
Every purchase goes through Dialog's page and still saves the card (so a
customer may end up with duplicate saved cards). Asked Dialog how the bank
check should be shown for saved-card charges, and whether a threshold
setting can skip it. Turn the function back on once that's answered.
`node scripts/coins-admin.mjs dialog <orderId>` prints Dialog's full record
of an order.

**Sandbox and live side by side (2026-12-23).** Dev (sandbox key) and
production (live key) share one database, and Dialog customer/transaction
ids only exist in the gateway that made them. Migration
`20261223100300_payments_environment.sql` tags `payment_customers` and
`payment_orders` with `environment` ('sandbox' | 'live', from
`genieEnvironment()`, which reads `GENIE_API_BASE_URL`); customers are keyed
per user per environment, and `syncOrder()` leaves the other environment's
orders alone. Keep `.env.local` on the sandbox. Also: the Coins page no longer
names Dialog or explains per-message costs. Opening Dialog's page straight
on the card form (`provider: "card_payments"` +
`paymentPortalExperience.skipProviderSelection`) was tried and taken out:
Dialog answered 400 "Provided data is invalid" (PP-G-400).

**TO DO LATER: payment methods management** (user request, 2026-12-23).
Cards are saved automatically with no opt-in, so users need a "Payment
methods" section in Settings: list saved cards (brand, last four, expiry),
remove one (`DELETE /public-customers/{id}/tokens/{tokenId}`), maybe choose
the default. Until then the UI says to email support@cheriai.co to remove a
card. Removing has to be done by hand in Dialog's merchant dashboard.

**Also open before taking real money:**
- Terms/Privacy should say cards are saved automatically by Dialog Pay
  Business for future purchases. Card networks' stored-credential rules
  expect the cardholder to be told, and the Coins page already says so.
- Vercel Hobby is for non-commercial use, so Pro is most likely needed.
- Switch to live: `GENIE_API_BASE_URL=https://api.geniebiz.lk`, the live API
  key, and `PAYMENTS_ENABLED=true` on Vercel, then one real live purchase
  (Step 4).

