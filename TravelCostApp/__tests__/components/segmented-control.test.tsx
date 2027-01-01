import * as React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render, within } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { getAnimatedStyle } from "react-native-reanimated";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import SegmentedControl, {
  SEGMENT_LABEL_MAX_FONT_SCALE,
  type SegmentedOption,
} from "../../components/UI/SegmentedControl";
import { Colors, TOUCH_TARGET } from "../../constants/theme";

type Period = "day" | "week" | "month";

const PERIODS: SegmentedOption<Period>[] = [
  { value: "day", label: "Day", testID: "period-day" },
  { value: "week", label: "Week", testID: "period-week" },
  { value: "month", label: "Month", testID: "period-month" },
];

function renderSwitch(
  props: Partial<React.ComponentProps<typeof SegmentedControl<Period>>> = {},
) {
  const onChange = jest.fn();
  const screen = render(
    <SegmentedControl<Period>
      testID="period-switch"
      options={PERIODS}
      value="week"
      onChange={onChange}
      {...props}
    />,
  );
  return { screen, onChange };
}

/** Where iOS put the three segments of a track that is 306 points wide. */
const BOXES = {
  "period-day": { x: 3, width: 100 },
  "period-week": { x: 103, width: 100 },
  "period-month": { x: 203, width: 100 },
};

function layOut(
  screen: ReturnType<typeof render>,
  boxes: Record<string, { x: number; width: number }> = BOXES,
) {
  Object.entries(boxes).forEach(([testID, box]) => {
    fireEvent(screen.getByTestId(testID), "layout", {
      nativeEvent: { layout: { ...box, y: 3, height: 34 } },
    });
  });
}

const thumbOf = (screen: ReturnType<typeof render>) =>
  StyleSheet.flatten(screen.getByTestId("period-switch-thumb").props.style);

/** Where the thumb has come to rest once its slide is over. */
function restingThumbOf(screen: ReturnType<typeof render>) {
  act(() => {
    jest.advanceTimersByTime(400);
  });
  return getAnimatedStyle(screen.getByTestId("period-switch-thumb"));
}

const segmentOf = (screen: ReturnType<typeof render>, testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

/** The color of a label on the track, where the thumb is not. */
const colorOf = (screen: ReturnType<typeof render>, label: string) =>
  StyleSheet.flatten(screen.getByText(label).props.style).color;

/** How the thumb writes an option: it carries a label of its own for each. */
function onThumb(
  screen: ReturnType<typeof render>,
  testID: string,
  label: string,
) {
  const face = screen.getByTestId(`${testID}-chosen-face`, {
    includeHiddenElements: true,
  });
  const [shown] = within(face)
    .getAllByText(label, { includeHiddenElements: true })
    .filter((text) => !text.props.accessibilityElementsHidden);
  return {
    box: StyleSheet.flatten(face.props.style),
    text: StyleSheet.flatten(shown.props.style),
  };
}

describe("SegmentedControl", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(Haptics.impactAsync).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows every option and tells VoiceOver which one is chosen", () => {
    const { screen } = renderSwitch();

    expect(screen.getByTestId("period-switch").props.accessibilityRole).toBe(
      "tablist",
    );
    expect(
      screen
        .getAllByRole("tab")
        .map((tab) => [
          tab.props.accessibilityLabel,
          tab.props.accessibilityState.selected,
        ]),
    ).toEqual([
      ["Day", false],
      ["Week", true],
      ["Month", false],
    ]);
  });

  it("hands over the value of the option that was tapped, with a light tap of the Taptic Engine", () => {
    const { screen, onChange } = renderSwitch();

    fireEvent.press(screen.getByTestId("period-month"));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("month");
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the chosen option is tapped again", () => {
    const { screen, onChange } = renderSwitch();

    fireEvent.press(screen.getByTestId("period-week"));

    expect(onChange).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it("puts the thumb under the chosen option once it knows where that option lies", () => {
    const { screen } = renderSwitch();
    expect(screen.queryByTestId("period-switch-thumb")).toBeNull();

    layOut(screen);

    const thumb = thumbOf(screen);
    expect(thumb.position).toBe("absolute");
    expect(thumb.width).toBe(100);
    expect(thumb.transform).toEqual([{ translateX: 103 }]);
  });

  it("gives the thumb the place and the width of the option that is chosen next", () => {
    const { screen } = renderSwitch({ width: "content" });
    layOut(screen, {
      "period-day": { x: 3, width: 70 },
      "period-week": { x: 73, width: 96 },
      "period-month": { x: 169, width: 134 },
    });
    expect(thumbOf(screen).width).toBe(96);

    screen.rerender(
      <SegmentedControl<Period>
        testID="period-switch"
        width="content"
        options={PERIODS}
        value="month"
        onChange={jest.fn()}
      />,
    );

    const thumb = restingThumbOf(screen);
    expect(thumb.width).toBe(134);
    expect(thumb.transform).toEqual([{ translateX: 169 }]);
  });

  it("follows the segments when the window changes its width", () => {
    const { screen } = renderSwitch();
    layOut(screen);

    layOut(screen, { "period-week": { x: 203, width: 200 } });

    const thumb = restingThumbOf(screen);
    expect(thumb.width).toBe(200);
    expect(thumb.transform).toEqual([{ translateX: 203 }]);
  });

  it("shares the track equally by default", () => {
    const { screen } = renderSwitch();

    ["period-day", "period-week", "period-month"].forEach((testID) => {
      const { flexGrow, flexBasis } = segmentOf(screen, testID);
      expect([flexGrow, flexBasis]).toEqual([1, 0]);
    });
  });

  it("gives every label the room it needs where the labels differ in length", () => {
    const { screen } = renderSwitch({ width: "content" });

    ["period-day", "period-week", "period-month"].forEach((testID) => {
      const segment = segmentOf(screen, testID);
      expect([segment.flexGrow, segment.flexBasis]).toEqual([1, "auto"]);
      // Next to `flex`, iOS would read the "auto" as zero.
      expect(segment.flex).toBeUndefined();
    });
  });

  it("keeps the room of a label the same whether it is chosen or not", () => {
    const { screen } = renderSwitch();

    ["Day", "Week"].forEach((label) => {
      // One label to read...
      expect(screen.getAllByText(label)).toHaveLength(1);
      // ...and one that is not shown and holds the width of the bold one.
      const [room] = screen
        .getAllByText(label, { includeHiddenElements: true })
        .filter((text) => text.props.accessibilityElementsHidden);
      const { fontWeight, opacity } = StyleSheet.flatten(room.props.style);
      expect([fontWeight, opacity]).toEqual(["600", 0]);
    });
  });

  it("keeps every label at one size, whatever text size the device is set to", () => {
    const { screen } = renderSwitch({ width: "content" });

    const labels = screen.getAllByText(/^(Day|Week|Month)$/, {
      includeHiddenElements: true,
    });

    // the one that is read and the one that holds its room, for each option
    expect(labels.length).toBeGreaterThanOrEqual(6);
    labels.forEach((label) => {
      // grown, each label would be fitted on its own: four labels, four sizes
      expect(label.props.maxFontSizeMultiplier).toBe(
        SEGMENT_LABEL_MAX_FONT_SCALE,
      );
    });
    expect(SEGMENT_LABEL_MAX_FONT_SCALE).toBe(1);
  });

  it("writes the chosen option in the main text color on a white thumb", () => {
    const { screen } = renderSwitch();
    layOut(screen);

    expect(onThumb(screen, "period-week", "Week").text.color).toBe(Colors.ink);
    expect(colorOf(screen, "Day")).toBe(Colors.ink2);
    expect(thumbOf(screen).backgroundColor).toBe(Colors.surface);
  });

  it("fills the chosen option in the brand color where it leads the screen", () => {
    const { screen } = renderSwitch({ variant: "brand" });
    layOut(screen);

    expect(onThumb(screen, "period-week", "Week").text.color).toBe(
      Colors.onBrand,
    );
    expect(colorOf(screen, "Month")).toBe(Colors.ink2);
    expect(thumbOf(screen).backgroundColor).toBe(Colors.brand);
  });

  it("changes the color of a label only where the thumb lies on it", () => {
    const { screen } = renderSwitch({ variant: "brand" });
    layOut(screen);

    // On the track every label is quiet, the chosen one too: white on the
    // white track would be gone until the thumb has arrived.
    ["Day", "Week", "Month"].forEach((label) => {
      expect(colorOf(screen, label)).toBe(Colors.ink2);
    });
    // The thumb has every label once more, in the color and the weight of
    // the chosen one and at the place of its segment.
    const border = StyleSheet.hairlineWidth;
    (
      [
        ["period-day", "Day", 3],
        ["period-week", "Week", 103],
        ["period-month", "Month", 203],
      ] as const
    ).forEach(([testID, label, x]) => {
      const { box, text } = onThumb(screen, testID, label);
      expect([box.left, box.width]).toEqual([x - border, 100]);
      expect([text.color, text.fontWeight]).toEqual([Colors.onBrand, "600"]);
    });
    // It moves them against its own way, so they stay where the segments are.
    const thumb = screen.getByTestId("period-switch-thumb");
    const faces = screen.getByTestId("period-switch-thumb-faces", {
      includeHiddenElements: true,
    });
    expect(getAnimatedStyle(thumb).transform).toEqual([
      { translateX: 103 - border },
    ]);
    expect(getAnimatedStyle(faces).transform).toEqual([
      { translateX: -(103 - border) },
    ]);
  });

  it("keeps what the thumb writes away from VoiceOver", () => {
    const { screen } = renderSwitch();
    layOut(screen);

    expect(screen.getAllByText("Week")).toHaveLength(1);
    expect(screen.queryByTestId("period-week-chosen-face")).toBeNull();
  });

  it("lets the thumb leave with the tap, before the choice has been taken up", () => {
    const { screen, onChange } = renderSwitch();
    layOut(screen);

    fireEvent.press(screen.getByTestId("period-month"));

    expect(onChange).toHaveBeenCalledWith("month");
    // `value` is still "week": the screen behind the switch is being built.
    act(() => {
      jest.advanceTimersByTime(300);
    });
    const thumb = getAnimatedStyle(screen.getByTestId("period-switch-thumb"));
    expect(thumb.transform).toEqual([{ translateX: 203 }]);
  });

  it("brings the thumb back when the tapped option does not become the chosen one", () => {
    const { screen } = renderSwitch();
    layOut(screen);

    fireEvent.press(screen.getByTestId("period-month"));

    expect(restingThumbOf(screen).transform).toEqual([{ translateX: 203 }]);
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(restingThumbOf(screen).transform).toEqual([{ translateX: 103 }]);
  });

  it("leaves the thumb where the tap sent it once the choice is taken up", () => {
    const { screen } = renderSwitch();
    layOut(screen);

    fireEvent.press(screen.getByTestId("period-month"));
    screen.rerender(
      <SegmentedControl<Period>
        testID="period-switch"
        options={PERIODS}
        value="month"
        onChange={jest.fn()}
      />,
    );

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(restingThumbOf(screen).transform).toEqual([{ translateX: 203 }]);
  });

  it("places the thumb inside the border of the brand track", () => {
    const { screen } = renderSwitch({ variant: "brand" });
    layOut(screen);

    expect(thumbOf(screen).transform).toEqual([
      { translateX: 103 - StyleSheet.hairlineWidth },
    ]);
  });

  it("names a segment that only has an icon", () => {
    const onChange = jest.fn();
    const screen = render(
      <SegmentedControl<"graph" | "breakdown">
        width="hug"
        options={[
          {
            value: "graph",
            icon: "bar-chart",
            accessibilityLabel: "Spending over time",
          },
          {
            value: "breakdown",
            icon: "pie-chart",
            accessibilityLabel: "Where the money went",
          },
        ]}
        value="graph"
        onChange={onChange}
      />,
    );

    fireEvent.press(screen.getByLabelText("Where the money went"));

    expect(onChange).toHaveBeenCalledWith("breakdown");
    expect(screen.getByTestId("icon-bar-chart")).toBeTruthy();
    expect(screen.getByTestId("icon-pie-chart")).toBeTruthy();
  });

  it("keeps icon segments small and of one width, so the thumb fits each of them", () => {
    const screen = render(
      <SegmentedControl<"a" | "b">
        testID="view-switch"
        width="hug"
        options={[
          { value: "a", icon: "list", accessibilityLabel: "List", testID: "a" },
          { value: "b", icon: "grid", accessibilityLabel: "Grid", testID: "b" },
        ]}
        value="a"
        onChange={jest.fn()}
      />,
    );

    const widths = ["a", "b"].map(
      (id) => StyleSheet.flatten(screen.getByTestId(id).props.style).flexBasis,
    );
    expect(widths[0]).toBe(widths[1]);
    expect(
      StyleSheet.flatten(screen.getByTestId("view-switch").props.style)
        .alignSelf,
    ).toBe("flex-start");
  });

  it("is as tall as a finger needs", () => {
    const { screen } = renderSwitch();
    const segment = screen.getByTestId("period-day");
    const { minHeight } = StyleSheet.flatten(segment.props.style);
    const { top, bottom } = segment.props.hitSlop;

    expect(Number(minHeight) + top + bottom).toBeGreaterThanOrEqual(
      TOUCH_TARGET,
    );
  });

  it("falls back to the first option when the value is none of them", () => {
    const { screen } = renderSwitch({ value: "year" as Period });
    layOut(screen);

    expect(thumbOf(screen).transform).toEqual([{ translateX: 3 }]);
    expect(
      screen
        .getAllByRole("tab")
        .some((tab) => tab.props.accessibilityState.selected),
    ).toBe(false);
  });
});
