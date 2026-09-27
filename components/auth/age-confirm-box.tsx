"use client";

import { cn } from "@/lib/utils";

interface AgeConfirmBoxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Red border — set when the user tried to continue without ticking it. */
  highlighted?: boolean;
  /** Locale-prefixed paths, e.g. "/si/terms". */
  termsHref: string;
  privacyHref: string;
  text: { ageConfirm: string; terms: string; and: string; privacy: string };
  className?: string;
}

/**
 * The 18+ / accept-the-policies checkbox, shared by /signup and the Google
 * "One last step" page (/auth/finish).
 *
 * A real checkbox inside a <label>, so the policy links can live in the
 * sentence: clicking a link inside a label opens the link without toggling
 * the box (links inside a <button>, the old markup, are invalid HTML and
 * the click also toggled it). Links open in a new tab so sign-up isn't
 * interrupted.
 */
export function AgeConfirmBox({
  checked,
  onChange,
  highlighted = false,
  termsHref,
  privacyHref,
  text,
  className,
}: AgeConfirmBoxProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3.5 rounded-menu border bg-cherry/7 p-4.5 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cherry/60",
        highlighted ? "border-danger-menu" : "border-cherry/32",
        className
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-check font-bold text-white",
          checked ? "gradient-primary" : "border-2 border-white/20"
        )}
      >
        {checked && "✓"}
      </span>
      <span className="text-[15px] leading-relaxed text-[#F0DDE9]">
        {text.ageConfirm}{" "}
        <a
          href={termsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#FF7FBB] underline decoration-[#FF7FBB]/40 underline-offset-2 hover:decoration-[#FF7FBB]"
        >
          {text.terms}
        </a>{" "}
        {text.and}{" "}
        <a
          href={privacyHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#FF7FBB] underline decoration-[#FF7FBB]/40 underline-offset-2 hover:decoration-[#FF7FBB]"
        >
          {text.privacy}
        </a>
        .
      </span>
    </label>
  );
}
