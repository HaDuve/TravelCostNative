import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";

import { Colors, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { useLayoutProfile } from "../../store/layout-context";
import {
  closed,
  dayOf,
  deviceFirstWeekday,
  pickDay,
  startOfDay,
  type DayRange,
} from "../../util/calendar-month";
import { toShortFormat, toShortSpan } from "../../util/date";
import ActionRow from "./ActionRow";
import AppModal from "./AppModal";
import DayRangeCalendar, {
  CALENDAR_MAX_FONT_SCALE,
  type ShownMonth,
} from "./DayRangeCalendar";

/** What the picker hands over: the first and the last day, at midnight. */
export type PickedDays = { startDate: Date; endDate: Date };

type DatePickerModalProps = {
  showDatePickerRange: boolean;
  onCancelRange: () => void;
  onConfirmRange: (output: PickedDays) => void;
  /** What the days are picked for. Defaults to "Date". */
  title?: string;
  /**
   * The first and the last day the field holds now, as it keeps them: the
   * calendar opens on them. Without them it opens on today.
   */
  startDate?: Date | string | null;
  endDate?: Date | string | null;
};

const monthOf = (day: Date): ShownMonth => ({
  year: day.getFullYear(),
  month: day.getMonth(),
});

/**
 * Picks one day, or the first and the last of several days in a row: a tap
 * picks a day, a tap on a later day adds the days up to it. It opens on the
 * days the field holds, or on today.
 */
const DatePickerModal = ({
  showDatePickerRange,
  onCancelRange,
  onConfirmRange,
  title,
  startDate,
  endDate,
}: DatePickerModalProps) => {
  const layout = useLayoutProfile();
  const firstWeekday = useMemo(() => deviceFirstWeekday(), []);
  // The day may change while the screen stays open: read it with every opening.
  const today = useMemo(
    () => startOfDay(new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showDatePickerRange],
  );

  const [range, setRange] = useState<DayRange>(() => closed({ start: today }));
  const [shown, setShown] = useState<ShownMonth>(() => monthOf(today));
  /** What "Done" was pressed on last, for a field that tells no days. */
  const confirmed = useRef<DayRange | null>(null);

  // Opens on the days of the field, with nothing left open: the first tap
  // picks that day alone. Days that were tapped and then left with the X are
  // forgotten.
  useEffect(() => {
    if (!showDatePickerRange) return;
    const start = dayOf(startDate);
    const opening = start
      ? closed({ start, end: dayOf(endDate) ?? undefined })
      : (confirmed.current ?? closed({ start: today }));
    setRange(opening);
    setShown(monthOf(opening.start));
    // The field's days are read when the picker opens, not while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDatePickerRange]);

  // The screens that ask for days give the tap its feedback themselves.
  const confirm = () => {
    const picked = closed(range);
    confirmed.current = picked;
    onConfirmRange({ startDate: picked.start, endDate: picked.end });
  };

  const isPeriod =
    range.end != null && range.end.getTime() !== range.start.getTime();
  const picked = isPeriod
    ? toShortSpan(range.start, range.end)
    : toShortFormat(range.start);

  return (
    <AppModal
      isVisible={showDatePickerRange}
      onClose={onCancelRange}
      title={title ?? i18n.t("dateLabel")}
      testID="date-picker-modal"
      closeTestID="date-picker-close"
      backdropTestID="date-picker-backdrop"
    >
      <View style={{ gap: layout.space(2) }}>
        <Text
          testID="date-picker-picked"
          accessibilityLiveRegion="polite"
          style={styles.picked}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          maxFontSizeMultiplier={CALENDAR_MAX_FONT_SCALE}
        >
          {picked}
        </Text>
        <DayRangeCalendar
          range={range}
          shown={shown}
          onShownChange={setShown}
          firstWeekday={firstWeekday}
          today={today}
          onDayPress={(day) => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setRange((current) => pickDay(current, day));
          }}
        />
        <Text
          testID="date-picker-hint"
          style={styles.hint}
          maxFontSizeMultiplier={1.5}
        >
          {i18n.t("datePickerPeriodHint")}
        </Text>
        <ActionRow
          testID="date-picker-done"
          tier="primary"
          label={i18n.t("done")}
          showChevron={false}
          onPress={confirm}
          style={styles.done}
        />
      </View>
    </AppModal>
  );
};

export default DatePickerModal;

DatePickerModal.propTypes = {
  showDatePickerRange: PropTypes.bool,
  onCancelRange: PropTypes.func,
  onConfirmRange: PropTypes.func,
  title: PropTypes.string,
};

const styles = StyleSheet.create({
  picked: {
    ...Type.title3,
    ...Type.numeric,
    color: Colors.brand,
  },
  hint: {
    ...Type.footnote,
    color: Colors.ink3,
    textAlign: "center",
  },
  done: {
    marginBottom: 0,
  },
});
