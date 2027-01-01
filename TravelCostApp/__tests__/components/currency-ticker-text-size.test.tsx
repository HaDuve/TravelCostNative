jest.mock("expo-localization", () => ({
  getLocales: () => [{ languageTag: "en-US", languageCode: "en" }],
}));

jest.mock("../../i18n/i18n", () => ({
  i18n: { locale: "en", t: (k: string) => k },
}));

import * as React from "react";
import * as ReactNative from "react-native";
import { StyleSheet, Text } from "react-native";
import { render, screen } from "@testing-library/react-native";

import CurrencyTicker, {
  amountFontSize,
  MAX_AMOUNT_FONT_SCALE,
} from "../../components/UI/AnimatedNumber/CurrencyTicker";

const textSizeOfTheDevice = (fontScale: number) =>
  jest.spyOn(ReactNative, "useWindowDimensions").mockReturnValue({
    width: 402,
    height: 874,
    scale: 3,
    fontScale,
  });

afterEach(() => jest.restoreAllMocks());

describe("the large amount and the text size of the device", () => {
  it("grows with the text size, up to a limit", () => {
    expect(amountFontSize(44, 1)).toBe(44);
    expect(amountFontSize(44, 1.2)).toBe(53);
    // the largest standard size and the accessibility sizes end at the limit
    expect(amountFontSize(44, 1.35)).toBe(
      Math.round(44 * MAX_AMOUNT_FONT_SCALE),
    );
    expect(amountFontSize(44, 3.1)).toBe(amountFontSize(44, 1.35));
  });

  it("shrinks with small text and keeps its size when the device tells none", () => {
    expect(amountFontSize(44, 0.85)).toBe(37);
    expect(amountFontSize(44, 0)).toBe(44);
    expect(amountFontSize(44, Number.NaN)).toBe(44);
  });

  it("gives every digit a box as high as the digit at large text, so none is cut", () => {
    textSizeOfTheDevice(1.35);
    render(
      <CurrencyTicker
        value={43.27}
        currency="EUR"
        fontSize={44}
        minorScale={0.6}
      />,
    );

    const texts = screen.UNSAFE_getAllByType(Text);
    const digits = texts
      .map((text) => ({
        scaledBySystem: text.props.allowFontScaling !== false,
        style: StyleSheet.flatten(text.props.style) as {
          fontSize?: number;
          height?: number;
          lineHeight?: number;
        },
      }))
      .filter(({ style }) => style.height != null);

    expect(digits.length).toBeGreaterThan(4);
    for (const digit of digits) {
      // the size is set for the device's text size once...
      expect(digit.style.height).toBe(digit.style.fontSize);
      expect(digit.style.lineHeight).toBe(digit.style.fontSize);
      // ...and the system does not enlarge the glyph inside its box again
      expect(digit.scaledBySystem).toBe(false);
    }
    const whole = Math.max(...digits.map(({ style }) => style.fontSize ?? 0));
    expect(whole).toBe(amountFontSize(44, 1.35));
    // no text of the amount is left to the system's scaling
    expect(texts.every((text) => text.props.allowFontScaling === false)).toBe(
      true,
    );
  });

  it("sizes the plain amount the same way when numbers are not animated", () => {
    textSizeOfTheDevice(1.35);
    render(
      <CurrencyTicker
        value={43.27}
        currency="EUR"
        fontSize={44}
        minorScale={0.6}
        disableAnimation
      />,
    );

    const amount = screen.getByTestId("currency-ticker-text");

    expect(amount.props.allowFontScaling).toBe(false);
    expect(
      (StyleSheet.flatten(amount.props.style) as { fontSize: number }).fontSize,
    ).toBe(amountFontSize(44, 1.35));
  });
});
