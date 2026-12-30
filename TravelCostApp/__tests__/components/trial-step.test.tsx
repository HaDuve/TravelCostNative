import * as React from "react";
import { act, fireEvent } from "@testing-library/react-native";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual("react").useEffect(effect, [effect]),
}));
const mockGetCustomerInfo = jest.fn();
jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: { getCustomerInfo: () => mockGetCustomerInfo() },
}));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  ENTITLEMENT_ID: "Premium",
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
let mockStore: Record<string, unknown> = {};
jest.mock("../../store/mmkv", () => ({
  ...jest.requireActual("../../store/mmkv-keys"),
  getMMKVObject: (key: string) => mockStore[key] ?? null,
  setMMKVObject: jest.fn(),
  getMMKVString: () => "",
  setMMKVString: jest.fn(),
}));

import TrialStep from "../../components/Premium/TrialStep";
import { renderWithAppProviders } from "../fixtures/app-providers";

const DAY = 864e5;
const trial = {
  entitlements: {
    active: {
      Premium: {
        periodType: "TRIAL",
        latestPurchaseDate: new Date(Date.now() - 1.5 * DAY).toISOString(),
        expirationDate: new Date(Date.now() + 5.5 * DAY).toISOString(),
      },
    },
  },
};
const surf = { cat: "Surf", icon: "water-outline", catString: "Surf" };

async function show(user: Record<string, unknown> = {}) {
  const navigation = { navigate: jest.fn() };
  const screen = renderWithAppProviders(<TrialStep navigation={navigation} />, {
    user: {
      isPremium: true,
      tripHistory: ["t1"],
      lastCurrency: "VND",
      ...user,
    },
  });
  await act(async () => {});
  return { screen, navigation };
}

describe("the next step of the free trial", () => {
  beforeEach(() => {
    mockStore = {};
    mockGetCustomerInfo.mockResolvedValue(trial);
  });

  it("names the day and leads to the first thing not tried yet", async () => {
    const { screen, navigation } = await show();
    expect(screen.getByText("Free trial, day 2 of 7")).toBeTruthy();
    fireEvent.press(screen.getByTestId("trial-step-category"));
    expect(navigation.navigate).toHaveBeenCalledWith("ManageCategory");
  });

  it("goes on with a budget, then a rate, and then goes away", async () => {
    mockStore = { categoryList: [surf] };
    expect((await show()).screen.getByTestId("trial-step-budget")).toBeTruthy();

    const tripHistory = ["t1", "t2", "t3"];
    expect(
      (await show({ tripHistory })).screen.getByTestId("trial-step-rate")
    ).toBeTruthy();
    // One currency has no rate to renew.
    const { screen } = await show({ tripHistory, lastCurrency: "EUR" });
    expect(screen.queryByTestId(/^trial-step/)).toBeNull();

    mockStore = { categoryList: [surf], premiumMoments: { hasNewRate: true } };
    expect(
      (await show({ tripHistory })).screen.queryByTestId(/^trial-step/)
    ).toBeNull();
  });

  it("does not show to paying members and does not ask without Premium", async () => {
    mockGetCustomerInfo.mockResolvedValue({
      entitlements: { active: { Premium: { periodType: "NORMAL" } } },
    });
    expect((await show()).screen.queryByTestId(/^trial-step/)).toBeNull();

    mockGetCustomerInfo.mockClear();
    await show({ isPremium: false });
    expect(mockGetCustomerInfo).not.toHaveBeenCalled();
  });
});
