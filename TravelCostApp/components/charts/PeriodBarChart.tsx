import React, { useEffect, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Line } from "react-native-svg";

import { Colors, scaled, Type } from "../../constants/theme";
import { axisTicks } from "../../util/chart-scale";

export type PeriodBar = {
  key: string;
  /** Below the bar: short, like "Mon" or "Dec". */
  label: string;
  /** The full name of the period and its sum, for VoiceOver. */
  accessibilityLabel: string;
  value: number;
  /** The running period: its label stands out. */
  isCurrent?: boolean;
};

type PeriodBarChartProps = {
  /** Oldest first. */
  bars: PeriodBar[];
  /** Drawn as a dashed line across the plot. None at 0. */
  budget?: number;
  /** Color of a bar above the budget. */
  overBudgetColor?: string;
  /** One bar stays strong, the others step back. */
  selectedKey?: string | null;
  formatTick: (value: number) => string;
  onPressBar?: (key: string) => void;
  plotHeight?: number;
  testID?: string;
};

const BAR_MAX_WIDTH = 24;
const TICK_LINE_HEIGHT = scaled(14);

/**
 * Spending per period as columns on one baseline, with the budget as a
 * dashed line. The list of periods below the chart gives every number.
 */
function PeriodBarChart({
  bars,
  budget = 0,
  overBudgetColor = Colors.warning,
  selectedKey = null,
  formatTick,
  onPressBar,
  plotHeight = 132,
  testID,
}: PeriodBarChartProps) {
  const height = scaled(plotHeight);
  const hasBudget = Number.isFinite(budget) && budget > 0;
  const highest = Math.max(0, ...bars.map((bar) => bar.value || 0));
  const ticks = useMemo(
    () => axisTicks(Math.max(highest, hasBudget ? budget : 0)),
    [highest, hasBudget, budget],
  );
  const top = ticks[ticks.length - 1];
  const tickLabels = ticks.map(formatTick);
  const widestTickLabel = tickLabels.reduce(
    (widest, label) => (label.length > widest.length ? label : widest),
    "",
  );

  // the bars grow from the baseline when the numbers change
  const growth = useSharedValue(0);
  const signature = bars.map((bar) => `${bar.key}:${bar.value}`).join("|");
  useEffect(() => {
    growth.value = 0;
    growth.value = withTiming(1, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [growth, signature]);

  return (
    <View testID={testID} style={styles.chart}>
      <View style={styles.plotRow}>
        <View style={[styles.axis, { height }]}>
          {/* not shown: gives the axis the width of its widest label */}
          <Text
            accessible={false}
            importantForAccessibility="no"
            maxFontSizeMultiplier={1.2}
            style={[styles.tick, styles.tickSizer]}
          >
            {widestTickLabel}
          </Text>
          {ticks.map((tick, index) => (
            <Text
              key={tick}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={[
                styles.tick,
                styles.tickPlaced,
                { bottom: (tick / top) * height - TICK_LINE_HEIGHT / 2 },
              ]}
            >
              {tickLabels[index]}
            </Text>
          ))}
        </View>

        <View style={[styles.plot, { height }]}>
          {ticks.map((tick) => (
            <View
              key={tick}
              pointerEvents="none"
              style={[
                styles.gridline,
                tick === 0 && styles.baseline,
                { bottom: (tick / top) * height },
              ]}
            />
          ))}

          <View style={styles.columns}>
            {bars.map((bar) => {
              const value = Math.max(0, bar.value || 0);
              const isOver = hasBudget && value > budget;
              const column = (
                <Column
                  growth={growth}
                  height={(value / top) * height}
                  color={isOver ? overBudgetColor : Colors.brand2}
                  isDimmed={selectedKey != null && selectedKey !== bar.key}
                  testID={testID ? `${testID}-column` : undefined}
                />
              );
              return onPressBar ? (
                <Pressable
                  key={bar.key}
                  testID={testID ? `${testID}-bar` : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={bar.accessibilityLabel}
                  accessibilityState={{ selected: selectedKey === bar.key }}
                  onPress={() => onPressBar(bar.key)}
                  style={({ pressed }) => [
                    styles.slot,
                    pressed && styles.slotPressed,
                  ]}
                >
                  {column}
                </Pressable>
              ) : (
                <View
                  key={bar.key}
                  testID={testID ? `${testID}-bar` : undefined}
                  accessible
                  accessibilityLabel={bar.accessibilityLabel}
                  style={styles.slot}
                >
                  {column}
                </View>
              );
            })}
          </View>

          {hasBudget && (
            <Svg
              testID={testID ? `${testID}-budget-line` : undefined}
              pointerEvents="none"
              height={2}
              width="100%"
              style={[
                styles.budgetLine,
                { bottom: (budget / top) * height - 1 },
              ]}
            >
              <Line
                x1="0"
                y1="1"
                x2="100%"
                y2="1"
                stroke={Colors.ink2}
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
            </Svg>
          )}
        </View>
      </View>

      <View style={styles.labels}>
        <Text
          accessible={false}
          importantForAccessibility="no"
          maxFontSizeMultiplier={1.2}
          style={[styles.tick, styles.tickSizer]}
        >
          {widestTickLabel}
        </Text>
        {bars.map((bar) => (
          <Text
            key={bar.key}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            style={[styles.label, bar.isCurrent && styles.labelCurrent]}
          >
            {bar.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

type ColumnProps = {
  growth: SharedValue<number>;
  height: number;
  color: string;
  isDimmed: boolean;
  testID?: string;
};

function Column({ growth, height, color, isDimmed, testID }: ColumnProps) {
  // a spend too small for the scale still shows as a line
  const target = height > 0 ? Math.max(2, height) : 0;
  const animatedStyle = useAnimatedStyle(() => ({
    height: target * growth.value,
  }));
  if (target === 0) return null;
  return (
    <Animated.View
      testID={testID}
      style={[
        styles.column,
        { backgroundColor: color },
        isDimmed && styles.columnDimmed,
        animatedStyle,
      ]}
    />
  );
}

export default React.memo(PeriodBarChart);

const styles = StyleSheet.create({
  chart: {
    alignSelf: "stretch",
  },
  plotRow: {
    flexDirection: "row",
    // half a tick label stands above the highest gridline
    paddingTop: TICK_LINE_HEIGHT / 2,
  },
  axis: {
    position: "relative",
  },
  tick: {
    ...Type.caption,
    ...Type.numeric,
    lineHeight: TICK_LINE_HEIGHT,
    textAlign: "right",
    color: Colors.ink3,
  },
  tickSizer: {
    height: 0,
    paddingRight: 8,
    opacity: 0,
  },
  tickPlaced: {
    position: "absolute",
    left: 0,
    right: 8,
  },
  plot: {
    flex: 1,
  },
  gridline: {
    position: "absolute",
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.line,
  },
  baseline: {
    backgroundColor: Colors.lineStrong,
  },
  columns: {
    flex: 1,
    flexDirection: "row",
    alignItems: "stretch",
  },
  slot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  slotPressed: {
    opacity: 0.6,
  },
  column: {
    width: "56%",
    maxWidth: scaled(BAR_MAX_WIDTH),
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  columnDimmed: {
    opacity: 0.35,
  },
  budgetLine: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  labels: {
    flexDirection: "row",
    marginTop: 6,
  },
  label: {
    ...Type.caption,
    flex: 1,
    textAlign: "center",
    color: Colors.ink3,
  },
  labelCurrent: {
    color: Colors.ink,
    fontWeight: "600",
  },
});
