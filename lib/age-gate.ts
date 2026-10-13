/**
 * The site-wide "are you 18+?" gate shown on a visitor's first visit.
 *
 * Remembered per browser in localStorage. It's under the `cheri:` prefix on
 * purpose, so deleting an account (lib/account/clear-local.ts) also asks
 * again. This is a visitor gate only; signup still records its own 18+
 * confirmation on the account (`age_confirmed_at`).
 */
export const AGE_GATE_KEY = "cheri:age-confirmed";
export const AGE_GATE_ATTR = "data-age-ok";

/**
 * Runs in <head> before first paint: marks <html> as confirmed so CSS hides
 * the gate (globals.css) with no flash for returning visitors.
 */
export const AGE_GATE_BOOT_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(
  AGE_GATE_KEY
)})==="1")document.documentElement.setAttribute(${JSON.stringify(AGE_GATE_ATTR)},"")}catch(e){}`;

export function confirmAge() {
  try {
    window.localStorage.setItem(AGE_GATE_KEY, "1");
  } catch {
    // Storage blocked (private mode etc.): still let them in for this page view.
  }
  document.documentElement.setAttribute(AGE_GATE_ATTR, "");
}

/** Where "I'm under 18" sends the visitor. */
export const UNDERAGE_EXIT_URL = "https://www.google.com";
