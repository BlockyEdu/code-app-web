const REMEMBER_KEY = "blockyedu.checkout.return";
const MAX_AGE_MS = 30 * 60 * 1000;

/** Provider return params. Used once to finish our order, then removed from the address bar. */
export const CHECKOUT_RETURN_PARAMS = [
  "checkout_id",
  "order_id",
  "orderId",
  "customer_id",
  "subscription_id",
  "product_id",
  "request_id",
  "signature",
  "session_id",
] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const claimed = new Set<string>();

export function resetCheckoutReturnForTests(): void {
  claimed.clear();
  try {
    sessionStorage.removeItem(REMEMBER_KEY);
  } catch {
    /* sessionStorage unavailable */
  }
}

export function isCheckoutOrderId(value: string | null | undefined): value is string {
  return UUID.test(value?.trim() ?? "");
}

/**
 * Our order id. Creem's `order_id` is a provider id (`ord_…`) and must not be
 * sent to complete. `request_id` is the id we passed when creating checkout.
 */
export function orderIdFromCheckoutQuery(params: URLSearchParams): string | null {
  const requestId = params.get("request_id");
  if (isCheckoutOrderId(requestId)) return requestId.trim();
  const orderId = params.get("orderId");
  if (isCheckoutOrderId(orderId)) return orderId.trim();
  const providerOrder = params.get("order_id");
  if (isCheckoutOrderId(providerOrder)) return providerOrder.trim();
  return null;
}

export function hasCheckoutReturnQuery(params: URLSearchParams): boolean {
  return CHECKOUT_RETURN_PARAMS.some((key) => params.has(key));
}

/** Keep product params such as `panel`. Drop payment-provider params. */
export function checkoutReturnPath(pathname: string, params: URLSearchParams): string {
  const next = new URLSearchParams(params);
  for (const key of CHECKOUT_RETURN_PARAMS) next.delete(key);
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function rememberCheckoutOrder(orderId: string): void {
  if (!isCheckoutOrderId(orderId)) return;
  try {
    sessionStorage.setItem(
      REMEMBER_KEY,
      JSON.stringify({ orderId: orderId.trim(), at: Date.now() }),
    );
  } catch {
    /* sessionStorage unavailable */
  }
}

export function checkoutOrderSettled(result: Record<string, unknown>): boolean {
  if (result.fulfilled === true || result.alreadyPaid === true) return true;
  const order = result.order;
  if (order && typeof order === "object") {
    const status = (order as Record<string, unknown>).status;
    if (status === "paid" || status === "fulfilled") return true;
  }
  const status = result.status;
  return status === "paid" || status === "fulfilled";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, ms);
  });
}

/**
 * Complete an order until Entitlement reports paid/fulfilled.
 * Creem return URLs can arrive a beat before provider confirmation.
 */
export async function settleCheckoutOrder(input: {
  orderId: string;
  complete: (orderId: string) => Promise<Record<string, unknown>>;
  attempts?: number;
  delayMs?: number;
  signal?: { cancelled?: boolean };
}): Promise<{ settled: boolean; result: Record<string, unknown> | null }> {
  const attempts = Math.max(1, input.attempts ?? 8);
  const delayMs = Math.max(250, input.delayMs ?? 1500);
  let result: Record<string, unknown> | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (input.signal?.cancelled) return { settled: false, result };
    result = await input.complete(input.orderId);
    if (checkoutOrderSettled(result)) return { settled: true, result };
    if (attempt < attempts - 1) await delay(delayMs);
  }
  return { settled: false, result };
}

/**
 * Read the order to finish. The first caller completes it; a remount in the
 * same page load does not start a second complete.
 */
export function beginCheckoutReturn(params: URLSearchParams): {
  orderId: string | null;
  shouldComplete: boolean;
} {
  const orderId = orderIdFromCheckoutQuery(params) ?? readRememberedOrderId();
  if (!orderId) return { orderId: null, shouldComplete: false };
  if (claimed.has(orderId)) return { orderId, shouldComplete: false };
  claimed.add(orderId);
  clearRememberedOrder();
  return { orderId, shouldComplete: true };
}

function readRememberedOrderId(): string | null {
  try {
    const raw = sessionStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { orderId?: unknown; at?: unknown };
    const orderId = typeof parsed.orderId === "string" ? parsed.orderId : null;
    if (!isCheckoutOrderId(orderId)) {
      sessionStorage.removeItem(REMEMBER_KEY);
      return null;
    }
    const at = typeof parsed.at === "number" ? parsed.at : 0;
    if (!at || Date.now() - at > MAX_AGE_MS) {
      sessionStorage.removeItem(REMEMBER_KEY);
      return null;
    }
    return orderId.trim();
  } catch {
    return null;
  }
}

function clearRememberedOrder(): void {
  try {
    sessionStorage.removeItem(REMEMBER_KEY);
  } catch {
    /* sessionStorage unavailable */
  }
}
