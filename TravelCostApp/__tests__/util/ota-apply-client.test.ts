jest.mock("expo-updates", () => ({ reloadAsync: jest.fn() }));
jest.mock("../../util/http", () => ({ fetchChangelog: jest.fn() }));

import * as Updates from "expo-updates";

import { createExpoOtaApplyClient } from "../../util/ota-apply-client";

describe("createExpoOtaApplyClient", () => {
  it("tells the caller when the restart fails", async () => {
    jest.mocked(Updates.reloadAsync).mockRejectedValue(new Error("no reload"));

    await expect(createExpoOtaApplyClient().reload()).rejects.toThrow(
      "no reload",
    );
  });
});
