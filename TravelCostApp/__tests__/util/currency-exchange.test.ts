const mockMmkv = new Map<string, unknown>();
jest.mock("../../store/mmkv", () => ({
  ...jest.requireActual("../../store/mmkv-keys"),
  getMMKVObject: (key: string) => mockMmkv.get(key) ?? null,
  setMMKVObject: (key: string, value: unknown) => mockMmkv.set(key, value),
  getMMKVString: (key: string) => mockMmkv.get(key) ?? "",
  setMMKVString: (key: string, value: string) => mockMmkv.set(key, value),
}));
jest.mock("../../store/async-storage", () => ({
  asyncStoreGetItem: jest.fn(async () => null),
  asyncStoreSetItem: jest.fn(async () => undefined),
}));
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(async () => "key"),
}));
jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("axios");

import NetInfo from "@react-native-community/netinfo";
import axios from "axios";
import { DateTime } from "luxon";

import { MMKV_KEY_PATTERNS, MMKV_KEYS } from "../../store/mmkv-keys";
import { getRate } from "../../util/currencyExchange";

const get = jest.mocked(axios.get);
const hoursAgo = (hours: number) => DateTime.now().minus({ hours }).toISO();
const lastUpdate = () => mockMmkv.get(MMKV_KEYS.CURRENCY_EXCHANGE_LAST_UPDATE);

function givenStoredRate(rate: number, updatedAt: string) {
  mockMmkv.set(MMKV_KEY_PATTERNS.CURRENCY_EXCHANGE_BASE("EUR"), { VND: rate });
  mockMmkv.set(MMKV_KEYS.CURRENCY_EXCHANGE_LAST_UPDATE, updatedAt);
}

function givenOnline(isOnline: boolean) {
  jest
    .mocked(NetInfo.fetch)
    .mockResolvedValue({ isInternetReachable: isOnline } as never);
}

describe("getRate", () => {
  beforeEach(() => {
    mockMmkv.clear();
    get.mockReset();
    givenOnline(true);
  });

  it("uses the stored rate for 48 hours and leaves its age alone", async () => {
    const updatedAt = hoursAgo(47);
    givenStoredRate(27000, updatedAt);

    await expect(getRate("EUR", "VND")).resolves.toBe(27000);

    expect(get).not.toHaveBeenCalled();
    expect(lastUpdate()).toBe(updatedAt);
  });

  it("gets a new rate after 48 hours, however often the old one was read", async () => {
    givenStoredRate(27000, hoursAgo(47));
    await getRate("EUR", "VND");
    const readAt = DateTime.now();
    jest.spyOn(DateTime, "now").mockReturnValue(readAt.plus({ hours: 2 }));
    get.mockResolvedValue({ data: { rates: { VND: 27500 } } });

    await expect(getRate("EUR", "VND")).resolves.toBe(27500);

    jest.restoreAllMocks();
  });

  it("asks the second server when the first one refuses", async () => {
    const updatedAt = hoursAgo(60);
    givenStoredRate(27000, updatedAt);
    get.mockRejectedValueOnce({ response: { status: 429 } });
    get.mockResolvedValueOnce({ data: { data: { VND: { value: 27600 } } } });

    await expect(getRate("EUR", "VND", true)).resolves.toBe(27600);

    expect(lastUpdate()).not.toBe(updatedAt);
  });

  it("falls back to the stored rate, and its real age, when no server answers", async () => {
    const updatedAt = hoursAgo(60);
    givenStoredRate(27000, updatedAt);
    get.mockRejectedValue(new Error("timeout"));

    await expect(getRate("EUR", "VND", true)).resolves.toBe(27000);

    expect(lastUpdate()).toBe(updatedAt);
  });

  it("uses the stored rate offline, however old it is", async () => {
    givenOnline(false);
    const updatedAt = hoursAgo(500);
    givenStoredRate(27000, updatedAt);

    await expect(getRate("EUR", "VND")).resolves.toBe(27000);

    expect(lastUpdate()).toBe(updatedAt);
  });
});
