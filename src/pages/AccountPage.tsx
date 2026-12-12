import { AccountShell } from "@luminaryworks/account-center";
import "@luminaryworks/account-center/account-center.css";
import { Alert, Button, Spin } from "antd";
import { useEffect, useState } from "react";
import { AccountMembershipPanel } from "../account/membership-panel";
import { AccountSettingsPanel } from "../account/settings-panel";
import {
  accountHref,
  isCodePanelEnabled,
  parseAccountPanel,
  safeAccountReturnPath,
} from "../lib/account-route";
import { useAuthStore } from "../lib/auth-store";
import { t } from "../lib/i18n";
import { rememberPostLoginPath } from "../lib/idp";
import { useLocaleStore } from "../lib/locale-store";
import { useMembershipStore } from "../lib/membership-store";
import { navigate } from "../lib/navigate";
import { SiteShell } from "./SiteShell";

function useSearchParams(): URLSearchParams {
  const [search, setSearch] = useState(() => window.location.search);
  useEffect(() => {
    const sync = () => setSearch(window.location.search);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  return new URLSearchParams(search);
}

function AccountContent() {
  useLocaleStore((s) => s.locale);
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const fetchMembership = useMembershipStore((s) => s.fetchMembership);
  const params = useSearchParams();
  const panel = parseAccountPanel(params.get("panel"));
  const from = safeAccountReturnPath(params.get("from"));

  useEffect(() => {
    if (!initialized || user) return;
    rememberPostLoginPath(`${window.location.pathname}${window.location.search}`);
    navigate("/login");
  }, [initialized, user]);

  useEffect(() => {
    if (user) void fetchMembership();
  }, [user, fetchMembership]);

  if (!initialized || !user) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const displayName = user.name || user.username;
  const renderPanel = () => {
    switch (panel) {
      case "settings":
        return <AccountSettingsPanel />;
      default:
        return <AccountMembershipPanel />;
    }
  };

  return (
    <AccountShell
      product="code"
      t={t}
      displayName={displayName}
      activePanel={panel}
      enabledPanels={isCodePanelEnabled}
      onSelect={(id) =>
        navigate(accountHref(id, { tab: params.get("tab"), from: params.get("from") }))
      }
      openMenuLabel={t("account.openMenu")}
      banner={
        from ? (
          <Alert
            type="info"
            showIcon
            title={t("account.returnBanner")}
            action={
              <Button type="primary" onClick={() => navigate(from)}>
                {t("account.returnButton")}
              </Button>
            }
            style={{ marginBottom: 16 }}
          />
        ) : null
      }
    >
      {renderPanel()}
    </AccountShell>
  );
}

export function AccountPage() {
  return (
    <SiteShell bleed>
      <AccountContent />
    </SiteShell>
  );
}
