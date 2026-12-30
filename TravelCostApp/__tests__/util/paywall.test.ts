import type { PurchasesPackage } from "react-native-purchases";

const mockPurchases = {
  getOfferings: jest.fn(),
  checkTrialOrIntroductoryPriceEligibility: jest.fn(),
  purchasePackage: jest.fn(),
  INTRO_ELIGIBILITY_STATUS: { INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2 },
  PURCHASES_ERROR_CODE: { PAYMENT_PENDING_ERROR: "20" },
};
jest.mock("react-native-purchases", () => ({
  __esModule: true,
  get default() {
    return mockPurchases;
  },
}));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  ENTITLEMENT_ID: "Premium",
}));

import {
  buildPlans,
  buyPlan,
  fetchPlans,
  freeExpensesToWarnAbout,
} from "../../util/paywall";

const week = {
  price: 0,
  priceString: "$0.00",
  cycles: 1,
  period: "P1W",
  periodUnit: "WEEK",
  periodNumberOfUnits: 1,
};

function pkg(
  packageType: string,
  price: number,
  product: Record<string, unknown> = {}
): PurchasesPackage {
  return {
    identifier: packageType,
    packageType,
    product: {
      identifier: `premium_${packageType}`,
      price,
      priceString: `$${price}`,
      currencyCode: "USD",
      introPrice: null,
      ...product,
    },
  } as unknown as PurchasesPackage;
}

const monthly = pkg("MONTHLY", 1.99, {
  subscriptionPeriod: "P1M",
  introPrice: week,
});
const yearly = pkg("ANNUAL", 14.99, {
  subscriptionPeriod: "P1Y",
  pricePerMonthString: "$1.24",
});
const lifetime = pkg("LIFETIME", 44.99);

describe("Premium plans", () => {
  beforeEach(() => jest.clearAllMocks());

  it("offers yearly first, with the real saving against the monthly plan", () => {
    const plans = buildPlans([lifetime, monthly, yearly]);

    expect(plans.map(({ kind }) => kind)).toEqual([
      "yearly",
      "monthly",
      "lifetime",
    ]);
    // 14.99 against 12 x 1.99 = 23.88
    expect(plans[0]).toMatchObject({
      savedPercent: 37,
      pricePerMonth: "$1.24",
    });
    expect(plans[1].savedPercent).toBeNull();
  });

  it("claims no saving without a monthly plan or when yearly is no cheaper", () => {
    expect(buildPlans([yearly])[0].savedPercent).toBeNull();
    expect(
      buildPlans([
        monthly,
        pkg("ANNUAL", 23.5, { subscriptionPeriod: "P1Y" }),
      ])[0].savedPercent
    ).toBeNull();
  });

  it("knows plans with custom package names by their period", () => {
    const plans = buildPlans([
      pkg("CUSTOM", 1.99, { subscriptionPeriod: "P1M" }),
      pkg("CUSTOM", 44.99, { subscriptionPeriod: null }),
    ]);
    expect(plans.map(({ kind }) => kind)).toEqual(["monthly", "lifetime"]);
  });

  it("promises the free trial only to those who still get it", async () => {
    mockPurchases.getOfferings.mockResolvedValue({
      current: { availablePackages: [yearly, monthly] },
    });
    const trialDays = async (status: number) => {
      mockPurchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({
        premium_MONTHLY: { status },
      });
      return (await fetchPlans()).map((plan) => plan.trialDays);
    };

    expect(await trialDays(2)).toEqual([0, 7]);
    expect(await trialDays(1)).toEqual([0, 0]);
    expect(await trialDays(0)).toEqual([0, 0]);

    mockPurchases.checkTrialOrIntroductoryPriceEligibility.mockRejectedValue(
      new Error("offline")
    );
    expect((await fetchPlans()).map((plan) => plan.trialDays)).toEqual([0, 0]);
  });

  it("fails loudly when the App Store names no plan", async () => {
    mockPurchases.getOfferings.mockResolvedValue({ current: null });
    await expect(fetchPlans()).rejects.toThrow();
  });
});

describe("Buying a plan", () => {
  const [plan] = buildPlans([yearly]);

  it("tells the outcomes of the App Store apart", async () => {
    const premium = { entitlements: { active: { Premium: {} } } };
    mockPurchases.purchasePackage.mockResolvedValueOnce({
      customerInfo: premium,
    });
    expect(await buyPlan(plan)).toEqual({
      outcome: "premium",
      customerInfo: premium,
    });

    mockPurchases.purchasePackage.mockResolvedValueOnce({
      customerInfo: { entitlements: { active: {} } },
    });
    expect(await buyPlan(plan)).toEqual({ outcome: "inactive" });

    mockPurchases.purchasePackage.mockRejectedValueOnce({
      userCancelled: true,
    });
    expect(await buyPlan(plan)).toEqual({ outcome: "cancelled" });

    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: "20" });
    expect(await buyPlan(plan)).toEqual({ outcome: "pending" });

    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: "10" });
    await expect(buyPlan(plan)).rejects.toEqual({ code: "10" });
  });
});

describe("Free Expenses left", () => {
  it("warns only when they run low, and never below zero", () => {
    expect(freeExpensesToWarnAbout(474)).toBeNull();
    expect(freeExpensesToWarnAbout(475)).toBe(25);
    expect(freeExpensesToWarnAbout(499)).toBe(1);
    expect(freeExpensesToWarnAbout(640)).toBe(0);
  });
});
