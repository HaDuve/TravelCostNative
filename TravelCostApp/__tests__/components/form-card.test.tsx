import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import {
  FORM_ROW_INSET,
  FORM_ROW_SHORT_VALUE_START,
  FORM_ROW_VALUE_START,
  FormCard,
  FormRow,
  FormStackedRow,
} from "../../components/UI/FormCard";
import { Colors, CONTROL_HEIGHT, TOUCH_TARGET } from "../../constants/theme";

type Screen = ReturnType<typeof render>;
type Node = ReturnType<Screen["getByTestId"]>;

/** The hairlines between the rows of a card. */
function separators(screen: Screen) {
  return screen.UNSAFE_getAllByType(View).filter((view) => {
    const style = StyleSheet.flatten(view.props.style) ?? {};
    return (
      style.height === StyleSheet.hairlineWidth &&
      style.marginLeft === FORM_ROW_INSET
    );
  });
}

/** What the views around a node do with touches, from the inside out. */
function pointerEventsAround(node: Node): string[] {
  const found: string[] = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    const value = parent.props.pointerEvents;
    if (value && found[found.length - 1] !== value) found.push(value);
  }
  return found;
}

describe("FormCard", () => {
  it("draws its rows as one card with a hairline between two rows", () => {
    const screen = render(
      <FormCard testID="card">
        <Text>Amount</Text>
        <Text>Date</Text>
        <Text>Category</Text>
      </FormCard>,
    );

    expect(separators(screen)).toHaveLength(2);
    expect(screen.getByTestId("card")).toHaveStyle({
      backgroundColor: Colors.surface,
    });
  });

  it("draws no hairline for a row that is left out", () => {
    const showCountry = false;
    const screen = render(
      <FormCard testID="card">
        <Text>Amount</Text>
        {showCountry && <Text>Country</Text>}
        {null}
        <Text>Date</Text>
      </FormCard>,
    );

    expect(screen.getByText("Amount")).toBeTruthy();
    expect(screen.getByText("Date")).toBeTruthy();
    expect(separators(screen)).toHaveLength(1);
  });

  it("has no hairline around a single row", () => {
    const screen = render(
      <FormCard testID="card">
        <Text>Amount</Text>
      </FormCard>,
    );

    expect(separators(screen)).toHaveLength(0);
  });
});

describe("FormRow", () => {
  function renderRow(
    props: Partial<React.ComponentProps<typeof FormRow>> = {},
  ) {
    const onPress = jest.fn();
    const screen = render(
      <FormRow testID="row" label="Currency" {...props}>
        <Pressable testID="control" onPress={onPress}>
          <Text>EUR</Text>
        </Pressable>
      </FormRow>,
    );
    return { screen, onPress };
  }

  it("names the field on the left of its control", () => {
    const { screen } = renderRow();

    expect(screen.getByText("Currency")).toBeTruthy();
    expect(screen.getByText("EUR")).toBeTruthy();
    expect(
      Number(
        StyleSheet.flatten(screen.getByTestId("row").props.style).minHeight,
      ),
    ).toBe(CONTROL_HEIGHT);
  });

  it("lets a tap on the label through to the control below it", () => {
    const { screen } = renderRow();

    expect(pointerEventsAround(screen.getByText("Currency"))).toEqual([
      "none",
      "box-none",
    ]);
  });

  it("keeps the button after the label within reach", () => {
    const onInfo = jest.fn();
    const { screen } = renderRow({
      labelAction: (
        <Pressable testID="info" onPress={onInfo}>
          <Text>i</Text>
        </Pressable>
      ),
    });

    fireEvent.press(screen.getByTestId("info"));

    expect(onInfo).toHaveBeenCalledTimes(1);
  });

  /** How much of the row the label may take, as its style says it. */
  function labelShare(screen: Screen): number {
    const widths = screen
      .UNSAFE_getAllByType(View)
      .map((view) => StyleSheet.flatten(view.props.style) ?? {})
      .filter((style) => style.position === "absolute")
      .map((style) => parseFloat(String(style.width)));
    expect(widths).toHaveLength(1);
    return widths[0];
  }

  it("ends the label before the value starts", () => {
    const { screen } = renderRow();

    expect(labelShare(screen)).toBeLessThan(parseFloat(FORM_ROW_VALUE_START));
  });

  it("gives a long label most of the row when its value is a short number", () => {
    const { screen } = renderRow({ shortValue: true });

    expect(labelShare(screen)).toBeGreaterThan(50);
    // and still ends before the number starts
    expect(labelShare(screen)).toBeLessThan(
      parseFloat(FORM_ROW_SHORT_VALUE_START),
    );
  });

  it("gives a long label a second line, then shrinks it a little, and never below what reads well", () => {
    const { screen } = renderRow();
    const label = screen.getByText("Currency");

    expect(label.props.numberOfLines).toBe(2);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.minimumFontScale).toBeGreaterThanOrEqual(0.85);
  });

  it("shows a small picture of the value beside the label", () => {
    const { screen } = renderRow({ accessory: <View testID="flag" /> });

    expect(screen.getByTestId("flag")).toBeTruthy();
  });

  it("turns the label red while the field is not valid", () => {
    const { screen } = renderRow({ invalid: true });

    expect(
      StyleSheet.flatten(screen.getByText("Currency").props.style).color,
    ).toBe(Colors.negativeText);
  });
});

describe("FormStackedRow", () => {
  function renderRow(
    props: Partial<React.ComponentProps<typeof FormStackedRow>> = {},
  ) {
    const onPress = jest.fn();
    const screen = render(
      <FormStackedRow
        testID="dates"
        label="Dates"
        value="11 May 2026 – 24 May 2026"
        onPress={onPress}
        {...props}
      />,
    );
    return { screen, onPress };
  }

  it("shows the name of the field above its value and opens its picker on a tap", () => {
    const { screen, onPress } = renderRow();

    fireEvent.press(screen.getByTestId("dates"));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Dates")).toBeTruthy();
    expect(screen.getByText("11 May 2026 – 24 May 2026")).toBeTruthy();
  });

  it("reads name and value to VoiceOver as one button", () => {
    const { screen } = renderRow();

    expect(
      screen.getByRole("button", { name: "Dates, 11 May 2026 – 24 May 2026" }),
    ).toBeTruthy();
    expect(
      renderRow({ accessibilityLabel: "Choose the dates" }).screen.getByRole(
        "button",
        { name: "Choose the dates" },
      ),
    ).toBeTruthy();
  });

  it("shows a missing value as an invitation", () => {
    const { screen } = renderRow({ value: "Add dates", isPlaceholder: true });

    expect(
      StyleSheet.flatten(screen.getByText("Add dates").props.style).color,
    ).toBe(Colors.brand2);
    expect(
      StyleSheet.flatten(
        renderRow().screen.getByText("11 May 2026 – 24 May 2026").props.style,
      ).color,
    ).toBe(Colors.ink);
  });

  it("turns the name red while the field is not valid", () => {
    const { screen } = renderRow({ invalid: true });

    expect(
      StyleSheet.flatten(screen.getByText("Dates").props.style).color,
    ).toBe(Colors.negativeText);
  });

  it("is as tall as a finger needs and shows that it opens something", () => {
    const { screen } = renderRow({ icon: "calendar-outline" });

    expect(
      Number(
        StyleSheet.flatten(screen.getByTestId("dates").props.style).minHeight,
      ),
    ).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(screen.getByTestId("icon-calendar-outline")).toBeTruthy();
  });
});
