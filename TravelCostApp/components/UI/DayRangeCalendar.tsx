import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { DateTime } from "luxon";

import {
  Colors,
  Pressed,
  Radius,
  scaled,
  TOUCH_TARGET,
  Type,
} from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import {
  isSameDay,
  monthWeeks,
  placeInRange,
  weekdayOrder,
  type CalendarDay,
  type DayPlace,
  type DayRange,
  type Weekday,
} from "../../util/calendar-month";
import {
  toShortMonth,
  toShortWeekday,
  toWeekdayDateLabel,
  _toMonthString,
} from "../../util/dateTime";

export type ShownMonth = { year: number; month: number };

type DayRangeCalendarProps = {
  /** The days that are picked. */
  range: DayRange;
  /** The month on show; `month` counts from 0. */
  shown: ShownMonth;
  onShownChange: (shown: ShownMonth) => void;
  onDayPress: (day: Date) => void;
  /** 0 is Sunday. */
  firstWeekday: Weekday;
  today: Date;
};

const DAY = scaled(40);
const NAV = scaled(36);
const MONTH_HEIGHT = scaled(48);
/** The most weeks a month touches. Every month gets the room of that many. */
const WEEKS = 6;

/**
 * How far the words of the calendar grow with the text size of the device.
 * Its columns are as wide as a finger needs, not as a word: beyond this,
 * "Mon" and "Wed" were cut to "M…" and "W…". The day numbers do not grow.
 */
export const CALENDAR_MAX_FONT_SCALE = 1.2;

/** 4 January 2026 is a Sunday: the week from it on has every weekday once. */
const A_SUNDAY = DateTime.local(2026, 1, 4);

/** "December 2026": the name of a month in the app language, and its year. */
function monthTitle({ year, month }: ShownMonth): string {
  // toLocaleString, not toFormat("LLLL"): that prints "null" on Hermes
  return `${_toMonthString(DateTime.local(year, month + 1, 1))} ${year}`;
}

const bandStyle = (place: DayPlace, column: number) => {
  if (place === "between") {
    return [
      styles.band,
      column === 0 && styles.bandOpens,
      column === 6 && styles.bandCloses,
    ];
  }
  // from the middle of a day at the end to the next day; not past the row
  if (place === "start" && column < 6) return [styles.band, styles.bandRight];
  if (place === "end" && column > 0) return [styles.band, styles.bandLeft];
  return null;
};

type DayCellProps = {
  cell: CalendarDay;
  column: number;
  place: DayPlace;
  isToday: boolean;
  onPress: (day: Date) => void;
};

const DayCell = React.memo(function DayCell({
  cell,
  column,
  place,
  isToday,
  onPress,
}: DayCellProps) {
  const isEnd = place === "only" || place === "start" || place === "end";
  const band = bandStyle(place, column);
  return (
    <Pressable
      testID={`calendar-day-${cell.date.getFullYear()}-${
        cell.date.getMonth() + 1
      }-${cell.day}`}
      accessibilityRole="button"
      accessibilityLabel={toWeekdayDateLabel(DateTime.fromJSDate(cell.date))}
      accessibilityState={{ selected: place !== "none" }}
      onPress={() => onPress(cell.date)}
      style={styles.cell}
    >
      {({ pressed }) => (
        <>
          {band ? <View style={band} /> : null}
          <View
            style={[
              styles.disc,
              isToday && !isEnd && styles.discToday,
              isEnd && styles.discPicked,
              pressed && !isEnd && styles.discPressed,
            ]}
          >
            <Text
              allowFontScaling={false}
              style={[
                styles.dayNumber,
                !cell.inMonth && styles.dayNumberOutside,
                isToday && styles.dayNumberToday,
                isEnd && styles.dayNumberPicked,
              ]}
            >
              {cell.day}
            </Text>
          </View>
        </>
      )}
    </Pressable>
  );
});

type NavButtonProps = {
  icon: "chevron-back" | "chevron-forward";
  label: string;
  onPress: () => void;
  testID: string;
};

function NavButton({ icon, label, onPress, testID }: NavButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Math.max(0, Math.ceil((TOUCH_TARGET - NAV) / 2))}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.nav, pressed && Pressed.dim]}
    >
      <Ionicons name={icon} size={scaled(18)} color={Colors.ink} />
    </Pressable>
  );
}

/**
 * A month to pick one day or several days in a row from. The title opens the
 * months of the year, for a date that is far away.
 */
function DayRangeCalendar({
  range,
  shown,
  onShownChange,
  onDayPress,
  firstWeekday,
  today,
}: DayRangeCalendarProps) {
  const [isChoosingMonth, setIsChoosingMonth] = useState(false);
  // The months of the year take the room of the days, so nothing around the
  // calendar moves when the title switches between the two.
  const [daysHeight, setDaysHeight] = useState<number>();

  const weeks = useMemo(
    () => monthWeeks(shown.year, shown.month, firstWeekday),
    [shown.year, shown.month, firstWeekday],
  );
  const weekdayNames = useMemo(
    () =>
      weekdayOrder(firstWeekday).map((weekday) =>
        toShortWeekday(A_SUNDAY.plus({ days: weekday })),
      ),
    [firstWeekday],
  );
  const monthNames = useMemo(
    () =>
      Array.from({ length: 12 }, (_, month) =>
        toShortMonth(DateTime.local(2026, month + 1, 1)),
      ),
    [],
  );

  const step = (months: number) => {
    const next = new Date(shown.year, shown.month + months, 1);
    onShownChange({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <View testID="day-range-calendar">
      <View style={styles.header}>
        <NavButton
          testID="calendar-previous"
          icon="chevron-back"
          label={i18n.t(
            isChoosingMonth
              ? "datePickerPreviousYear"
              : "datePickerPreviousMonth",
          )}
          onPress={() => step(isChoosingMonth ? -12 : -1)}
        />
        <Pressable
          testID="calendar-title"
          accessibilityRole="button"
          accessibilityLabel={`${monthTitle(shown)}, ${i18n.t(
            "datePickerChooseMonth",
          )}`}
          accessibilityState={{ expanded: isChoosingMonth }}
          hitSlop={8}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setIsChoosingMonth((choosing) => !choosing);
          }}
          style={({ pressed }) => [styles.title, pressed && Pressed.dim]}
        >
          <Text
            style={styles.titleText}
            numberOfLines={1}
            maxFontSizeMultiplier={CALENDAR_MAX_FONT_SCALE}
          >
            {isChoosingMonth ? shown.year : monthTitle(shown)}
          </Text>
          <Ionicons
            name={isChoosingMonth ? "chevron-up" : "chevron-down"}
            size={scaled(14)}
            color={Colors.ink3}
          />
        </Pressable>
        <NavButton
          testID="calendar-next"
          icon="chevron-forward"
          label={i18n.t(
            isChoosingMonth ? "datePickerNextYear" : "datePickerNextMonth",
          )}
          onPress={() => step(isChoosingMonth ? 12 : 1)}
        />
      </View>

      {isChoosingMonth ? (
        <View
          testID="calendar-months"
          style={[
            styles.months,
            daysHeight !== undefined && { height: daysHeight },
          ]}
        >
          {monthNames.map((name, month) => {
            const isShown = month === shown.month;
            return (
              <Pressable
                key={name}
                testID={`calendar-month-${month + 1}`}
                accessibilityRole="button"
                accessibilityLabel={monthTitle({ year: shown.year, month })}
                accessibilityState={{ selected: isShown }}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onShownChange({ year: shown.year, month });
                  setIsChoosingMonth(false);
                }}
                style={({ pressed }) => [
                  styles.month,
                  isShown && styles.monthShown,
                  pressed && !isShown && styles.monthPressed,
                ]}
              >
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={CALENDAR_MAX_FONT_SCALE}
                  style={[styles.monthName, isShown && styles.monthNameShown]}
                >
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View
          testID="calendar-days"
          onLayout={(event) => setDaysHeight(event.nativeEvent.layout.height)}
        >
          <View
            style={styles.week}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {weekdayNames.map((name, column) => (
              <Text
                key={column}
                testID="calendar-weekday"
                numberOfLines={1}
                maxFontSizeMultiplier={CALENDAR_MAX_FONT_SCALE}
                style={styles.weekday}
              >
                {name}
              </Text>
            ))}
          </View>
          {weeks.map((week) => (
            <View key={week[0].date.getTime()} style={styles.week}>
              {week.map((cell, column) => (
                <DayCell
                  key={cell.date.getTime()}
                  cell={cell}
                  column={column}
                  place={placeInRange(range, cell.date)}
                  isToday={isSameDay(cell.date, today)}
                  onPress={onDayPress}
                />
              ))}
            </View>
          ))}
          {/* A short month keeps the room of a long one: the arrows and
              Done stay where they are from month to month. */}
          {Array.from({ length: WEEKS - weeks.length }, (_, row) => (
            <View
              key={`room-${row}`}
              testID="calendar-week-room"
              style={[styles.week, styles.weekRoom]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default DayRangeCalendar;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  nav: {
    width: NAV,
    height: NAV,
    borderRadius: NAV / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.sunken,
  },
  title: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: NAV,
    paddingHorizontal: 8,
  },
  titleText: {
    ...Type.headline,
    ...Type.numeric,
    flexShrink: 1,
  },
  week: {
    flexDirection: "row",
    marginVertical: 2,
  },
  weekRoom: {
    height: DAY,
  },
  weekday: {
    ...Type.caption,
    flex: 1,
    textAlign: "center",
    color: Colors.ink3,
    paddingVertical: 4,
  },
  cell: {
    flex: 1,
    height: DAY,
    alignItems: "center",
    justifyContent: "center",
  },
  // The days between the first and the last: one band through the week.
  band: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.tint,
  },
  bandLeft: {
    right: "50%",
  },
  bandRight: {
    left: "50%",
  },
  bandOpens: {
    borderTopLeftRadius: DAY / 2,
    borderBottomLeftRadius: DAY / 2,
  },
  bandCloses: {
    borderTopRightRadius: DAY / 2,
    borderBottomRightRadius: DAY / 2,
  },
  disc: {
    width: DAY,
    height: DAY,
    borderRadius: DAY / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  discToday: {
    borderWidth: 1.5,
    borderColor: Colors.brand2,
  },
  discPicked: {
    backgroundColor: Colors.brand,
  },
  discPressed: {
    backgroundColor: Colors.sunken,
  },
  dayNumber: {
    ...Type.callout,
    ...Type.numeric,
  },
  dayNumberOutside: {
    color: Colors.ink3,
    opacity: 0.55,
  },
  dayNumberToday: {
    fontWeight: "700",
    color: Colors.brand,
  },
  dayNumberPicked: {
    fontWeight: "600",
    color: Colors.onBrand,
    opacity: 1,
  },
  months: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "space-between",
    rowGap: 8,
    paddingVertical: 8,
  },
  month: {
    width: "33.333%",
    height: MONTH_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.md,
  },
  monthShown: {
    backgroundColor: Colors.brand,
  },
  monthPressed: {
    backgroundColor: Colors.sunken,
  },
  monthName: {
    ...Type.callout,
  },
  monthNameShown: {
    fontWeight: "600",
    color: Colors.onBrand,
  },
});
