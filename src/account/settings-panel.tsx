import { Card, Descriptions } from "antd";
import { LocaleSwitcher } from "../components/LocaleSwitcher";
import { useAuthStore } from "../lib/auth-store";
import { t } from "../lib/i18n";

/** Profile only for now. Security and AI tabs follow with the unified account service. */
export function AccountSettingsPanel() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <Card>
      <Descriptions column={1} labelStyle={{ width: 140 }}>
        <Descriptions.Item label={t("account.profileName")}>
          {user.name || user.username}
        </Descriptions.Item>
        <Descriptions.Item label={t("account.profileUsername")}>{user.username}</Descriptions.Item>
        <Descriptions.Item label={t("account.profileId")}>{user.id}</Descriptions.Item>
        <Descriptions.Item label={t("account.profileLanguage")}>
          <LocaleSwitcher labeled light />
        </Descriptions.Item>
      </Descriptions>
    </Card>
  );
}
