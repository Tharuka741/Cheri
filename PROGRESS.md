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
  marketing landing page anymore. `(marketing)/privacy` and `/terms` are
  unchanged and still use `MarketingHeader`/`MarketingFooter` (those still
  need the `landing.nav` translation namespace — don't delete it).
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
  straight to `/you`, not a dropdown) when signed in — **without this,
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
addition to an open chat conversation.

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
