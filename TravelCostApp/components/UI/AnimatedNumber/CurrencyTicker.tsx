import {
  StyleSheet,
  View,
  StyleProp,
  TextStyle,
  Text,
  useWindowDimensions,
} from "react-native";
import React, { useMemo } from "react";
import { Ticker, Tick } from "./index";
import { useFittingCurrencyText } from "../FittingCurrencyAmount";

/**
 * How far the amount grows with the text size of the device. Beyond it the
 * one amount would push everything else off the card.
 */
export const MAX_AMOUNT_FONT_SCALE = 1.3;

/**
 * The size of the digits in points, for the text size set on the device.
 * Every box of the ticker is as high as its digits, so the digits take the
 * text size here, once, and the system does not scale them a second time:
 * that cut the lower half of the amount off at large text.
 */
export function amountFontSize(fontSize: number, fontScale: number): number {
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  return Math.round(fontSize * Math.min(scale, MAX_AMOUNT_FONT_SCALE));
}

interface CurrencyTickerProps {
  value: number;
  currency: string;
  /** Size of the digits at the standard text size of the device. */
  fontSize?: number;
  style?: StyleProp<TextStyle>;
  disableAnimation?: boolean;
  testID?: string;
  /** Where the amount stands in its container. */
  align?: "center" | "left";
  /**
   * Size of the currency sign and the decimals compared to the whole units,
   * for a headline amount. 1 keeps everything the same size.
   */
  minorScale?: number;
}

/**
 * Index of the decimal separator among the number tokens, or -1. A last group
 * of one or two digits is the decimals; three digits are thousands.
 */
export function decimalSeparatorIndex(tokens: string[]): number {
  const last = tokens.length - 1;
  if (last < 2) return -1;
  if (!/^\d{1,2}$/.test(tokens[last])) return -1;
  if (/^\d+$/.test(tokens[last - 1])) return -1;
  return last - 1;
}

export type FormattedCurrencyParts = {
  prefix: string;
  tokens: string[];
  suffix: string;
};

/**
 * Split a localized currency display string into prefix, number tokens
 * (digit groups + separators), and suffix — without parseFloat so leading
 * zeros in groups like "063" / "06" stay intact.
 */
export function splitFormattedCurrencyParts(
  formattedValue: string
): FormattedCurrencyParts {
  const firstDigit = formattedValue.search(/\d/);
  if (firstDigit === -1) {
    return { prefix: formattedValue, tokens: [], suffix: "" };
  }

  let lastDigit = firstDigit;
  for (let i = firstDigit; i < formattedValue.length; i++) {
    if (/\d/.test(formattedValue[i])) {
      lastDigit = i;
    }
  }

  const prefix = formattedValue.slice(0, firstDigit);
  const numberStr = formattedValue.slice(firstDigit, lastDigit + 1);
  const suffix = formattedValue.slice(lastDigit + 1);
  const tokens = numberStr.split(/([^\d])/).filter((token) => token !== "");

  return { prefix, tokens, suffix };
}

/**
 * CurrencyTicker component that displays an animated number with currency formatting
 */
const CurrencyTicker: React.FC<CurrencyTickerProps> = ({
  value,
  currency,
  fontSize: standardFontSize = 50,
  style,
  disableAnimation = false,
  testID = "currency-ticker",
  align = "center",
  minorScale = 1,
}) => {
  const fontSize = amountFontSize(
    standardFontSize,
    useWindowDimensions().fontScale
  );
  // In the number format of the device, like every other amount in the app.
  const { displayText, fullText, onContainerLayout, onFullProbeTextLayout } =
    useFittingCurrencyText(value, currency);

  const formattedValue = displayText;

  const parts = useMemo(
    () => splitFormattedCurrencyParts(formattedValue),
    [formattedValue]
  );

  const textStyle = [
    {
      fontSize,
      fontWeight: "bold" as const,
      letterSpacing: fontSize >= 32 ? -fontSize * 0.02 : 0,
      fontVariant: ["tabular-nums" as const],
    },
    style,
  ];
  const isLeft = align === "left";
  const decimalAt = minorScale < 1 ? decimalSeparatorIndex(parts.tokens) : -1;
  const minorFontSize = Math.round(fontSize * minorScale);
  // Lines are as high as their font size, so smaller text sits lower. This
  // lifts it back onto the baseline of the whole units.
  const minorLift = Math.round((fontSize - minorFontSize) * 0.145);
  const color = (StyleSheet.flatten(style) as TextStyle | undefined)?.color;

  // If animation is disabled, render simple Text with original styling
  if (disableAnimation) {
    return (
      <View
        testID={testID}
        style={[styles.container, isLeft && styles.left, styles.stretch]}
        onLayout={onContainerLayout}
      >
        <Text
          testID={`${testID}-full-probe`}
          style={[textStyle, styles.fullProbe]}
          onTextLayout={onFullProbeTextLayout}
          numberOfLines={1}
          allowFontScaling={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {fullText}
        </Text>
        {minorScale < 1 ? (
          <Text
            testID={`${testID}-text`}
            style={textStyle}
            numberOfLines={1}
            allowFontScaling={false}
            accessibilityLabel={formattedValue}
          >
            {parts.prefix ? (
              <Text style={{ fontSize: minorFontSize }}>{parts.prefix}</Text>
            ) : null}
            {parts.tokens
              .slice(0, decimalAt === -1 ? undefined : decimalAt)
              .join("")}
            {decimalAt === -1 ? null : (
              <Text style={{ fontSize: minorFontSize }}>
                {parts.tokens.slice(decimalAt).join("")}
              </Text>
            )}
            {parts.suffix ? (
              <Text style={{ fontSize: minorFontSize }}>{parts.suffix}</Text>
            ) : null}
          </Text>
        ) : (
          <Text
            testID={`${testID}-text`}
            style={textStyle}
            numberOfLines={1}
            allowFontScaling={false}
          >
            {formattedValue}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={formattedValue}
      style={[styles.container, isLeft && styles.left, styles.stretch, style]}
      onLayout={onContainerLayout}
    >
      <Text
        testID={`${testID}-full-probe`}
        style={[{ fontSize, fontWeight: "bold" }, styles.fullProbe]}
        onTextLayout={onFullProbeTextLayout}
        numberOfLines={1}
        allowFontScaling={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {fullText}
      </Text>
      <View style={[styles.row, minorScale < 1 && styles.rowBaseline]}>
        {parts.prefix ? (
          <Tick
            fontSize={minorScale < 1 ? minorFontSize : fontSize * 0.8}
            style={[
              styles.symbol,
              { color },
              minorScale < 1 && { marginBottom: minorLift, marginRight: 2 },
            ]}
          >
            {parts.prefix}
          </Tick>
        ) : null}
        {parts.tokens.map((token, index) => {
          const isMinor = decimalAt !== -1 && index >= decimalAt;
          const size = isMinor ? minorFontSize : fontSize;
          if (/^\d+$/.test(token)) {
            return (
              <Ticker
                key={index}
                value={token}
                fontSize={size}
                style={isMinor ? { marginBottom: minorLift } : undefined}
                textStyle={{ color }}
              />
            );
          }
          return (
            <Tick
              key={index}
              fontSize={size}
              style={[
                styles.separator,
                { color },
                isMinor && { marginBottom: minorLift },
              ]}
            >
              {token}
            </Tick>
          );
        })}
        {parts.suffix ? (
          <Tick
            fontSize={minorScale < 1 ? minorFontSize : fontSize * 0.8}
            style={[
              styles.symbol,
              { color },
              minorScale < 1 && { marginBottom: minorLift, marginLeft: 2 },
            ]}
          >
            {parts.suffix}
          </Tick>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  stretch: {
    alignSelf: "stretch",
    overflow: "hidden",
  },
  left: {
    alignItems: "flex-start",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  rowBaseline: {
    alignItems: "flex-end",
  },
  symbol: {
    marginHorizontal: 1,
    fontWeight: "600",
  },
  separator: {
    fontWeight: "700",
  },
  fullProbe: {
    position: "absolute",
    opacity: 0,
    left: 0,
    top: 0,
  },
});

export default CurrencyTicker;
