import { Layout } from "react-native-reanimated";

import {
  Colors,
  DataColors,
  DataNeutral,
  Elevation,
  Pressed,
  Radius,
  scaled,
  Type,
} from "./theme";

/**
 * The older names of the design tokens. Their values come from `./theme`,
 * where new work reads them directly.
 *
 * The three budget colors are told apart by value in a few places
 * (`primary500` within budget, `accent500` over budget, `error300` over on
 * average too), so these three must stay different from each other.
 */
export const GlobalStyles = {
  colors: {
    primary50: Colors.tint,
    primary100: Colors.tint2,
    primary200: Colors.brandSoft,
    primary400: Colors.brand2,
    primary500: Colors.brand2,
    primary700: Colors.brand,
    primary800: Colors.brandPressed,
    primaryGrayed: Colors.ink3,
    secondaryMain500: Colors.brand2,
    accent250: Colors.lineStrong,
    accent500: Colors.warning,
    accent700: Colors.warningText,
    backgroundColor: Colors.canvas,
    backgroundColorLight: Colors.surface,
    textColor: Colors.ink,
    textHidden: Colors.ink3,
    error50: Colors.negativeTint,
    errorHidden: "#E3A69F",
    error300: Colors.negative,
    error500: Colors.negativeText,
    errorGrayed: "#C4857E",
    gray300: Colors.sunken,
    gray500Accent: Colors.line,
    gray500: Colors.line,
    gray600: Colors.ink4,
    gray700: Colors.ink2,
    cat1: DataColors[0],
    cat2: DataColors[1],
    cat3: DataColors[2],
    cat4: DataColors[3],
    cat5: DataColors[4],
    cat6: DataColors[5],
    cat7: DataColors[6],
    cat8: DataColors[7],
    cat9: DataNeutral,
  },
  /** Premium and promotion: lime into mint. */
  gradientColors: ["#DCEB8C", Colors.lime, "#A9D8B8"],
  gradientPrimaryButton: [Colors.brand2, Colors.brand],
  gradientColorsButton: ["#DCEB8C", Colors.lime, "#A9D8B8"],
  gradientErrorButton: [Colors.negative, Colors.negativeText],
  gradientAccentButton: ["#DCEB8C", Colors.lime, "#A9D8B8"],

  tabBarColors: [
    Colors.surface,
    Colors.limeSoft,
    Colors.tint2,
    Colors.brand2,
    Colors.line,
  ],
  buttonTextPrimary: {
    color: Colors.onBrand,
    textAlign: "center",
    fontWeight: "600",
    fontSize: scaled(16),
  },
  backButton: {
    flex: 1,
    padding: 8,
    marginBottom: -12,
  },
  row: { flexDirection: "row" },
  titleText: {
    ...Type.title1,
    marginBottom: 12,
  },
  buttonTextGradient: {
    color: Colors.onBrand,
    textAlign: "center",
    fontWeight: "600",
    fontSize: scaled(16),
  },
  buttonTextFlat: {
    color: Colors.brand,
    textAlign: "center",
    fontWeight: "600",
    fontSize: scaled(16),
  },
  secondaryText: {
    fontSize: scaled(14),
    color: Colors.ink2,
    fontWeight: "400",
  },
  /** A card resting on the page. */
  shadow: Elevation.card,
  /** Something lifted above the cards. */
  strongShadow: Elevation.raised,
  wideStrongShadow: Elevation.raised,
  shadowPrimary: {
    ...Elevation.card,
    borderColor: Colors.line,
  },
  shadowGlowPrimary: Elevation.floating,
  pressedWithShadow: Pressed.scale,
  pressedWithShadowNoScale: Pressed.dim,
  pressed: Pressed.scale,
  pressedTripListItem: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92,
  },
  pressedActionRow: Pressed.dim,
  countryFlagStyle: {
    width: scaled(22),
    height: scaled(22),
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  countryFlagStyleBig: {
    width: scaled(44),
    height: scaled(32),
    borderRadius: Radius.xs,
  },
};

/** Series colors of the pie charts, in the order they are handed out. */
export const CatColors = [...DataColors];

export const ListLayoutAnimation = Layout;
