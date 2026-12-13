import {
  CheckOutlined,
  MinusOutlined,
  SafetyCertificateOutlined,
  ThunderboltFilled,
  WalletOutlined,
} from "@ant-design/icons";
import { App, Button, Collapse, Segmented } from "antd";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import {
  beginCheckoutReturn,
  checkoutReturnPath,
  hasCheckoutReturnQuery,
  settleCheckoutOrder,
} from "../lib/checkout-return";
import { type CommerceJson, checkoutEntryVisible } from "../lib/commerce";
import { t } from "../lib/i18n";
import { COMPARISON, FAQ_KEYS, PLANS } from "../lib/membership";
import { useMembershipStore } from "../lib/membership-store";
import type { PlanCode } from "../lib/membership-types";
import { navigate } from "../lib/navigate";
import {
  itemsOf,
  moneyOf,
  payableCurrenciesOf,
  pickPlanOffering,
  yearlySavingsPercent,
} from "./catalog-price";
import { CheckoutFlow } from "./checkout-flow";
import { accentStyle, MembershipPlanGrid } from "./membership-plans";
import { VoicePackSection } from "./voice-pack-section";
import "./membership-page.scss";

type TierKey = "pro" | "ultra" | "enterprise";

function planLabelKey(plan: PlanCode): string {
  if (plan === "ultra") return "membership.planUltra";
  if (plan === "enterprise") return "membership.planEnterprise";
  if (plan === "pro") return "membership.planPro";
  return "membership.planTrial";
}

function displayValue(value: string): string {
  if (value.startsWith("membership.")) return t(value);
  return value;
}

function CompareValue({ value }: { value: boolean | string }) {
  if (value === true) return <CheckOutlined className="membership-compare__yes" />;
  if (value === false) return <MinusOutlined className="membership-compare__no" />;
  return <span>{displayValue(value)}</span>;
}

function useSearchString(): string {
  const [search, setSearch] = useState(() => window.location.search);
  useEffect(() => {
    const sync = () => setSearch(window.location.search);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  return search;
}

export function MembershipScreen() {
  const { message } = App.useApp();
  const search = useSearchString();
  const searchParams = new URLSearchParams(search);
  const user = useAuthStore((s) => s.user);
  const openLoginPrompt = useAuthStore((s) => s.openLoginPrompt);
  const signedIn = Boolean(user);
  const [yearly, setYearly] = useState(true);
  const [purchasesOpen, setPurchasesOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<"pro" | "ultra" | null>(null);
  const [catalogItems, setCatalogItems] = useState<CommerceJson[] | null>(null);
  const [payCurrencies, setPayCurrencies] = useState<string[]>([]);

  const membership = useMembershipStore((s) => s.membership);
  const currentPlan = useMembershipStore((s) => s.effectivePlan)();
  const monetizationHosted = membership?.monetization === "hosted" || import.meta.env.DEV;
  const paidPlan =
    signedIn && (currentPlan === "pro" || currentPlan === "ultra" || currentPlan === "enterprise");
  const featuredKey: TierKey = paidPlan ? (currentPlan as TierKey) : "ultra";

  const proMonth = catalogItems
    ? pickPlanOffering(catalogItems, "pro", "month", payCurrencies)
    : undefined;
  const proYear = catalogItems
    ? pickPlanOffering(catalogItems, "pro", "year", payCurrencies)
    : undefined;
  const monthMoney = proMonth ? moneyOf(proMonth) : null;
  const yearMoney = proYear ? moneyOf(proYear) : null;
  const savePercent =
    monthMoney && yearMoney && monthMoney.currency === yearMoney.currency
      ? yearlySavingsPercent(monthMoney.amountMinor, yearMoney.amountMinor, monthMoney.currency)
      : null;

  useEffect(() => {
    if (!signedIn) {
      setPurchasesOpen(true);
      setCatalogItems([]);
      return;
    }
    void useMembershipStore.getState().fetchMembership();
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    // Catalog requires a session. Calling it signed-out 401s and the API client sends the user to login.
    void (async () => {
      try {
        const [catalog, methodRes] = await Promise.all([
          api.commerceCatalog(),
          api.commerceMethods().catch(() => null),
        ]);
        if (cancelled) return;
        setCatalogItems(itemsOf(catalog));
        setPayCurrencies(payableCurrenciesOf(itemsOf(methodRes)));
      } catch {
        if (!cancelled) {
          setCatalogItems([]);
          setPayCurrencies([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn) {
      setPurchasesOpen(true);
      return;
    }
    if (!monetizationHosted) {
      setPurchasesOpen(false);
      return;
    }
    void api
      .commerceMethods()
      .then((payload) => {
        const items = Array.isArray(payload.items)
          ? payload.items
          : Array.isArray(payload)
            ? payload
            : [];
        setPurchasesOpen(
          checkoutEntryVisible({ paymentsMode: "platform", methodCount: items.length }),
        );
      })
      .catch((err: unknown) => {
        const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
        setPurchasesOpen(
          code !== "PAYMENT_PROVIDER_UNAVAILABLE" &&
            code !== "NOT_FOUND" &&
            code !== "COMMERCE_DISABLED",
        );
      });
  }, [monetizationHosted, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    const params = new URLSearchParams(search);
    const started = beginCheckoutReturn(params);
    if (hasCheckoutReturnQuery(params)) {
      navigate(checkoutReturnPath("/membership", params));
    }
    if (!started.shouldComplete || !started.orderId) return;
    const orderId = started.orderId;
    const signal = { cancelled: false };
    void (async () => {
      try {
        const { settled } = await settleCheckoutOrder({
          orderId,
          complete: (id) => api.commerceCompleteOrder(id, {}),
          signal,
        });
        if (signal.cancelled) return;
        if (!settled) {
          message.info(t("membership.paymentConfirming"));
          return;
        }
        await useMembershipStore.getState().fetchMembership();
        message.success(t("membership.returnComplete"));
      } catch (err) {
        if (!signal.cancelled) {
          message.error(err instanceof Error ? err.message : t("membership.busy"));
        }
      }
    })();
    return () => {
      signal.cancelled = true;
    };
  }, [message, search, signedIn]);

  const buyPlan = (planKey: string) => {
    if (planKey === "enterprise") {
      message.info(t("membership.enterpriseHint"));
      return;
    }
    if (!signedIn) {
      openLoginPrompt();
      return;
    }
    if (planKey === "pro" || planKey === "ultra") setCheckoutPlan(planKey);
  };

  return (
    <div className="membership">
      <section className="membership-hero">
        <div className="membership-hero__inner">
          {signedIn && currentPlan !== "none" ? (
            <span className="membership-hero__pill">
              <span className="membership-hero__dot" />
              {t("membership.yourPlan")}
              <strong>{t(planLabelKey(currentPlan))}</strong>
            </span>
          ) : null}
          <h1 className="membership-hero__title">{t("membership.heroTitle")}</h1>
          <p className="membership-hero__lead">{t("membership.heroLead")}</p>
          {searchParams.get("from") === "oer" ? (
            <p className="membership-hero__note">{t("membership.oerFromCourse")}</p>
          ) : null}
          <Segmented
            className="membership-billing"
            value={yearly ? "year" : "month"}
            onChange={(value) => setYearly(value === "year")}
            options={[
              { value: "month", label: t("membership.monthly") },
              {
                value: "year",
                label: (
                  <>
                    {t("membership.yearly")}
                    {savePercent != null ? (
                      <span className="membership-billing__save">
                        {t("membership.saveComputed", { percent: savePercent })}
                      </span>
                    ) : null}
                  </>
                ),
              },
            ]}
          />
        </div>
      </section>

      <div className="membership-container">
        <MembershipPlanGrid
          yearly={yearly}
          signedIn={signedIn}
          currentPlan={currentPlan}
          catalogItems={catalogItems}
          payCurrencies={payCurrencies}
          purchasesOpen={purchasesOpen}
          onBuy={buyPlan}
        />

        <ul className="membership-trust">
          <li>
            <SafetyCertificateOutlined /> {t("membership.trustRefund")}
          </li>
          <li>
            <ThunderboltFilled /> {t("membership.trustTrial")}
          </li>
          <li>
            <WalletOutlined /> {t("membership.trustSeats")}
          </li>
        </ul>

        {purchasesOpen && signedIn ? (
          <section id="top-up" className="membership-section">
            <VoicePackSection />
          </section>
        ) : null}

        <section className="membership-section">
          <div className="membership-section__head">
            <h2 className="membership-section__title">{t("membership.compareTitle")}</h2>
            <p className="membership-section__lead">{t("membership.compareLead")}</p>
          </div>
          <div className="membership-compare">
            <div className="membership-compare__table">
              <div className="membership-compare__row membership-compare__row--head">
                <div className="membership-compare__cell membership-compare__cell--label">
                  {t("membership.feature")}
                </div>
                {PLANS.map((plan) => (
                  <div
                    key={plan.key}
                    style={accentStyle(plan.key)}
                    className={`membership-compare__cell membership-compare__plan${
                      plan.key === featuredKey ? " membership-compare__cell--emph" : ""
                    }`}
                  >
                    <span className="membership-compare__plan-dot" />
                    {t(plan.nameKey)}
                    {signedIn && currentPlan === plan.key ? (
                      <span className="membership-compare__plan-sub">
                        {t("membership.current")}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
              {COMPARISON.map((row) => (
                <div key={row.labelKey} className="membership-compare__row">
                  <div className="membership-compare__cell membership-compare__cell--label">
                    {t(row.labelKey)}
                  </div>
                  {PLANS.map((plan) => (
                    <div
                      key={plan.key}
                      style={accentStyle(plan.key)}
                      className={`membership-compare__cell${
                        plan.key === featuredKey ? " membership-compare__cell--emph" : ""
                      }`}
                    >
                      <CompareValue value={row[plan.key]} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="membership-section membership-faq">
          <div className="membership-section__head">
            <h2 className="membership-section__title">{t("membership.faqTitle")}</h2>
          </div>
          <Collapse
            accordion
            bordered={false}
            expandIconPlacement="end"
            className="membership-faq__list"
            items={FAQ_KEYS.map((faq, i) => ({
              key: String(i),
              label: t(faq.q),
              children: t(faq.a),
            }))}
          />
          {paidPlan ? null : (
            <div className="membership-cta">
              <div>
                <h2>{t("membership.ctaTitle")}</h2>
                <p>{t("membership.ctaLead")}</p>
              </div>
              <Button size="large" onClick={() => buyPlan("pro")}>
                {t("membership.ctaTrial")}
              </Button>
            </div>
          )}
        </section>
      </div>

      <CheckoutFlow
        open={checkoutPlan != null}
        planKey={checkoutPlan}
        yearly={yearly}
        onClose={() => setCheckoutPlan(null)}
      />
    </div>
  );
}
