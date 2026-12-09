import { type CommerceJson, methodIdOf, methodLabelOf, sellableOfferings } from "../lib/commerce";
import { getLocale, intlLocale, t } from "../lib/i18n";

export function itemsOf(payload: unknown): CommerceJson[] {
  if (Array.isArray(payload)) return payload as CommerceJson[];
  if (payload && typeof payload === "object") {
    const rec = payload as CommerceJson;
    if (Array.isArray(rec.items)) return rec.items as CommerceJson[];
    if (Array.isArray(rec.offerings)) return rec.offerings as CommerceJson[];
    if (Array.isArray(rec.methods)) return rec.methods as CommerceJson[];
  }
  return [];
}

export function moneyOf(item: CommerceJson): { amountMinor: number; currency: string } | null {
  const currency = String(item.currency ?? "")
    .trim()
    .toUpperCase();
  if (!currency) return null;
  const minor =
    typeof item.amountMinor === "number"
      ? item.amountMinor
      : typeof item.amountCents === "number"
        ? item.amountCents
        : Number.NaN;
  if (!Number.isFinite(minor) || minor <= 0) return null;
  return { amountMinor: minor, currency };
}

function minorUnitDigits(currency: string): number {
  try {
    const digits = new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits;
    if (typeof digits === "number") return digits;
  } catch {
    // Unknown ISO code — treat as 2-decimal minor units (cents / fen).
  }
  return 2;
}

function formatMajor(amount: number, currency: string, fractionDigits: number): string {
  try {
    return new Intl.NumberFormat(intlLocale(), {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(fractionDigits)}`;
  }
}

export function formatMinorAmount(amountMinor: number, currency: string): string {
  const digits = minorUnitDigits(currency);
  const major = amountMinor / 10 ** digits;
  const fractionDigits = Math.abs(major - Math.round(major)) < 1e-8 ? 0 : digits;
  return formatMajor(major, currency, fractionDigits);
}

/** Yearly sticker divided by 12, rounded to one decimal (e.g. ¥24.9). */
export function formatMonthlyEquivalent(yearAmountMinor: number, currency: string): string {
  const digits = minorUnitDigits(currency);
  const perMonth = yearAmountMinor / 10 ** digits / 12;
  const rounded = Math.round(perMonth * 10) / 10;
  const fractionDigits = Math.abs(rounded - Math.round(rounded)) < 1e-9 ? 0 : 1;
  return formatMajor(rounded, currency, fractionDigits);
}

export function yearlySavingsPercent(
  monthMinor: number,
  yearMinor: number,
  currency: string,
): number | null {
  const digits = minorUnitDigits(currency);
  const month = monthMinor / 10 ** digits;
  const perMonth = yearMinor / 10 ** digits / 12;
  if (!(month > 0) || !(perMonth > 0) || perMonth >= month) return null;
  return Math.round((1 - perMonth / month) * 100);
}

export function payableCurrenciesOf(methods: CommerceJson[]): string[] {
  const out: string[] = [];
  for (const item of methods) {
    const currencies = Array.isArray(item.currencies) ? item.currencies : [];
    for (const value of currencies) {
      const code = String(value).toUpperCase();
      if (code && !out.includes(code)) out.push(code);
    }
  }
  return out;
}

/**
 * Prefer a currency the open payment methods can actually charge.
 * Creem is USD-only, so a CNY sticker would not match checkout.
 */
export function pickPlanOffering(
  items: CommerceJson[],
  planCode: string,
  interval: "month" | "year",
  payableCurrencies: string[],
): CommerceJson | undefined {
  const matches = sellableOfferings(items, interval).filter(
    (item) => String(item.planCode ?? item.plan ?? "") === planCode,
  );
  if (matches.length === 0) return undefined;
  const locale = getLocale();
  const localeCurrency = locale === "zh-CN" || locale === "zh-TW" ? "CNY" : "USD";
  const payable = payableCurrencies.map((code) => code.toUpperCase());
  const preference: string[] = [];
  const push = (code: string) => {
    if (!preference.includes(code)) preference.push(code);
  };
  if (payable.length > 0) {
    if (payable.includes(localeCurrency)) push(localeCurrency);
    for (const code of payable) push(code);
  } else {
    push(localeCurrency);
    push(localeCurrency === "CNY" ? "USD" : "CNY");
  }
  for (const code of preference) {
    if (payable.length > 0 && !payable.includes(code)) continue;
    const hit = matches.find((item) => String(item.currency ?? "").toUpperCase() === code);
    if (hit) return hit;
  }
  if (payable.length > 0) {
    return matches.find((item) => payable.includes(String(item.currency ?? "").toUpperCase()));
  }
  return matches[0];
}

const METHOD_LABEL_KEYS: Record<string, string> = {
  creem: "membership.methodCreem",
  alipay: "membership.methodAlipay",
  alipay_f2f: "membership.methodAlipay",
  wechat: "membership.methodWechat",
  wechat_pay: "membership.methodWechat",
  wechat_pay_v3: "membership.methodWechat",
  manual: "membership.methodManual",
  mock: "membership.methodMock",
};

export function friendlyMethodLabel(item: CommerceJson): string {
  const id = methodIdOf(item).trim();
  const key = METHOD_LABEL_KEYS[id.toLowerCase()];
  if (key) return t(key);
  const label = methodLabelOf(item).trim();
  if (label && label.toLowerCase() !== id.toLowerCase()) return label;
  if (!id) return label;
  return id.replace(/[_-]+/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function creditPackOfferings(items: CommerceJson[]): CommerceJson[] {
  return items.filter((item) => {
    if (item.active === false) return false;
    const kind = String(item.kind ?? "");
    const sku = String(item.sku ?? "");
    const isCredit = kind === "ai_credit_pack" || /\.credits\./i.test(sku);
    return isCredit && moneyOf(item) != null;
  });
}

export function creditCountOf(item: CommerceJson): number | null {
  for (const field of ["credits", "creditAmount", "units", "quantity", "resourceRef"] as const) {
    const value = Number(item[field]);
    if (Number.isFinite(value) && value > 0) return Math.round(value);
  }
  const match = /\.credits\.(\d+)/i.exec(String(item.sku ?? ""));
  if (!match) return null;
  const count = Number(match[1]);
  return Number.isFinite(count) && count > 0 ? count : null;
}
