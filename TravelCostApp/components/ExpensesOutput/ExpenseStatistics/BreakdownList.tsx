import React, { useCallback, useContext, useMemo } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type RefreshControlProps,
} from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import MeterBar from "../../charts/MeterBar";
import ShareBar from "../../charts/ShareBar";
import RowCard, { rowPosition } from "../../UI/RowCard";
import { Colors, Radius, scaled, Type } from "../../../constants/theme";
import { i18n } from "../../../i18n/i18n";
import { useLayoutProfile } from "../../../store/layout-context";
import { TripContext } from "../../../store/trip-context";
import { formatExpenseWithCurrency } from "../../../util/string";

export type BreakdownItem = {
  key: string;
  label: string;
  amount: number;
  /** Color of the row's bar, and of its part of the share bar. */
  color: string;
  /** What leads the row: a chip, an avatar or a flag, 40 points wide. */
  leading: React.ReactNode;
  onPress: () => void;
};

type BreakdownListProps = {
  /** Largest first. */
  items: BreakdownItem[];
  /**
   * A thin bar of all shares above the rows. Only for parts that keep a
   * color of their own everywhere, like categories.
   */
  showShareBar?: boolean;
  /** Scrolls with the rows, above them. */
  header?: React.ReactNode;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  testID?: string;
};

const ROW_HEIGHT = scaled(68);
/**
 * A row has one height, and name and amount share its first line. Up to
 * here both fit: larger, "Accommodation" was cut to "Accommodati…".
 */
const ROW_MAX_FONT_SCALE = 1.2;

/** "39%", and "<1%" for a share that would round to nothing. */
function shareLabel(share: number): string {
  if (share > 0 && share < 0.01) return "<1%";
  return `${Math.round(share * 100)}%`;
}

/**
 * Where the money went, one row per part: its name, its sum, and a bar for
 * its share of the whole. A row opens the Expenses behind it.
 */
function BreakdownList({
  items,
  showShareBar = false,
  header,
  refreshControl,
  testID,
}: BreakdownListProps) {
  const layout = useLayoutProfile();
  const gutter = layout.space(3);
  const { tripCurrency } = useContext(TripContext);
  const total = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(0, item.amount), 0),
    [items],
  );
  const itemLayout = useMemo(() => LinearTransition.duration(220), []);

  const renderItem = useCallback(
    ({ item, index }: { item: BreakdownItem; index: number }) => {
      const share = total > 0 ? Math.max(0, item.amount) / total : 0;
      const amount = formatExpenseWithCurrency(item.amount, tripCurrency);
      return (
        <RowCard position={rowPosition(index, items.length)}>
          <Pressable
            testID="breakdown-row"
            accessibilityRole="button"
            accessibilityLabel={`${item.label}, ${amount}, ${shareLabel(share)}`}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              item.onPress();
            }}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            {item.leading}
            <View style={styles.rowMain}>
              <View style={styles.rowTitle}>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={ROW_MAX_FONT_SCALE}
                  style={styles.label}
                >
                  {item.label}
                </Text>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={ROW_MAX_FONT_SCALE}
                  style={styles.amount}
                >
                  {amount}
                </Text>
              </View>
              <View style={styles.rowShare}>
                <MeterBar progress={share} color={item.color} />
                <Text
                  maxFontSizeMultiplier={ROW_MAX_FONT_SCALE}
                  style={styles.share}
                >
                  {shareLabel(share)}
                </Text>
              </View>
            </View>
            <Ionicons
              name="chevron-forward"
              size={scaled(16)}
              color={Colors.ink4}
            />
          </Pressable>
        </RowCard>
      );
    },
    [items.length, total, tripCurrency],
  );

  const shareBar = showShareBar && items.length > 1 && total > 0 && (
    <View style={[styles.shareCard, { marginHorizontal: gutter }]}>
      <ShareBar
        testID="breakdown-share-bar"
        segments={items.map((item) => ({
          key: item.key,
          value: item.amount,
          color: item.color,
        }))}
        accessibilityLabel={items
          .map(
            (item) =>
              `${item.label} ${shareLabel(Math.max(0, item.amount) / total)}`,
          )
          .join(", ")}
      />
    </View>
  );

  return (
    <Animated.FlatList
      testID={testID}
      style={styles.list}
      data={items}
      renderItem={renderItem}
      keyExtractor={(item: BreakdownItem) => item.key}
      itemLayoutAnimation={itemLayout}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      getItemLayout={
        header || shareBar
          ? undefined
          : (_, index) => ({
              length: ROW_HEIGHT,
              offset: ROW_HEIGHT * index,
              index,
            })
      }
      ListHeaderComponent={
        <>
          {header}
          {shareBar}
        </>
      }
      ListFooterComponent={<View style={styles.footer} />}
      ListEmptyComponent={
        <View style={[styles.empty, { marginHorizontal: gutter }]}>
          <Ionicons
            name="pie-chart-outline"
            size={scaled(28)}
            color={Colors.ink4}
          />
          <Text style={styles.emptyText}>{i18n.t("noExpensesInPeriod")}</Text>
        </View>
      }
    />
  );
}

export default React.memo(BreakdownList);

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  shareCard: {
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: ROW_HEIGHT,
    paddingLeft: 14,
    paddingRight: 12,
    backgroundColor: Colors.surface,
  },
  rowPressed: {
    backgroundColor: Colors.sunken,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  rowTitle: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  label: {
    ...Type.calloutStrong,
    flexShrink: 1,
  },
  amount: {
    ...Type.calloutStrong,
    ...Type.numeric,
    flexShrink: 0,
  },
  rowShare: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  share: {
    ...Type.footnote,
    ...Type.numeric,
    minWidth: scaled(36),
    textAlign: "right",
    color: Colors.ink2,
  },
  footer: {
    height: 32,
  },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 40,
    paddingHorizontal: 24,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  emptyText: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
  },
});
