Each file here is the system-prompt text for one companion personality — plain
prose, no code, no JSON escaping. Edit a file and save; the next message sent
in the app uses the new wording immediately (these are read fresh from disk
on every request, not bundled at build time), no restart or code change needed.

- `_base.md` — shared rules prepended to every personality (PG-13 content
  rules, tone, safety exceptions, 18+ age rule, bilingual language mirroring). Edit this to change something for
  *all* personalities at once.
- `sweetheart.md`, `companion.md`, `flirt.md`, `slow-burn.md`, `tsundere.md`,
  `brat.md` — one file per personality. The filename must match the
  personality's id (see `lib/personalities.ts`) — don't rename these or add
  new ones without also adding that id to `PersonalityId` in
  `types/database.ts` and to the UI list in `lib/personalities.ts` (name,
  tagline, icon, gradient), since those still drive the wizard/Discover cards.
- `_language-en.md` / `_language-si.md` — language-specific guidance (how
  formal/casual to be, script conventions, code-switching). Whichever one
  applies is picked by the user's app language setting (`profiles.
  preferred_language`, the same EN/සිංහල toggle used for the UI) — not by
  trying to detect the language of each message. Reliably telling English
  apart from romanized Sinhala ("kohomada") from text alone isn't practical,
  so the explicit account setting is the source of truth instead. `_base.md`
  still tells the model it's fine to follow the user if they clearly write
  in the other language anyway, so this doesn't force a mismatched reply
  when someone occasionally mixes languages.

Model and generation parameters (which model, temperature, max reply length)
are separate — see `.env.local` (`OPENROUTER_MODEL`, `OPENROUTER_TEMPERATURE`,
`OPENROUTER_MAX_TOKENS`), documented in `.env.example`.
