import {
  AccountShell,
  InvitePanel,
  MessagesPanel,
  NotificationPanel,
  SocialPanel,
  WalletPanel,
} from "@luminaryworks/account-center";
import "@luminaryworks/account-center/account-center.css";
import { Alert, Button, Spin } from "antd";
import { useEffect, useState } from "react";
import { AccountMembershipPanel } from "../account/membership-panel";
import { CodeAccountPanelHost } from "../account/panel-host";
import { AccountSettingsPanel } from "../account/settings-panel";
import {
  accountHref,
  isCodePanelEnabled,
  parseAccountPanel,
  safeAccountReturnPath,
} from "../lib/account-route";
import { api } from "../lib/api";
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
  const [projectCount, setProjectCount] = useState<number | null>(null);

  useEffect(() => {
    if (!initialized || user) return;
    rememberPostLoginPath(`${window.location.pathname}${window.location.search}`);
    navigate("/login");
  }, [initialized, user]);

  useEffect(() => {
    if (user) void fetchMembership();
  }, [user, fetchMembership]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .listProjects()
      .then((rows) => {
        if (!cancelled) setProjectCount(Array.isArray(rows) ? rows.length : 0);
      })
      .catch(() => {
        if (!cancelled) setProjectCount(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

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
      case "messages":
        return <MessagesPanel />;
      case "following":
      case "blacklist":
        return <SocialPanel />;
      case "invite":
        return <InvitePanel />;
      case "wallet":
        return <WalletPanel />;
      case "notifications":
        return <NotificationPanel />;
      case "settings":
        return <AccountSettingsPanel />;
      default:
        return <AccountMembershipPanel />;
    }
  };

  return (
    <CodeAccountPanelHost>
      <AccountShell
        product="code"
        t={t}
        displayName={displayName}
        stats={
          projectCount == null ? undefined : [{ value: projectCount, label: t("account.projects") }]
        }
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
    </CodeAccountPanelHost>
  );
}

export function AccountPage() {
  return (
    <SiteShell bleed>
      <AccountContent />
    </SiteShell>
  );
}
