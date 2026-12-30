import * as React from "react";
import { act, fireEvent } from "@testing-library/react-native";

jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: {
    getProducts: jest.fn(),
    purchaseStoreProduct: jest.fn(),
    PURCHASES_ERROR_CODE: { PAYMENT_PENDING_ERROR: "20" },
  },
}));
jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));
jest.mock("../../util/error", () => ({ __esModule: true, default: jest.fn() }));

import Purchases from "react-native-purchases";

import { i18n } from "../../i18n/i18n";
import { de, en, fr, ru } from "../../i18n/supportedLanguages";
import AboutMeScreen from "../../screens/AboutMeScreen";
import { TIPS } from "../../util/tips";
import { VexoEvents } from "../../util/vexo-constants";
import { trackEvent } from "../../util/vexo-tracking";
import { renderWithAppProviders } from "../fixtures/app-providers";

const PRICES = ["0,99 €", "3,99 €", "9,99 €"];
const PRODUCTS = TIPS.map(({ id }, index) => ({
  identifier: id,
  priceString: PRICES[index],
}));
const [SMALL, MEDIUM] = TIPS.map(({ id }) => `about-me-tip-${id}`);

const goBack = jest.fn();

async function renderAboutMe() {
  const screen = renderWithAppProviders(
    <AboutMeScreen navigation={{ goBack }} />,
    { wrapNavigation: false },
  );
  await act(async () => undefined);
  return screen;
}

type Screen = Awaited<ReturnType<typeof renderAboutMe>>;

async function press(screen: Screen, testID: string) {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

describe("AboutMeScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Purchases.getProducts).mockResolvedValue(PRODUCTS as never);
    jest.mocked(Purchases.purchaseStoreProduct).mockResolvedValue({} as never);
  });

  it("introduces Hannes with a photo and goes back", async () => {
    const screen = await renderAboutMe();

    expect(screen.getByText(i18n.t("aboutMeGreeting"))).toBeTruthy();
    expect(screen.getByLabelText(i18n.t("aboutMePhoto"))).toBeTruthy();
    await press(screen, "about-me-back");

    expect(goBack).toHaveBeenCalled();
  });

  it("offers three tips, small to large, at the price of the App Store", async () => {
    jest
      .mocked(Purchases.getProducts)
      .mockResolvedValue([...PRODUCTS].reverse() as never);
    const screen = await renderAboutMe();

    expect(
      screen.getAllByText(/€/).map(({ props }) => props.children),
    ).toEqual(PRICES);
    expect(screen.getByText(i18n.t("aboutMeTipText"))).toBeTruthy();
  });

  it("gives the tip that was pressed and says thanks", async () => {
    const screen = await renderAboutMe();

    await press(screen, MEDIUM);

    expect(Purchases.purchaseStoreProduct).toHaveBeenCalledWith(PRODUCTS[1]);
    expect(screen.getByText(i18n.t("aboutMeTipThanks"))).toBeTruthy();
    expect(trackEvent).toHaveBeenCalledWith(VexoEvents.TIP_GIVEN, {
      tip: TIPS[1].id,
    });
  });

  it("starts one purchase at a time", async () => {
    jest
      .mocked(Purchases.purchaseStoreProduct)
      .mockReturnValue(new Promise(() => undefined));
    const screen = await renderAboutMe();

    await act(async () => {
      fireEvent.press(screen.getByTestId(SMALL));
      fireEvent.press(screen.getByTestId(MEDIUM));
    });
    await press(screen, MEDIUM);

    expect(Purchases.purchaseStoreProduct).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["nothing when it was cancelled", { userCancelled: true }, null],
    ["that it waits for approval", { code: "20" }, "aboutMeTipPending"],
    ["that it was not confirmed", { code: "10" }, "aboutMeTipFailed"],
  ])("says %s", async (_name, error, messageKey) => {
    jest.mocked(Purchases.purchaseStoreProduct).mockRejectedValue(error);
    const screen = await renderAboutMe();

    await press(screen, SMALL);

    expect(screen.queryByTestId("about-me-thanks")).toBeNull();
    expect(
      screen.queryByTestId("about-me-tip-message")?.props.children ?? null,
    ).toBe(messageKey && i18n.t(messageKey));
    expect(trackEvent).not.toHaveBeenCalledWith(
      VexoEvents.TIP_GIVEN,
      expect.anything(),
    );
  });

  it("shows only the letter while the App Store sells no tips", async () => {
    jest.mocked(Purchases.getProducts).mockResolvedValue([]);
    const screen = await renderAboutMe();

    expect(screen.getByText(i18n.t("aboutMeGreeting"))).toBeTruthy();
    expect(screen.queryByTestId("about-me-tips")).toBeNull();
  });

  it("loads the tips again after a failure", async () => {
    jest
      .mocked(Purchases.getProducts)
      .mockRejectedValueOnce(new Error("offline"));
    const screen = await renderAboutMe();
    expect(screen.getByText(i18n.t("aboutMeTipsLoadFailed"))).toBeTruthy();

    await press(screen, "about-me-tips-retry");

    expect(screen.getByText(PRICES[0])).toBeTruthy();
    expect(screen.queryByTestId("about-me-tips-failed")).toBeNull();
  });
});

describe("About me copy", () => {
  const keys = Object.keys(en).filter((key) => key.startsWith("aboutMe"));

  it.each(Object.entries({ de, fr, ru }))("is complete in %s", (_name, copy) => {
    expect(keys.filter((key) => !copy[key])).toEqual([]);
  });

  it.each(Object.entries({ en, de, fr, ru }))(
    "names every tip in %s",
    (_name, copy) => {
      expect(TIPS.filter(({ labelKey }) => !copy[labelKey])).toEqual([]);
    },
  );
});
