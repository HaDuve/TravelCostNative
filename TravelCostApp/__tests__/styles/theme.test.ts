import { Dimensions } from "react-native";

import { GlobalStyles } from "../../constants/styles";
import {
  Colors,
  CONTROL_HEIGHT,
  DataColors,
  dataGlyphColor,
  DataNeutral,
  Radius,
  scaled,
  TOUCH_TARGET,
  Type,
  withAlpha,
} from "../../constants/theme";

/** Smallest contrast of text, and of marks that carry meaning (WCAG 2.2 AA). */
const TEXT = 4.5;
const MARK = 3;

function channels(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((value) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

/** The color that `#RRGGBBAA` shows on an opaque ground. */
function shownOn(color: string, ground: string): string {
  const alpha = parseInt(color.slice(7, 9), 16) / 255;
  const mixed = channels(color).map((value, index) =>
    Math.round(value * alpha + channels(ground)[index] * (1 - alpha)),
  );
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

describe("colors of text", () => {
  const grounds = {
    canvas: Colors.canvas,
    surface: Colors.surface,
    sunken: Colors.sunken,
  };
  const textColors = {
    ink: Colors.ink,
    ink2: Colors.ink2,
    ink3: Colors.ink3,
    brand: Colors.brand,
    brand2: Colors.brand2,
    positive: Colors.positive,
    warningText: Colors.warningText,
    negativeText: Colors.negativeText,
  };

  for (const [textName, color] of Object.entries(textColors)) {
    for (const [groundName, ground] of Object.entries(grounds)) {
      it(`${textName} reads on ${groundName}`, () => {
        expect(contrast(color, ground)).toBeGreaterThanOrEqual(TEXT);
      });
    }
  }

  it("keeps three steps of gray apart", () => {
    const steps = [Colors.ink, Colors.ink2, Colors.ink3, Colors.ink4].map(
      (color) => contrast(color, Colors.surface),
    );

    expect(steps).toEqual([...steps].sort((a, b) => b - a));
    expect(new Set(steps).size).toBe(steps.length);
  });

  it("reads on the tint of selected things", () => {
    for (const color of [
      Colors.ink,
      Colors.ink2,
      Colors.ink3,
      Colors.brand,
      Colors.brand2,
    ]) {
      expect(contrast(color, Colors.tint)).toBeGreaterThanOrEqual(TEXT);
    }
    // an initial on an avatar
    expect(contrast(Colors.brand, Colors.tint2)).toBeGreaterThanOrEqual(TEXT);
  });

  it("reads as a status on the tint of that status", () => {
    expect(
      contrast(Colors.positive, Colors.positiveTint),
    ).toBeGreaterThanOrEqual(TEXT);
    expect(
      contrast(Colors.warningText, Colors.warningTint),
    ).toBeGreaterThanOrEqual(TEXT);
    expect(
      contrast(Colors.negativeText, Colors.negativeTint),
    ).toBeGreaterThanOrEqual(TEXT);
  });

  it("reads on filled controls", () => {
    for (const fill of [
      Colors.brand,
      Colors.brandPressed,
      Colors.brand2,
      Colors.negativeText,
    ]) {
      expect(contrast(Colors.onBrand, fill)).toBeGreaterThanOrEqual(TEXT);
    }
    for (const fill of [Colors.lime, Colors.limeSoft]) {
      expect(contrast(Colors.onLime, fill)).toBeGreaterThanOrEqual(TEXT);
    }
  });
});

describe("colors of marks", () => {
  it("shows progress and budget status at 3:1 on cards and on the page", () => {
    for (const color of [
      Colors.brand2,
      Colors.positive,
      Colors.warning,
      Colors.negative,
    ]) {
      expect(contrast(color, Colors.surface)).toBeGreaterThanOrEqual(MARK);
      expect(contrast(color, Colors.canvas)).toBeGreaterThanOrEqual(MARK);
    }
  });

  it("keeps a white glyph visible on the red of a delete action", () => {
    expect(contrast(Colors.onBrand, Colors.negative)).toBeGreaterThanOrEqual(
      MARK,
    );
  });

  it("tells the three budget colors apart, as the budget code compares them by value", () => {
    const { primary500, accent500, error300 } = GlobalStyles.colors;

    expect(new Set([primary500, accent500, error300]).size).toBe(3);
  });
});

describe("data colors", () => {
  it("has eight colors and a gray that is none of them", () => {
    expect(new Set(DataColors).size).toBe(8);
    expect(DataColors).not.toContain(DataNeutral);
  });

  it("gives every color a glyph that reads on the light chip of that color", () => {
    for (const color of [...DataColors, DataNeutral]) {
      const chip = shownOn(withAlpha(color, 0.14), Colors.surface);

      expect(contrast(dataGlyphColor(color), chip)).toBeGreaterThanOrEqual(4);
    }
  });

  it("gives the default chip a glyph that reads", () => {
    const chip = shownOn(withAlpha(Colors.brand2, 0.14), Colors.surface);

    expect(
      contrast(dataGlyphColor(Colors.brand2), chip),
    ).toBeGreaterThanOrEqual(4);
  });

  it("finds the glyph color whatever the case of the hex value", () => {
    expect(dataGlyphColor("#f2a600")).toBe(dataGlyphColor("#F2A600"));
    expect(dataGlyphColor("#F2A600")).not.toBe("#F2A600");
  });

  it("leaves a color that is no data color as it is", () => {
    expect(dataGlyphColor("#123456")).toBe("#123456");
  });
});

describe("withAlpha", () => {
  it("adds the alpha as two hex digits", () => {
    expect(withAlpha("#257DE0", 0.14)).toBe("#257DE024");
    expect(withAlpha("#257de0", 1)).toBe("#257DE0FF");
    expect(withAlpha("#257DE0", 0)).toBe("#257DE000");
  });

  it("keeps the alpha between 0 and 1", () => {
    expect(withAlpha("#000000", 2)).toBe("#000000FF");
    expect(withAlpha("#000000", -1)).toBe("#00000000");
  });

  it("returns what is no six digit hex color unchanged", () => {
    expect(withAlpha("#FFF", 0.5)).toBe("#FFF");
    expect(withAlpha("rgba(0, 0, 0, 0.4)", 0.5)).toBe("rgba(0, 0, 0, 0.4)");
  });
});

describe("scaled", () => {
  function onDevice(
    window: { width: number; height: number },
    screen = window,
  ) {
    jest.spyOn(Dimensions, "get").mockImplementation((dimension) => ({
      ...(dimension === "screen" ? screen : window),
      scale: 2,
      fontScale: 1,
    }));
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps the size on an iPhone, upright and on its side", () => {
    onDevice({ width: 390, height: 844 });
    expect(scaled(20)).toBe(20);

    onDevice({ width: 844, height: 390 });
    expect(scaled(20)).toBe(20);
  });

  it("adds a little on a small iPad", () => {
    onDevice({ width: 744, height: 1133 });

    expect(scaled(20)).toBe(21);
  });

  it("adds 20% on an 11 inch iPad", () => {
    onDevice({ width: 834, height: 1194 });

    expect(scaled(20)).toBe(24);
  });

  it("adds 10% where the desktop layout can show: a 13 inch iPad and the Mac", () => {
    onDevice({ width: 1024, height: 1366 });
    expect(scaled(20)).toBe(22);

    onDevice({ width: 1512, height: 945 });
    expect(scaled(20)).toBe(22);
  });

  it("keeps the desktop size of a 13 inch iPad in a narrow split view", () => {
    onDevice({ width: 507, height: 1366 }, { width: 1024, height: 1366 });

    expect(scaled(20)).toBe(22);
  });

  it("returns whole points", () => {
    onDevice({ width: 834, height: 1194 });

    expect(scaled(13)).toBe(16);
  });
});

describe("type", () => {
  const styles = Object.entries(Type).filter(([name]) => name !== "numeric");

  it("uses the weights of the system font that read on a phone", () => {
    for (const [, style] of styles) {
      expect(["400", "500", "600", "700"]).toContain(style.fontWeight);
      expect(style.fontStyle).toBeUndefined();
      expect(style.fontFamily).toBeUndefined();
    }
  });

  it("gives every line room for its letters", () => {
    for (const [, style] of styles) {
      expect(Number(style.lineHeight)).toBeGreaterThan(Number(style.fontSize));
    }
  });

  it("sets nothing below the size of a tab label", () => {
    const sizes = styles.map(([, style]) => Number(style.fontSize));

    expect(Math.min(...sizes)).toBe(Type.tab.fontSize);
    expect(Number(Type.tab.fontSize)).toBeGreaterThanOrEqual(10);
  });

  it("writes in the main text color unless a style says otherwise", () => {
    expect(Type.body.color).toBe(Colors.ink);
    expect(Type.overline.color).toBe(Colors.ink2);
  });

  it("keeps the digits of amounts in columns", () => {
    expect(Type.numeric.fontVariant).toEqual(["tabular-nums"]);
  });
});

describe("controls", () => {
  it("makes buttons and rows at least as tall as a finger needs", () => {
    expect(TOUCH_TARGET).toBe(44);
    expect(CONTROL_HEIGHT).toBeGreaterThanOrEqual(TOUCH_TARGET);
  });

  it("rounds corners in rising steps", () => {
    const steps = [Radius.xs, Radius.sm, Radius.md, Radius.lg, Radius.xl];

    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(new Set(steps).size).toBe(steps.length);
    expect(Radius.pill).toBeGreaterThan(CONTROL_HEIGHT / 2);
  });
});
