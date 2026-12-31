import * as React from "react";
import { StyleSheet } from "react-native";
import { render } from "@testing-library/react-native";

import Avatar from "../../components/UI/Avatar";
import { Colors } from "../../constants/theme";

const circle = (screen: ReturnType<typeof render>) =>
  StyleSheet.flatten(screen.getByTestId("avatar").props.style);

describe("Avatar", () => {
  it("shows the initial of the Nomad in capitals", () => {
    const screen = render(<Avatar testID="avatar" name="alice" />);

    expect(screen.getByText("A")).toBeTruthy();
  });

  it("skips spaces before the name", () => {
    const screen = render(<Avatar testID="avatar" name="  bob" />);

    expect(screen.getByText("B")).toBeTruthy();
  });

  it("keeps both characters of a count like +2", () => {
    const screen = render(<Avatar testID="avatar" name="+2" />);

    expect(screen.getByText("+2")).toBeTruthy();
  });

  it("is an empty circle for a Nomad without a name", () => {
    const screen = render(<Avatar testID="avatar" name={null} />);

    expect(circle(screen).width).toBeGreaterThan(0);
    expect(screen.queryByText(/\S/)).toBeNull();
  });

  it("is a circle in a light tint with the initial in the brand color", () => {
    const screen = render(<Avatar testID="avatar" name="Alice" size={40} />);
    const style = circle(screen);

    expect(style.width).toBe(style.height);
    expect(style.borderRadius).toBe(Number(style.width) / 2);
    expect(style.backgroundColor).toBe(Colors.tint2);
    expect(StyleSheet.flatten(screen.getByText("A").props.style).color).toBe(
      Colors.brand,
    );
  });

  it("is filled for the Nomad who paid", () => {
    const screen = render(<Avatar testID="avatar" name="Alice" filled />);

    expect(circle(screen).backgroundColor).toBe(Colors.brand);
    expect(StyleSheet.flatten(screen.getByText("A").props.style).color).toBe(
      Colors.onBrand,
    );
  });

  it("gets a ring in the color behind it where avatars overlap", () => {
    const screen = render(
      <Avatar testID="avatar" name="Alice" ringColor={Colors.surface} />,
    );

    expect(circle(screen).borderColor).toBe(Colors.surface);
    expect(Number(circle(screen).borderWidth)).toBeGreaterThanOrEqual(1.5);
    expect(
      circle(render(<Avatar testID="avatar" name="Alice" />)).borderWidth,
    ).toBeUndefined();
  });

  it("keeps the initial inside the circle at any text size setting", () => {
    const screen = render(<Avatar testID="avatar" name="Alice" size={32} />);
    const initial = screen.getByText("A");

    expect(initial.props.allowFontScaling).toBe(false);
    expect(
      Number(StyleSheet.flatten(initial.props.style).fontSize),
    ).toBeLessThan(Number(circle(screen).width) / 2);
  });
});
