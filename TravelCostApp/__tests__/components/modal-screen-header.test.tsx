import * as React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "Light" },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import ModalScreenHeader from "../../components/UI/ModalScreenHeader";

const styleOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<
    string,
    unknown
  >;

describe("the header of a sheet", () => {
  it("hangs its fade below the header, so nothing of the title or the button lies under it", () => {
    render(
      <ModalScreenHeader
        title="Food"
        subtitle="Total · €127"
        leading="close"
        onLeadingPress={jest.fn()}
      />,
    );

    const fade = styleOf("modal-screen-header-fade");

    expect(fade.position).toBe("absolute");
    // below the lower edge by its whole height
    expect(fade.bottom).toBe(-(fade.height as number));
    // iOS measures a percentage inside the header's padding: the fade would
    // lie over the second line of the title
    expect(fade.top).toBeUndefined();
    expect(screen.getByText("Total · €127")).toBeTruthy();
  });

  it("has no fade on a ground that is no plain color", () => {
    render(
      <ModalScreenHeader
        title="Premium Nomad"
        leading="close"
        onLeadingPress={jest.fn()}
        fadeColor={null}
      />,
    );

    expect(screen.queryByTestId("modal-screen-header-fade")).toBeNull();
  });

  it("leaves with the button on the left, which says what it does", () => {
    const leave = jest.fn();
    render(
      <ModalScreenHeader
        title="Food"
        leading="back"
        onLeadingPress={leave}
        leadingTestID="leave"
      />,
    );

    fireEvent.press(screen.getByTestId("leave"));

    expect(leave).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("leave").props.accessibilityLabel).toBeTruthy();
  });
});
