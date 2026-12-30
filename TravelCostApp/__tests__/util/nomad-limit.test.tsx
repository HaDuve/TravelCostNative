import * as React from "react";
import { act } from "@testing-library/react-native";

import { putPremiumTraveller } from "../../util/http";
import { useSyncPremiumTrips } from "../../util/nomad-limit";
import { renderWithAppProviders } from "../fixtures/app-providers";

const mockStore: Record<string, unknown> = {};
const mockGetCustomerInfo = jest.fn();
jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: { getCustomerInfo: () => mockGetCustomerInfo() },
}));
jest.mock("../../components/Premium/PremiumConstants", () => ({
  ENTITLEMENT_ID: "Premium",
  isPremiumMember: jest.fn(),
}));
jest.mock("../../store/mmkv", () => ({
  getMMKVObject: (key: string) => mockStore[key] ?? null,
  setMMKVObject: (key: string, value: unknown) => {
    mockStore[key] = value;
  },
}));
jest.mock("../../util/error", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../util/http", () => ({ putPremiumTraveller: jest.fn() }));

const Probe = () => {
  useSyncPremiumTrips();
  return null;
};
const open = async (isPremium: boolean, tripHistory = ["t1", "t2"]) => {
  jest.mocked(putPremiumTraveller).mockClear();
  const screen = renderWithAppProviders(<Probe />, {
    auth: { uid: "u1" },
    user: { isPremium, tripHistory },
    network: { isConnected: true },
  });
  await act(async () => {});
  screen.unmount();
  return jest.mocked(putPremiumTraveller).mock.calls;
};

describe("telling the budgets who has Premium", () => {
  beforeEach(() => {
    Object.keys(mockStore).forEach((key) => delete mockStore[key]);
    mockGetCustomerInfo.mockResolvedValue({ entitlements: { active: {} } });
    jest.mocked(putPremiumTraveller).mockResolvedValue(true);
  });

  it("marks every budget once, and new ones later", async () => {
    expect(await open(true)).toEqual([
      ["t1", "u1", true],
      ["t2", "u1", true],
    ]);
    expect(await open(true)).toEqual([]);
    expect(await open(true, ["t1", "t2", "t3"])).toEqual([["t3", "u1", true]]);
  });

  it("takes the marks back when Premium ended", async () => {
    await open(true);
    expect(await open(false)).toEqual([
      ["t1", "u1", false],
      ["t2", "u1", false],
    ]);
    expect(await open(false)).toEqual([]);
  });

  it("changes nothing while the App Store does not answer", async () => {
    await open(true);
    mockGetCustomerInfo.mockRejectedValue(new Error("offline"));
    expect(await open(false)).toEqual([]);
  });

  it("tries again after a failed request", async () => {
    jest.mocked(putPremiumTraveller).mockResolvedValue(false);
    await open(true, ["t1"]);
    expect(await open(true, ["t1"])).toEqual([["t1", "u1", true]]);
  });
});
