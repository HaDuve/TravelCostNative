import * as React from "react";
import { fireEvent, within } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("../../store/mmkv", () => ({
  getMMKVString: jest.fn(() =>
    [
      "__Newest Changes:",
      "",
      "1.2.3",
      "- Added dark mode",
      "",
      "__Other Changes:",
      "",
      "1.1.0",
      "- Bug fixes",
    ].join("\n")
  ),
  setMMKVString: jest.fn(),
  MMKV_KEYS: {
    CHANGELOG_TXT: "changelogTxt",
    CURRENT_VERSION: "currentVersion",
  },
}));

jest.mock("../../util/http", () => ({
  fetchChangelog: jest.fn(async () => ""),
}));

jest.mock("../../util/version", () => ({
  versionCheck: jest.fn(async () => null),
}));

import ChangelogScreen from "../../screens/ChangelogScreen";
import { renderWithAppProviders } from "../fixtures/app-providers";
import { assertNoNestedVerticalFlatLists } from "../../test-utils/scroll-composition";
import { i18n } from "../../i18n/i18n";

const { getMMKVString } = jest.requireMock("../../store/mmkv") as {
  getMMKVString: jest.Mock;
};

function renderChangelog() {
  const navigation = { navigate: jest.fn(), pop: jest.fn(), goBack: jest.fn() };
  const screen = renderWithAppProviders(
    <ChangelogScreen navigation={navigation as any} />,
    {
      network: { strongConnection: false, isConnected: true },
    }
  );
  return { screen, navigation };
}

describe("Changelog screen", () => {
  const storedChangelog = getMMKVString.getMockImplementation();
  afterEach(() => {
    getMMKVString.mockImplementation(storedChangelog);
  });

  it("shows the newest version as a card marked New, with its changes", () => {
    const { screen } = renderChangelog();

    const newest = screen.getByTestId("changelog-version-1.2.3");
    expect(within(newest).getByText("Version 1.2.3")).toBeTruthy();
    expect(within(newest).getByText(i18n.t("changelogNew"))).toBeTruthy();
    expect(within(newest).getByText("Added dark mode")).toBeTruthy();
  });

  it("folds earlier versions away until they are asked for", () => {
    const { screen } = renderChangelog();
    const toggle = screen.getByTestId("changelog-section-other-changes");

    expect(within(toggle).getByText(i18n.t("changelogEarlier"))).toBeTruthy();
    expect(toggle.props.accessibilityState).toEqual({ expanded: false });
    expect(screen.queryByText(/1\.1\.0/)).toBeNull();

    fireEvent.press(toggle);

    const earlier = screen.getByTestId("changelog-version-1.1.0");
    expect(within(earlier).getByText("Version 1.1.0")).toBeTruthy();
    expect(within(earlier).getByText("Bug fixes")).toBeTruthy();
    expect(within(earlier).queryByText(i18n.t("changelogNew"))).toBeNull();
    expect(
      screen.getByTestId("changelog-section-other-changes").props
        .accessibilityState
    ).toEqual({ expanded: true });

    fireEvent.press(screen.getByTestId("changelog-section-other-changes"));
    expect(screen.queryByText(/1\.1\.0/)).toBeNull();
    // the newest version never folds
    expect(screen.getByText(/1\.2\.3/)).toBeTruthy();
  });

  it("shows the history right away when the text has no newest part", () => {
    getMMKVString.mockReturnValue(
      ["1.1.0", "- Bug fixes", "", "1.0.0", "- First version"].join("\n")
    );
    const { screen } = renderChangelog();

    expect(screen.getByText("Version 1.1.0")).toBeTruthy();
    expect(screen.getByText("Version 1.0.0")).toBeTruthy();
    expect(screen.queryByTestId("changelog-section-other-changes")).toBeNull();
    expect(screen.queryByText(i18n.t("changelogNew"))).toBeNull();
  });

  it("says so when there is nothing to show", () => {
    getMMKVString.mockReturnValue("");
    const { screen } = renderChangelog();

    expect(
      within(screen.getByTestId("changelog-empty")).getByText(
        i18n.t("changelogEmptyTitle")
      )
    ).toBeTruthy();
  });

  it("is titled What's new and closes with the X", () => {
    const { screen, navigation } = renderChangelog();

    expect(screen.getByText(i18n.t("whatsNewTitle"))).toBeTruthy();
    fireEvent.press(screen.getByTestId("changelog-close"));
    expect(
      navigation.goBack.mock.calls.length + navigation.pop.mock.calls.length
    ).toBe(1);
  });

  it("does not nest vertical FlatList inside ScrollView", () => {
    const { screen } = renderChangelog();

    assertNoNestedVerticalFlatLists(screen.root);
  });
});
