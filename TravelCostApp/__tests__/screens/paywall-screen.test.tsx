import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

const mockPurchases = {
  getCustomerInfo: jest.fn(),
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
let mockMoments: Record<string, unknown> = {};
jest.mock("../../store/mmkv", () => ({
  ...jest.requireActual("../../store/mmkv-keys"),
  getMMKVObject: (key: string) => mockMoments[key] ?? null,
  setMMKVObject: (key: string, value: unknown) => {
    mockMoments[key] = value;
  },
  getMMKVString: () => "",
  setMMKVString: jest.fn(),
}));
jest.mock("../../components/FeedbackForm/FeedbackForm", () => {
  const { View } = jest.requireActual("react-native");
  return function MockFeedbackForm({ isVisible }: { isVisible: boolean }) {
    return isVisible ? <View testID="feedback-form" /> : null;
  };
});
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
import {
  renderWithAppProviders,
  type AppProviderOverrides,
} from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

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

async function openScreen(
  params: PaywallParams = {},
  overrides: AppProviderOverrides = {}
) {
  const navigation = { goBack: jest.fn(), replace: jest.fn() };
  const checkPremium = jest.fn(async () => true);
  const screen = renderWithAppProviders(
    <PaywallScreen navigation={navigation} route={{ params }} />,
    { ...overrides, user: { checkPremium, ...overrides.user } }
  );
  await waitFor(() => expect(screen.queryByTestId("paywall-loading")).toBeNull());
  return { screen, navigation, checkPremium };
}

describe("Premium page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMoments = { premiumMoments: { isCloseAsked: true } };
    mockPurchases.getCustomerInfo.mockResolvedValue({
      entitlements: { active: {}, all: {} },
    });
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

  it("is left with the X from a tab, and with the chevron when another sheet opened it", async () => {
    const { screen } = await openScreen();
    // nothing tells where it lies in the stack: the X
    expect(screen.getByTestId("paywall-close").props.accessibilityLabel).toBe(
      en.close
    );
    screen.unmount();

    // opened from Settings: one step back leads there
    const navigation = {
      goBack: jest.fn(),
      replace: jest.fn(),
      getState: () => ({
        routes: [{ key: "tabs" }, { key: "settings" }, { key: "premium" }],
      }),
    };
    const fromSettings = renderWithAppProviders(
      <PaywallScreen
        navigation={navigation}
        route={{ key: "premium", params: {} }}
      />,
      { user: { checkPremium: jest.fn(async () => true) } }
    );
    await waitFor(() =>
      expect(fromSettings.queryByTestId("paywall-loading")).toBeNull()
    );

    expect(
      fromSettings.getByTestId("paywall-close").props.accessibilityLabel
    ).toBe(en.back);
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

    await screen.findByText(/^Free until January 8/);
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

  describe("under the headline", () => {
    const expenses = Array.from({ length: 12 }, (_, i) =>
      makeExpense({
        id: `e${i}`,
        date: `2026-12-0${(i % 3) + 1}T12:00:00`,
        country: i % 2 ? "Vietnam" : "Laos",
        currency: "VND",
      })
    );

    it("shows what someone has tracked, but not when a limit is the topic", async () => {
      const { screen } = await openScreen({}, { expenses: { expenses } });
      expect(screen.getByText("Japan 2026 so far")).toBeTruthy();
      expect(screen.getByTestId("paywall-own-numbers")).toHaveTextContent(
        /12expenses3days2countries$/
      );
      expect(screen.queryByText(en.paywallSubDefault)).toBeNull();
      screen.unmount();

      const limit = await openScreen(
        { source: "budget_limit" },
        { expenses: { expenses } }
      );
      expect(limit.screen.queryByTestId("paywall-own-numbers")).toBeNull();
    });

    it("talks about the goal of the first day", async () => {
      mockMoments = { premiumMoments: { goal: "friends", isGoalAsked: true } };
      const { screen } = await openScreen({ source: "first_day" });
      expect(screen.getByText(en.paywallGoalFriendsTitle)).toBeTruthy();
      expect(screen.getByText(en.paywallGoalFriendsText)).toBeTruthy();
    });

    it("welcomes someone back whose Premium ended", async () => {
      mockPurchases.getCustomerInfo.mockResolvedValue({
        entitlements: {
          active: {},
          all: {
            Premium: {
              isActive: false,
              expirationDate: "2026-11-12T10:00:00.000Z",
            },
          },
        },
      });
      mockMoments = {
        categoryList: [
          { cat: "food", icon: "a", catString: "Food" },
          { cat: "Surf", icon: "b", catString: "Surf" },
        ],
      };
      const { screen } = await openScreen(
        {},
        {
          expenses: { expenses },
          user: { tripHistory: ["t1", "t2", "t3"] },
        }
      );
      expect(await screen.findByText(en.paywallBackTitle)).toBeTruthy();
      expect(screen.getByTestId("paywall-welcome-back")).toHaveTextContent(
        /November 12.*Own categories: 1\s+Budgets: 3/
      );
      expect(screen.queryByTestId("paywall-own-numbers")).toBeNull();
    });
  });

  describe("on closing", () => {
    beforeEach(() => {
      mockMoments = {};
    });

    it("asks why once, and then simply closes", async () => {
      const { screen, navigation } = await openScreen();
      fireEvent.press(screen.getByTestId("paywall-close"));
      expect(screen.getByTestId("paywall-close-question")).toBeTruthy();
      expect(navigation.goBack).not.toHaveBeenCalled();
      fireEvent.press(screen.getByTestId("paywall-close"));
      expect(navigation.goBack).toHaveBeenCalledTimes(1);
      screen.unmount();

      const second = await openScreen();
      fireEvent.press(second.screen.getByTestId("paywall-close"));
      expect(second.navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it("does not ask on the first day or without plans", async () => {
      const first = await openScreen({ source: "first_day" });
      fireEvent.press(first.screen.getByTestId("paywall-close"));
      expect(first.navigation.goBack).toHaveBeenCalledTimes(1);
      first.screen.unmount();

      mockPurchases.getOfferings.mockRejectedValueOnce(new Error("offline"));
      const offline = await openScreen();
      fireEvent.press(offline.screen.getByTestId("paywall-close"));
      expect(offline.navigation.goBack).toHaveBeenCalledTimes(1);
      expect(mockMoments).toEqual({});
    });

    it.each([
      ["price", "monthly", "Start with a month"],
      ["subscription", "lifetime", "Then pay once"],
    ])("answers %s with the %s plan", async (reason, kind, headline) => {
      const { screen, navigation } = await openScreen();
      fireEvent.press(screen.getByTestId("paywall-close"));
      fireEvent.press(screen.getByTestId(`paywall-reason-${reason}`));
      expect(trackEvent).toHaveBeenCalledWith("paywall_close_reason", {
        source: "settings",
        reason,
      });
      expect(screen.getByText(headline)).toBeTruthy();
      expect(
        screen.getByTestId(`paywall-plan-${kind}`).props.accessibilityState
          .checked
      ).toBe(true);
      expect(navigation.goBack).not.toHaveBeenCalled();
    });

    it("closes for someone who does not need it yet", async () => {
      const { screen, navigation } = await openScreen();
      fireEvent.press(screen.getByTestId("paywall-close"));
      fireEvent.press(screen.getByTestId("paywall-reason-not_yet"));
      expect(navigation.goBack).toHaveBeenCalledTimes(1);
    });

    it("opens the message when something is missing", async () => {
      const { screen, navigation } = await openScreen();
      fireEvent.press(screen.getByTestId("paywall-close"));
      fireEvent.press(screen.getByTestId("paywall-reason-missing"));
      expect(screen.getByTestId("feedback-form")).toBeTruthy();
      expect(navigation.goBack).not.toHaveBeenCalled();
    });
  });
});
