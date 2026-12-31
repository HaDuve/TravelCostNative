import { StyleSheet } from "react-native";

import { cardStyle, Colors, Elevation, Radius } from "../../constants/theme";
import { actionRowCardShell } from "../../styles/action-row-tokens";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import {
  assertSolidBackgroundForShadow,
  styleHasShadow,
} from "../../util/shadow-styles";

type Flat = Record<string, unknown>;
const flat = (style: unknown) => StyleSheet.flatten(style as object) as Flat;

describe("shadow styles", () => {
  it("detects shadow props on a style object", () => {
    expect(styleHasShadow({ shadowColor: "#000", shadowOpacity: 0.5 })).toBe(
      true
    );
    expect(styleHasShadow({ backgroundColor: "#fff" })).toBe(false);
  });

  it("requires solid backgroundColor when shadow props are present", () => {
    expect(() =>
      assertSolidBackgroundForShadow({ shadowColor: "#000" })
    ).toThrow(/solid backgroundColor/);

    expect(() =>
      assertSolidBackgroundForShadow({
        shadowColor: "#000",
        backgroundColor: "#ffffff",
      })
    ).not.toThrow();
  });

  // On iOS a shadow without a solid background on the same view is drawn
  // around every child, which is slow and looks wrong.
  it.each(Object.keys(shadowRegressionStyles))(
    "%s co-locates its shadow with a solid backgroundColor",
    (name) => {
      const style = flat(
        shadowRegressionStyles[name as keyof typeof shadowRegressionStyles]
      );

      expect(() => assertSolidBackgroundForShadow(style)).not.toThrow();
    }
  );

  it("the white card of the page carries its own surface", () => {
    expect(styleHasShadow(cardStyle as Flat)).toBe(true);
    expect(() => assertSolidBackgroundForShadow(cardStyle as Flat)).not.toThrow();
    expect(cardStyle.backgroundColor).toBe(Colors.surface);
    expect(cardStyle.borderRadius).toBe(Radius.lg);
  });

  it("lifts cards, raised things and overlays in rising steps", () => {
    const steps = [
      Elevation.card,
      Elevation.raised,
      Elevation.overlay,
    ] as Flat[];
    const opacities = steps.map((step) => Number(step.shadowOpacity));
    const radii = steps.map((step) => Number(step.shadowRadius));

    expect(opacities).toEqual([...opacities].sort((a, b) => a - b));
    expect(radii).toEqual([...radii].sort((a, b) => a - b));
    expect(new Set(opacities).size).toBe(steps.length);
    expect(styleHasShadow(Elevation.floating as Flat)).toBe(true);
  });

  it("the budget card is a resting card with the wide corners of a lead card", () => {
    const style = flat(shadowRegressionStyles.expensesSummaryContainer);

    expect(style.backgroundColor).toBe(Colors.surface);
    expect(style.borderRadius).toBe(Radius.xl);
    expect(style.shadowOpacity).toBe((Elevation.card as Flat).shadowOpacity);
  });

  it("a neutral action row is a bordered white card with the light shadow", () => {
    const style = flat(shadowRegressionStyles.actionRowCard);

    expect(style).toEqual(flat(actionRowCardShell));
    expect(style.backgroundColor).toBe(Colors.surface);
    expect(style.borderWidth).toBe(1);
    expect(style.borderColor).toBe(Colors.line);
    expect(style.shadowOpacity).toBe((Elevation.card as Flat).shadowOpacity);
  });

  it("the add button floats in the brand color, on a shadow of that color", () => {
    const style = flat(shadowRegressionStyles.addExpenseFab);

    expect(style.backgroundColor).toBe(Colors.brand);
    expect(style.shadowColor).toBe(Colors.brand);
    expect(style.shadowOpacity).toBe(
      (Elevation.floating as Flat).shadowOpacity
    );
  });

  it("scroll to top and toasts are white and raised above the cards", () => {
    for (const style of [
      flat(shadowRegressionStyles.scrollToTopFab),
      flat(shadowRegressionStyles.toastSurface),
    ]) {
      expect(style.backgroundColor).toBe(Colors.surface);
      expect(style.shadowOpacity).toBe(
        (Elevation.raised as Flat).shadowOpacity
      );
    }
  });

  it("the track of a toast's progress bar has no shadow", () => {
    const style = flat(shadowRegressionStyles.toastProgressBarTrack);

    expect(styleHasShadow(style)).toBe(false);
    expect(style.backgroundColor).toBe(Colors.sunken);
  });
});
