import {
  BankOutlined,
  CheckCircleFilled,
  CheckOutlined,
  CrownFilled,
  CustomerServiceOutlined,
  RocketFilled,
} from "@ant-design/icons";
import { Button } from "antd";
import type { CSSProperties, ReactNode } from "react";
import type { CommerceJson } from "../lib/commerce";
import { t } from "../lib/i18n";
import { COMPARISON, PLANS, type PlanFeature } from "../lib/membership";
import type { PlanCode } from "../lib/membership-types";
import {
  formatMinorAmount,
  formatMonthlyEquivalent,
  moneyOf,
  pickPlanOffering,
} from "./catalog-price";

type PlanKey = (typeof PLANS)[number]["key"];
type TierKey = "pro" | "ultra" | "enterprise";

const PLAN_ACCENT: Record<PlanKey, string> = {
  pro: "#2563eb",
  ultra: "#ea580c",
  enterprise: "#4338ca",
};

const PLAN_ICONS: Record<PlanKey, ReactNode> = {
  pro: <CrownFilled />,
  ultra: <RocketFilled />,
  enterprise: <BankOutlined />,
};

const PREVIOUS_TIER: Partial<Record<TierKey, TierKey>> = { ultra: "pro", enterprise: "ultra" };

const EVERYTHING_IN: Partial<Record<TierKey, string>> = {
  ultra: "membership.everythingInPro",
  enterprise: "membership.everythingInUltra",
};

export function planRank(key: string): number {
  if (key === "enterprise") return 4;
  if (key === "ultra") return 3;
  if (key === "pro") return 2;
  if (key === "trial") return 1;
  return 0;
}

export function accentStyle(key: PlanKey): CSSProperties {
  return { "--plan-accent": PLAN_ACCENT[key] } as CSSProperties;
}

function displayValue(value: string): string {
  if (value.startsWith("membership.")) return t(value);
  return value;
}

function featureRows(planKey: TierKey, orderedKeys: readonly string[]) {
  const previous = PREVIOUS_TIER[planKey];
  const source = previous
    ? COMPARISON.filter((row) => row[planKey] !== false && row[planKey] !== row[previous])
    : orderedKeys
        .map((key) => COMPARISON.find((row) => row.labelKey === key))
        .filter((row): row is PlanFeature => row != null && row[planKey] !== false);
  return source.map((row) => {
    const value = row[planKey];
    return {
      labelKey: row.labelKey,
      value: typeof value === "string" ? displayValue(value) : null,
    };
  });
}

function PlanPrice(props: {
  planKey: TierKey;
  yearly: boolean;
  items: CommerceJson[] | null;
  currencies: string[];
}) {
  if (props.planKey === "enterprise") {
    return (
      <div className="membership-plan__price">
        <span className="membership-plan__amount membership-plan__amount--text">
          {t("membership.customPricing")}
        </span>
        <div className="membership-plan__price-note">{t("membership.enterprisePriceNote")}</div>
      </div>
    );
  }
  const offering = props.items
    ? pickPlanOffering(
        props.items,
        props.planKey,
        props.yearly ? "year" : "month",
        props.currencies,
      )
    : undefined;
  const money = offering ? moneyOf(offering) : null;
  const monthOffering =
    props.yearly && props.items
      ? pickPlanOffering(props.items, props.planKey, "month", props.currencies)
      : undefined;
  const monthMoney = monthOffering ? moneyOf(monthOffering) : null;
  return (
    <div className="membership-plan__price">
      <div className="membership-plan__amount-row">
        <span
          className={`membership-plan__amount${money ? "" : " membership-plan__amount--empty"}`}
        >
          {money ? formatMinorAmount(money.amountMinor, money.currency) : "—"}
        </span>
        {money ? (
          <span className="membership-plan__period">
            {props.yearly ? t("membership.perYear") : t("membership.perMonth")}
          </span>
        ) : null}
      </div>
      <div className="membership-plan__price-note">
        {money && props.yearly
          ? t("membership.yearlyEquiv", {
              price: formatMonthlyEquivalent(money.amountMinor, money.currency),
            })
          : t("membership.billingMonthlyNote")}
      </div>
      {money && props.yearly && monthMoney ? (
        <div className="membership-plan__price-note">
          {t("membership.orMonthly", {
            price: formatMinorAmount(monthMoney.amountMinor, monthMoney.currency),
          })}
        </div>
      ) : null}
    </div>
  );
}

export function MembershipPlanGrid(props: {
  yearly: boolean;
  signedIn: boolean;
  currentPlan: PlanCode;
  catalogItems: CommerceJson[] | null;
  payCurrencies: string[];
  purchasesOpen: boolean;
  flat?: boolean;
  onBuy: (planKey: string) => void;
}) {
  const paidPlan =
    props.signedIn &&
    (props.currentPlan === "pro" ||
      props.currentPlan === "ultra" ||
      props.currentPlan === "enterprise");
  const featuredKey: TierKey = paidPlan ? (props.currentPlan as TierKey) : "ultra";

  return (
    <div className={`membership-plans${props.flat ? " membership-plans--flat" : ""}`}>
      {PLANS.map((plan) => {
        const isCurrent =
          props.signedIn &&
          (props.currentPlan === plan.key || (props.currentPlan === "trial" && plan.key === "pro"));
        const isIncluded =
          props.signedIn && !isCurrent && planRank(props.currentPlan) > planRank(plan.key);
        const featured = plan.key === featuredKey;
        const ribbon = isCurrent
          ? t("membership.currentPlan")
          : featured && !paidPlan
            ? t("membership.mostPopular")
            : null;
        const lead = EVERYTHING_IN[plan.key];
        return (
          <article
            key={plan.key}
            className={`membership-plan${featured ? " membership-plan--featured" : ""}`}
            style={accentStyle(plan.key)}
          >
            {ribbon ? <div className="membership-plan__ribbon">{ribbon}</div> : null}
            <header className="membership-plan__head">
              <span className="membership-plan__icon">{PLAN_ICONS[plan.key]}</span>
              <div className="membership-plan__titles">
                <h3 className="membership-plan__name">
                  {t(plan.nameKey)}
                  {isIncluded ? (
                    <span className="membership-plan__tag">{t("membership.includedShort")}</span>
                  ) : null}
                </h3>
                <p className="membership-plan__desc">{t(plan.descKey)}</p>
              </div>
            </header>
            <PlanPrice
              planKey={plan.key}
              yearly={props.yearly}
              items={props.catalogItems}
              currencies={props.payCurrencies}
            />
            <div className="membership-plan__action">
              <PlanAction
                planKey={plan.key}
                ctaKey={plan.ctaKey}
                isCurrent={isCurrent}
                isIncluded={isIncluded}
                featured={featured}
                purchasesOpen={props.purchasesOpen}
                onBuy={props.onBuy}
              />
            </div>
            <div className="membership-plan__divider" />
            <ul className="membership-plan__features">
              {lead ? <li className="membership-plan__features-lead">{t(lead)}</li> : null}
              {featureRows(plan.key, plan.features).map((row) => (
                <li key={row.labelKey} className="membership-plan__feature">
                  <CheckOutlined />
                  <span className="membership-plan__feature-label">{t(row.labelKey)}</span>
                  {row.value ? (
                    <span className="membership-plan__feature-value">{row.value}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}

function PlanAction(props: {
  planKey: TierKey;
  ctaKey: string;
  isCurrent: boolean;
  isIncluded: boolean;
  featured: boolean;
  purchasesOpen: boolean;
  onBuy: (planKey: string) => void;
}) {
  if (props.isCurrent) {
    return (
      <div className="membership-plan__status membership-plan__status--current" role="status">
        <CheckCircleFilled />
        {t("membership.currentPlan")}
      </div>
    );
  }
  if (props.isIncluded) {
    return (
      <div className="membership-plan__status membership-plan__status--included" role="status">
        <CheckCircleFilled />
        {t("membership.includedInPlan")}
      </div>
    );
  }
  if (props.planKey === "enterprise") {
    return (
      <Button
        block
        size="large"
        icon={<CustomerServiceOutlined />}
        onClick={() => props.onBuy(props.planKey)}
      >
        {t(props.ctaKey)}
      </Button>
    );
  }
  return (
    <Button
      block
      size="large"
      type={props.featured ? "primary" : "default"}
      className={props.featured ? "membership-plan__btn--accent" : undefined}
      disabled={!props.purchasesOpen}
      onClick={() => props.onBuy(props.planKey)}
    >
      {t(props.ctaKey)}
    </Button>
  );
}
