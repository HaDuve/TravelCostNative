import * as React from "react";
import { Pressable, StyleSheet } from "react-native";
import { fireEvent } from "@testing-library/react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: "Light" },
}));

import ActionRow from "../../components/UI/ActionRow";
import { GlobalStyles } from "../../constants/styles";
import { Colors } from "../../constants/theme";
import { ActionRowTokens } from "../../styles/action-row-tokens";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import { renderWithAppProviders } from "../fixtures/app-providers";

function getPressedPressableStyle(
  screen: ReturnType<typeof renderWithAppProviders>
) {
  const pressable = screen.UNSAFE_getByType(Pressable);
  const rawStyle = pressable.props.style;
  return StyleSheet.flatten(
    typeof rawStyle === "function" ? rawStyle({ pressed: true }) : rawStyle
  ) as Record<string, unknown>;
}

describe("ActionRow", () => {
  beforeEach(() => {
    jest.mocked(Haptics.impactAsync).mockClear();
  });

  it("fills the primary tier in the brand color", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-primary"
        tier="primary"
        label="Add another budget"
        hint="Starts empty"
        icon="add-circle-outline"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const rawStyle = screen.getByTestId("action-row-primary").props.style;
    const rowStyle = StyleSheet.flatten(
      typeof rawStyle === "function" ? rawStyle({ pressed: false }) : rawStyle
    ) as Record<string, unknown>;
    expect(rowStyle.backgroundColor).toBe(Colors.brand);
    expect(
      StyleSheet.flatten(screen.getByText("Add another budget").props.style)
        .color
    ).toBe(Colors.onBrand);
    expect(screen.UNSAFE_queryAllByType(LinearGradient)).toHaveLength(0);
  });

  it("keeps the lime gradient for the Premium tier", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-premium"
        tier="gradient"
        label="Become a Premium Nomad"
        icon="diamond-outline"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const gradients = screen.UNSAFE_queryAllByType(LinearGradient);
    expect(gradients).toHaveLength(1);
    expect(gradients[0].props.colors).toEqual(
      ActionRowTokens.gradients.promotional
    );
    expect(
      StyleSheet.flatten(screen.getByText("Become a Premium Nomad").props.style)
        .color
    ).toBe(Colors.onLime);
  });

  it("renders no accent strip for secondary tier", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-secondary"
        tier="secondary"
        label="Join budget"
        icon="people-outline"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    expect(screen.UNSAFE_queryAllByType(LinearGradient)).toHaveLength(0);
  });

  it("dims and shrinks a little while pressed", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-pressed"
        label="Feedback"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const pressedStyle = getPressedPressableStyle(screen);
    expect(pressedStyle.transform).toEqual(ActionRowTokens.press.transform);
    expect(pressedStyle.opacity).toBe(ActionRowTokens.press.opacity);
  });

  it("co-locates shadow, border, and background on the row shell", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-shadow"
        label="Local Price"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const pressable = screen.getByTestId("action-row-shadow");
    const rawStyle = pressable.props.style;
    const rowStyle = StyleSheet.flatten(
      typeof rawStyle === "function" ? rawStyle({ pressed: false }) : rawStyle
    ) as Record<string, unknown>;
    const cardStyle = StyleSheet.flatten(
      shadowRegressionStyles.actionRowCard
    ) as Record<string, unknown>;

    expect(rowStyle.backgroundColor).toBe(cardStyle.backgroundColor);
    expect(rowStyle.borderWidth).toBe(cardStyle.borderWidth);
    expect(rowStyle.borderColor).toBe(cardStyle.borderColor);
    expect(rowStyle.shadowOpacity).toBe(cardStyle.shadowOpacity);
  });

  it("uses a white surface that contrasts the page background", () => {
    const cardStyle = StyleSheet.flatten(
      shadowRegressionStyles.actionRowCard
    ) as Record<string, unknown>;

    expect(cardStyle.backgroundColor).toBe(ActionRowTokens.surface);
    expect(cardStyle.backgroundColor).not.toBe(
      GlobalStyles.colors.backgroundColor
    );
  });

  it("exposes button accessibility with label and optional hint", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-a11y"
        label="Join budget"
        hint="Enter an invite code"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const pressable = screen.getByTestId("action-row-a11y");
    expect(pressable.props.accessibilityRole).toBe("button");
    expect(pressable.props.accessibilityLabel).toBe("Join budget");
    expect(pressable.props.accessibilityHint).toBe("Enter an invite code");
  });

  it("omits accessibilityHint when no hint is provided", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-a11y-no-hint"
        label="Feedback"
        onPress={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    expect(
      screen.getByTestId("action-row-a11y-no-hint").props.accessibilityHint
    ).toBeUndefined();
  });

  it("invokes onPress with light haptic feedback", () => {
    const onPress = jest.fn();
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-press"
        label="Save"
        onPress={onPress}
      />,
      { wrapNavigation: false }
    );

    fireEvent.press(screen.getByTestId("action-row-press"));

    expect(Haptics.impactAsync).toHaveBeenCalledWith(
      Haptics.ImpactFeedbackStyle.Light
    );
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not invoke onPress or haptics when disabled", () => {
    const onPress = jest.fn();
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-disabled"
        label="Save"
        onPress={onPress}
        disabled
      />,
      { wrapNavigation: false }
    );

    fireEvent.press(screen.getByTestId("action-row-disabled"));

    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
  });

  it("marks an action that takes something away in red, without a lead strip", () => {
    const screen = renderWithAppProviders(
      <ActionRow
        testID="action-row-destructive"
        tier="destructive"
        label="Leave budget"
        onPress={jest.fn()}
      />
    );

    expect(
      StyleSheet.flatten(screen.getByText("Leave budget").props.style).color
    ).toBe(GlobalStyles.colors.error500);
    expect(screen.UNSAFE_queryAllByType(LinearGradient)).toHaveLength(0);
  });
});
