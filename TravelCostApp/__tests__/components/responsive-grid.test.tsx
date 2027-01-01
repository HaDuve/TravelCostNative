import * as React from "react";
import { StyleSheet, Text } from "react-native";
import { within } from "@testing-library/react-native";
import { renderWithAppProviders } from "../fixtures/app-providers";
import ResponsiveGrid from "../../components/layout/ResponsiveGrid";
import { layoutFor } from "../../util/layout";

describe("ResponsiveGrid", () => {
  it("lays out children in two columns with column-first flow on wide breakpoints", () => {
    const layout = layoutFor({ width: 1024, height: 768 });
    const screen = renderWithAppProviders(
      <ResponsiveGrid
        testID="responsive-grid"
        layout={layout}
        items={[
          { key: "one", render: () => <Text testID="grid-item-one">One</Text> },
          { key: "two", render: () => <Text testID="grid-item-two">Two</Text> },
          {
            key: "three",
            render: () => <Text testID="grid-item-three">Three</Text>,
          },
          { key: "four", render: () => <Text testID="grid-item-four">Four</Text> },
        ]}
      />,
      { wrapNavigation: false }
    );

    const gridStyle = StyleSheet.flatten(
      screen.getByTestId("responsive-grid").props.style
    ) as Record<string, unknown>;

    expect(gridStyle.flexDirection).toBe("row");

    const [leftColumn, rightColumn] = screen.getAllByTestId("responsive-grid-column");
    expect(within(leftColumn).getByTestId("grid-item-one")).toBeTruthy();
    expect(within(leftColumn).getByTestId("grid-item-three")).toBeTruthy();
    expect(within(rightColumn).getByTestId("grid-item-two")).toBeTruthy();
    expect(within(rightColumn).getByTestId("grid-item-four")).toBeTruthy();
  });

  it.each([
    ["an iPad upright", 820, 1180],
    ["a phone on its side", 844, 390],
    ["an iPad on its side", 1180, 820],
    ["a desktop window", 1512, 945],
  ])(
    "keeps the two columns side by side on %s: they share the row, so the gap cannot push one below the other",
    (_name, width, height) => {
      const layout = layoutFor({ width, height });
      const screen = renderWithAppProviders(
        <ResponsiveGrid
          testID="responsive-grid"
          layout={layout}
          columnWidths={[2, 1]}
          items={[
            { key: "one", render: () => <Text>One</Text> },
            { key: "two", render: () => <Text>Two</Text> },
          ]}
        />,
        { wrapNavigation: false }
      );
      const grid = StyleSheet.flatten(
        screen.getByTestId("responsive-grid").props.style
      ) as Record<string, unknown>;
      const [left, right] = screen
        .getAllByTestId("responsive-grid-column")
        .map(
          (column) =>
            StyleSheet.flatten(column.props.style) as Record<string, unknown>
        );

      // one row that does not wrap, with the page's gap between the columns
      expect(grid.flexDirection).toBe("row");
      expect(grid.flexWrap).toBeUndefined();
      expect(grid.gap).toBe(layout.space(3));
      // Each column starts from nothing and grows by its weight. Half of the
      // row each, plus the gap, was more than the row.
      expect(left).toMatchObject({ flexBasis: 0, flexGrow: 2, minWidth: 0 });
      expect(right).toMatchObject({ flexBasis: 0, flexGrow: 1, minWidth: 0 });
    }
  );

  it("uses two columns from the modal breakpoint upward", () => {
    const layout = layoutFor({ width: 700, height: 900 });
    const screen = renderWithAppProviders(
      <ResponsiveGrid
        testID="responsive-grid"
        layout={layout}
        items={[
          { key: "one", render: () => <Text testID="grid-item-one">One</Text> },
          { key: "two", render: () => <Text testID="grid-item-two">Two</Text> },
        ]}
      />,
      { wrapNavigation: false }
    );

    expect(screen.getAllByTestId("responsive-grid-column")).toHaveLength(2);
  });

  it("uses a single column in portrait even on wide breakpoints when multiColumnWhen is landscape", () => {
    const layout = layoutFor({ width: 768, height: 1024 });
    const screen = renderWithAppProviders(
      <ResponsiveGrid
        testID="responsive-grid"
        layout={layout}
        multiColumnWhen="landscape"
        items={[
          { key: "one", render: () => <Text testID="grid-item-one">One</Text> },
          { key: "two", render: () => <Text testID="grid-item-two">Two</Text> },
        ]}
      />,
      { wrapNavigation: false }
    );

    expect(screen.queryAllByTestId("responsive-grid-column")).toHaveLength(0);
    expect(screen.getByTestId("grid-item-one")).toBeTruthy();
    expect(screen.getByTestId("grid-item-two")).toBeTruthy();
  });

  it("places items in explicit left and right columns when column is set", () => {
    const layout = layoutFor({ width: 1024, height: 768 });
    const screen = renderWithAppProviders(
      <ResponsiveGrid
        testID="responsive-grid"
        layout={layout}
        multiColumnWhen="landscape"
        items={[
          {
            key: "amount",
            column: "left",
            render: () => <Text testID="grid-item-amount">Amount</Text>,
          },
          {
            key: "who-paid",
            column: "right",
            render: () => <Text testID="grid-item-who-paid">Who paid</Text>,
          },
          {
            key: "date",
            column: "left",
            render: () => <Text testID="grid-item-date">Date</Text>,
          },
          {
            key: "country",
            column: "right",
            render: () => <Text testID="grid-item-country">Country</Text>,
          },
        ]}
      />,
      { wrapNavigation: false }
    );

    const [leftColumn, rightColumn] = screen.getAllByTestId("responsive-grid-column");
    expect(within(leftColumn).getByTestId("grid-item-amount")).toBeTruthy();
    expect(within(leftColumn).getByTestId("grid-item-date")).toBeTruthy();
    expect(within(rightColumn).getByTestId("grid-item-who-paid")).toBeTruthy();
    expect(within(rightColumn).getByTestId("grid-item-country")).toBeTruthy();
  });
});
