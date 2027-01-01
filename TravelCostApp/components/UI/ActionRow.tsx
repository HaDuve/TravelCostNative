import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";

import { Colors } from "../../constants/theme";
import { GlobalStyles } from "../../constants/styles";
import { ActionRowTokens } from "../../styles/action-row-tokens";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import IconChip from "./IconChip";

/**
 * "primary" is the one main action of a screen, "gradient" belongs to Premium,
 * "destructive" takes something away, "secondary" is everything else.
 */
export type ActionRowTier =
  | "primary"
  | "secondary"
  | "gradient"
  | "destructive";

export type ActionRowProps = {
  testID?: string;
  label: string;
  hint?: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  imageIconSource?: ImageSourcePropType;
  tier?: ActionRowTier;
  onPress: () => void;
  showChevron?: boolean;
  disabled?: boolean;
  /** Keeps the label on one line, in smaller letters if it has to. */
  singleLine?: boolean;
  style?: StyleProp<ViewStyle>;
};

const TIER_COLORS: Record<
  ActionRowTier,
  { label: string; hint: string; icon: string; chevron: string }
> = {
  primary: {
    label: Colors.onBrand,
    hint: "rgba(255, 255, 255, 0.82)",
    icon: Colors.onBrand,
    chevron: "rgba(255, 255, 255, 0.7)",
  },
  secondary: {
    label: Colors.ink,
    hint: Colors.ink3,
    icon: Colors.brand2,
    chevron: Colors.ink4,
  },
  gradient: {
    label: Colors.onLime,
    hint: "rgba(14, 31, 28, 0.72)",
    icon: Colors.onLime,
    chevron: "rgba(14, 31, 28, 0.5)",
  },
  destructive: {
    label: GlobalStyles.colors.error500,
    hint: Colors.ink3,
    icon: GlobalStyles.colors.error500,
    chevron: Colors.ink4,
  },
};

/**
 * The app's button and its tappable list row. With a hint, or as a neutral
 * row with a chevron, it reads from the left like a list row. Otherwise it is
 * a button with its label in the middle.
 */
function ActionRow({
  testID,
  label,
  hint,
  icon,
  imageIconSource,
  tier = "secondary",
  onPress,
  showChevron = true,
  disabled = false,
  singleLine = false,
  style,
}: ActionRowProps) {
  const isPrimary = tier === "primary";
  const isGradient = tier === "gradient";
  const isNeutral = tier === "secondary" || tier === "destructive";
  const isRow = Boolean(hint) || (tier === "secondary" && showChevron);
  const colors = TIER_COLORS[tier];

  const onPressHandler = () => {
    if (disabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const iconNode = imageIconSource ? (
    <Image source={imageIconSource} style={styles.imageIcon} />
  ) : icon ? (
    isRow && isNeutral ? (
      <IconChip
        icon={icon}
        size={ActionRowTokens.iconChipSize}
        color={tier === "destructive" ? Colors.negative : Colors.brand2}
      />
    ) : (
      <Ionicons
        name={icon}
        size={ActionRowTokens.iconSize}
        color={isNeutral && !isRow && tier === "secondary" ? Colors.brand : colors.icon}
      />
    )
  ) : null;

  return (
    <Pressable
      testID={testID}
      onPress={onPressHandler}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.shell,
        isRow ? styles.row : styles.button,
        isNeutral && shadowRegressionStyles.actionRowCard,
        isPrimary && styles.primary,
        isGradient && styles.gradient,
        disabled && styles.disabled,
        pressed && !disabled && ActionRowTokens.press,
        style,
      ]}
    >
      {isGradient && (
        <LinearGradient
          colors={ActionRowTokens.gradients.promotional}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientFill}
        />
      )}
      {iconNode}
      <View style={isRow ? styles.textCol : styles.buttonTextCol}>
        <Text
          numberOfLines={singleLine ? 1 : undefined}
          adjustsFontSizeToFit={singleLine}
          minimumFontScale={singleLine ? 0.7 : undefined}
          style={[
            isRow ? styles.label : styles.buttonLabel,
            { color: colors.label },
            !isRow && tier === "secondary" && styles.buttonLabelSecondary,
          ]}
        >
          {label}
        </Text>
        {hint ? (
          <Text style={[styles.hint, { color: colors.hint }]}>{hint}</Text>
        ) : null}
      </View>
      {isRow && showChevron ? (
        <Ionicons
          name="chevron-forward"
          size={ActionRowTokens.chevronSize}
          color={colors.chevron}
        />
      ) : null}
    </Pressable>
  );
}

export default ActionRow;

ActionRow.propTypes = {
  testID: PropTypes.string,
  label: PropTypes.string.isRequired,
  hint: PropTypes.string,
  icon: PropTypes.string,
  imageIconSource: PropTypes.number,
  tier: PropTypes.oneOf(["primary", "secondary", "gradient", "destructive"]),
  onPress: PropTypes.func.isRequired,
  showChevron: PropTypes.bool,
  disabled: PropTypes.bool,
  singleLine: PropTypes.bool,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};

const styles = StyleSheet.create({
  shell: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    minHeight: ActionRowTokens.minHeight,
    borderRadius: ActionRowTokens.borderRadius,
    paddingHorizontal: ActionRowTokens.paddingHorizontal,
    paddingVertical: ActionRowTokens.paddingVertical,
    marginBottom: ActionRowTokens.marginBottom,
    gap: 12,
  },
  row: {
    justifyContent: "flex-start",
  },
  button: {
    justifyContent: "center",
    gap: 8,
  },
  primary: {
    backgroundColor: Colors.brand,
  },
  // the fill below paints it; the color keeps the corners clean while it loads
  gradient: {
    backgroundColor: Colors.lime,
  },
  gradientFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: ActionRowTokens.borderRadius,
  },
  imageIcon: {
    width: ActionRowTokens.imageIconSize,
    height: ActionRowTokens.imageIconSize,
    borderRadius: 5,
  },
  textCol: {
    flex: 1,
  },
  buttonTextCol: {
    flexShrink: 1,
  },
  label: {
    fontSize: ActionRowTokens.labelFontSize,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  buttonLabel: {
    fontSize: ActionRowTokens.buttonLabelFontSize,
    fontWeight: "600",
    letterSpacing: -0.2,
    textAlign: "center",
  },
  buttonLabelSecondary: {
    color: Colors.brand,
  },
  hint: {
    fontSize: ActionRowTokens.hintFontSize,
    lineHeight: Math.round(ActionRowTokens.hintFontSize * 1.35),
    marginTop: 2,
    flexShrink: 1,
  },
  disabled: {
    opacity: 0.45,
  },
});
