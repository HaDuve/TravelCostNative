import {
  Colors,
  CONTROL_HEIGHT,
  Elevation,
  Radius,
  scaled,
} from "../constants/theme";
import { GlobalStyles } from "../constants/styles";

/**
 * ActionRow design tokens. Do not tweak per screen: a button or row looks the
 * same wherever it stands.
 */
export const ActionRowTokens = {
  surface: Colors.surface,
  borderColor: Colors.line,
  borderWidth: 1,
  borderRadius: Radius.lg,
  minHeight: CONTROL_HEIGHT,
  paddingHorizontal: 16,
  paddingVertical: 12,
  /** Gap between stacked rows. */
  marginBottom: 10,
  iconSize: scaled(20),
  iconChipSize: 32,
  imageIconSize: scaled(22),
  buttonLabelFontSize: scaled(17),
  labelFontSize: scaled(16),
  hintFontSize: scaled(13),
  chevronSize: scaled(18),
  gradients: {
    primary: GlobalStyles.gradientPrimaryButton,
    promotional: GlobalStyles.gradientColorsButton,
  },
  press: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  shadow: Elevation.card,
} as const;

/** Shell style co-locating background, border, and shadow for a neutral ActionRow. */
export const actionRowCardShell = {
  backgroundColor: ActionRowTokens.surface,
  borderRadius: ActionRowTokens.borderRadius,
  borderWidth: ActionRowTokens.borderWidth,
  borderColor: ActionRowTokens.borderColor,
  ...ActionRowTokens.shadow,
};
