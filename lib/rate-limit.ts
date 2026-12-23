import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Three-layer rate limiting for /api/chat, per the approved security
 * architecture (§7 of the plan: per-authenticated-user, per-anonymous-user,
 * and a coarse per-IP backstop — the IP layer is deliberately NOT the
 * primary identity mechanism, since NAT/shared-Wi-Fi means many legitimate
 * users can share one IP; it's tuned higher than the identity-based limits
 * on purpose, to catch abuse patterns like one IP spinning up many
 * anonymous sessions to bypass per-user limits, not to bound ordinary use).
 *
 * All three limits are env-configurable, with sensible defaults, so they
 * can be tuned without a code change. Windows use Upstash's own duration
 * string format directly (e.g. "60 s", "1 m") — no translation layer.
 *
 * Fail-open by design when Upstash isn't configured (UPSTASH_REDIS_REST_URL/
 * TOKEN unset): this is deliberately different from OPENROUTER_API_KEY's
 * "fail loud" precedent, because rate limiting is a cost/abuse-protection
 * layer (§0 of the plan: a separate concern from data isolation), not the
 * thing that actually prevents unauthorized cross-user access — RLS + the
 * ownership checks in lib/chat/generate.ts do that regardless of whether
 * this is configured. Failing closed here would mean the whole app can't
 * run locally without a paid third-party service, for zero security gain
 * (nothing exploitable opens up — only the abuse/cost backstop is absent).
 * A loud, repeated console warning makes this impossible to miss, and it's
 * flagged as a required production blocker until configured.
 */

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function envWindow(name: string, fallback: string): string {
  return process.env[name]?.trim() || fallback;
}

const USER_MAX = envInt("RATE_LIMIT_USER_MAX", 30);
const USER_WINDOW = envWindow("RATE_LIMIT_USER_WINDOW", "1 m");
const ANON_MAX = envInt("RATE_LIMIT_ANON_MAX", 10);
const ANON_WINDOW = envWindow("RATE_LIMIT_ANON_WINDOW", "1 m");
const IP_MAX = envInt("RATE_LIMIT_IP_MAX", 60);
const IP_WINDOW = envWindow("RATE_LIMIT_IP_WINDOW", "1 m");

let warnedNotConfigured = false;

interface Limiters {
  user: Ratelimit;
  anon: Ratelimit;
  ip: Ratelimit;
}

let limiters: Limiters | null | undefined;

function getLimiters(): Limiters | null {
  if (limiters !== undefined) return limiters;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    limiters = null;
    return null;
  }

  const redis = new Redis({ url, token });
  limiters = {
    user: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(USER_MAX, USER_WINDOW as Parameters<typeof Ratelimit.slidingWindow>[1]),
      prefix: "cheri:ratelimit:user",
    }),
    anon: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(ANON_MAX, ANON_WINDOW as Parameters<typeof Ratelimit.slidingWindow>[1]),
      prefix: "cheri:ratelimit:anon",
    }),
    ip: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(IP_MAX, IP_WINDOW as Parameters<typeof Ratelimit.slidingWindow>[1]),
      prefix: "cheri:ratelimit:ip",
    }),
  };
  return limiters;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Which layer rejected the request — metadata only, never logged with any request content. */
  layer?: "user" | "anon" | "ip";
  retryAfterSeconds?: number;
}

/** Best-effort client IP from standard proxy headers (Vercel sets x-forwarded-for). Never used as a primary identity — see module docs. */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Checks all applicable layers for this request and returns the first
 * rejection found (identity layer checked before the IP backstop, so a
 * legitimate user hitting their own limit gets that as the reported layer
 * rather than an incidental IP-layer coincidence). Call this BEFORE any
 * OpenRouter request — every caller in lib/chat/generate.ts does.
 */
export async function checkRateLimit(params: {
  userId: string;
  isAnonymous: boolean;
  ip: string;
}): Promise<RateLimitResult> {
  const active = getLimiters();
  if (!active) {
    if (!warnedNotConfigured) {
      warnedNotConfigured = true;
      console.warn(
        "[rate-limit] UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN not set — /api/chat is running with NO rate limiting. " +
          "This is fine for local development but must be configured before production."
      );
    }
    return { allowed: true };
  }

  const identityLimiter = params.isAnonymous ? active.anon : active.user;
  const identityKey = params.isAnonymous ? `anon:${params.userId}` : `user:${params.userId}`;
  const identityResult = await identityLimiter.limit(identityKey);
  if (!identityResult.success) {
    return {
      allowed: false,
      layer: params.isAnonymous ? "anon" : "user",
      retryAfterSeconds: Math.max(1, Math.ceil((identityResult.reset - Date.now()) / 1000)),
    };
  }

  const ipResult = await active.ip.limit(`ip:${params.ip}`);
  if (!ipResult.success) {
    return {
      allowed: false,
      layer: "ip",
      retryAfterSeconds: Math.max(1, Math.ceil((ipResult.reset - Date.now()) / 1000)),
    };
  }

  return { allowed: true };
}

type Window = Parameters<typeof Ratelimit.slidingWindow>[1];

const namedLimiters = new Map<string, Ratelimit | null>();

/**
 * A single-purpose limiter for the auth/account routes, created lazily and
 * cached by prefix. Returns null when Upstash isn't configured — callers
 * then allow the action (fail open, same as checkRateLimit()).
 */
function namedLimiter(prefix: string, max: number, window: string): Ratelimit | null {
  if (!namedLimiters.has(prefix)) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    namedLimiters.set(
      prefix,
      url && token
        ? new Ratelimit({
            redis: new Redis({ url, token }),
            limiter: Ratelimit.slidingWindow(max, window as Window),
            prefix: `cheri:ratelimit:${prefix}`,
          })
        : null
    );
  }
  return namedLimiters.get(prefix) ?? null;
}

async function allow(limiter: Ratelimit | null, key: string): Promise<boolean> {
  if (!limiter) return true;
  const { success } = await limiter.limit(key);
  return success;
}

/**
 * Caps how often /api/auth/signup will send the "you already have an
 * account" email to one address, so the signup form can't be used to flood
 * someone's inbox. Keyed by the recipient address (lower-cased), not by
 * the caller — the thing being protected is the inbox.
 */
export function allowAccountExistsEmail(email: string): Promise<boolean> {
  const limiter = namedLimiter(
    "account-exists-email",
    envInt("RATE_LIMIT_ACCOUNT_EXISTS_EMAIL_MAX", 2),
    envWindow("RATE_LIMIT_ACCOUNT_EXISTS_EMAIL_WINDOW", "1 h")
  );
  return allow(limiter, email.trim().toLowerCase());
}

/** Password attempts on the delete-account route, per user — stops it being used to guess a password. */
export function allowDeleteAccountPasswordAttempt(userId: string): Promise<boolean> {
  const limiter = namedLimiter(
    "delete-account-password",
    envInt("RATE_LIMIT_DELETE_PASSWORD_MAX", 5),
    envWindow("RATE_LIMIT_DELETE_PASSWORD_WINDOW", "15 m")
  );
  return allow(limiter, userId);
}

/** "Confirm account deletion" emails, per user. */
export function allowDeleteAccountEmail(userId: string): Promise<boolean> {
  const limiter = namedLimiter(
    "delete-account-email",
    envInt("RATE_LIMIT_DELETE_EMAIL_MAX", 3),
    envWindow("RATE_LIMIT_DELETE_EMAIL_WINDOW", "1 h")
  );
  return allow(limiter, userId);
}

/** Current-password attempts on the change-password route, per user. */
export function allowChangePasswordAttempt(userId: string): Promise<boolean> {
  const limiter = namedLimiter(
    "change-password",
    envInt("RATE_LIMIT_CHANGE_PASSWORD_MAX", 5),
    envWindow("RATE_LIMIT_CHANGE_PASSWORD_WINDOW", "15 m")
  );
  return allow(limiter, userId);
}

/** Coin checkouts started, per user. Each one creates a real Dialog transaction. */
export function allowCheckoutAttempt(userId: string): Promise<boolean> {
  const limiter = namedLimiter(
    "coin-checkout",
    envInt("RATE_LIMIT_CHECKOUT_MAX", 10),
    envWindow("RATE_LIMIT_CHECKOUT_WINDOW", "10 m")
  );
  return allow(limiter, userId);
}

/** Order status checks (the return page polls), per user. Each one may call Dialog's API. */
export function allowOrderStatusCheck(userId: string): Promise<boolean> {
  const limiter = namedLimiter(
    "coin-order-status",
    envInt("RATE_LIMIT_ORDER_STATUS_MAX", 60),
    envWindow("RATE_LIMIT_ORDER_STATUS_WINDOW", "1 m")
  );
  return allow(limiter, userId);
}
