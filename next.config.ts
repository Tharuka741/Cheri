import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

const nextConfig: NextConfig = {
  // /api/chat reads content/personas/*.md via a dynamically-built path
  // (`${personality}.md`), which Next's build-time file tracer can't
  // resolve through static analysis — without this, a serverless deploy
  // (e.g. Vercel) could ship the function without those files even though
  // everything works fine locally.
  outputFileTracingIncludes: {
    "/api/chat": ["./content/personas/**/*"],
  },
};

export default withNextIntl(nextConfig);
