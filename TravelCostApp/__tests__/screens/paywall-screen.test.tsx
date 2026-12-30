import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

const mockPurchases = {
  getOfferings: jest.fn(),
  checkTrialOrIntroductoryPriceEligibility: jest.fn(),
  purchasePackage: jest.fn(),
  restorePurchases: jest.fn(),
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
jest.mock("../../util/trial-reminder", () => ({
  ...jest.requireActual("../../util/trial-reminder"),
  syncTrialReminder: jest.fn(async () => null),
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light", Medium: "Medium" },
  NotificationFeedbackType: { Success: "Success" },
}));

import PaywallScreen from "../../components/Premium/PayWall";
import { en } from "../../i18n/supportedLanguages";
import type { PaywallParams } from "../../util/paywall";
import { syncTrialReminder } from "../../util/trial-reminder";
import { trackEvent } from "../../util/vexo-tracking";
import { renderWithAppProviders } from "../fixtures/app-providers";

const pkg = (packageType: string, price: number, product = {}) => ({
  identifier: packageType,
  packageType,
  product: {
    identifier: packageType,
    price,
    priceString: `$${price}`,
    currencyCode: "USD",
    introPrice: null,
    ...product,
  },
});
const packages = [
  pkg("MONTHLY", 1.99, {
    subscriptionPeriod: "P1M",
    introPrice: {
      price: 0,
      cycles: 1,
      periodUnit: "WEEK",
      periodNumberOfUnits: 1,
    },
  }),
  pkg("ANNUAL", 14.99, {
    subscriptionPeriod: "P1Y",
    pricePerMonthString: "$1.24",
  }),
  pkg("LIFETIME", 44.99),
];
const premium = (entitlement = {}) => ({
  entitlements: { active: { Premium: entitlement } },
});

async function openScreen(params: PaywallParams = {}) {
  const navigation = { goBack: jest.fn(), replace: jest.fn() };
  const checkPremium = jest.fn(async () => true);
  const screen = renderWithAppProviders(
    <PaywallScreen navigation={navigation} route={{ params }} />,
    { user: { checkPremium } }
  );
  await waitFor(() => expect(screen.queryByTestId("paywall-loading")).toBeNull());
  return { screen, navigation, checkPremium };
}

describe("Premium page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPurchases.getOfferings.mockResolvedValue({
      current: { availablePackages: packages },
    });
    mockPurchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({
      MONTHLY: { status: 2 },
    });
  });

  it("starts with the yearly plan and names the full amount next to the button", async () => {
    const { screen } = await openScreen();

    expect(
      screen.getByTestId("paywall-plan-yearly").props.accessibilityState.checked
    ).toBe(true);
    expect(screen.getByText("Save 37%")).toBeTruthy();
    expect(screen.getByTestId("paywall-terms")).toHaveTextContent(
      /^\$14\.99 per year\. Renews until you cancel/
    );
    expect(screen.queryByTestId("paywall-timeline")).toBeNull();
  });

  it("shows the days of the free trial once a plan with a trial is chosen", async () => {
    const { screen } = await openScreen();
    fireEvent.press(screen.getByTestId("paywall-plan-monthly"));

    expect(screen.getByTestId("paywall-timeline")).toBeTruthy();
    expect(screen.getByText("Try 7 days free")).toBeTruthy();
    expect(screen.getByTestId("paywall-terms")).toHaveTextContent(
      /^7 days free, then \$1\.99 per month\./
    );
  });

  it("promises no trial to someone who already had one", async () => {
    mockPurchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({
      MONTHLY: { status: 1 },
    });
    const { screen } = await openScreen();
    fireEvent.press(screen.getByTestId("paywall-plan-monthly"));

    expect(screen.queryByTestId("paywall-timeline")).toBeNull();
    expect(screen.queryByText(/free/)).toBeNull();
    expect(screen.getByText(en.paywallBuy)).toBeTruthy();
  });

  it("talks about the limit that opened it", async () => {
    const { screen } = await openScreen({ source: "budget_limit" });

    expect(screen.getByText("Your 2 free budgets are in use")).toBeTruthy();
    expect(trackEvent).toHaveBeenCalledWith("paywall_viewed", {
      source: "budget_limit",
    });
  });

  it("goes on to the blocked step after buying", async () => {
    mockPurchases.purchasePackage.mockResolvedValue({
      customerInfo: premium(),
    });
    const { screen, navigation, checkPremium } = await openScreen({
      source: "custom_categories",
      next: { screen: "CategoryEditor", params: { pickAfterSave: true } },
    });
    fireEvent.press(screen.getByTestId("paywall-buy"));

    fireEvent.press(await screen.findByTestId("paywall-continue"));
    expect(checkPremium).toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith("CategoryEditor", {
      pickAfterSave: true,
    });
    expect(trackEvent).toHaveBeenCalledWith(
      "package_purchased",
      expect.objectContaining({ source: "custom_categories", plan: "yearly" })
    );
    expect(syncTrialReminder).not.toHaveBeenCalled();
  });

  it("sets the reminder after starting a trial", async () => {
    mockPurchases.purchasePackage.mockResolvedValue({
      customerInfo: premium({
        periodType: "TRIAL",
        willRenew: true,
        expirationDate: "2026-01-08T09:00:00.000Z",
      }),
    });
    const { screen } = await openScreen();
    fireEvent.press(screen.getByTestId("paywall-plan-monthly"));
    fireEvent.press(screen.getByTestId("paywall-buy"));

    await screen.findByText(/^Free until January 08/);
    await waitFor(() =>
      expect(syncTrialReminder).toHaveBeenCalledWith(expect.anything(), {
        mayAsk: true,
      })
    );
    expect(trackEvent).toHaveBeenCalledWith("trial_started", expect.anything());
  });

  it("buys once on a double tap and stays quiet after a cancel", async () => {
    let cancel: (reason: unknown) => void = () => {};
    mockPurchases.purchasePackage.mockReturnValue(
      new Promise((_, reject) => {
        cancel = reject;
      })
    );
    const { screen, navigation } = await openScreen();
    fireEvent.press(screen.getByTestId("paywall-buy"));
    fireEvent.press(screen.getByTestId("paywall-buy"));
    fireEvent.press(screen.getByTestId("paywall-close"));
    await act(async () => cancel({ userCancelled: true }));

    expect(mockPurchases.purchasePackage).toHaveBeenCalledTimes(1);
    expect(navigation.goBack).not.toHaveBeenCalled();
    expect(screen.queryByTestId("paywall-message")).toBeNull();
    expect(trackEvent).toHaveBeenCalledWith(
      "purchase_cancelled",
      expect.objectContaining({ plan: "yearly" })
    );
  });

  it("says so when the purchase fails or still needs approval", async () => {
    const { screen } = await openScreen();
    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: "10" });
    fireEvent.press(screen.getByTestId("paywall-buy"));
    expect(await screen.findByText(en.paywallBuyFailed)).toBeTruthy();

    mockPurchases.purchasePackage.mockRejectedValueOnce({ code: "20" });
    fireEvent.press(screen.getByTestId("paywall-buy"));
    expect(await screen.findByText(en.paywallPending)).toBeTruthy();
  });

  it("restores a purchase on the spot", async () => {
    const { screen } = await openScreen();
    mockPurchases.restorePurchases.mockResolvedValueOnce({
      entitlements: { active: {} },
    });
    fireEvent.press(screen.getByTestId("paywall-restore"));
    expect(await screen.findByText(en.restoreNothing)).toBeTruthy();

    mockPurchases.restorePurchases.mockResolvedValueOnce(premium());
    fireEvent.press(screen.getByTestId("paywall-restore"));
    expect(await screen.findByTestId("paywall-welcome")).toBeTruthy();
  });

  it("offers a retry when the App Store does not answer", async () => {
    mockPurchases.getOfferings.mockRejectedValueOnce(new Error("offline"));
    const { screen } = await openScreen();
    expect(screen.getByTestId("paywall-load-failed")).toBeTruthy();
    expect(screen.queryByTestId("paywall-buy")).toBeNull();

    fireEvent.press(screen.getByTestId("paywall-retry"));
    expect(await screen.findByTestId("paywall-buy")).toBeTruthy();
  });
});
