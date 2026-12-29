import { de, en, fr, ru } from "../../i18n/supportedLanguages";
import { INVITE_APP_STORE_URL, parseInviteTripId } from "../../util/trip-invite";

const TRIP_ID = "-OkT3xq_Zb-4LmN8pQrS";

describe("parseInviteTripId", () => {
  it.each([
    ["the code alone", TRIP_ID],
    ["the code with spaces around it", `  ${TRIP_ID}\n`],
    ["a join link", `budgetfornomads://join/${TRIP_ID}`],
    [
      "an invite link sent by an older app version",
      `https://apps.apple.com/de/app/budget-for-nomads/id6446042796?l=en?trip=${TRIP_ID}`,
    ],
    [
      "an older invite pasted with its text",
      `Hey!\nJoin our budget here:\nhttps://apps.apple.com/de/app/budget-for-nomads/id6446042796?l=de?trip=${TRIP_ID}`,
    ],
  ])("finds the trip in %s", (_name, pasted) => {
    expect(parseInviteTripId(pasted)).toBe(TRIP_ID);
  });

  it.each([
    ["en", en],
    ["de", de],
    ["fr", fr],
    ["ru", ru],
  ])("finds the trip in the whole %s invite message", (_name, locale) => {
    const message = locale.inviteMessage
      .replace("%{link}", INVITE_APP_STORE_URL)
      .replace("%{code}", TRIP_ID);

    expect(message).toContain(INVITE_APP_STORE_URL);
    expect(message).not.toContain("%{");
    expect(parseInviteTripId(message)).toBe(TRIP_ID);
  });

  it("accepts codes that are not push ids", () => {
    expect(parseInviteTripId("t-beach")).toBe("t-beach");
  });

  it.each([
    ["nothing", ""],
    ["undefined", undefined],
    ["plain words", "hello there"],
    ["a link without a trip", INVITE_APP_STORE_URL],
    ["characters a database path cannot hold", "trips.json?x=1"],
  ])("finds nothing in %s", (_name, pasted) => {
    expect(parseInviteTripId(pasted)).toBeNull();
  });
});
