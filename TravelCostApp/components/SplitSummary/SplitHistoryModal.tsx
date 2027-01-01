import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";

import { Ionicons } from "@expo/vector-icons";

import AppModal from "../UI/AppModal";
import ActionRow from "../UI/ActionRow";
import EmptyState from "../UI/EmptyState";
import IconChip from "../UI/IconChip";
import { Colors, Pressed, scaled, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import {
  fetchSplitHistoryPage,
  SPLIT_HISTORY_PAGE_SIZE,
} from "../../util/http";
import { dateLocale } from "../../util/dateTime";
import safeLogError from "../../util/error";
import { formatExpenseWithCurrency } from "../../util/string";
import {
  describeBalanceChanges,
  type HistorySentence,
} from "../../util/split-history-sentences";
import { modalCardSize } from "../../styles/modal-tokens";
import {
  SPLIT_HISTORY_MAX_ENTRIES,
  type BalanceChange,
  type SplitHistoryRange,
  type SplitHistoryEntry,
  type SplitHistoryKind,
} from "../../util/split-history";

/** Modal chrome around the list: padding (2 x 16) + header (44) + gap (8) + safe slack. */
const MODAL_CHROME_HEIGHT = 112;

const CHIP_SIZE = 36;

/** What happened, at a glance: green when money came back, red when an Expense went. */
const KIND_MARKS: Record<
  SplitHistoryKind,
  { icon: React.ComponentProps<typeof Ionicons>["name"]; color: string }
> = {
  added: { icon: "add", color: Colors.brand2 },
  edited: { icon: "create-outline", color: Colors.brand2 },
  deleted: { icon: "trash-outline", color: Colors.negative },
  undone: { icon: "arrow-undo-outline", color: Colors.ink2 },
  paidBack: { icon: "cash-outline", color: Colors.positive },
  settlement: { icon: "checkmark-done", color: Colors.positive },
};

const KIND_COPY_KEYS: Record<SplitHistoryKind, string> = {
  added: "splitHistoryAdded",
  edited: "splitHistoryEdited",
  deleted: "splitHistoryDeleted",
  undone: "splitHistoryUndone",
  paidBack: "splitHistoryPaidBack",
  settlement: "splitHistorySettlement",
};

function formatSentence(
  sentence: HistorySentence,
  tripCurrency: string,
): string {
  const { key, amount, ...names } = sentence;
  return i18n.t(key, {
    ...names,
    amount: formatExpenseWithCurrency(amount, tripCurrency),
  });
}

const whenFormatCache = new Map<string, Intl.DateTimeFormat | null>();

/**
 * One formatter per locale: building one per row stalls the JS thread on open.
 * Day and month stand in the order of the region, as on the other screens.
 */
function formatWhen(timestamp: number): string {
  const locale = dateLocale();
  const cacheKey = locale ?? "system";
  let format = whenFormatCache.get(cacheKey);
  if (format === undefined) {
    try {
      format = new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      format = null;
    }
    whenFormatCache.set(cacheKey, format);
  }
  return format ? format.format(timestamp) : new Date(timestamp).toISOString();
}

/** `YYYY-MM-DD` as a local calendar day, so it never shifts with the time zone. */
function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  try {
    return new Date(y, m - 1, d).toLocaleDateString(dateLocale(), {
      dateStyle: "medium",
    });
  } catch {
    return date;
  }
}

function formatRange(range: SplitHistoryRange): string {
  return i18n.t("splitHistoryRange", {
    start: formatDay(range.startDate),
    end: formatDay(range.endDate),
  });
}

/** Rows come from a shared database: skip anything that is not a well-formed change. */
function validChanges(changes: unknown): BalanceChange[] {
  const list = Array.isArray(changes)
    ? changes
    : changes && typeof changes === "object"
      ? Object.values(changes)
      : [];
  return list.filter(
    (c): c is BalanceChange =>
      !!c &&
      typeof (c as BalanceChange).userName === "string" &&
      typeof (c as BalanceChange).amount === "number" &&
      Number.isFinite((c as BalanceChange).amount),
  );
}

/** Plain "X now owes Y …" sentences for one entry's balance changes. */
function sentences(
  kind: SplitHistoryKind,
  changes: unknown,
  tripCurrency: string,
): string[] {
  return describeBalanceChanges(kind, validChanges(changes)).map((s) =>
    formatSentence(s, tripCurrency),
  );
}

const HistoryRow = React.memo(function HistoryRow({
  entry,
}: {
  entry: SplitHistoryEntry;
}) {
  const [expanded, setExpanded] = useState(false);
  const days = entry.days;
  const mark = KIND_MARKS[entry.kind] ?? KIND_MARKS.edited;
  return (
    <View testID={`split-history-entry-${entry.id}`} style={styles.row}>
      <IconChip icon={mark.icon} color={mark.color} size={CHIP_SIZE} />
      <View style={styles.rowBody}>
        <Text style={styles.kind}>{i18n.t(KIND_COPY_KEYS[entry.kind])}</Text>
        {!!entry.description && (
          <Text style={styles.description}>{entry.description}</Text>
        )}
        {!!entry.range && (
          <Text style={styles.range}>
            {days
              ? formatRange(entry.range)
              : i18n.t("splitHistoryRangeDay", {
                  range: formatRange(entry.range),
                })}
          </Text>
        )}
        <Text style={styles.meta}>
          {`${i18n.t("splitHistoryBy", { name: entry.byName })} · ${formatWhen(
            entry.timestamp,
          )}`}
        </Text>
        <View style={styles.changes}>
          {sentences(entry.kind, entry.balanceChanges, entry.tripCurrency).map(
            (text) => (
              <Text key={text} style={styles.change}>
                {text}
              </Text>
            ),
          )}
        </View>
        {!!days?.length && (
          <>
            <Pressable
              testID={`split-history-toggle-${entry.id}`}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setExpanded((open) => !open)}
              hitSlop={8}
              style={({ pressed }) => [styles.toggle, pressed && Pressed.dim]}
            >
              <Text style={styles.toggleText}>
                {i18n.t(
                  expanded ? "splitHistoryHideDays" : "splitHistoryShowDays",
                )}
              </Text>
              <Ionicons
                name={expanded ? "chevron-up" : "chevron-down"}
                size={scaled(14)}
                color={Colors.brand2}
              />
            </Pressable>
            {expanded && (
              <View style={styles.days}>
                {days.map((day) => (
                  <View
                    key={day.date}
                    testID={`split-history-day-${entry.id}-${day.date}`}
                    style={styles.day}
                  >
                    <Text style={styles.dayDate}>{formatDay(day.date)}</Text>
                    {sentences(
                      entry.kind,
                      day.balanceChanges,
                      entry.tripCurrency,
                    ).map((text) => (
                      <Text key={text} style={styles.dayChange}>
                        {text}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
});

type Props = {
  isVisible: boolean;
  onClose: () => void;
  tripid: string;
};

/**
 * Change history of the Split Summary: newest first, paged (about 20 per
 * page), loaded by the "Load more" row or by reaching the end of the list, up
 * to the last {@link SPLIT_HISTORY_MAX_ENTRIES}.
 */
const SplitHistoryModal = ({ isVisible, onClose, tripid }: Props) => {
  const viewport = useWindowDimensions();
  const listMaxHeight = Math.max(
    modalCardSize(viewport, "list").maxHeight - MODAL_CHROME_HEIGHT,
    160,
  );
  const [entries, setEntries] = useState<SplitHistoryEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const loadingRef = useRef(false);
  /** Bumped by every reset; a page fetched under an older token is stale. */
  const requestTokenRef = useRef(0);
  const entriesRef = useRef<SplitHistoryEntry[]>([]);

  const loadPage = useCallback(
    async (reset: boolean) => {
      if (!reset && loadingRef.current) return;
      if (reset) requestTokenRef.current += 1;
      const token = requestTokenRef.current;
      loadingRef.current = true;
      setLoading(true);
      setFailed(false);
      try {
        const current = reset ? [] : entriesRef.current;
        const page = await fetchSplitHistoryPage(tripid, {
          beforeId: current.length ? current[current.length - 1].id : undefined,
        });
        if (token !== requestTokenRef.current) return;
        entriesRef.current = [...current, ...page.entries].slice(
          0,
          SPLIT_HISTORY_MAX_ENTRIES,
        );
        setEntries(entriesRef.current);
        setHasMore(page.hasMore);
        setLoaded(true);
      } catch (error) {
        if (token !== requestTokenRef.current) return;
        safeLogError(error, "SplitHistoryModal.tsx");
        setFailed(true);
      } finally {
        if (token === requestTokenRef.current) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [tripid],
  );

  useEffect(() => {
    if (!isVisible || !tripid) return;
    entriesRef.current = [];
    setEntries([]);
    setLoaded(false);
    setHasMore(false);
    loadPage(true);
  }, [isVisible, tripid, loadPage]);

  const isFull = entries.length >= SPLIT_HISTORY_MAX_ENTRIES;
  const canLoadMore = hasMore && !isFull;
  const onEndReached = useCallback(() => {
    if (canLoadMore && !failed) loadPage(false);
  }, [canLoadMore, failed, loadPage]);

  const showEmpty = loaded && entries.length === 0 && !failed;
  const showLoadMore = (canLoadMore && !loading) || failed;

  return (
    <AppModal
      isVisible={isVisible}
      onClose={onClose}
      title={i18n.t("splitHistoryTitle")}
      size="list"
      testID="split-history-modal"
      closeTestID="split-history-close"
      contentTestID="split-history-content"
    >
      <FlatList
        testID="split-history-list"
        data={entries}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <HistoryRow entry={item} />}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        onEndReachedThreshold={0.5}
        onEndReached={onEndReached}
        style={[styles.list, { maxHeight: listMaxHeight }]}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator
        nestedScrollEnabled
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          showEmpty ? (
            <EmptyState
              testID="split-history-empty"
              icon="time-outline"
              text={i18n.t("splitHistoryEmpty")}
              style={styles.empty}
            />
          ) : null
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {loading && (
              <ActivityIndicator
                testID="split-history-loading"
                color={Colors.brand2}
                style={styles.loading}
              />
            )}
            {failed && (
              <Text style={styles.error}>
                {i18n.t("splitHistoryLoadError")}
              </Text>
            )}
            {hasMore && isFull && (
              <Text testID="split-history-capped" style={styles.capped}>
                {i18n.t("splitHistoryCapped", {
                  count: SPLIT_HISTORY_MAX_ENTRIES,
                })}
              </Text>
            )}
            {showLoadMore && (
              <ActionRow
                testID="split-history-load-more"
                tier="secondary"
                label={i18n.t(failed ? "retry" : "splitHistoryLoadMore")}
                icon={failed ? "refresh-outline" : "chevron-down-outline"}
                onPress={() => loadPage(!loaded)}
                showChevron={false}
              />
            )}
          </View>
        }
      />
    </AppModal>
  );
};

SplitHistoryModal.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  tripid: PropTypes.string.isRequired,
};

export default SplitHistoryModal;

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { paddingBottom: 4 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: scaled(CHIP_SIZE) + 12,
    backgroundColor: Colors.line,
  },
  kind: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
  },
  description: {
    ...Type.calloutStrong,
    marginTop: 1,
  },
  range: {
    ...Type.footnote,
    color: Colors.ink2,
  },
  meta: {
    ...Type.footnote,
    color: Colors.ink3,
  },
  changes: {
    marginTop: 6,
    gap: 2,
  },
  change: {
    ...Type.subhead,
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    marginTop: 8,
    minHeight: 28,
  },
  toggleText: {
    ...Type.footnoteStrong,
    color: Colors.brand2,
  },
  days: {
    marginTop: 4,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: Colors.line,
    gap: 8,
  },
  day: {},
  dayDate: {
    ...Type.caption,
    color: Colors.ink3,
  },
  dayChange: {
    ...Type.footnote,
    color: Colors.ink2,
  },
  footer: {
    paddingTop: 8,
  },
  loading: { marginVertical: 16 },
  empty: {
    paddingVertical: 16,
  },
  capped: {
    ...Type.footnote,
    color: Colors.ink3,
    textAlign: "center",
    marginVertical: 8,
  },
  error: {
    ...Type.subhead,
    color: Colors.negativeText,
    marginBottom: 12,
  },
});
