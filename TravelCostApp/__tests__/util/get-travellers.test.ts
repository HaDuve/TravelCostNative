import axios from "axios";
import * as http from "../../util/http";
import { AuthFailureError } from "../../util/auth-failure";
import { getValidIdToken } from "../../util/firebase-auth";

jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("../../util/firebase-auth", () => ({
  getValidIdToken: jest.fn(async () => "tok"),
  hasStoredCredentials: jest.fn(async () => true),
}));

describe("getTravellers", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("fails instead of reporting an empty roster when the request fails", async () => {
    jest.spyOn(axios, "get").mockRejectedValueOnce(new Error("network"));

    await expect(http.getTravellers("trip-1")).rejects.toThrow("network");
  });

  it("fails instead of reporting an empty roster without a token", async () => {
    jest.mocked(getValidIdToken).mockResolvedValueOnce(null);

    await expect(http.getTravellers("trip-1")).rejects.toBeInstanceOf(
      AuthFailureError
    );
  });

  it("returns an empty roster for a trip without Travellers", async () => {
    jest.spyOn(axios, "get").mockResolvedValueOnce({ data: null });

    await expect(http.getTravellers("trip-1")).resolves.toEqual([]);
  });
});
