# Chèri — Website Build Brief (Claude Code Agent Instructions)

## 0. Note on This Conversion

This brief replaces the previous mobile app (React Native + Expo) plan. Chèri is now being built as a **responsive web application**, not a native app. Everywhere the original brief referenced native concepts (bottom tab bars, Expo Router, app-store distribution), this document gives the web equivalent. The product, personalities, database schema, and design direction are carried over unchanged.

**Framework assumption:** Next.js 14+ (App Router) + TypeScript + Tailwind CSS + Supabase. This is the natural web equivalent of the original React Native + Expo + NativeWind + Supabase stack, pairs well with Claude Code, and supports server components, SEO, and a future PWA upgrade path. If a different framework (Remix, plain Vite + React, etc.) is preferred, swap it in — the rest of this brief is framework-agnostic.

---

## 1. Product Overview

Chèri is an 18+ AI companionship **website** for Sri Lanka.

Users create their own AI companion characters and text-chat with them in the browser. Each companion has a distinct personality that determines how they communicate and respond.

The experience should feel:

- Warm
- Personal
- Playful
- Premium
- Intimate
- Modern
- Sinhala/English friendly
- 18+
- Flirty where appropriate, but never explicit

The AI engine will be integrated at a later stage. For the initial build, focus on the complete frontend experience, routing, companion creation, database persistence, and chat UI.

Because this is now a website rather than a distributed app, two things need to exist that the app-store version didn't need:

- A **public marketing/landing page** for unauthenticated visitors (a website is discovered via URL/search, not an app store listing).
- **In-app 18+ age confirmation**, since there's no app-store age rating gate doing this automatically.

---

## 2. Bilingual Requirement — NON-NEGOTIABLE

Chèri must be a fully bilingual Sinhala/English website from the initial build.

### UI

Every user-facing element must support both languages, including:

- Landing page
- Onboarding
- Buttons
- Navigation
- Headers
- Companion creation
- Personality descriptions
- Chat controls
- Settings
- Error messages
- Empty states
- Confirmation dialogs
- Delete dialogs
- Toasts/notifications

Users select **English | සිංහල** during onboarding and can change it later from You → Settings. Store the preference in `localStorage`/a cookie for guests and sync it to `profiles` once signed in, so it persists across devices.

### Chat Language

The companion must support English, Sinhala, and natural Sinhala-English mixed conversation (e.g. "Ada mata hari tired, but I still have work to do.") without treating it as two separate languages.

### Architecture

- Use a central i18n library (`next-intl` or `react-i18next`) with a translation-key structure from day one. Do not hard-code English strings anywhere in components.
- Store translations in structured JSON (`en.json`, `si.json`) so Sinhala can be extended without touching component code.
- The selected language should also set the `<html lang="">` attribute for accessibility/SEO.

### Typography

Chosen fonts must render Sinhala Unicode cleanly, not just English. Do not pick a font that looks good in English but breaks or falls back poorly for Sinhala glyphs. Load Sinhala-supporting web fonts via `next/font` (self-hosted, not a CDN `<link>`) to avoid FOUT/layout shift.

---

## 3. Technology Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14+ (App Router), TypeScript |
| Styling | Tailwind CSS |
| Backend / DB | Supabase (Auth, Postgres, Realtime, Storage) |
| Hosting | Vercel (or equivalent) |
| State | React Context / Zustand for client state; server components + Supabase for data fetching |
| i18n | `next-intl` or `react-i18next` |
| AI | Not implemented yet — build a `sendMessage()` service interface so an LLM backend can be plugged in later |

**Do not** carry over Expo/React Native/NativeWind packages — this is a pure web codebase.

---

## 4. Site Structure

### 4.1 Public (unauthenticated) routes

```
/                    Landing / marketing page
/login               Sign in
/signup              Create account (includes 18+ confirmation)
/privacy             Privacy policy
/terms               Terms of service
```

### 4.2 Authenticated app shell

Once signed in, the user lands in an app shell with three primary sections — the web equivalent of the original three bottom tabs:

```
        CHÈRI
 Chats     Discover     You
```

```
/chats                     Chat list (home for logged-in users)
/chats/[companionId]       Individual conversation
/discover                  Personality showcase
/you                       Personal dashboard
/you/settings              Language, account, privacy
/create                    Companion creation wizard (steps as sub-routes or query state)
```

### 4.3 Navigation pattern by breakpoint

- **Desktop (≥1024px):** Persistent left sidebar with Chats / Discover / You, logo at top, glassmorphism background.
- **Tablet (640–1023px):** Collapsible sidebar or top nav bar.
- **Mobile web (<640px):** Bottom tab bar mirroring the original app design (Chats / Discover / You) — this keeps the app-like feel on phones, which is how most Sri Lankan users will likely access it.

Use a single responsive layout component that swaps between sidebar and bottom-tab presentation based on viewport, rather than building two separate navigation systems.

---

## 5. Landing Page (New — Web-Only Requirement)

Since the product is now discovered via a URL rather than an app store, it needs a proper marketing entry point.

Include:

- Hero section introducing Chèri with tagline and primary CTA ("Get Started" / "Create Your Chèri")
- Short explanation of what Chèri is (AI companion, personality-driven, bilingual)
- Preview of the 6 personality types (reuse Discover content)
- Screenshots/mockups of the chat experience
- 18+ notice
- Footer with Privacy, Terms, language switch

This page should be SEO-friendly: proper `<title>`, meta description, Open Graph tags, and semantic HTML — use Next.js server components/metadata API rather than client-only rendering for this page specifically.

---

## 6. Age Verification (New — Web-Only Requirement)

Mobile app stores enforce age ratings; a website must do this itself.

- On `/signup`, require an explicit 18+ confirmation checkbox or date-of-birth check before account creation completes.
- Store the confirmation (timestamp) on the `profiles` row.
- Do not gate the entire landing page behind an interstitial age-gate modal that blocks marketing content — the confirmation belongs at the point of account creation, not before someone can even read what the product is.

---

## 7. Page — Chats

The user's main screen after login (`/chats`).

**Purpose:** show all companions created by the user, each as a chat list item with:

- Avatar
- Companion name
- Last message preview
- Last message time
- Optional unread indicator

**Features:**

- Search companions (client-side filter, or Supabase query for larger lists)
- Click to open `/chats/[companionId]`
- Delete companion (with confirmation)
- Persistent conversation data loaded from Supabase

**Empty state:**

> **Create your first Chèri**
> Someone new is waiting to meet you.
> `[Start Creating]` → `/create`

---

## 8. Page — Discover

`/discover` introduces the six personality types as a browsable grid/list.

Header: **Discover** — *Find the personality that fits you.*

| Personality | Traits |
|---|---|
| Warm & Caring ❤️ | Gentle, affectionate, emotionally supportive |
| Deep Thinker 🧠 | Thoughtful, intellectual, curious |
| Fun & Playful ✨ | Energetic, humorous, teasing |
| Cool & Chill 🌙 | Relaxed, casual, effortlessly cool |
| Mysterious 🖤 | Intriguing, reserved, unpredictable |
| Wise Mentor 🌿 | Calm, thoughtful, insightful |

Each personality card shows name, short description, visual treatment, and example traits. Cards should be clickable, deep-linking into `/create?personality=warm-caring` to pre-fill step 2 of the wizard.

Bottom CTA: `[Start Creating]`

---

## 9. Page — You

`/you` is the personal dashboard.

**Stats:**

- Companions — count
- Messages — total sent/received
- (Later) Days Active

**Companion collection:** responsive grid of all created companions (2 columns mobile, 3–4 desktop), each tile clickable into its chat.

**Quick links:**

- My Companions
- App Settings (`/you/settings`)
- Privacy
- Help

**Delete All Data:**

Clearly visible destructive action, gated behind confirmation:

> **Delete all data?**
> This will permanently delete your companions, conversations and account data. This action cannot be undone.
> `[Cancel]` `[Delete Everything]`

---

## 10. Companion Creation Wizard

`/create` — a 4-step wizard. On desktop, render as a centered modal/card over a dimmed backdrop; on mobile, render full-screen. Progress indicator at top:

```
●───○───○───○
1   2   3   4
```

### Step 1 — Name
- Title: **Give them a name**
- Subtitle: *What would you like to call your companion?*
- Input: Name (e.g. "Maya")
- `[Continue]`

### Step 2 — Personality
- Title: **Choose their personality**
- Subtitle: *This shapes how they talk, think and interact with you.*
- Six selectable personality cards (same six as Discover). Selected card gets a strong visual state (border glow, checkmark, scale).

### Step 3 — Backstory
- Title: **Give them a little story**
- Subtitle: *Tell Chèri anything you'd like them to know about this character.*
- Optional large textarea with placeholder examples.
- `[Continue]` / `[Skip]`
- This text is stored now and passed to the AI engine as context later.

### Step 4 — Avatar
- Title: **Choose their look**
- Subtitle: *Pick an avatar for your companion.*
- Six pre-generated avatar images (supplied in project assets folder — import as static assets, do not generate new images in the app).
- Grid layout, clear selected state.

### Completion screen

> **Meet Maya**
> [Avatar]
> Warm & Caring
> "I'm glad we finally met."
> `[Start Chatting]`

This writes the companion to Supabase and routes to `/chats/[newCompanionId]`.

---

## 11. Chat Page

`/chats/[companionId]` is the heart of the app.

**Header:** avatar + companion name + personality label, glassmorphism effect, sticky on scroll. Include a back button on mobile to return to `/chats`.

**Messages:** modern chat bubbles, right-aligned for the user, left-aligned with avatar for the companion, each with timestamp.

**Typing indicator:**
1. User's message appears immediately on send.
2. Companion enters a typing state: "Maya is typing…"
3. Short simulated delay.
4. Mocked response appears.

Implement this behind a clean service interface, e.g.:

```ts
sendMessage(companionId: string, content: string): Promise<Message>
```

so the mock can be swapped for a real LLM call later without touching the chat UI. Don't hard-code delay/typing logic into components — keep it in the service layer.

**Chat menu (header dropdown):**
- **Clear Conversation** → confirmation ("Clear this conversation? This deletes the messages but keeps the companion.") → deletes `messages` rows for that conversation.
- **Delete Companion** → confirmation ("Delete Maya? This deletes the companion, conversation, messages and related data.") → cascading delete.

**Real-time consideration (web-specific):** since a browser tab can be left open, consider Supabase Realtime subscriptions on the `messages` table so the chat updates live rather than only on send/poll — this also naturally supports a future "companion sends a follow-up message" feature.

---

## 12. Message Persistence

Messages must persist in Supabase. If the user sends a message, closes the browser tab, and comes back later (any device, any browser), the conversation must still be there — chats are always loaded from the database on open, never from local-only state.

---

## 13. Database Structure

Unchanged from the original plan:

```
profiles
  id, email, created_at, age_confirmed_at, preferred_language

companions
  id, user_id, name, personality, backstory, avatar, created_at, updated_at

conversations
  id, user_id, companion_id, created_at, updated_at

messages
  id, conversation_id, sender, content, created_at
  -- sender: 'user' | 'companion'
```

(Added `age_confirmed_at` and `preferred_language` to `profiles` to support the web-specific age-gate and persisted language preference.)

Use Supabase Row Level Security so users can only read/write their own companions, conversations, and messages.

---

## 14. Auth & Session Management (Web-Specific)

- Use Supabase Auth with email/password or magic link.
- Use `@supabase/ssr` (or equivalent) to manage session cookies server-side in Next.js middleware, so protected routes (`/chats`, `/discover`, `/you`, `/create`) redirect unauthenticated visitors to `/login`.
- Public routes (`/`, `/login`, `/signup`, `/privacy`, `/terms`) must render without a session.

---

## 15. AI Architecture — Future

Do not implement the real AI engine yet, but design for:

```
Browser (Next.js client)
     │
     ▼
Backend API (Next.js route handlers / Supabase Edge Functions)
     │
     ├── User Profile
     ├── Companion Personality
     ├── Backstory
     ├── Conversation History
     └── Memory
             │
             ▼
          LLM API
             │
             ▼
       Chèri Response
```

Personality and backstory already stored in Supabase should flow into this context later without schema changes.

---

## 16. Design Direction

Based on the Chèri logo (inspect supplied logo asset to derive palette). Overall theme: **dark + warm**.

The site should feel premium, warm, romantic without being overly sexual, sophisticated, modern, and slightly mysterious — avoid looking like a generic AI SaaS product.

### Visual language

- **Dark warm backgrounds** — not pure black; rich warm dark tones derived from the logo.
- **Glassmorphism** for headers, floating controls, nav (sidebar or bottom bar), chat controls, selected cards.
- **Generous corner radii** throughout.
- **Smooth animations:** page/route transitions, fade-ins, card selection states, chat message appearance, typing indicator, modal/wizard transitions. Keep them subtle, not excessive — use Framer Motion or CSS transitions consistently.

### Typography

Two complementary fonts: modern, elegant, highly readable, and — critically — with proper Sinhala Unicode support (e.g. pair a Latin display font with a Sinhala-capable body font such as Noto Sans Sinhala, or use a single font family that covers both scripts well). Load via `next/font` for performance. Apply consistently across the whole site.

---

## 17. Responsive Behavior

Since there's no separate "tablet app" or "phone app" — one site must adapt:

| Breakpoint | Layout |
|---|---|
| Mobile (<640px) | Single column, bottom tab nav, full-screen wizard/chat |
| Tablet (640–1023px) | Wider layout, collapsible side nav |
| Desktop (≥1024px) | Persistent sidebar, multi-column dashboard on You/Discover, centered modal wizard |

Test all flows (creation wizard, chat, deletion confirmations) at each breakpoint — confirmation dialogs in particular need to work as full-screen sheets on mobile and centered modals on desktop.

---

## 18. What to Build Now

- Next.js project scaffold, routing, dark warm design system
- Logo integration, font setup
- Landing page
- Auth (signup with 18+ confirmation, login, protected routes)
- Chats / Discover / You pages
- Companion creation wizard (all 4 steps + 6 avatars + 6 personalities)
- Companion, conversation, message tables + RLS
- Chat interface with typing indicator and mocked `sendMessage()`
- Message persistence across sessions
- Clear conversation / delete companion / delete all data flows
- Empty, loading, and error states
- Responsive layout across mobile/tablet/desktop
- Animations

## What NOT to Build Yet

- Real LLM integration
- Voice
- AI image generation
- Payments/subscriptions
- Advanced memory / relationship levels
- Push/web notifications
- PWA "install" support (worth flagging as a good V2 addition, but not V1)

---

## 19. Definition of Done

A visitor should be able to, entirely in a browser on desktop or mobile:

1. Land on `/`, understand what Chèri is
2. Sign up (confirming 18+) → land in `/chats`
3. Create a companion: name → personality → optional backstory → avatar
4. See the completion screen and enter the chat
5. Send messages, see a typing indicator, receive a simulated response
6. Close the tab, reopen the site, sign back in, and see the full conversation history intact
7. Create additional companions, search their companion list
8. Delete a conversation and separately delete a companion
9. View their companion collection and stats on `/you`
10. Delete all their data
11. Switch the UI language between English and Sinhala at any point, with the choice persisted

All of this should work in real browsers (Chrome/Safari, desktop and mobile) against the deployed site, not just `localhost`.

**Core principle:** build the product experience first, keep the AI layer modular so the real Chèri intelligence can be plugged in later without redesigning the site.
