export type CommerceJson = Record<string, unknown>;

const PRICE_FIELDS = ["amountCents", "amountMinor", "currency", "planCode", "endsAt"] as const;

export function stripClientPriceFields(body: CommerceJson): CommerceJson {
  const next = { ...body };
  for (const field of PRICE_FIELDS) delete next[field];
  return next;
}

export function isFreeLabel(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized === "free" ||
    normalized === "free plan" ||
    normalized === "not subscribed" ||
    normalized === "free user" ||
    value.includes("免费版") ||
    value.includes("免费用户")
  );
}

export type CheckoutAction =
  | { kind: "qr"; qrPayload: string }
  | { kind: "redirect"; url: string }
  | { kind: "manual"; instructions: string }
  | { kind: "complete"; orderId: string };

/**
 * Entitlement pay responses nest checkoutUrl / qr under `payment` or `attempt`.
 * Read those nested fields or top-up stays on "pending confirmation" instead of redirecting.
 */
export function nextCheckoutAction(payResult: CommerceJson, orderId: string): CheckoutAction {
  const attempt =
    payResult.attempt && typeof payResult.attempt === "object"
      ? (payResult.attempt as CommerceJson)
      : null;
  const payment =
    payResult.payment && typeof payResult.payment === "object"
      ? (payResult.payment as CommerceJson)
      : null;
  const qr =
    (typeof payResult.qrPayload === "string" && payResult.qrPayload) ||
    (typeof payResult.qrCode === "string" && payResult.qrCode) ||
    (typeof attempt?.qrPayload === "string" && attempt.qrPayload) ||
    (typeof payment?.qrPayload === "string" && payment.qrPayload) ||
    "";
  if (qr) return { kind: "qr", qrPayload: qr };
  const url =
    (typeof payResult.checkoutUrl === "string" && payResult.checkoutUrl) ||
    (typeof payResult.redirectUrl === "string" && payResult.redirectUrl) ||
    (typeof attempt?.checkoutUrl === "string" && attempt.checkoutUrl) ||
    (typeof attempt?.redirectUrl === "string" && attempt.redirectUrl) ||
    (typeof payment?.checkoutUrl === "string" && payment.checkoutUrl) ||
    (typeof payment?.redirectUrl === "string" && payment.redirectUrl) ||
    "";
  if (url) return { kind: "redirect", url };
  const actionCandidates = [payResult.action, attempt?.action, payment?.action];
  for (const action of actionCandidates) {
    if (!action || typeof action !== "object") continue;
    const type = String((action as CommerceJson).type ?? "");
    if (type.includes("manual")) {
      return {
        kind: "manual",
        instructions: String((action as CommerceJson).instructions ?? type),
      };
    }
  }
  return { kind: "complete", orderId };
}

export function sellableOfferings(
  items: Array<CommerceJson>,
  interval: "month" | "year",
): Array<CommerceJson> {
  return items.filter((item) => {
    const plan = String(item.planCode ?? item.plan ?? "");
    const itemInterval = String(item.interval ?? item.billingInterval ?? "");
    if (plan === "free" || plan === "none") return false;
    if (plan !== "pro" && plan !== "ultra") return false;
    return itemInterval === interval;
  });
}

export function offeringIdOf(item: CommerceJson): string {
  return String(item.id ?? item.offeringId ?? item.sku ?? "");
}

export function methodsForCurrency(
  methods: CommerceJson[],
  currency: string | undefined,
): CommerceJson[] {
  const wanted = currency?.trim().toUpperCase();
  if (!wanted) return methods;
  return methods.filter((item) => {
    const currencies = Array.isArray(item.currencies) ? item.currencies : [];
    if (currencies.length === 0) return true;
    return currencies.some((value) => String(value).toUpperCase() === wanted);
  });
}

export function methodIdOf(item: CommerceJson): string {
  return String(item.providerId ?? item.id ?? item.configId ?? "");
}

export function methodLabelOf(item: CommerceJson): string {
  return String(item.name ?? item.providerId ?? item.id ?? item.configId ?? "");
}

export function checkoutEntryVisible(input: {
  paymentsMode: string;
  methodCount: number;
}): boolean {
  if (input.paymentsMode === "disabled") return false;
  return input.methodCount > 0;
}
