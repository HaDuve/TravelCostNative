import axios from "axios";
import { getValidIdToken } from "../../util/firebase-auth";
import { fetchCategories } from "../../util/http";

jest.mock("axios");
jest.mock("../../util/firebase-auth", () => ({
  getValidIdToken: jest.fn(async () => "test-token"),
}));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../store/mmkv", () => ({
  getMMKVString: jest.fn(() => ""),
  setMMKVString: jest.fn(),
}));
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(async () => null),
  secureStoreSetItem: jest.fn(),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;

beforeEach(() => jest.clearAllMocks());

// The difference decides whether a change may start from the default list.
describe("fetchCategories", () => {
  it("returns null when the trip has no list of its own", async () => {
    mockedAxios.get.mockResolvedValue({ data: null });

    await expect(fetchCategories("trip-1")).resolves.toBeNull();
  });

  it("returns undefined when the request fails", async () => {
    mockedAxios.get.mockRejectedValue(new Error("network down"));

    await expect(fetchCategories("trip-1")).resolves.toBeUndefined();
  });

  it("returns undefined without a valid sign-in, and asks for nothing", async () => {
    jest.mocked(getValidIdToken).mockResolvedValueOnce(null);

    await expect(fetchCategories("trip-1")).resolves.toBeUndefined();
    expect(mockedAxios.get).not.toHaveBeenCalled();
  });
});
