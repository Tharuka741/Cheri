import { defineRouting } from "next-intl/routing";
import { locales, defaultLocale, localeCookieName } from "./config";

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
  localeCookie: { name: localeCookieName, maxAge: 60 * 60 * 24 * 365, sameSite: "lax" },
});
