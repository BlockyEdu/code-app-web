import { type AccountPanelHost, AccountPanelHostProvider } from "@luminaryworks/account-center";
import { type ReactNode, useMemo } from "react";
import { accountHref } from "../lib/account-route";
import { api } from "../lib/api";
import { t } from "../lib/i18n";
import { navigate } from "../lib/navigate";
import { formatMinorAmount } from "../membership/catalog-price";

export function CodeAccountPanelHost({ children }: { children: ReactNode }) {
  const host = useMemo<AccountPanelHost>(
    () => ({
      t,
      api,
      formatMoney: formatMinorAmount,
      onOpenPanel: (panel) => navigate(accountHref(panel)),
    }),
    [],
  );
  return <AccountPanelHostProvider value={host}>{children}</AccountPanelHostProvider>;
}
