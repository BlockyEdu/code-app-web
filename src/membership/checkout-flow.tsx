import { Alert, App, Button, Checkbox, Modal, QRCode, Radio, Space, Typography } from "antd";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { rememberCheckoutOrder } from "../lib/checkout-return";
import {
  type CheckoutAction,
  type CommerceJson,
  methodIdOf,
  methodLabelOf,
  methodsForCurrency,
  nextCheckoutAction,
  offeringIdOf,
  sellableOfferings,
  stripClientPriceFields,
} from "../lib/commerce";
import { t } from "../lib/i18n";
import { useMembershipStore } from "../lib/membership-store";

const { Paragraph, Text } = Typography;

function isPaidLikeOrderStatus(status: unknown): boolean {
  return status === "paid" || status === "fulfilled";
}

function itemsOf(payload: unknown): CommerceJson[] {
  if (Array.isArray(payload)) return payload as CommerceJson[];
  if (payload && typeof payload === "object") {
    const rec = payload as CommerceJson;
    if (Array.isArray(rec.items)) return rec.items as CommerceJson[];
    if (Array.isArray(rec.offerings)) return rec.offerings as CommerceJson[];
    if (Array.isArray(rec.methods)) return rec.methods as CommerceJson[];
  }
  return [];
}

export function CheckoutFlow(props: {
  open: boolean;
  planKey: "pro" | "ultra" | null;
  yearly: boolean;
  onClose: () => void;
  returnPath?: string;
}) {
  const { message } = App.useApp();
  const [accepted, setAccepted] = useState(false);
  const [offerings, setOfferings] = useState<CommerceJson[]>([]);
  const [methods, setMethods] = useState<CommerceJson[]>([]);
  const [offeringId, setOfferingId] = useState("");
  const [methodId, setMethodId] = useState("");
  const [action, setAction] = useState<CheckoutAction | null>(null);
  const [orderId, setOrderId] = useState("");
  const [busy, setBusy] = useState(false);
  const [legalError, setLegalError] = useState(false);
  const [policyVersion, setPolicyVersion] = useState("");

  useEffect(() => {
    if (!props.open) return;
    setAccepted(false);
    setAction(null);
    setOrderId("");
    setLegalError(false);
    setPolicyVersion("");
    void (async () => {
      try {
        const [catalog, methodRes, legal] = await Promise.all([
          api.commerceCatalog(),
          api.commerceMethods(),
          api.commerceLegal().catch(() => null),
        ]);
        const version =
          legal && typeof legal.policyVersion === "string" ? legal.policyVersion.trim() : "";
        if (!legal || !version) {
          setLegalError(true);
          setPolicyVersion("");
          message.warning(t("membership.busy"));
        } else {
          setLegalError(false);
          setPolicyVersion(version);
        }
        const interval = props.yearly ? "year" : "month";
        const methodItems = itemsOf(methodRes);
        const creemOnly =
          methodItems.length > 0 &&
          methodItems.every((m) => String(m.providerId ?? m.id ?? "") === "creem");
        // Creem is GLOBAL-only under hosted policy — prefer USD offerings when Creem is alone.
        const next = sellableOfferings(itemsOf(catalog), interval)
          .filter((item) => String(item.planCode ?? item.plan ?? "") === (props.planKey ?? ""))
          .filter((item) => {
            if (!creemOnly) return true;
            return String(item.currency ?? "").toUpperCase() === "USD";
          });
        setOfferings(next);
        setOfferingId(next[0] ? offeringIdOf(next[0]) : "");
        setMethods(methodItems);
        setMethodId(methodItems[0] ? methodIdOf(methodItems[0]) : "");
      } catch (err) {
        message.error(err instanceof Error ? err.message : t("membership.busy"));
      }
    })();
  }, [message, props.open, props.planKey, props.yearly]);

  useEffect(() => {
    if (action?.kind !== "qr" || !orderId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const order = await api.commerceOrderStatus(orderId);
        if (cancelled || !isPaidLikeOrderStatus(order.status)) return;
        await api.commerceCompleteOrder(orderId, {});
        await useMembershipStore.getState().fetchMembership();
        message.success(t("membership.complete"));
        props.onClose();
      } catch {
        /* ignore transient poll errors */
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [action?.kind, orderId, message, props.onClose]);

  const selectedOffering = offerings.find((item) => offeringIdOf(item) === offeringId);
  const visibleMethods = methodsForCurrency(
    methods,
    typeof selectedOffering?.currency === "string" ? selectedOffering.currency : undefined,
  );

  const startPay = async () => {
    if (legalError || !policyVersion) {
      message.warning(t("membership.busy"));
      return;
    }
    if (!accepted) {
      message.warning(t("membership.legalRequired"));
      return;
    }
    if (!offeringId) {
      message.warning(t("membership.selectOffering"));
      return;
    }
    if (!methodId) {
      message.warning(t("membership.noMethods"));
      return;
    }
    setBusy(true);
    try {
      await api.commerceAcceptLegal({ policyVersion, accepted: true });
      const returnUrl = `${window.location.origin}${props.returnPath ?? "/membership"}`;
      const order = await api.commerceCreateOrder(
        stripClientPriceFields({
          offeringId,
          providerHint: methodId,
          returnUrl,
        }),
      );
      const id = String(order.id ?? order.orderId ?? "");
      setOrderId(id);
      const paid = await api.commercePayOrder(
        id,
        stripClientPriceFields({
          providerHint: methodId,
          amountCents: 1,
        }),
      );
      const next = nextCheckoutAction(paid, id);
      setAction(next);
      if (next.kind === "redirect") {
        rememberCheckoutOrder(id);
        window.location.assign(next.url);
        return;
      }
      if (next.kind === "complete") {
        await api.commerceCompleteOrder(id, {});
        await useMembershipStore.getState().fetchMembership();
        message.success(t("membership.complete"));
        props.onClose();
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : t("membership.busy"));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!orderId) return;
    setBusy(true);
    try {
      await api.commerceCompleteOrder(orderId, {});
      await useMembershipStore.getState().fetchMembership();
      message.success(t("membership.complete"));
      props.onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : t("membership.busy"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={props.open}
      onCancel={props.onClose}
      footer={null}
      title={t("membership.checkoutTitle")}
      rootClassName="membership-fullscreen"
    >
      <Paragraph>{t("membership.legalTitle")}</Paragraph>
      {legalError && (
        <Alert
          type="warning"
          showIcon
          message={t("membership.busy")}
          style={{ marginBottom: 12 }}
        />
      )}
      <Checkbox
        checked={accepted}
        disabled={legalError}
        onChange={(e) => setAccepted(e.target.checked)}
      >
        {t("membership.legalAccept")}
      </Checkbox>
      <div style={{ marginTop: 16 }}>
        <Text strong>{t("membership.selectOffering")}</Text>
        <Radio.Group
          style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}
          value={offeringId}
          onChange={(e) => setOfferingId(e.target.value)}
        >
          {offerings.map((item) => (
            <Radio key={offeringIdOf(item)} value={offeringIdOf(item)}>
              {String(item.sku ?? item.name ?? offeringIdOf(item))}
            </Radio>
          ))}
        </Radio.Group>
      </div>
      <div style={{ marginTop: 16 }}>
        <Text strong>{t("membership.methods")}</Text>
        {visibleMethods.length === 0 ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 8 }}
            message={t("membership.noMethods")}
            description={t("membership.noMethodsHint")}
          />
        ) : (
          <Radio.Group
            style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}
            value={methodId}
            onChange={(e) => setMethodId(e.target.value)}
          >
            {visibleMethods.map((item) => (
              <Radio key={methodIdOf(item)} value={methodIdOf(item)}>
                {methodLabelOf(item)}
              </Radio>
            ))}
          </Radio.Group>
        )}
      </div>
      {action?.kind === "qr" && (
        <Space direction="vertical" size="small" style={{ marginTop: 16 }}>
          <Paragraph>{t("membership.qr")}</Paragraph>
          <QRCode value={action.qrPayload} size={168} />
        </Space>
      )}
      {action?.kind === "manual" && (
        <Paragraph style={{ marginTop: 16 }}>
          {t("membership.manual")}
          <br />
          {action.instructions}
        </Paragraph>
      )}
      {action?.kind === "complete" && (
        <Paragraph style={{ marginTop: 16 }}>{t("membership.returnComplete")}</Paragraph>
      )}
      <Space style={{ marginTop: 20 }}>
        <Button
          type="primary"
          loading={busy}
          disabled={legalError || !methodId}
          onClick={() => void startPay()}
        >
          {t("membership.pay")}
        </Button>
        <Button disabled={!orderId} loading={busy} onClick={() => void finish()}>
          {t("membership.complete")}
        </Button>
        <Button
          disabled={!orderId}
          onClick={() =>
            void api.commerceOrderStatus(orderId).then((s) => {
              const status =
                s && typeof s === "object" && "status" in s
                  ? String((s as { status: unknown }).status)
                  : "—";
              message.info(status);
            })
          }
        >
          {t("membership.status")}
        </Button>
      </Space>
    </Modal>
  );
}
