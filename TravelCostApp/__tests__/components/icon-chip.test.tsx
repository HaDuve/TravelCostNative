import * as React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";
import { Ionicons } from "@expo/vector-icons";

import IconChip, { filledIconName } from "../../components/UI/IconChip";
import {
  Colors,
  dataGlyphColor,
  DataColors,
  withAlpha,
} from "../../constants/theme";

const [, , , YELLOW] = DataColors;

const chip = (screen: ReturnType<typeof render>) =>
  StyleSheet.flatten(screen.getByTestId("chip").props.style);
const glyph = (screen: ReturnType<typeof render>) =>
  screen.UNSAFE_getByType(Ionicons).props;

type WithGlyphMap = { glyphMap?: Record<string, number> };

describe("IconChip", () => {
  it("is a rounded square in a light tint of its color", () => {
    const screen = render(
      <IconChip testID="chip" icon="bed-outline" color={YELLOW} />,
    );
    const style = chip(screen);

    expect(style.width).toBe(style.height);
    expect(Number(style.borderRadius)).toBeLessThan(Number(style.width) / 2);
    expect(style.backgroundColor).toBe(withAlpha(YELLOW, 0.14));
  });

  it("draws the glyph in the darker step of a light color", () => {
    const screen = render(
      <IconChip testID="chip" icon="bed-outline" color={YELLOW} />,
    );

    expect(glyph(screen).color).toBe(dataGlyphColor(YELLOW));
    expect(glyph(screen).color).not.toBe(YELLOW);
  });

  it("is teal when it is given no color", () => {
    const screen = render(<IconChip testID="chip" icon="bed-outline" />);

    expect(chip(screen).backgroundColor).toBe(withAlpha(Colors.brand2, 0.14));
    expect(glyph(screen).color).toBe(Colors.brand2);
  });

  it("is filled with a white glyph for the one thing that is selected", () => {
    const screen = render(
      <IconChip testID="chip" icon="bed-outline" color={YELLOW} solid />,
    );

    expect(chip(screen).backgroundColor).toBe(YELLOW);
    expect(glyph(screen).color).toBe(Colors.onBrand);
  });

  it("is gray for a Special expense that is hidden from the sums", () => {
    const screen = render(
      <IconChip testID="chip" icon="bed-outline" color={YELLOW} solid muted />,
    );

    expect(chip(screen).backgroundColor).toBe(Colors.sunken);
    expect(glyph(screen).color).toBe(Colors.ink4);
  });

  it("draws the glyph at about half the size of the chip", () => {
    const screen = render(
      <IconChip testID="chip" icon="bed-outline" size={40} />,
    );
    const share = glyph(screen).size / Number(chip(screen).width);

    expect(share).toBeGreaterThan(0.45);
    expect(share).toBeLessThan(0.6);
  });
});

describe("filledIconName", () => {
  const icons = Ionicons as unknown as WithGlyphMap;
  const glyphMapBefore = icons.glyphMap;

  beforeEach(() => {
    icons.glyphMap = { bed: 1, "bed-outline": 2, "help-outline": 3 };
  });

  afterEach(() => {
    icons.glyphMap = glyphMapBefore;
  });

  it("takes the filled glyph of a category icon, which is stored as an outline", () => {
    expect(filledIconName("bed-outline")).toBe("bed");
  });

  it("keeps the outline where the icon set has no filled glyph", () => {
    expect(filledIconName("help-outline")).toBe("help-outline");
  });

  it("keeps a name that is no outline", () => {
    expect(filledIconName("bed")).toBe("bed");
  });

  it("keeps the name when the icon set is not loaded", () => {
    icons.glyphMap = undefined;

    expect(filledIconName("bed-outline")).toBe("bed-outline");
  });
});
