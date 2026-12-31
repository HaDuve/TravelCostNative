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

import AppModal from "../UI/AppModal";
import ActionRow from "../UI/ActionRow";
import { GlobalStyles } from "../../constants/styles";
import { i18n } from "../../i18n/i18n";
import {
  fetchSplitHistoryPage,
  SPLIT_HISTORY_PAGE_SIZE,
} from "../../util/http";
import safeLogError from "../../util/error";
import { dynamicScale } from "../../util/scalingUtil";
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

/** One formatter per locale: building one per row stalls the JS thread on open. */
function formatWhen(timestamp: number): string {
  const locale = i18n.locale;
  let format = whenFormatCache.get(locale);
  if (format === undefined) {
    try {
      format = new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      format = null;
    }
    whenFormatCache.set(locale, format);
  }
  return format ? format.format(timestamp) : new Date(timestamp).toISOString();
}

/** `YYYY-MM-DD` as a local calendar day, so it never shifts with the time zone. */
function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  try {
    return new Date(y, m - 1, d).toLocaleDateString(i18n.locale, {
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
  return (
    <View testID={`split-history-entry-${entry.id}`} style={styles.row}>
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
      {sentences(entry.kind, entry.balanceChanges, entry.tripCurrency).map(
        (text) => (
          <Text key={text} style={styles.change}>
            {text}
          </Text>
        ),
      )}
      {!!days?.length && (
        <>
          <Pressable
            testID={`split-history-toggle-${entry.id}`}
            accessibilityRole="button"
            onPress={() => setExpanded((open) => !open)}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>
              {i18n.t(
                expanded ? "splitHistoryHideDays" : "splitHistoryShowDays",
              )}
            </Text>
          </Pressable>
          {expanded &&
            days.map((day) => (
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
        </>
      )}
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
        ListEmptyComponent={
          showEmpty ? (
            <View testID="split-history-empty" style={styles.empty}>
              <Text style={styles.emptyText}>
                {i18n.t("splitHistoryEmpty")}
              </Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          <View>
            {loading && (
              <ActivityIndicator
                testID="split-history-loading"
                color={GlobalStyles.colors.primary700}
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

const styles = StyleSheet.create({
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { paddingBottom: dynamicScale(4, true) },
  row: {
    marginBottom: dynamicScale(10, true),
    paddingVertical: dynamicScale(12, true),
    paddingHorizontal: dynamicScale(14, false, 0.5),
    borderRadius: dynamicScale(14, false, 0.5),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: GlobalStyles.colors.gray500,
    backgroundColor: "#FFFFFF",
  },
  kind: {
    fontSize: dynamicScale(13, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.primary500,
  },
  description: {
    fontSize: dynamicScale(17, false, 0.5),
    fontWeight: "500",
    color: GlobalStyles.colors.textColor,
  },
  meta: {
    fontSize: dynamicScale(13, false, 0.5),
    color: GlobalStyles.colors.gray700,
    marginBottom: dynamicScale(4, true),
  },
  range: {
    fontSize: dynamicScale(14, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  toggle: { paddingVertical: dynamicScale(6, true) },
  toggleText: {
    fontSize: dynamicScale(14, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.primary500,
  },
  day: {
    paddingLeft: dynamicScale(10, false, 0.5),
    paddingVertical: dynamicScale(3, true),
  },
  dayDate: {
    fontSize: dynamicScale(13, false, 0.5),
    color: GlobalStyles.colors.gray700,
  },
  dayChange: {
    fontSize: dynamicScale(14, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  change: {
    fontSize: dynamicScale(15, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  loading: { marginVertical: dynamicScale(16, true) },
  empty: {
    paddingBottom: dynamicScale(8, true),
  },
  emptyText: {
    fontSize: dynamicScale(16, false, 0.5),
    lineHeight: dynamicScale(24, false, 0.5),
    color: GlobalStyles.colors.textColor,
  },
  capped: {
    fontSize: dynamicScale(13, false, 0.5),
    color: GlobalStyles.colors.gray700,
    textAlign: "center",
    marginVertical: dynamicScale(8, true),
  },
  error: {
    fontSize: dynamicScale(16, false, 0.5),
    color: GlobalStyles.colors.error500,
    marginBottom: dynamicScale(12, true),
  },
});
