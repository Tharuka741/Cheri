import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

const nextConfig: NextConfig = {
  // /api/chat reads content/personas/*.md via a dynamically-built path
  // (`${personality}.md`), which Next's build-time file tracer can't
  // resolve through static analysis — without this, a serverless deploy
  // (e.g. Vercel) could ship the function without those files even though
  // everything works fine locally.
  //
  // The policy pages read content/legal/*.md the same way. They're
  // prerendered at build time, so this only matters if one is ever
  // rendered on demand — included so that can't silently 500.
  outputFileTracingIncludes: {
    "/api/chat": ["./content/personas/**/*"],
    "/[locale]/terms": ["./content/legal/**/*"],
    "/[locale]/privacy": ["./content/legal/**/*"],
    "/[locale]/refund-policy": ["./content/legal/**/*"],
    "/[locale]/safety-guidelines": ["./content/legal/**/*"],
  },
};

export default withNextIntl(nextConfig);
