import { LockOutlined, RobotOutlined, UserOutlined } from "@ant-design/icons";
import { ProfileTab, SecurityTab } from "@luminaryworks/account-center";
import { Select, Tabs, Typography } from "antd";
import { LocaleSwitcher } from "../components/LocaleSwitcher";
import { useAiSettings } from "../hooks/useAiSettings";
import { accountHref, parseAccountSettingsTab } from "../lib/account-route";
import { t } from "../lib/i18n";
import { navigate } from "../lib/navigate";

const { Text } = Typography;

function AiTab() {
  const { config, settings, setProvider, setModel, ready } = useAiSettings();
  if (!ready || !config || !settings) {
    return <Text type="secondary">{t("account.ai.loadFail")}</Text>;
  }
  const provider = config.providers.find((item) => item.id === settings.provider);
  return (
    <div style={{ maxWidth: 480, display: "grid", gap: 12 }}>
      <Text type="secondary">{t("account.ai.codeHint")}</Text>
      <Select
        value={settings.provider}
        options={config.providers.map((item) => ({ value: item.id, label: item.name }))}
        onChange={(value) => setProvider(value)}
      />
      <Select
        value={settings.model}
        options={(provider?.models ?? []).map((item) => ({ value: item.id, label: item.name }))}
        onChange={(value) => setModel(value)}
      />
    </div>
  );
}

export function AccountSettingsPanel() {
  const params = new URLSearchParams(window.location.search);
  const tab = parseAccountSettingsTab(params.get("tab"));
  return (
    <Tabs
      activeKey={tab}
      onChange={(key) => navigate(accountHref("settings", { tab: key, from: params.get("from") }))}
      items={[
        {
          key: "profile",
          label: (
            <>
              <UserOutlined /> {t("account.tabProfile")}
            </>
          ),
          children: <ProfileTab languageControl={<LocaleSwitcher labeled light />} />,
        },
        {
          key: "ai",
          label: (
            <>
              <RobotOutlined /> {t("account.tabAi")}
            </>
          ),
          children: <AiTab />,
        },
        {
          key: "security",
          label: (
            <>
              <LockOutlined /> {t("account.tabSecurity")}
            </>
          ),
          children: <SecurityTab />,
        },
      ]}
    />
  );
}
