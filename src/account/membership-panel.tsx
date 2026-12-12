import { CrownOutlined } from "@ant-design/icons";
import { Button, Card, Space, Tag, Typography } from "antd";
import { intlLocale, t } from "../lib/i18n";
import { useMembershipStore } from "../lib/membership-store";
import { planLabel } from "../lib/membership-types";
import { coursePlatformUrl, openMembership } from "../lib/site-links";

const { Paragraph, Text } = Typography;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(intlLocale(), { dateStyle: "medium" }).format(date);
}

export function AccountMembershipPanel() {
  const loaded = useMembershipStore((s) => s.loaded);
  const membership = useMembershipStore((s) => s.membership);
  const effectivePlan = useMembershipStore((s) => s.effectivePlan());
  const trialActive = useMembershipStore((s) => s.trialActive());
  const endsAt = useMembershipStore((s) => s.trialEndsAt());
  void membership;

  return (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <Card loading={!loaded}>
        <Space orientation="vertical" size={8}>
          <Text type="secondary">{t("membership.yourPlan")}</Text>
          <Space size={8} align="center">
            <CrownOutlined style={{ color: "#d4a017", fontSize: 20 }} />
            <Text strong style={{ fontSize: 20 }}>
              {planLabel(effectivePlan)}
            </Text>
            {trialActive ? <Tag color="blue">{t("membership.trialTag")}</Tag> : null}
          </Space>
          {endsAt ? (
            <Text type="secondary">{t("account.validUntil", { date: formatDate(endsAt) })}</Text>
          ) : null}
        </Space>
      </Card>
      <Paragraph type="secondary" style={{ marginBottom: 0 }}>
        {t("account.membershipShared")}
      </Paragraph>
      <Space wrap>
        <Button type="primary" onClick={() => openMembership()}>
          {t("membership.upgrade")}
        </Button>
        <Button
          href={`${coursePlatformUrl()}/account?panel=membership`}
          target="_blank"
          rel="noreferrer"
        >
          {t("account.openEduAccount")}
        </Button>
      </Space>
    </Space>
  );
}
