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
  "name": "April Perera",
  "personality": "sweetheart",
  "tag": "Sweet & steady",
  "greeting": "Tough on the outside. I'm April — I'll text you first, every time.",
  "description": "A nursing student in Kandy who texts good morning without fail and remembers every small thing you tell her.",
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
| `name` | Display name. |
| `personality` | Must be one of the 6 real `PersonalityId`s (`sweetheart`, `companion`, `flirt`, `slow-burn`, `tsundere`, `brat`) — this is what actually drives the AI's behavior. A typo here gets the entry skipped (logged to the console) rather than crashing the page. A Featured Companion **references** a Personality; it never duplicates or replaces its prompt — see `content/personas/` for that. |
| `tag` | Short vibe/badge text shown on the card and hero slide (e.g. "Sweet & steady"). |
| `greeting` | Marketing teaser line shown on the card body. **Not** what the character actually says first in chat — that's generated live from the persona prompt the first time a conversation is opened (`lib/chat/service.ts`'s `sendOpeningMessage`), so it stays in the character's real voice instead of a hardcoded line going stale. |
| `description` | Short in-character backstory. Seeded as the backstory of the user's own instance of this character once they meet her. |
| `avatar` | Portrait image. Used on the Explore roster card, and copied onto the user's own companion when they meet her (shows up in the chat header, chat list, message bubbles, etc.). Should be a portrait/square crop. |
| `heroImage` | Wide/landscape image for the hero banner background, or `null` for no photo (a clean gradient-only slide). **Completely separate from `avatar` and never falls back to it** — a portrait crop stretched across the wide hero banner looks distorted, so a missing `heroImage` shows the plain gradient treatment instead, not the card photo. |
| `likes` / `messages` | Flavor stats shown on the card. Not real analytics — see `PROGRESS.md` §7. |

### Presentation config (grouped, not flat)

`explore` and `hero` each describe one surface this character can appear on,
independently:

| Field | Meaning |
|---|---|
| `explore.enabled` | Whether this character appears in the Explore roster grid. |
| `explore.order` | Sort position within the grid (lower first). Irrelevant when `explore.enabled` is `false`. |
| `hero.enabled` | Whether this character is in the hero banner's auto-advancing rotation. |
| `hero.order` | Sort position within the hero rotation (lower first). Irrelevant when `hero.enabled` is `false`. |
| `hero.cta` | Optional. Per-character hero button copy (e.g. `"Text Her"`, `"Say Hi"`, `"Make Her Yours"`) — lets each slide's CTA read like it's actually about her instead of a repeated generic label. Omit to fall back to the shared `explore.heroCta` translation string. |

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
(root-relative, starting with `/`). Set `explore`/`hero` to whichever
surfaces you want her on. That's the whole change — no other file needs to
be touched.

```json
{
  "id": "new-character-slug",
  "name": "Her Name",
  "personality": "companion",
  "tag": "Her vibe",
  "greeting": "Her card teaser line.",
  "description": "Her short backstory, fed to the AI as context.",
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
in production), the right fix is a small CMS-backed table once Supabase
lands — see "Swapping this for Supabase later" below — not forcing the
personas' disk-read trick onto a page it doesn't structurally fit.

## Swapping this for Supabase later

`lib/featured-companions.ts` is deliberately the *only* file that knows this
content currently comes from a JSON import. Every component (`page.tsx`,
`FeaturedCompanionCard`, the `/companions/[id]` resolver,
`companionsDb.getOrCreateFromFeatured`) only ever consumes the plain
`FeaturedCompanion` type and the already-filtered, already-ordered
`FEATURED_COMPANIONS`/`HERO_SLIDES` lists (or `getFeaturedCompanion(id)`) —
none of them know about `explore`/`hero`/placement config, or that it's a
JSON file at all. When a real backend exists, replacing the body of that
one file (e.g. a Supabase query with its own `explore_enabled`/`hero_order`
columns, mapped to the same `FeaturedCompanion` shape) should be enough —
no component should need to change. This is the same reason `lib/db/*.ts`
already looks the way it does; see `PROGRESS.md`'s data-layer notes.
