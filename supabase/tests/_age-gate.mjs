// Every test browser starts as a visitor who already passed the site-wide
// 18+ gate (components/age-gate.tsx), so the gate doesn't cover the pages
// under test. Call once right after chromium.launch().
export function skipAgeGate(browser) {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const ctx = await newContext(...args);
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("cheri:age-confirmed", "1");
      } catch {}
    });
    return ctx;
  };
  return browser;
}
