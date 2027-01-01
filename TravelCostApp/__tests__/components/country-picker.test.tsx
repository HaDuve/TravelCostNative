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

import CountryPicker from "../../components/Currency/CountryPicker";
import { i18n } from "../../i18n/i18n";
import { AppProviders } from "../fixtures/app-providers";
import { makeExpense } from "../fixtures/expense";

const LINE = /^─+$/;

/** Expenses that make Australia and Japan the recent countries. */
const recentExpenses = () => [
  makeExpense({
    id: "e1",
    country: "Australia",
    date: new Date("2026-12-20T12:00:00.000Z"),
  }),
  makeExpense({
    id: "e2",
    country: "Japan",
    date: new Date("2026-12-10T12:00:00.000Z"),
  }),
];

type FieldProps = {
  country: string;
  onChangeValue?: (value: string | null) => void;
  placeholder?: string;
};

/** Holds the value the way a form does: whatever the list hands it. */
function Field({
  country,
  onChangeValue = () => undefined,
  placeholder,
}: FieldProps) {
  const [held, setHeld] = React.useState(country);
  return (
    <>
      <CountryPicker
        countryValue={held}
        setCountryValue={setHeld}
        onChangeValue={onChangeValue}
        placeholder={placeholder}
      />
      <View testID="held-by-the-form" accessibilityValue={{ text: held }} />
    </>
  );
}

function renderField(props: FieldProps, expenses = recentExpenses()) {
  const tree = (list: ReturnType<typeof recentExpenses>) => (
    <AppProviders
      overrides={{
        expenses: { expenses: list },
        user: { lastCountry: "" },
        wrapNavigation: false,
      }}
    >
      <Field {...props} />
    </AppProviders>
  );
  const view = render(tree(expenses));
  return {
    ...view,
    /** The Expenses arrive again, as they do after a sync. */
    reloadExpenses: (list = recentExpenses()) => view.rerender(tree(list)),
  };
}

const heldByTheForm = () =>
  screen.getByTestId("held-by-the-form").props.accessibilityValue
    .text as string;

const openList = (shown: string) => fireEvent.press(screen.getByText(shown));

const search = (text: string) =>
  fireEvent.changeText(
    screen.getByPlaceholderText(i18n.t("countrySearchPlaceholder")),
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

describe("CountryPicker", () => {
  beforeEach(() => {
    useLanguage("en");
  });

  it("shows the country of the form and ticks it at the top of the list", () => {
    renderField({ country: "Indonesia" });

    openList("Indonesia");

    expect(rows()[0]).toEqual({ name: "Indonesia", ticked: true });
    expect(rows().filter((row) => row.ticked)).toHaveLength(1);
  });

  it("shows and ticks the country of the form where the list names countries in two languages", () => {
    useLanguage("de");
    renderField({ country: "Indonesia", placeholder: "Indonesia" });

    openList("Indonesia - Indonesien");

    expect(rows()[0]).toEqual({
      name: "Indonesia - Indonesien",
      ticked: true,
    });
  });

  it("names a country once where both languages call it by the same word", () => {
    useLanguage("de");
    renderField({ country: "Vietnam", placeholder: "Vietnam" });

    openList("Vietnam");

    expect(rows()[0]).toEqual({ name: "Vietnam", ticked: true });
    expect(screen.queryByText("Vietnam - Vietnam")).toBeNull();
  });

  it("hands the form that one name", () => {
    useLanguage("de");
    renderField({ country: "Indonesia" });
    openList("Indonesia - Indonesien");
    search("thai");

    fireEvent.press(screen.getByText("Thailand"));

    expect(heldByTheForm()).toBe("Thailand");
    expect(screen.getByText("Thailand")).toBeTruthy();
  });

  it("knows the country of the form by its code as well", () => {
    renderField({ country: "ID" });

    expect(screen.getByText("Indonesia")).toBeTruthy();
  });

  it("lists the recent countries below the country of the form, then a line, then the others", () => {
    renderField({ country: "Indonesia" });

    openList("Indonesia");

    const shown = names();
    expect(shown.slice(0, 3)).toEqual(["Indonesia", "Australia", "Japan"]);
    expect(shown[3]).toMatch(LINE);
    expect(shown[4]).toBe("Afghanistan");
  });

  it("finds each country once, also one that stands on top", () => {
    renderField({ country: "Indonesia" });
    openList("Indonesia");

    search("austr");

    expect(names()).toEqual(["Australia", "Austria"]);
  });

  it("finds the country of the form once and keeps it ticked", () => {
    renderField({ country: "Indonesia" });
    openList("Indonesia");

    search("indo");

    expect(rows()).toEqual([{ name: "Indonesia", ticked: true }]);
  });

  it("says in the language of the app that a search found nothing", () => {
    renderField({ country: "Indonesia" });
    openList("Indonesia");

    search("zzzz");

    expect(screen.getByText(i18n.t("noResults"))).toBeTruthy();
    expect(screen.queryByText("There's nothing to show!")).toBeNull();
  });

  it("hands the form the name as the list writes it, and reports the change once", () => {
    const onChangeValue = jest.fn();
    renderField({ country: "Indonesia", onChangeValue });
    openList("Indonesia");
    search("austr");

    fireEvent.press(screen.getByText("Austria"));

    expect(heldByTheForm()).toBe("Austria");
    expect(onChangeValue).toHaveBeenCalledTimes(1);
    expect(onChangeValue).toHaveBeenCalledWith("Austria");
    // The list is closed and the field shows the new country.
    expect(
      screen.queryByPlaceholderText(i18n.t("countrySearchPlaceholder")),
    ).toBeNull();
    expect(screen.getByText("Austria")).toBeTruthy();
  });

  it("hands the form both names where the list names countries in two languages", () => {
    useLanguage("de");
    renderField({ country: "Indonesia" });
    openList("Indonesia - Indonesien");
    search("österr");

    fireEvent.press(screen.getByText("Austria - Österreich"));

    expect(heldByTheForm()).toBe("Austria - Österreich");
  });

  it("reports no change while the Expenses reload and the recent countries stay the same", () => {
    const onChangeValue = jest.fn();
    const view = renderField({ country: "Indonesia", onChangeValue });

    view.reloadExpenses();

    expect(onChangeValue).not.toHaveBeenCalled();
  });

  it("leaves a country that the list does not know as it was written", () => {
    renderField({ country: "Atlantis", placeholder: "Atlantis" });

    openList("Atlantis");

    expect(heldByTheForm()).toBe("Atlantis");
    expect(rows().filter((row) => row.ticked)).toHaveLength(0);
    expect(names().slice(0, 2)).toEqual(["Australia", "Japan"]);
  });

  it("says that no country is set while there is none", () => {
    renderField({ country: "" }, []);

    expect(screen.getByText(i18n.t("countryNotSet"))).toBeTruthy();
  });

  it("names the way out of the list for a screen reader", () => {
    renderField({ country: "Indonesia" });

    openList("Indonesia");

    expect(screen.getByLabelText(i18n.t("close"))).toBeTruthy();
  });
});
