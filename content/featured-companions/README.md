# Featured Companions content

`companions.json` is the single source of truth for every predefined character
shown on the public Explore page (`/`) — both the hero banner carousel and the
roster grid below it. Edit this file directly to add, remove, reorder, or
re-skin a character, change what shows in the Explore grid vs. the hero
rotation, and in what order. **No code change is needed for any of that** —
`lib/featured-companions.ts` is a thin loader that turns this file into the
`FEATURED_COMPANIONS` (Explore grid) and `HERO_SLIDES` (hero rotation) lists
components already use, fully filtered and ordered by the time a component
sees them.

This mirrors `content/personas/` in spirit (plain content files, not buried in
component code) but **not** in mechanism — see "A note on dynamism and
performance" below before assuming an edit here behaves like a persona edit.

## Shape of one entry

```json
{
  "id": "april-perera",
  "name": { "en": "April Perera", "si": "අප්‍රිල් පෙරේරා" },
  "personality": "sweetheart",
  "tag": { "en": "Sweet & steady", "si": "මිහිරි සහ ස්ථාවර" },
  "greeting": {
    "en": "Tough on the outside. I'm April — I'll text you first, every time.",
    "si": "එළියෙන් ශක්තිමත් වගේ පේනවා. මම අප්‍රිල් — හැමවෙලේම මුලින්ම ඔයාට පණිවිඩයක් යවන්නේ මමයි."
  },
  "description": {
    "en": "A nursing student in Kandy who texts good morning without fail and remembers every small thing you tell her.",
    "si": "මහනුවර හෙදි සිසුවියක් — හැමදාම උදේට 'සුබ උදෑසනක්' කියලා පණිවිඩයක් යවනවා, ඔයා කියන කුඩාම දේවල් වුනත් මතක තියාගන්නවා."
  },
  "avatar": "/avatars/avatar-1.jpg",
  "heroImage": null,
  "likes": 6700,
  "messages": 7100000,
  "explore": { "enabled": true, "order": 1 },
  "hero": { "enabled": false, "order": 0 }
}
```

### Character identity fields (top-level)

| Field | Meaning |
|---|---|
| `id` | Stable slug. Used in the `/companions/[id]` URL and to remember which of a user's own companions came from this character — never reuse an `id` for a different character once it's shipped. |
| `name` | Display name — **localized** (see below). |
| `personality` | Must be one of the 6 real `PersonalityId`s (`sweetheart`, `companion`, `flirt`, `slow-burn`, `tsundere`, `brat`) — this is what actually drives the AI's behavior. A typo here gets the entry skipped (logged to the console) rather than crashing the page. A Featured Companion **references** a Personality; it never duplicates or replaces its prompt — see `content/personas/` for that. Not localized — it's an id, not display text. |
| `tag` | Short vibe/badge text shown on the card and hero slide (e.g. "Sweet & steady") — **localized**. |
| `greeting` | Marketing teaser line shown on the card body — **localized**. **Not** what the character actually says first in chat — that's generated live from the persona prompt the first time a conversation is opened (`lib/chat/service.ts`'s `sendOpeningMessage`), so it stays in the character's real voice instead of a hardcoded line going stale. |
| `description` | Short in-character backstory — **localized**. Seeded as the backstory of the user's own instance of this character once they meet her, in whichever language was active at that moment (see "Localized text fields" below). |
| `avatar` | Portrait image. Used on the Explore roster card, and copied onto the user's own companion when they meet her (shows up in the chat header, chat list, message bubbles, etc.). Should be a portrait/square crop. Not localized — it's a file path. |
| `heroImage` | Wide/landscape image for the hero banner background, or `null` for no photo (a clean gradient-only slide). **Completely separate from `avatar` and never falls back to it** — a portrait crop stretched across the wide hero banner looks distorted, so a missing `heroImage` shows the plain gradient treatment instead, not the card photo. Not localized. |
| `likes` / `messages` | Flavor stats shown on the card. Not real analytics — see `PROGRESS.md` §7. Not localized — plain numbers. |

### Localized text fields

`name`, `tag`, `greeting`, `description`, and `hero.cta` are each an object
keyed by `Locale` (`en`/`si` — the same two the app supports everywhere
else, see `messages/en.json`/`si.json`), not a plain string:

```json
"tag": { "en": "Sweet & steady", "si": "මිහිරි සහ ස්ථාවර" }
```

`lib/featured-companions.ts` resolves this down to a plain string for
whichever locale is currently active before any component ever sees it —
components always receive a plain `FeaturedCompanion` with plain string
fields, never the localized object. **Both `en` and `si` are required on
every entry** — there's no silent per-field fallback the way `hero.cta`
itself (the whole field) falls back when omitted; an entry missing one
language's text for a required field will show `undefined` for that
locale, not the other language's text. When adding a new character, write
both languages before shipping it, the same standard as everything else
translated in this app (`messages/en.json`/`si.json` are also always kept
in lockstep, per `AGENTS.md`/`PROGRESS.md`).

This does **not** apply to `content/personas/*.md` (the AI's actual system
prompt/voice) — that's a completely separate mechanism (disk-read at
request time, not this JSON) and out of scope here; see `PROGRESS.md` §17
for why that content is handled differently and is off-limits to edit
directly. It also doesn't extend to `lib/personalities.ts`'s 6 core
Personality taglines/quotes, which are still deliberately English-only —
see that file and `PROGRESS.md` for why that one was left for a native
speaker's pass rather than machine-translated.

### Presentation config (grouped, not flat)

`explore` and `hero` each describe one surface this character can appear on,
independently:

| Field | Meaning |
|---|---|
| `explore.enabled` | Whether this character appears in the Explore roster grid. |
| `explore.order` | Sort position within the grid (lower first). Irrelevant when `explore.enabled` is `false`. |
| `hero.enabled` | Whether this character is in the hero banner's auto-advancing rotation. |
| `hero.order` | Sort position within the hero rotation (lower first). Irrelevant when `hero.enabled` is `false`. |
| `hero.cta` | Optional, and **localized** when present (e.g. `{ "en": "Text Her", "si": "..." }`) — per-character hero button copy that lets each slide's CTA read like it's actually about her instead of a repeated generic label. Omit the whole field to fall back to the shared `explore.heroCta` translation string (in whichever language is active). |

A character can be in the hero only (`explore.enabled: false`, like Rashi
today), the grid only, both, or neither — set both `enabled` flags to `false`
to temporarily retire a character without deleting its data. A user who
already met that character keeps their existing conversation regardless;
only new discovery is affected.

These two are grouped under their own objects (rather than flat
`showInGrid`/`showInHero`/`heroOrder` fields) specifically so this can grow
per-surface later — e.g. a `explore.tag` override or a third surface — without
piling up more same-prefixed top-level fields. Don't add more nesting than
that without a real reason; two flat fields per surface is deliberately as
simple as this gets for now.

## Adding a brand new character

Append a new object to the array with a unique `id`. Drop its `avatar` and
(if you have one) `heroImage` file under `public/` and reference the path
(root-relative, starting with `/`). Write **both** `en` and `si` for every
localized field (see "Localized text fields" above). Set `explore`/`hero`
to whichever surfaces you want her on. That's the whole change — no other
file needs to be touched.

```json
{
  "id": "new-character-slug",
  "name": { "en": "Her Name", "si": "..." },
  "personality": "companion",
  "tag": { "en": "Her vibe", "si": "..." },
  "greeting": { "en": "Her card teaser line.", "si": "..." },
  "description": { "en": "Her short backstory, fed to the AI as context.", "si": "..." },
  "avatar": "/companions/new-character-avatar.jpg",
  "heroImage": "/companions/new-character-hero.jpg",
  "likes": 0,
  "messages": 0,
  "explore": { "enabled": true, "order": 7 },
  "hero": { "enabled": false, "order": 0 }
}
```

## Swapping the hero lineup

Purely a matter of `hero.enabled`/`hero.order` on the entries involved —
e.g. to replace Sydney Fernando with Abby Silva in the rotation, flip
Sydney's `hero.enabled` to `false` and Abby's to `true` with whatever
`hero.order` you want her at. Nothing else changes.

## Images

### `heroImage` — recommended spec

The hero banner container is a fixed **264px tall on mobile, 250px tall on
sm+ screens**, but its **width is fluid** (it stretches to the viewport, so
anywhere from ~360px on a phone to 1800px+ on a wide monitor) and always
renders with `object-cover`, which crops to fill rather than letterboxing.
There's no single aspect ratio that's "correct" across that whole width
range — design for a comfortable middle instead of a specific breakpoint:

- **Aspect ratio: ~2.8:1** (e.g. **1920×680px**, or any multiple of that
  ratio at high enough resolution not to look soft when upscaled slightly
  on very wide monitors).
- **Compose the subject center-to-right, vertically centered.** On desktop
  the left ~35–40% of the banner is covered by a dark scrim + the name/CTA
  text; on mobile the crop shows a narrower, more square-ish vertical slice
  of the same image (mobile container aspect is closer to 1.5:1), so keep
  the subject away from the very top/bottom edges too.
- Don't compose important detail (a face, a logo, anything load-bearing)
  right at the far left or right edges — that's what gets cropped first as
  the container gets wider than the image on large monitors.

None of this needs to be exact — `object-cover` degrades gracefully either
way — but a photo shot/generated to roughly this spec will crop predictably
instead of surprising you on one specific screen size.

### Current state

Every `heroImage` is `null` right now, so every hero slide renders the plain
gradient background rather than a stretched, awkwardly-cropped version of
the portrait `avatar`. Add real photography per character to the spec above
and point `heroImage` at it — a portrait image does not automatically get
reused there.

## A note on dynamism and performance

`content/personas/*.md` is read fresh from disk on **every** chat request,
specifically so editing a persona's prompt wording takes effect on the very
next message with no redeploy — that works because it's read server-side,
inside an already-dynamic API route (`/api/chat`) that's already doing a
multi-second network call to the model, so a sub-millisecond file read is
free there.

This file is **not** read that way, on purpose, and stays that way going
forward. `lib/featured-companions.ts` imports it as a normal JSON module,
bundled into the app at build time — identical in cost to importing any
other `.ts` data file (`lib/personalities.ts`, etc.), i.e. **zero runtime
cost**. The Explore page is the public home page, and a lot of real work
went into making it statically prerendered and cacheable (see `PROGRESS.md`
§4); it's also a client component, so `fs.readFileSync` isn't even
available there. Making this content fetch dynamically at runtime — either
by making Explore server-rendered per request, or by having the client
fetch it from an API route on load — would reintroduce exactly the
`no-store` cost §4 spent a full investigation eliminating (or a client-side
loading flash), on the single most-hit route in the app. **That trade isn't
being made for this**, regardless of how this loader evolves.

The cost of keeping it build-time is on the *editing workflow*, not
performance: a content change needs `git push` → rebuild → redeploy
(about a minute on Vercel) to go live, the same as every other structured
content file in this app (personalities, avatar options, translations)
except persona prompt text specifically, which was special-cased for a
stated reason. If a genuinely no-deploy editing workflow becomes a real
requirement later (e.g. a non-developer needs to publish changes directly
in production), the right fix is a small CMS-backed table — see "Swapping
this for Supabase" below — not forcing the personas' disk-read trick onto
a page it doesn't structurally fit. Note this is still true even though
Supabase itself is now live for the rest of the app (see `PROGRESS.md`
§24) — this file was a deliberate, explicit exception to that migration,
not something left behind because Supabase hadn't arrived yet.

## Swapping this for Supabase

`lib/featured-companions.ts` is deliberately the *only* file that knows this
content currently comes from a JSON import. Every component (`page.tsx`,
`FeaturedCompanionCard`, the `/companions/[id]` resolver,
`companionsDb.getOrCreateFromFeatured`) only ever consumes the plain
`FeaturedCompanion` type and the already-filtered, already-ordered
`FEATURED_COMPANIONS`/`HERO_SLIDES` lists (or `getFeaturedCompanion(id)`) —
none of them know about `explore`/`hero`/placement config, or that it's a
JSON file at all. If this content ever needs to move into Supabase too
(everything else already has, per `PROGRESS.md` §24), replacing the body of
that one file (e.g. a Supabase query with its own `explore_enabled`/`hero_order`
columns, mapped to the same `FeaturedCompanion` shape) should be enough —
no component should need to change. This is the same reason `lib/db/*.ts`
already looks the way it does; see `PROGRESS.md`'s data-layer notes.
