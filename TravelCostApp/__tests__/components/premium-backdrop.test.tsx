import * as React from "react";
import { StyleSheet, Text } from "react-native";
import { render } from "@testing-library/react-native";
import { LinearGradient } from "expo-linear-gradient";

import PremiumBackdrop from "../../components/Premium/PremiumBackdrop";
import { Colors } from "../../constants/theme";

describe("PremiumBackdrop", () => {
  const renderBackdrop = () =>
    render(
      <PremiumBackdrop testID="backdrop">
        <Text>Go Premium</Text>
      </PremiumBackdrop>,
    );

  it("shows its content on the page color of the rest of the app", () => {
    const screen = renderBackdrop();

    expect(screen.getByText("Go Premium")).toBeTruthy();
    expect(screen.getByTestId("backdrop")).toHaveStyle({
      flex: 1,
      backgroundColor: Colors.canvas,
    });
  });

  it("washes lime over the top, which fades into the page", () => {
    const wash = renderBackdrop().UNSAFE_getByType(LinearGradient);
    const { colors, locations } = wash.props;

    expect(colors).toHaveLength(locations.length);
    expect(colors[colors.length - 1]).toBe(Colors.canvas);
    expect(locations[0]).toBe(0);
    expect(locations[locations.length - 1]).toBe(1);
    expect(StyleSheet.flatten(wash.props.style)).toMatchObject({
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
    });
  });

  it("lets touches through the wash", () => {
    const wash = renderBackdrop().UNSAFE_getByType(LinearGradient);

    expect(wash.props.pointerEvents).toBe("none");
  });
});
