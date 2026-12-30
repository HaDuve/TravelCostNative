jest.mock("axios");
jest.mock("../../store/secure-storage", () => ({
  secureStoreGetItem: jest.fn(),
  secureStoreSetItem: jest.fn(),
}));
jest.mock("../../util/firebase-auth", () => ({
  ...jest.requireActual("../../util/firebase-auth"),
  getValidIdToken: jest.fn(),
}));
jest.mock("../../util/error", () => ({
  __esModule: true,
  default: jest.fn(),
}));

import axios from "axios";

import { secureStoreGetItem } from "../../store/secure-storage";
import { deleteAccount } from "../../util/auth";
import { getValidIdToken } from "../../util/firebase-auth";

const post = jest.mocked(axios.post);

function givenStoredCredentials(stored: Record<string, string>) {
  jest
    .mocked(secureStoreGetItem)
    .mockImplementation(async (key: string) => stored[key] ?? null);
}

const urls = () => post.mock.calls.map(([url]) => url);

describe("deleteAccount", () => {
  beforeEach(() => {
    post.mockReset();
    jest
      .mocked(axios.isAxiosError)
      .mockImplementation((error): error is never =>
        Boolean((error as any)?.response),
      );
    jest.mocked(getValidIdToken).mockResolvedValue(null);
    givenStoredCredentials({ ENCM: "a@b.c", ENCP: "secret" });
  });

  it("signs in once more and deletes the account with that fresh token", async () => {
    post.mockResolvedValueOnce({ data: { idToken: "fresh" } });
    post.mockResolvedValueOnce({ data: {} });

    await expect(deleteAccount()).resolves.toBe("deleted");

    expect(urls()[0]).toContain("accounts:signInWithPassword");
    expect(urls()[1]).toContain("accounts:delete");
    expect(post.mock.calls[1][1]).toEqual({ idToken: "fresh" });
  });

  it("uses the running sign-in when no password is stored", async () => {
    givenStoredCredentials({});
    jest.mocked(getValidIdToken).mockResolvedValue("running");
    post.mockResolvedValueOnce({ data: {} });

    await expect(deleteAccount()).resolves.toBe("deleted");

    expect(post.mock.calls[0][1]).toEqual({ idToken: "running" });
  });

  it.each(["INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD"])(
    "asks for a new log-in when Firebase answers %s",
    async (code) => {
      post.mockRejectedValueOnce({
        response: { status: 400, data: { error: { message: code } } },
      });

      await expect(deleteAccount()).resolves.toBe("loginAgain");
    },
  );

  it("asks for a new log-in when the running sign-in is too old", async () => {
    givenStoredCredentials({});
    jest.mocked(getValidIdToken).mockResolvedValue("old");
    post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { error: { message: "CREDENTIAL_TOO_OLD_LOGIN_AGAIN" } },
      },
    });

    await expect(deleteAccount()).resolves.toBe("loginAgain");
  });

  it("reports a failure when the network breaks off, and deletes nothing", async () => {
    post.mockRejectedValueOnce(new Error("Network Error"));

    await expect(deleteAccount()).resolves.toBe("failed");

    expect(post).toHaveBeenCalledTimes(1);
  });
});
