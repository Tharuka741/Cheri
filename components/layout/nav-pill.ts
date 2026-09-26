import { cn } from "@/lib/utils";

/**
 * The headers have no background of their own — they sit over the page.
 * Once the page scrolls, each header control gets a dark pill so it stays
 * readable over whatever content passes underneath.
 */
const RAISED =
  "border-white/10 bg-[rgba(16,10,20,0.88)] shadow-[0_8px_28px_rgba(0,0,0,0.5)] backdrop-blur-xl";

const TRANSITION = "transition-[background-color,border-color,box-shadow] duration-300";

/** For groups with no resting background (logo cluster, nav links, Log in). */
export function navPill(raised: boolean) {
  return cn("border", TRANSITION, raised ? RAISED : "border-transparent bg-transparent shadow-none");
}

/** For controls that already have their own resting look (toggle, bell, avatar). */
export function raisedPill(raised: boolean) {
  return cn(TRANSITION, raised && cn("border", RAISED));
}
