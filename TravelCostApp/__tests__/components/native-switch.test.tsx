import * as React from "react";
import { Platform, StyleSheet, Switch } from "react-native";
import { render } from "@testing-library/react-native";

import NativeSwitch from "../../components/UI/NativeSwitch";
import { GlobalStyles } from "../../constants/styles";

function renderOnIos(version: string) {
  jest.spyOn(Platform, "Version", "get").mockReturnValue(version as never);
  const { UNSAFE_getByType } = render(<NativeSwitch value={false} />);
  const { style, ios_backgroundColor } = UNSAFE_getByType(Switch).props;
  return { size: StyleSheet.flatten(style), background: ios_backgroundColor };
}

describe("NativeSwitch", () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(["26.0", "26.2", "27.1"])(
    "reserves the wide switch on iOS %s, with nothing behind it",
    (version) => {
      expect(renderOnIos(version)).toEqual({
        size: { width: 63, height: 28 },
        background: undefined,
      });
    },
  );

  // An app built with an older Xcode is told "19.0" on iOS 26 and gets the old switch.
  it.each(["17.5", "18.6", "19.0"])(
    "keeps React Native's size on iOS %s, with a visible track when off",
    (version) => {
      const { size, background } = renderOnIos(version);

      expect(size ?? {}).toEqual({});
      expect(background).toBe(GlobalStyles.colors.gray600);
    },
  );
});
