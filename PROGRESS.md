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
**Backend: still the localStorage mock** — no Supabase yet. That's the next
major phase (see "What's not done yet" below).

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

- **Real backend**: Supabase (Postgres + Auth + RLS + Realtime) replacing
  the localStorage mock. The data layer was deliberately built with
  Supabase-shaped function signatures in `lib/db/*` specifically so this
  should be an internal-only rewrite of those repo files, not a page-level
  rewrite. Auth similarly (`lib/auth/session.ts` → real `@supabase/ssr`).
- **Streaming AI replies** — currently non-streaming by explicit choice
  (matches the existing typing-indicator UX); streaming was scoped as a
  possible fast-follow, not started.
- Voice, AI image generation, payments/subscriptions, push notifications,
  PWA install — all explicitly out of scope per `INSTRUCTIONS.md`.
- Loading/error skeleton states from the original design spec aren't wired
  up — there's no real network latency to justify them yet with
  localStorage-only data; relevant once Supabase lands.
- Personality flavor text (taglines/quotes) is still English-only in the UI
  (see i18n section above).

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
