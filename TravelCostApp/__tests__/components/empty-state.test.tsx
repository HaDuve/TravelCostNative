import * as React from "react";
import { Text } from "react-native";
import { render } from "@testing-library/react-native";

import EmptyState from "../../components/UI/EmptyState";

describe("EmptyState", () => {
  it("says what is missing and what to do about it, under an icon", () => {
    const screen = render(
      <EmptyState
        testID="empty"
        icon="receipt-outline"
        title="No expenses yet"
        text="Add your first expense to see where your money goes."
      />,
    );

    expect(screen.getByTestId("empty")).toBeTruthy();
    expect(screen.getByTestId("icon-receipt-outline")).toBeTruthy();
    expect(screen.getByText("No expenses yet")).toBeTruthy();
    expect(
      screen.getByText("Add your first expense to see where your money goes."),
    ).toBeTruthy();
  });

  it("puts its actions below the text", () => {
    const screen = render(
      <EmptyState icon="receipt-outline" title="No expenses yet" text="Hint">
        <Text>Add expense</Text>
      </EmptyState>,
    );
    const texts = screen
      .UNSAFE_getAllByType(Text)
      .map((text) => text.props.children);

    expect(texts.indexOf("Add expense")).toBeGreaterThan(texts.indexOf("Hint"));
  });

  it("leaves out the lines it is not given", () => {
    const screen = render(<EmptyState testID="empty" icon="receipt-outline" />);

    // only the icon, which the test setup draws as a text
    expect(
      screen.UNSAFE_getAllByType(Text).map((text) => text.props.children),
    ).toEqual(["receipt-outline"]);
  });

  it("stays narrow enough to read on an iPad", () => {
    const screen = render(
      <EmptyState testID="empty" icon="receipt-outline" title="Nothing" />,
    );

    expect(screen.getByTestId("empty")).toHaveStyle({
      maxWidth: 400,
      alignSelf: "center",
    });
  });
});
