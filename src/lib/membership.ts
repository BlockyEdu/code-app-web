export interface PlanFeature {
  labelKey: string;
  pro: boolean | string;
  ultra: boolean | string;
  enterprise: boolean | string;
}

export const PLANS = [
  {
    key: "pro",
    nameKey: "membership.planPro",
    descKey: "membership.proDesc",
    ctaKey: "membership.upgradePro",
    color: "#2563eb",
    highlight: true,
    features: [
      "membership.featCloudRun",
      "membership.featCopilot",
      "membership.featStudents",
      "membership.featArtifacts",
      "membership.featStorage",
      "membership.featCodeDaily",
      "membership.featAiPoints",
      "membership.featSpeakingApprox",
    ],
  },
  {
    key: "ultra",
    nameKey: "membership.planUltra",
    descKey: "membership.ultraDesc",
    ctaKey: "membership.upgradeUltra",
    color: "#ea580c",
    highlight: false,
    features: [
      "membership.featCloudRun",
      "membership.featCopilot",
      "membership.featTutor",
      "membership.featStudents",
      "membership.featArtifacts",
      "membership.featStorage",
      "membership.featCodeDaily",
      "membership.featAiPoints",
      "membership.featSpeakingApprox",
      "membership.featAiDiscount",
    ],
  },
  {
    key: "enterprise",
    nameKey: "membership.planEnterprise",
    descKey: "membership.enterpriseDesc",
    ctaKey: "membership.enterpriseCta",
    color: "#0b2b6b",
    highlight: false,
    features: [
      "membership.featCloudRun",
      "membership.featCopilot",
      "membership.featTutor",
      "membership.enterpriseDesc",
    ],
  },
] as const;

export const COMPARISON: PlanFeature[] = [
  { labelKey: "membership.featStudents", pro: "5", ultra: "20", enterprise: "200+" },
  { labelKey: "membership.featArtifacts", pro: "10", ultra: "50", enterprise: "200+" },
  { labelKey: "membership.featStorage", pro: "50 MiB", ultra: "250 MiB", enterprise: "2 GiB+" },
  { labelKey: "membership.featCodeDaily", pro: "20", ultra: "80", enterprise: "400+" },
  // Display estimates. Must match spec/edu-membership-monetization-spec.md §2 (points ÷ R = 25).
  {
    labelKey: "membership.featAiPoints",
    pro: "5,000",
    ultra: "20,000",
    enterprise: "membership.customValue",
  },
  {
    labelKey: "membership.featSpeakingApprox",
    pro: "≈200",
    ultra: "≈1,000",
    enterprise: "membership.customValue",
  },
  {
    labelKey: "membership.featAiDiscount",
    pro: "—",
    ultra: "membership.aiDiscountOff",
    enterprise: "membership.customValue",
  },
  { labelKey: "membership.featCopilot", pro: true, ultra: true, enterprise: true },
  { labelKey: "membership.featTutor", pro: false, ultra: true, enterprise: true },
  { labelKey: "membership.featCloudRun", pro: true, ultra: true, enterprise: true },
];

export const TESTIMONIALS: unknown[] = [];

export const FAQ_KEYS = [
  { q: "membership.faqTrialQ", a: "membership.faqTrialA" },
  { q: "membership.faqVoiceQ", a: "membership.faqVoiceA" },
  { q: "membership.faqPayQ", a: "membership.faqPayA" },
  { q: "membership.faqRefundQ", a: "membership.faqRefundA" },
] as const;

export function isCommercialPlanKey(key: string): key is "pro" | "ultra" | "enterprise" {
  return key === "pro" || key === "ultra" || key === "enterprise";
}
