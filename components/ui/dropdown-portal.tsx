"use client";

import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * Renders its children into a portal at `document.body`, positioned below an
 * anchor element via `getBoundingClientRect` — not CSS `absolute`/`relative`
 * nesting. This deliberately escapes wherever the anchor lives in the DOM.
 *
 * Why this exists: a dropdown positioned with plain `absolute` inside an
 * ancestor that has `backdrop-filter` (our `.glass-panel`, used on TopNav's
 * header) gets trapped in that ancestor's stacking context — its `z-index`
 * then only wins against siblings *within* that context, not against later,
 * unrelated content elsewhere on the page. The dropdown can still visually
 * paint on top while a page element underneath silently steals the click.
 * Portaling to `document.body` sidesteps the whole class of bug rather than
 * chasing z-index values.
 */
export function DropdownPortal({
  open,
  onClose,
  anchorRef,
  align = "end",
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  align?: "start" | "end";
  children: React.ReactNode;
}) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition({
        top: rect.bottom + 10,
        left: align === "end" ? rect.right : rect.left,
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, anchorRef, align]);

  if (!open || !position || typeof document === "undefined") return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[100]" onClick={onClose} />
      <div
        className="fixed z-[101]"
        style={{
          top: position.top,
          left: position.left,
          transform: align === "end" ? "translateX(-100%)" : undefined,
        }}
      >
        {children}
      </div>
    </>,
    document.body
  );
}
