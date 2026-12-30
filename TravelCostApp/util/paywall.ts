import Purchases, {
  type CustomerInfo,
  type PurchasesPackage,
} from "react-native-purchases";

import { MAX_EXPENSES_PERTRIP_NONPREMIUM } from "../confAppConstants";
import { ENTITLEMENT_ID } from "../components/Premium/PremiumConstants";

/** What sent someone to the Premium page. It picks the headline and names the step in analytics. */
export const PAYWALL_SOURCES = [
  "settings",
  "premium_status",
  "banner",
  "first_expenses",
  "first_day",
  "budget_limit",
  "nomad_limit",
  "expense_limit",
  "custom_categories",
  "exchange_rate",
] as const;

export type PaywallSource = (typeof PAYWALL_SOURCES)[number];

export type PaywallParams = {
  source?: PaywallSource;
  /** Where to go on after buying, instead of back. */
  next?: { screen: string; params?: object };
};

export function openPaywall(
  navigation: { navigate: (screen: string, params?: object) => void },
  source: PaywallSource,
  next?: PaywallParams["next"]
) {
  navigation.navigate("Paywall", next ? { source, next } : { source });
}

/** From here on the expense form counts down. */
const WARN_EXPENSES_LEFT = 25;

/** Free expenses left in a budget once they run low, null while there are plenty. */
export function freeExpensesToWarnAbout(expenseCount: number): number | null {
  const left = Math.max(MAX_EXPENSES_PERTRIP_NONPREMIUM - expenseCount, 0);
  return left <= WARN_EXPENSES_LEFT ? left : null;
}

export type PlanKind = "yearly" | "monthly" | "lifetime";

export type Plan = {
  kind: PlanKind;
  id: string;
  pkg: PurchasesPackage;
  /** What the App Store charges, already formatted. */
  price: string;
  /** Yearly only: the same price per month, already formatted. */
  pricePerMonth: string | null;
  /** Yearly only: percent saved against twelve months of the monthly plan. */
  savedPercent: number | null;
  /** Free days this Apple Account really gets, 0 without a trial. */
  trialDays: number;
};

const PLAN_ORDER: PlanKind[] = ["yearly", "monthly", "lifetime"];
/** A smaller saving is no argument. */
const MIN_SAVED_PERCENT = 5;
const DAYS_PER_UNIT = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

function planKind({ packageType, product }: PurchasesPackage): PlanKind | null {
  const period = product.subscriptionPeriod;
  if (packageType === "ANNUAL" || period === "P1Y") return "yearly";
  if (packageType === "MONTHLY" || period === "P1M") return "monthly";
  if (packageType === "LIFETIME" || !period) return "lifetime";
  return null;
}

/** Length of the free trial the product comes with, whoever asks. */
export function trialDaysOf({ product }: PurchasesPackage): number {
  const intro = product.introPrice;
  if (!intro || intro.price !== 0) return 0;
  return (
    (DAYS_PER_UNIT[intro.periodUnit?.toUpperCase()] ?? 0) *
    intro.periodNumberOfUnits *
    (intro.cycles || 1)
  );
}

function savedPercent(
  yearly: PurchasesPackage,
  monthly?: PurchasesPackage
): number | null {
  if (!monthly || monthly.product.currencyCode !== yearly.product.currencyCode)
    return null;
  const percent = Math.floor(
    (1 - yearly.product.price / (monthly.product.price * 12)) * 100
  );
  return percent >= MIN_SAVED_PERCENT ? percent : null;
}

/** The plans in the order they are offered. `trialIds`: products this Apple Account can still try for free. */
export function buildPlans(
  packages: PurchasesPackage[],
  trialIds: ReadonlySet<string> = new Set()
): Plan[] {
  const byKind = new Map<PlanKind, PurchasesPackage>();
  for (const pkg of packages) {
    const kind = planKind(pkg);
    if (kind && !byKind.has(kind)) byKind.set(kind, pkg);
  }
  return PLAN_ORDER.flatMap((kind) => {
    const pkg = byKind.get(kind);
    if (!pkg) return [];
    const { product } = pkg;
    const isYearly = kind === "yearly";
    return {
      kind,
      id: product.identifier,
      pkg,
      price: product.priceString,
      pricePerMonth: isYearly ? (product.pricePerMonthString ?? null) : null,
      savedPercent: isYearly ? savedPercent(pkg, byKind.get("monthly")) : null,
      trialDays: trialIds.has(product.identifier) ? trialDaysOf(pkg) : 0,
    };
  });
}

/** Everyone gets the trial of a subscription group once. When in doubt, promise none. */
async function fetchTrialIds(
  packages: PurchasesPackage[]
): Promise<Set<string>> {
  const ids = packages
    .filter((pkg) => trialDaysOf(pkg) > 0)
    .map(({ product }) => product.identifier);
  if (ids.length === 0) return new Set();
  try {
    const eligibility =
      await Purchases.checkTrialOrIntroductoryPriceEligibility(ids);
    const { INTRO_ELIGIBILITY_STATUS_ELIGIBLE } =
      Purchases.INTRO_ELIGIBILITY_STATUS;
    return new Set(
      ids.filter(
        (id) => eligibility[id]?.status === INTRO_ELIGIBILITY_STATUS_ELIGIBLE
      )
    );
  } catch {
    return new Set();
  }
}

/** Throws when the App Store names no plan. */
export async function fetchPlans(): Promise<Plan[]> {
  const offerings = await Purchases.getOfferings();
  const packages = offerings.current?.availablePackages ?? [];
  const plans = buildPlans(packages, await fetchTrialIds(packages));
  if (plans.length === 0) throw new Error("no Premium plans on offer");
  return plans;
}

export type PurchaseResult =
  | { outcome: "premium"; customerInfo: CustomerInfo }
  /** Paid, but Premium did not switch on yet. */
  | { outcome: "inactive" }
  /** Ask to Buy: a parent or guardian still has to approve it. */
  | { outcome: "pending" }
  | { outcome: "cancelled" };

export function hasPremium(customerInfo: CustomerInfo): boolean {
  return customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
}

/** Throws when the App Store did not confirm the purchase. */
export async function buyPlan(plan: Plan): Promise<PurchaseResult> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
    return hasPremium(customerInfo)
      ? { outcome: "premium", customerInfo }
      : { outcome: "inactive" };
  } catch (error) {
    if (error?.userCancelled) return { outcome: "cancelled" };
    if (error?.code === Purchases.PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      return { outcome: "pending" };
    }
    throw error;
  }
}
