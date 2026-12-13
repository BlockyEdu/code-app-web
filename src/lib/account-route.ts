import {
  accountHref as baseAccountHref,
  parseAccountPanel as baseParseAccountPanel,
  parseAccountSettingsTab as baseParseAccountSettingsTab,
  safeReturnPath,
} from "@luminaryworks/account-center/registry";

/** Registry and route rules: @luminaryworks/account-center, spec/account-center-spec.md. */
const PRODUCT = "code" as const;

/** Shared panels code-server can serve through the account BFF. Learning panels stay hidden. */
const ENABLED_PANELS: ReadonlySet<string> = new Set([
  "messages",
  "following",
  "invite",
  "membership",
  "wallet",
  "settings",
  "notifications",
]);

export const RETURN_PREFIXES = ["/workspace", "/projects", "/samples", "/sample"] as const;

export function isCodePanelEnabled(panelId: string): boolean {
  return ENABLED_PANELS.has(panelId);
}

export function parseAccountPanel(value: string | null | undefined): string {
  return baseParseAccountPanel(value, PRODUCT, isCodePanelEnabled);
}

export function parseAccountSettingsTab(value: string | null | undefined): string {
  return baseParseAccountSettingsTab(value, PRODUCT);
}

export function safeAccountReturnPath(value: string | null | undefined): string | null {
  return safeReturnPath(value, RETURN_PREFIXES);
}

export function accountHref(
  panel: string,
  opts?: { tab?: string | null; from?: string | null },
): string {
  return baseAccountHref(panel, { ...opts, product: PRODUCT, returnPrefixes: RETURN_PREFIXES });
}

export function isAccountPath(pathname = window.location.pathname): boolean {
  return pathname.replace(/\/$/, "") === "/account";
}
