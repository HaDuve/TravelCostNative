import * as React from "react";
import { FlatList, View } from "react-native";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import * as Localization from "expo-localization";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("expo-localization", () => ({
  getLocales: jest.fn(() => [{ languageCode: "en", languageTag: "en-US" }]),
}));

jest.mock("../../util/vexo-tracking", () => ({ trackEvent: jest.fn() }));

import CurrencyPicker from "../../components/Currency/CurrencyPicker";
import { i18n } from "../../i18n/i18n";
import { AppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

const LINE = /^─+$/;

/** Expenses that make rupiah and yen the recent currencies. */
const recentExpenses = () => [
  makeExpense({
    id: "e1",
    currency: "IDR",
    date: new Date("2026-12-20T12:00:00.000Z"),
  }),
  makeExpense({
    id: "e2",
    currency: "JPY",
    date: new Date("2026-12-10T12:00:00.000Z"),
  }),
];

type FieldProps = {
  currency: string;
  onChangeValue?: (value: string | null) => void;
  placeholder?: string;
};

/** Holds the value the way a form does: whatever the list hands it. */
function Field({ currency, onChangeValue, placeholder }: FieldProps) {
  const [held, setHeld] = React.useState<string | null>(currency);
  return (
    <>
      <CurrencyPicker
        countryValue={held}
        setCountryValue={setHeld}
        onChangeValue={onChangeValue}
        placeholder={placeholder}
      />
      <View testID="held-by-the-form" accessibilityValue={{ text: held }} />
    </>
  );
}

function renderField(props: FieldProps, tripCurrency = "EUR") {
  const tree = (list: ReturnType<typeof recentExpenses>) => (
    <AppProviders
      overrides={{
        expenses: { expenses: list },
        trip: { tripCurrency },
        user: { lastCurrency: "" },
        wrapNavigation: false,
      }}
    >
      <Field {...props} />
    </AppProviders>
  );
  const view = render(tree(recentExpenses()));
  return {
    ...view,
    /** The Expenses arrive again, as they do after a sync. */
    reloadExpenses: () => view.rerender(tree(recentExpenses())),
  };
}

const heldByTheForm = () =>
  screen.getByTestId("held-by-the-form").props.accessibilityValue
    .text as string;

/** What the form reads out of the value it holds, as the Expense form does. */
const currencyOfTheForm = () =>
  heldByTheForm().split("- ")[0].split(" ")[0].trim();

const openList = (shown: string) => fireEvent.press(screen.getByText(shown));

const search = (text: string) =>
  fireEvent.changeText(
    screen.getByPlaceholderText(i18n.t("currencySearchPlaceholder")),
    text,
  );

/** The rows of the open list from the top, and which of them are ticked. */
function rows() {
  const list = within(screen.UNSAFE_getByType(FlatList));
  return list
    .getAllByText(/\S/)
    .filter((text) => !String(text.props.testID ?? "").startsWith("icon-"))
    .map((text) => ({
      name: String(text.props.children),
      ticked:
        within(text.parent.parent).queryByTestId("icon-checkmark") != null,
    }));
}

const names = () => rows().map((row) => row.name);

function useLanguage(languageCode: string) {
  jest
    .mocked(Localization.getLocales)
    .mockReturnValue([{ languageCode, languageTag: languageCode }] as never);
}

describe("CurrencyPicker", () => {
  beforeEach(() => {
    useLanguage("en");
  });

  it("shows the currency of the form without a country and ticks it at the top of the list", () => {
    renderField({ currency: "USD" });

    openList("USD | $");

    expect(rows()[0]).toEqual({ name: "USD | $", ticked: true });
    expect(rows().filter((row) => row.ticked)).toHaveLength(1);
  });

  it("lists the Trip currency and the recent currencies below the currency of the form, then a line, then every country", () => {
    renderField({ currency: "USD" });

    openList("USD | $");

    const shown = names();
    expect(shown.slice(0, 4)).toEqual([
      "USD | $",
      "EUR | €",
      "IDR | Rp",
      "JPY | ¥",
    ]);
    expect(shown[4]).toMatch(LINE);
    expect(shown[5]).toBe("AFN | ؋ - Afghanistan");
  });

  it("lists a currency once that is the currency of the form, of the Trip and of recent Expenses", () => {
    renderField({ currency: "IDR" }, "IDR");

    openList("IDR | Rp");

    expect(names().slice(0, 2)).toEqual(["IDR | Rp", "JPY | ¥"]);
    expect(names()[2]).toMatch(LINE);
  });

  it("keeps showing the currency without a country after it was picked by a country", () => {
    renderField({ currency: "EUR" });
    openList("EUR | €");
    search("samoa");

    fireEvent.press(screen.getByText("USD | $ - American Samoa"));

    // The list is closed and the field names the currency only.
    expect(
      screen.queryByPlaceholderText(i18n.t("currencySearchPlaceholder")),
    ).toBeNull();
    expect(screen.getByText("USD | $")).toBeTruthy();
    expect(screen.queryByText(/American Samoa/)).toBeNull();
  });

  it("hands the form the row as the list writes it, so the form reads the currency as before", () => {
    const onChangeValue = jest.fn();
    renderField({ currency: "EUR", onChangeValue });
    openList("EUR | €");
    search("samoa");

    fireEvent.press(screen.getByText("USD | $ - American Samoa"));

    expect(heldByTheForm()).toBe("USD | $ - American Samoa");
    expect(currencyOfTheForm()).toBe("USD");
    expect(onChangeValue).toHaveBeenCalledTimes(1);
  });

  it("hands the form a currency picked from the top the same way", () => {
    renderField({ currency: "USD" });
    openList("USD | $");

    fireEvent.press(screen.getByText("IDR | Rp"));

    expect(currencyOfTheForm()).toBe("IDR");
    expect(screen.getByText("IDR | Rp")).toBeTruthy();
  });

  it("ticks the picked currency at the top the next time the list opens", () => {
    renderField({ currency: "EUR" });
    openList("EUR | €");
    search("samoa");
    fireEvent.press(screen.getByText("USD | $ - American Samoa"));

    openList("USD | $");

    expect(rows()[0]).toEqual({ name: "USD | $", ticked: true });
    expect(names()[1]).toBe("EUR | €");
  });

  it("reports no change when the same currency is picked by another country", () => {
    const onChangeValue = jest.fn();
    renderField({ currency: "USD", onChangeValue });
    openList("USD | $");
    search("ecuador");

    fireEvent.press(screen.getByText("USD | $ - Ecuador"));

    expect(currencyOfTheForm()).toBe("USD");
    expect(onChangeValue).not.toHaveBeenCalled();
  });

  it("reports no change while the Expenses reload and the recent currencies stay the same", () => {
    const onChangeValue = jest.fn();
    const view = renderField({ currency: "USD", onChangeValue });

    view.reloadExpenses();

    expect(onChangeValue).not.toHaveBeenCalled();
  });

  it("names the country in both languages where the list does, and the currency of the form in neither", () => {
    useLanguage("de");
    renderField({ currency: "EUR" });
    openList("EUR | €");
    search("indones");

    fireEvent.press(screen.getByText("IDR | Rp - Indonesia - Indonesien"));

    expect(currencyOfTheForm()).toBe("IDR");
    expect(screen.getByText("IDR | Rp")).toBeTruthy();
  });

  it("names a country once where both languages call it by the same word", () => {
    useLanguage("de");
    renderField({ currency: "EUR" });
    openList("EUR | €");

    search("vietnam");

    expect(names()).toEqual(["VND | ₫ - Vietnam"]);
  });

  it("lists a currency that no country has while the form holds it", () => {
    renderField({ currency: "XBT" });

    openList("XBT | Ƀ");

    expect(rows()[0]).toEqual({ name: "XBT | Ƀ", ticked: true });
  });

  it("shows what the form says instead while there is no currency", () => {
    renderField({ currency: "", placeholder: "Currency of the budget" });

    expect(screen.getByText("Currency of the budget")).toBeTruthy();
  });

  it("finds a currency by its code, its sign or a country", () => {
    renderField({ currency: "EUR" });
    openList("EUR | €");

    search("rp");
    expect(names()).toContain("IDR | Rp - Indonesia");

    search("japan");
    expect(names()).toEqual(["JPY | ¥ - Japan"]);
  });
});
