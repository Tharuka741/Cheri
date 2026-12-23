import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Dialog Pay Business (Genie Business) Connect API, server only.
 * Reference: https://geniebusiness.stoplight.io/docs/genie-business-connect
 *
 * - Base URL: GENIE_API_BASE_URL (sandbox https://api.uat.geniebiz.lk,
 *   live https://api.geniebiz.lk). Auth: the raw API key in `Authorization`.
 * - Amounts are in cents.
 * - Webhooks are only a hint: Dialog's docs make re-reading the transaction
 *   with GET /public/transactions/{id} mandatory before acting on it.
 */

const REQUEST_TIMEOUT_MS = 20_000;

export class GenieError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly body: unknown
  ) {
    super(message);
    this.name = "GenieError";
  }
}

export function isGenieConfigured(): boolean {
  return !!process.env.GENIE_API_KEY && !!process.env.GENIE_API_BASE_URL;
}

function config() {
  const apiKey = process.env.GENIE_API_KEY;
  const baseUrl = process.env.GENIE_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (!apiKey || !baseUrl) throw new GenieError("Dialog payments aren't configured (GENIE_API_KEY / GENIE_API_BASE_URL).", null, null);
  return { apiKey, baseUrl };
}

async function call<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<T> {
  const { apiKey, baseUrl } = config();
  let res: Response;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: apiKey,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    throw new GenieError(`Dialog ${method} ${path} failed: ${err instanceof Error ? err.message : String(err)}`, null, null);
  }
  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (!res.ok) {
    throw new GenieError(`Dialog ${method} ${path} returned ${res.status}`, res.status, parsed);
  }
  return parsed as T;
}

// ---------------------------------------------------------------------
// Types: only the fields this app reads.
// ---------------------------------------------------------------------

export type GenieTransactionState =
  | "INITIATED"
  | "QR_CODE_GENERATED"
  | "CONFIRMED"
  | "CANCELLED"
  | "FAILED"
  | "VOIDED"
  | "REFUND_REQUESTED"
  | "REFUNDED"
  | "AUTHORIZED"
  | string;

export interface GenieTransaction {
  id: string;
  amount: number;
  currency: string;
  state: GenieTransactionState;
  localId?: string | null;
  customerId?: string | null;
  /** Hosted payment page. */
  url?: string | null;
  paddedCardNumber?: string | null;
  providerBrandName?: string | null;
}

export interface GenieCustomer {
  id: string;
  email: string;
}

export interface GenieCardToken {
  id: string;
  defaultToken?: boolean;
  deleted?: boolean;
  tokenType?: string;
  brand?: string | null;
  paddedCardNumber?: string | null;
  tokenExpiryMonth?: string | null;
  tokenExpiryYear?: string | null;
}

/** Browser details Dialog's 3-D Secure provider wants for a saved-card charge. */
export interface GenieBrowserInfo {
  payerIpAddress?: string;
  userAgent?: string;
  language?: string;
  tz?: number;
  colorDepth?: number;
  screenHeight?: number;
  screenWidth?: number;
  javaEnabled?: boolean;
  javascriptEnabled?: boolean;
}

// ---------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------

export function createCustomer(input: { name: string; email: string; externalId: string }): Promise<GenieCustomer> {
  return call<GenieCustomer>("POST", "/public-customers/", {
    name: input.name.slice(0, 189),
    email: input.email.slice(0, 200),
    externalId: input.externalId,
  });
}

export function createTransaction(input: {
  amountCents: number;
  localId: string;
  customerId: string;
  redirectUrl: string;
  webhook?: string;
  expires: Date;
  /** First purchase (card captured on Dialog's page) vs a charge to a card already on file. */
  tokenize: boolean;
}): Promise<GenieTransaction> {
  return call<GenieTransaction>("POST", "/public/v2/transactions", {
    amount: input.amountCents,
    currency: "LKR",
    localId: input.localId,
    customerId: input.customerId,
    redirectUrl: input.redirectUrl,
    ...(input.webhook ? { webhook: input.webhook } : {}),
    expires: input.expires.toISOString(),
    tokenizationDetails: input.tokenize
      ? { tokenize: true, paymentType: "UNSCHEDULED", recurringFrequency: "UNSCHEDULED", customerInitiated: true }
      : { tokenize: false, paymentType: "UNSCHEDULED", customerInitiated: true },
  });
}

export function getTransaction(transactionId: string): Promise<GenieTransaction> {
  return call<GenieTransaction>("GET", `/public/transactions/${encodeURIComponent(transactionId)}`);
}

export async function listCardTokens(customerId: string): Promise<GenieCardToken[]> {
  const res = await call<{ items?: GenieCardToken[] } | GenieCardToken[]>(
    "GET",
    `/public-customers/${encodeURIComponent(customerId)}/tokens`
  );
  const items = Array.isArray(res) ? res : (res?.items ?? []);
  return items.filter((t) => !t.deleted && (t.tokenType ?? "CARD") === "CARD");
}

export function chargeStoredToken(input: {
  customerId: string;
  transactionId: string;
  tokenId: string;
  browser: GenieBrowserInfo;
}): Promise<GenieTransaction> {
  return call<GenieTransaction>("POST", "/public-customers/charge", {
    customerId: input.customerId,
    transactionId: input.transactionId,
    tokenId: input.tokenId,
    ...input.browser,
  });
}

// ---------------------------------------------------------------------
// Webhook signature: SHA-256 hex of nonce + timestamp + API key, sent in
// X-Signature-Nonce / X-Signature-Timestamp / X-Signature.
// ---------------------------------------------------------------------

export type SignatureCheck = "valid" | "invalid" | "missing";

export function checkWebhookSignature(headers: Headers): SignatureCheck {
  const nonce = headers.get("x-signature-nonce");
  const timestamp = headers.get("x-signature-timestamp");
  const signature = headers.get("x-signature");
  if (!nonce || !timestamp || !signature) return "missing";
  const { apiKey } = config();
  const expected = createHash("sha256").update(`${nonce}${timestamp}${apiKey}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b) ? "valid" : "invalid";
}
