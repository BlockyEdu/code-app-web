import { CheckCircleFilled } from "@ant-design/icons";
import { Alert, App, Button, QRCode, Radio, Skeleton, Typography } from "antd";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { rememberCheckoutOrder, settleCheckoutOrder } from "../lib/checkout-return";
import {
  type CheckoutAction,
  type CommerceJson,
  methodIdOf,
  nextCheckoutAction,
  offeringIdOf,
  stripClientPriceFields,
} from "../lib/commerce";
import { intlLocale, t } from "../lib/i18n";
import { useMembershipStore } from "../lib/membership-store";
import {
  creditCountOf,
  creditPackOfferings,
  formatMinorAmount,
  friendlyMethodLabel,
  itemsOf,
  moneyOf,
  payableCurrenciesOf,
} from "./catalog-price";

const { Paragraph } = Typography;

type TopUpSource = "credits" | "minutes";

/**
 * Standard speaking points per minute. Mirrors spec §2.2 R.
 * Prefer voiceCreditsPerMinute from GET /api/v1/edu/ai/credits when the BFF returns it.
 */
const STANDARD_SPEAKING_POINTS_PER_MINUTE = 25;

function isPaidLikeOrderStatus(status: unknown): boolean {
  return status === "paid" || status === "fulfilled";
}

function packSkuOf(pack: CommerceJson): string {
  return String(pack.sku ?? pack.packSku ?? pack.id ?? "");
}

function minutesOf(pack: CommerceJson): number {
  const seconds = Number(pack.seconds ?? 0);
  if (Number.isFinite(seconds) && seconds > 0) return Math.max(1, Math.round(seconds / 60));
  const match = /\.(\d+)s\b/i.exec(String(pack.sku ?? ""));
  if (!match) return 0;
  return Math.max(1, Math.round(Number(match[1]) / 60));
}

function tileLabel(pack: CommerceJson, source: TopUpSource): string {
  if (source === "credits") {
    const count = creditCountOf(pack);
    if (count == null) return t("membership.topUpCreditsPlain");
    return t("membership.topUpCredits", {
      count: new Intl.NumberFormat(intlLocale()).format(count),
    });
  }
  return t("membership.topUpMinutes", { minutes: minutesOf(pack) });
}

function positiveInt(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

function serverSpeakingMinutes(pack: CommerceJson): number | null {
  const direct = positiveInt(pack.voiceMinutes ?? pack.approxMinutes ?? pack.speakingMinutes);
  if (direct != null) return direct;
  const estimates = pack.estimates;
  if (estimates && typeof estimates === "object") {
    return positiveInt((estimates as CommerceJson).voiceMinutes);
  }
  return null;
}

function tileHint(pack: CommerceJson, source: TopUpSource): string | null {
  if (source === "credits") {
    const credits = creditCountOf(pack);
    const rate = positiveInt(pack.voiceCreditsPerMinute) ?? STANDARD_SPEAKING_POINTS_PER_MINUTE;
    const minutes =
      serverSpeakingMinutes(pack) ?? (credits == null ? null : Math.floor(credits / rate));
    if (minutes == null || minutes <= 0) return null;
    return t("membership.topUpApproxMinutes", {
      minutes: new Intl.NumberFormat(intlLocale()).format(minutes),
    });
  }
  const money = moneyOf(pack);
  const minutes = minutesOf(pack);
  if (!money || minutes <= 0) return null;
  return t("membership.topUpPerMinute", {
    price: formatMinorAmount(Math.round(money.amountMinor / minutes), money.currency),
  });
}

function tileId(pack: CommerceJson, source: TopUpSource): string {
  return source === "credits" ? offeringIdOf(pack) : packSkuOf(pack);
}

export function VoicePackSection(props: {
  embedded?: boolean;
  returnPath?: string;
  onPaid?: () => void;
}) {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<TopUpSource>("minutes");
  const [packs, setPacks] = useState<CommerceJson[]>([]);
  const [methods, setMethods] = useState<CommerceJson[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [methodId, setMethodId] = useState("");
  const [action, setAction] = useState<CheckoutAction | null>(null);
  const [pending, setPending] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [creditRes, methodRes] = await Promise.all([
          api.commerceCatalog(undefined, "ai_credit_pack").catch(() => null),
          api.commerceMethods("USD").catch(() => api.commerceMethods().catch(() => null)),
        ]);
        const nextSource: TopUpSource = "credits";
        let nextPacks = creditPackOfferings(itemsOf(creditRes));
        const methodItems = itemsOf(methodRes);
        if (nextSource === "credits") {
          const payable = new Set(
            payableCurrenciesOf(methodItems).map((code) => code.toUpperCase()),
          );
          if (payable.size > 0) {
            const matched = nextPacks.filter((pack) =>
              payable.has(String(pack.currency ?? "").toUpperCase()),
            );
            if (matched.length > 0) nextPacks = matched;
          }
          nextPacks = [...nextPacks].sort(
            (a, b) => (moneyOf(a)?.amountMinor ?? 0) - (moneyOf(b)?.amountMinor ?? 0),
          );
        }
        setSource(nextSource);
        setPacks(nextPacks);
        setSelectedId(nextPacks[0] ? tileId(nextPacks[0], nextSource) : "");
        setMethods(methodItems);
        setMethodId(methodItems[0] ? methodIdOf(methodItems[0]) : "");
      } catch {
        setPacks([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if ((!pending && action?.kind !== "qr") || !pendingOrderId) return;
    const signal = { cancelled: false };
    void (async () => {
      try {
        const { settled } = await settleCheckoutOrder({
          orderId: pendingOrderId,
          complete: (id) => api.commerceCompleteOrder(id, {}),
          signal,
        });
        if (signal.cancelled) return;
        if (!settled) {
          message.info(t("membership.paymentConfirming"));
          return;
        }
        setPending(false);
        setPendingOrderId("");
        setAction(null);
        await useMembershipStore.getState().fetchMembership();
        message.success(t("membership.topUpPaid"));
        props.onPaid?.();
      } catch (err) {
        if (!signal.cancelled) {
          message.error(err instanceof Error ? err.message : t("membership.busy"));
        }
      }
    })();
    return () => {
      signal.cancelled = true;
    };
  }, [action?.kind, message, pending, pendingOrderId, props.onPaid]);

  const applyPayResult = async (paid: CommerceJson, id: string, successKey: string) => {
    const next = nextCheckoutAction(paid, id);
    if (next.kind === "redirect") {
      rememberCheckoutOrder(id);
      window.location.assign(next.url);
      return;
    }
    if (next.kind === "complete") {
      const status = (paid.order as CommerceJson | undefined)?.status ?? paid.status;
      if (!isPaidLikeOrderStatus(status)) {
        setPendingOrderId(id);
        setPending(true);
        return;
      }
      await useMembershipStore.getState().fetchMembership();
      message.success(t(successKey));
      props.onPaid?.();
      return;
    }
    if (next.kind === "qr") {
      setPendingOrderId(id);
    }
    setAction(next);
  };

  const buy = async () => {
    if (!selectedId) return;
    if (!methodId) {
      message.warning(t("membership.noMethods"));
      return;
    }
    setBusy(true);
    setAction(null);
    setPending(false);
    setPendingOrderId("");
    try {
      await api.acceptCurrentLegalPolicy().catch(() => undefined);
      const order = await api.commerceCreateOrder(
        stripClientPriceFields({
          offeringId: selectedId,
          providerHint: methodId,
          returnUrl: `${window.location.origin}${props.returnPath ?? "/membership"}`,
        }),
      );
      const id = String(order.id ?? order.orderId ?? "");
      const paid = await api.commercePayOrder(
        id,
        stripClientPriceFields({ providerHint: methodId }),
      );
      await applyPayResult(paid, id, "membership.topUpPaid");
    } catch (err) {
      message.error(err instanceof Error ? err.message : t("membership.busy"));
    } finally {
      setBusy(false);
    }
  };

  const selectedPack = packs.find((pack) => tileId(pack, source) === selectedId);
  const selectedMoney = selectedPack ? moneyOf(selectedPack) : null;

  return (
    <div className={`membership-topup${props.embedded ? " membership-topup--embedded" : ""}`}>
      {props.embedded ? (
        <p className="membership-topup__lead">{t("membership.topUpSubtitle")}</p>
      ) : (
        <div className="membership-topup__head">
          <div>
            <h2 className="membership-topup__title">{t("membership.topUpTitle")}</h2>
            <p className="membership-topup__lead">{t("membership.topUpSubtitle")}</p>
          </div>
          <span className="membership-topup__badge">{t("membership.topUpLead")}</span>
        </div>
      )}

      {loading ? (
        <Skeleton active paragraph={{ rows: 2 }} title={false} />
      ) : packs.length === 0 ? (
        <Alert type="info" showIcon message={t("membership.topUpEmpty")} />
      ) : (
        <>
          <div className="membership-topup__grid">
            {packs.map((pack) => {
              const id = tileId(pack, source);
              const selected = id === selectedId;
              const money = moneyOf(pack);
              const hint = tileHint(pack, source);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  className={`membership-topup__tile${
                    selected ? " membership-topup__tile--selected" : ""
                  }`}
                  onClick={() => setSelectedId(id)}
                >
                  {selected ? <CheckCircleFilled className="membership-topup__check" /> : null}
                  <span className="membership-topup__tile-label">{tileLabel(pack, source)}</span>
                  <span className="membership-topup__tile-price">
                    {money ? formatMinorAmount(money.amountMinor, money.currency) : "—"}
                  </span>
                  {hint ? <span className="membership-topup__tile-hint">{hint}</span> : null}
                </button>
              );
            })}
          </div>

          <div className="membership-topup__footer">
            <div>
              <span className="membership-topup__methods-label">{t("membership.methods")}</span>
              {methods.length === 0 ? (
                <Alert
                  type="warning"
                  showIcon
                  message={t("membership.noMethods")}
                  description={t("membership.noMethodsHint")}
                />
              ) : (
                <Radio.Group
                  optionType="button"
                  value={methodId}
                  onChange={(event) => setMethodId(event.target.value)}
                  options={methods.map((item) => ({
                    value: methodIdOf(item),
                    label: friendlyMethodLabel(item),
                  }))}
                />
              )}
            </div>
            <div className="membership-topup__checkout">
              {selectedMoney ? (
                <div className="membership-topup__total">
                  <span>{t("membership.topUpTotal")}</span>
                  <strong>
                    {formatMinorAmount(selectedMoney.amountMinor, selectedMoney.currency)}
                  </strong>
                </div>
              ) : null}
              <Button
                type="primary"
                size="large"
                loading={busy}
                disabled={!selectedId || !methodId}
                onClick={() => void buy()}
              >
                {t("membership.topUpBuy")}
              </Button>
            </div>
          </div>

          {action?.kind === "qr" ? (
            <div className="membership-topup__extra">
              <Paragraph>{t("membership.qr")}</Paragraph>
              <QRCode value={action.qrPayload} size={168} />
            </div>
          ) : null}
          {action?.kind === "manual" ? (
            <Paragraph className="membership-topup__extra">
              {t("membership.manual")}
              <br />
              {action.instructions}
            </Paragraph>
          ) : null}
          {pending ? (
            <Alert
              type="info"
              showIcon
              className="membership-topup__extra"
              message={t("membership.voicePackPending")}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
