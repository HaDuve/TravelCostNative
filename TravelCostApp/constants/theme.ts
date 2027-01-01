/**
 * Design tokens of the app: colors, type, spacing, radii and shadows.
 *
 * New and reworked components read from here. `GlobalStyles.colors` in
 * `./styles` holds the older names and points at the same values, so both
 * always look the same.
 */
import { Dimensions, type TextStyle, type ViewStyle } from "react-native";

import { DESKTOP_TYPE_SCALE } from "../util/layout";
import { usesDesktopSizes } from "../util/scalingUtil";

/**
 * Every text color reads at 4.5:1 or more on the page, on cards and in wells
 * (`__tests__/styles/theme.test.ts` measures it), so a text style never has
 * to ask what is behind it.
 */
export const Colors = {
  /** Page behind everything. */
  canvas: "#F3F6F5",
  /** Cards, sheets, bars. */
  surface: "#FFFFFF",
  /** Wells: inputs, tracks, the unselected part of a segmented control. */
  sunken: "#EAF0EE",
  /** Hairlines between rows and around cards. */
  line: "#E3E9E6",
  /** Borders that must be seen: outlined buttons, input focus rest state. */
  lineStrong: "#CBD5D1",

  /** Main text. */
  ink: "#0E1F1C",
  /** Secondary text: labels, sub lines. */
  ink2: "#4D5956",
  /** Tertiary text: hints, captions, placeholders, original-currency amounts. */
  ink3: "#626D6B",
  /** Never text: chevrons, placeholder icons, disabled glyphs. */
  ink4: "#A0AAA7",

  /** Main actions, selection, links. */
  brand: "#0D5A58",
  brandPressed: "#0A4644",
  /** Lighter teal: progress, charts, icons, and the text of links. */
  brand2: "#12786E",
  brandSoft: "#7FC2B6",
  /** Backgrounds of selected or tinted things. */
  tint: "#E6F3F0",
  tint2: "#CDE7E0",
  /** Premium and promotion only. */
  lime: "#C9DD6E",
  limeSoft: "#EEF5D0",
  onBrand: "#FFFFFF",
  onLime: "#0E1F1C",

  /** Within budget, money you get back. */
  positive: "#12755C",
  positiveTint: "#E3F4EE",
  /** Over budget today, still fine on average. */
  warning: "#D9730D",
  warningText: "#A65707",
  warningTint: "#FCEFDD",
  /** Over budget, money you owe, destructive actions. */
  negative: "#D5483B",
  negativeText: "#BD3327",
  negativeTint: "#FBE9E6",

  /**
   * What dims the screen behind a modal card. Without a tint, as iOS dims
   * behind its own sheets and alerts: both come up in this app.
   */
  scrim: "rgba(0, 0, 0, 0.4)",
} as const;

/**
 * Sizes are fixed on phones. iPads get 20% more; the Mac and every iPad that
 * shows the desktop layout get 10%. These are the steps of `layout.type()`,
 * but most styles call this once at launch, so they keep the size of the
 * window the app started in.
 */
export function scaled(size: number): number {
  if (usesDesktopSizes()) return Math.round(size * DESKTOP_TYPE_SCALE);
  const { width, height } = Dimensions.get("window");
  const shortSide = Math.min(width, height);
  if (shortSide >= 768) return Math.round(size * 1.2);
  if (shortSide >= 600) return Math.round(size * 1.05);
  return size;
}

export const Radius = {
  /** Small tags, flags. */
  xs: 6,
  /** Icon chips, small buttons. */
  sm: 10,
  /** Inputs, list rows that stand alone. */
  md: 14,
  /** Buttons and cards. */
  lg: 16,
  /** Hero cards and sheets. */
  xl: 24,
  pill: 999,
} as const;

/** Smallest size of anything that can be tapped. */
export const TOUCH_TARGET = 44;
/** Height of main buttons and of rows in grouped lists. */
export const CONTROL_HEIGHT = scaled(52);

const type = (
  size: number,
  lineHeight: number,
  fontWeight: TextStyle["fontWeight"],
  letterSpacing = 0,
): TextStyle => ({
  fontSize: scaled(size),
  lineHeight: scaled(lineHeight),
  fontWeight,
  letterSpacing,
  color: Colors.ink,
});

/** Text styles. Amounts add `Type.numeric` so digits keep their width. */
export const Type = {
  /** The one big number of a screen. */
  display: type(44, 50, "700", -1),
  /** Title of a tab. */
  title1: type(28, 34, "700", -0.5),
  /** Title of a card or section that leads the screen. */
  title2: type(22, 28, "700", -0.3),
  title3: type(20, 25, "600", -0.2),
  /** Titles of sheets, row labels that carry the row. */
  headline: type(17, 22, "600", -0.2),
  body: type(17, 22, "400", -0.2),
  /** Row titles in dense lists. */
  callout: type(16, 21, "400", -0.1),
  calloutStrong: type(16, 21, "600", -0.1),
  subhead: type(15, 20, "400"),
  subheadStrong: type(15, 20, "600"),
  footnote: type(13, 18, "400"),
  footnoteStrong: type(13, 18, "600"),
  caption: type(12, 16, "400"),
  captionStrong: type(12, 16, "600"),
  /** Small capitals above a group. */
  overline: {
    ...type(12, 16, "600", 0.6),
    textTransform: "uppercase",
    color: Colors.ink2,
  } as TextStyle,
  /** Labels in the tab bar. */
  tab: type(10, 12, "600", 0.1),
  numeric: { fontVariant: ["tabular-nums"] } as TextStyle,
} as const;

const shadow = (
  y: number,
  blur: number,
  opacity: number,
  elevation: number,
  color: string = Colors.ink,
): ViewStyle => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: y },
  shadowOpacity: opacity,
  shadowRadius: blur,
  elevation,
});

/** Shadows. A view with a shadow needs its own solid background. */
export const Elevation = {
  /** Cards resting on the page. */
  card: shadow(2, 8, 0.05, 1),
  /** Things lifted above cards: menus, toasts, the selected segment. */
  raised: shadow(6, 16, 0.1, 4),
  /** Modals and sheets. */
  overlay: shadow(12, 32, 0.18, 12),
  /** The add button. */
  floating: shadow(8, 14, 0.32, 8, Colors.brand),
} as const;

/** A white card on the page. */
export const cardStyle: ViewStyle = {
  backgroundColor: Colors.surface,
  borderRadius: Radius.lg,
  ...Elevation.card,
};

/** How controls answer a touch. */
export const Pressed = {
  /** Buttons and tiles. */
  scale: { transform: [{ scale: 0.97 }], opacity: 0.9 } as ViewStyle,
  /** Rows inside lists: no movement, only a dim. */
  dim: { opacity: 0.55 } as ViewStyle,
} as const;

/**
 * The colors that tell categories and other series apart, in charts and on
 * chips. The order is fixed: neighbours stay apart for the common forms of
 * color blindness (checked with the dataviz palette validator on white).
 * There are eight; a ninth series takes `DataNeutral`, never a new hue.
 */
export const DataColors = [
  "#257DE0", // blue
  "#F47230", // orange
  "#00B894", // aqua
  "#F2A600", // yellow
  "#EE7FAC", // magenta
  "#008A17", // green
  "#6A4CE2", // violet
  "#EC4647", // red
] as const;

/** "Other", "No category" and every series past the eighth. */
export const DataNeutral = "#7C8A86";

/** A darker step of each data color: at least 4:1 on its own 14% tint. */
const DATA_GLYPH_COLORS: Record<string, string> = {
  "#257DE0": "#1E72D0",
  "#F47230": "#CA4B0B",
  "#00B894": "#00856B",
  "#F2A600": "#9C6B00",
  "#EE7FAC": "#E11E6D",
  "#008A17": "#008216",
  "#6A4CE2": "#6A4CE2",
  "#EC4647": "#E01718",
  [DataNeutral]: "#6A7673",
};

/**
 * The color of a glyph or a short text that stands for a data color. The
 * light data colors (yellow, aqua, magenta) do not read as glyphs themselves.
 */
export function dataGlyphColor(color: string): string {
  return DATA_GLYPH_COLORS[color?.toUpperCase()] ?? color;
}

/** `#RRGGBB` with an alpha between 0 and 1, for tints of a data color. */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${value}${a}`.toUpperCase();
}
