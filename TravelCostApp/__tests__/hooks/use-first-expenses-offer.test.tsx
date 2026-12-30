import * as React from "react";
import { act, renderHook } from "@testing-library/react-native";

const mockOffer = { isDue: true };
jest.mock("../../util/first-expenses-offer", () => ({
  isFirstExpensesOfferDue: () => mockOffer.isDue,
  markFirstExpensesOfferShown: () => {
    mockOffer.isDue = false;
  },
}));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  ENTITLEMENT_ID: "Premium",
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual("react").useEffect(effect, [effect]),
}));

import { useFirstExpensesOffer } from "../../hooks/useFirstExpensesOffer";
import { AppProviders } from "../fixtures/app-providers";

async function run(user: Record<string, unknown>, isConnected = true) {
  mockOffer.isDue = true;
  const navigate = jest.fn();
  const { rerender } = renderHook(
    ({ count }: { count: number }) => useFirstExpensesOffer({ navigate }, count),
    {
      initialProps: { count: 3 },
      wrapper: ({ children }) => (
        <AppProviders overrides={{ user, network: { isConnected } }}>
          {children}
        </AppProviders>
      ),
    }
  );
  await act(async () => jest.advanceTimersByTime(3000));
  rerender({ count: 4 });
  await act(async () => jest.advanceTimersByTime(3000));
  return navigate;
}

describe("Premium introduces itself after the first Expenses", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("once, for someone without Premium", async () => {
    const navigate = await run({ checkPremium: async () => false });
    expect(navigate.mock.calls).toEqual([
      ["Paywall", { source: "first_expenses" }],
    ]);
  });

  it("never with Premium or without a connection", async () => {
    expect(await run({ isPremium: true })).not.toHaveBeenCalled();
    expect(await run({ checkPremium: async () => true })).not.toHaveBeenCalled();
    expect(
      await run({ checkPremium: async () => false }, false)
    ).not.toHaveBeenCalled();
    expect(mockOffer.isDue).toBe(true);
  });
});
