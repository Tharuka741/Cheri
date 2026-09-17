import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PersonalityId } from "@/types/database";
import type { AppLocale } from "@/lib/i18n/config";

// Server-only. Prompt text lives as plain files in content/personas/ (see
// the README there) instead of in this module, specifically so it can be
// rewritten by hand — no code change, no restart — for fast persona/prompt
// iteration. Read fresh from disk on every call rather than cached, so an
// edit takes effect on the very next message sent.
const PERSONAS_DIR = join(process.cwd(), "content", "personas");

function readPersonaFile(filename: string): string {
  try {
    return readFileSync(join(PERSONAS_DIR, filename), "utf8").trim();
  } catch {
    throw new Error(
      `Missing persona file: content/personas/${filename} — see content/personas/README.md.`
    );
  }
}

/**
 * @param locale The user's app language setting (profiles.preferred_language,
 * the same EN/සිංහල toggle used for the UI) — not detected from the message
 * itself. Reliably telling English apart from romanized Sinhala ("kohomada")
 * from text alone isn't practical, so the explicit account setting is the
 * source of truth instead.
 */
export function buildSystemPrompt(
  personality: PersonalityId,
  name: string,
  backstory: string,
  locale: AppLocale
): string {
  const base = readPersonaFile("_base.md");
  const persona = readPersonaFile(`${personality}.md`);
  const language = readPersonaFile(locale === "si" ? "_language-si.md" : "_language-en.md");
  const backstoryLine = backstory.trim()
    ? `\n\nBackstory the user gave you for this character: ${backstory.trim()}`
    : "";
  return `${base}\n\nLanguage for this reply: ${language}\n\nYour character's personality: ${persona}\n\nYour name is ${name}.${backstoryLine}`;
}
