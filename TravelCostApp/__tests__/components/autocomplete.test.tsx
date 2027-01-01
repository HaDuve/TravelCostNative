import * as React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";

import Autocomplete, {
  AUTOCOMPLETE_BLUR_DISMISS_MS,
} from "../../components/UI/Autocomplete";
import { GlobalStyles } from "../../constants/styles";
import { Colors, CONTROL_HEIGHT } from "../../constants/theme";
import { renderWithAppProviders } from "../fixtures/app-providers";

function flattenStyle(style: unknown): Record<string, unknown> {
  return StyleSheet.flatten(style as object) as Record<string, unknown>;
}

describe("Autocomplete", () => {
  const suggestions = ["Tina", "Essen", "Hotel"];

  it("renders the suggestion list above following content with positive z-index", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
        menuStyle={{ marginLeft: 8 }}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");

    const menu = screen.getByTestId("autocomplete-suggestions");
    const menuStyle = flattenStyle(menu.props.style);

    expect(Number(menuStyle.zIndex)).toBeGreaterThan(0);
    expect(Number(menuStyle.elevation ?? 0)).toBeGreaterThan(0);
  });

  it("draws the field as a white well with a border", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const fieldStyle = flattenStyle(
      screen.getByTestId("autocomplete-field").props.style
    );

    expect(fieldStyle.backgroundColor).toBe(Colors.surface);
    expect(fieldStyle.borderWidth).toBe(1);
    expect(fieldStyle.borderColor).toBe(Colors.lineStrong);
    expect(fieldStyle.minHeight).toBe(CONTROL_HEIGHT);
  });

  it("turns the border to the accent color while it has the focus", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const field = screen.getByTestId("autocomplete-field");
    fireEvent(field, "focus");
    expect(flattenStyle(field.props.style).borderColor).toBe(Colors.brand2);

    fireEvent(field, "blur");
    expect(flattenStyle(field.props.style).borderColor).toBe(
      Colors.lineStrong
    );
  });

  it("is a borderless line of a card as a row, with the label as placeholder", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Description"
        variant="row"
        data={suggestions}
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const field = screen.getByTestId("autocomplete-field");
    const fieldStyle = flattenStyle(field.props.style);

    expect(screen.queryByTestId("autocomplete-label")).toBeNull();
    expect(field.props.placeholder).toBe("Description");
    expect(fieldStyle.borderWidth).toBe(0);
    expect(fieldStyle.backgroundColor).toBe("transparent");
  });

  it("shows readable suggestion titles when the menu opens", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");

    const title = screen.getByTestId("autocomplete-suggestion-0-text");
    expect(title).toHaveTextContent("Tina");

    const titleStyle = flattenStyle(title.props.style);
    expect(titleStyle.color).toBe(GlobalStyles.colors.textColor);
    expect(titleStyle.opacity ?? 1).toBe(1);
  });

  it("renders the label above the field and names the field for VoiceOver", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    expect(screen.getByTestId("autocomplete-label")).toHaveTextContent("Suchen");
    expect(
      screen.getByTestId("autocomplete-field").props.accessibilityLabel
    ).toBe("Suchen");
  });

  it("keeps a hidden label for VoiceOver only", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        hideLabel
        data={suggestions}
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    expect(screen.queryByTestId("autocomplete-label")).toBeNull();
    expect(
      screen.getByTestId("autocomplete-field").props.accessibilityLabel
    ).toBe("Suchen");
  });

  it("lines the suggestions up with the field and pads each of them", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");

    const menuStyle = flattenStyle(
      screen.getByTestId("autocomplete-suggestions").props.style
    );
    const pressable = screen.getByTestId("autocomplete-suggestion-0");
    const itemStyle = flattenStyle(
      typeof pressable.props.style === "function"
        ? pressable.props.style({ pressed: false })
        : pressable.props.style
    );

    expect(menuStyle.marginLeft).toBeUndefined();
    expect(menuStyle.width).toBe("100%");
    expect(Number(itemStyle.paddingHorizontal ?? 0)).toBeGreaterThan(0);
  });

  it("offers at most three suggestions as a list", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={["a1", "a2", "a3", "a4", "a5"]}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");

    expect(screen.getByTestId("autocomplete-suggestion-2")).toBeTruthy();
    expect(screen.queryByTestId("autocomplete-suggestion-3")).toBeNull();
  });

  describe("as a search field", () => {
    const searchField = (props: Record<string, unknown> = {}) =>
      renderWithAppProviders(
        <Autocomplete
          value=""
          label="Search"
          hideLabel
          leadingIcon="search"
          suggestionsAs="chips"
          data={["a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9"]}
          showOnEmpty
          onChange={jest.fn()}
          {...props}
        />,
        { wrapNavigation: false }
      );

    it("offers its suggestions as one line of chips that scrolls sideways", () => {
      const screen = searchField();

      fireEvent(screen.getByTestId("autocomplete-field"), "focus");

      const chips = screen.getByTestId("autocomplete-suggestions");
      expect(chips.props.horizontal).toBe(true);
      expect(chips.props.keyboardShouldPersistTaps).toBe("always");
      expect(screen.getByTestId("autocomplete-suggestion-7")).toBeTruthy();
      expect(screen.queryByTestId("autocomplete-suggestion-8")).toBeNull();
    });

    it("offers them before it is tapped, so that nothing moves when it is", () => {
      jest.useFakeTimers();
      const screen = searchField();

      expect(screen.getByTestId("autocomplete-suggestion-0-text")).toHaveTextContent(
        "a1"
      );

      fireEvent(screen.getByTestId("autocomplete-field"), "focus");
      fireEvent(screen.getByTestId("autocomplete-field"), "blur");
      act(() => {
        jest.advanceTimersByTime(AUTOCOMPLETE_BLUR_DISMISS_MS + 1);
      });

      expect(screen.getByTestId("autocomplete-suggestion-7")).toBeTruthy();
      jest.useRealTimers();
    });

    it("offers only what fits once something is typed, and nothing when nothing fits", () => {
      const screen = searchField();

      fireEvent.changeText(screen.getByTestId("autocomplete-field"), "a3");

      expect(screen.getByTestId("autocomplete-suggestion-0-text")).toHaveTextContent(
        "a3"
      );
      expect(screen.queryByTestId("autocomplete-suggestion-1")).toBeNull();

      fireEvent.changeText(screen.getByTestId("autocomplete-field"), "zeppelin");

      expect(screen.queryByTestId("autocomplete-suggestions")).toBeNull();
    });

    it("offers what fits a search it holds, tapped or not", () => {
      const screen = searchField({ value: "a4" });

      expect(screen.getByTestId("autocomplete-suggestion-0-text")).toHaveTextContent(
        "a4"
      );
      expect(screen.queryByTestId("autocomplete-suggestion-1")).toBeNull();
    });

    it("offers nothing while it holds a search that no suggestion fits", () => {
      const screen = searchField({ value: "taxi" });

      expect(screen.queryByTestId("autocomplete-suggestions")).toBeNull();
    });

    it("keeps the chips it offered while typing when the keyboard goes", () => {
      jest.useFakeTimers();
      const screen = searchField();

      fireEvent(screen.getByTestId("autocomplete-field"), "focus");
      fireEvent.changeText(screen.getByTestId("autocomplete-field"), "a");
      fireEvent(screen.getByTestId("autocomplete-field"), "blur");
      act(() => {
        jest.advanceTimersByTime(AUTOCOMPLETE_BLUR_DISMISS_MS + 1);
      });

      // Nothing below the field moves because the field lost the focus.
      expect(screen.getByTestId("autocomplete-suggestion-7")).toBeTruthy();
      jest.useRealTimers();
    });

    it("takes what is typed as it is: no capital letter, no correction", () => {
      const field = searchField().getByTestId("autocomplete-field");

      expect(field.props.autoCapitalize).toBe("none");
      expect(field.props.autoCorrect).toBe(false);
      expect(field.props.spellCheck).toBe(false);
      expect(field.props.returnKeyType).toBe("search");
    });

    it("applies a chip when it is pressed, and keeps it among the others, marked", () => {
      const onChange = jest.fn();
      const screen = searchField({ onChange });
      const chipFill = (index: number) =>
        flattenStyle(
          screen.getByTestId(`autocomplete-suggestion-${index}`).props.style
        ).backgroundColor;
      const restingFill = chipFill(1);

      fireEvent.press(screen.getByTestId("autocomplete-suggestion-1"));

      expect(onChange).toHaveBeenCalledWith("a2");
      // The row does not go away: what is below the field stays where it is.
      expect(screen.getByTestId("autocomplete-suggestion-0-text")).toHaveTextContent(
        "a1"
      );
      expect(screen.getByTestId("autocomplete-suggestion-7")).toBeTruthy();
      expect(
        screen.getByTestId("autocomplete-suggestion-1").props.accessibilityState
      ).toEqual({ selected: true });
      expect(
        screen.getByTestId("autocomplete-suggestion-0").props.accessibilityState
      ).toEqual({ selected: false });
      expect(chipFill(1)).not.toBe(restingFill);
      expect(chipFill(0)).toBe(restingFill);
    });

    it("searches for another chip in one tap, and takes the search back when the marked chip is tapped", () => {
      const onChange = jest.fn();
      const onClear = jest.fn();
      const screen = searchField({ onChange, onClear });

      fireEvent.press(screen.getByTestId("autocomplete-suggestion-1"));
      fireEvent.press(screen.getByTestId("autocomplete-suggestion-4"));

      expect(onChange).toHaveBeenLastCalledWith("a5");
      expect(
        screen.getByTestId("autocomplete-suggestion-4").props.accessibilityState
      ).toEqual({ selected: true });
      expect(
        screen.getByTestId("autocomplete-suggestion-1").props.accessibilityState
      ).toEqual({ selected: false });

      fireEvent.press(screen.getByTestId("autocomplete-suggestion-4"));

      expect(onClear).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("autocomplete-field").props.value).toBe("");
      expect(screen.getByTestId("autocomplete-suggestion-7")).toBeTruthy();
      expect(
        screen.getByTestId("autocomplete-suggestion-4").props.accessibilityState
      ).toEqual({ selected: false });
    });

    it("offers what fits again once a picked search is edited", () => {
      const screen = searchField();

      fireEvent.press(screen.getByTestId("autocomplete-suggestion-1"));
      fireEvent.changeText(screen.getByTestId("autocomplete-field"), "a9");

      expect(screen.getByTestId("autocomplete-suggestion-0-text")).toHaveTextContent(
        "a9"
      );
      expect(screen.queryByTestId("autocomplete-suggestion-1")).toBeNull();
    });

    it("shows the icon and makes room for it in the field", () => {
      const screen = searchField();

      expect(screen.getByTestId("icon-search")).toBeTruthy();
      expect(
        Number(
          flattenStyle(screen.getByTestId("autocomplete-field").props.style)
            .paddingLeft
        )
      ).toBeGreaterThan(14);
    });

    it("shows an X only while there is text, and clears with it", () => {
      const onClear = jest.fn();
      const screen = searchField({ onClear, clearLabel: "Clear" });

      expect(screen.queryByTestId("autocomplete-clear")).toBeNull();

      fireEvent.changeText(screen.getByTestId("autocomplete-field"), "a");
      const clear = screen.getByTestId("autocomplete-clear");
      expect(clear.props.accessibilityLabel).toBe("Clear");

      fireEvent.press(clear);

      expect(onClear).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("autocomplete-field").props.value).toBe("");
      expect(screen.queryByTestId("autocomplete-clear")).toBeNull();
    });
  });

  it("capitalises and corrects a field that is not a search", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Description"
        variant="row"
        data={suggestions}
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );
    const field = screen.getByTestId("autocomplete-field");

    expect(field.props.autoCapitalize).toBeUndefined();
    expect(field.props.autoCorrect).toBeUndefined();
    expect(screen.queryByTestId("autocomplete-suggestions")).toBeNull();
  });

  it("vertically centers suggestion text with balanced item padding", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");

    const pressable = screen.getByTestId("autocomplete-suggestion-0");
    const itemStyle = flattenStyle(
      typeof pressable.props.style === "function"
        ? pressable.props.style({ pressed: false })
        : pressable.props.style
    );

    expect(itemStyle.paddingTop).toBe(itemStyle.paddingBottom);
  });

  it("keeps suggestions up briefly after blur so a keyboard-dismiss tap can still select", () => {
    jest.useFakeTimers();
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const field = screen.getByTestId("autocomplete-field");
    fireEvent(field, "focus");
    fireEvent(field, "blur");

    expect(screen.getByTestId("autocomplete-suggestions")).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(AUTOCOMPLETE_BLUR_DISMISS_MS - 1);
    });
    expect(screen.getByTestId("autocomplete-suggestions")).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByTestId("autocomplete-suggestions")).toBeNull();

    jest.useRealTimers();
  });

  it("applies a suggestion when blur from keyboard dismiss precedes the press", () => {
    jest.useFakeTimers();
    const onChange = jest.fn();
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={onChange}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");
    fireEvent(screen.getByTestId("autocomplete-field"), "blur");

    const suggestion = screen.getByTestId("autocomplete-suggestion-0");
    act(() => {
      fireEvent(suggestion, "pressIn");
      fireEvent.press(suggestion);
    });

    expect(onChange).toHaveBeenCalledWith("Tina");
    expect(screen.queryByTestId("autocomplete-suggestions")).toBeNull();

    jest.useRealTimers();
  });

  it("selects a filtered suggestion on touchStart while typing", () => {
    const onChange = jest.fn();
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Description"
        data={["Tina", "Thomas", "Essen"]}
        showOnEmpty={false}
        onChange={onChange}
      />,
      { wrapNavigation: false }
    );

    fireEvent.changeText(screen.getByTestId("autocomplete-field"), "T");
    expect(screen.getByText("Tina")).toBeTruthy();

    fireEvent(screen.getByTestId("autocomplete-suggestion-0"), "touchStart");

    expect(onChange).toHaveBeenCalledWith("Tina");
    expect(screen.queryByTestId("autocomplete-suggestions")).toBeNull();
  });

  it("still applies a suggestion when an item is pressed", () => {
    const onChange = jest.fn();
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={onChange}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");
    fireEvent.press(screen.getByTestId("autocomplete-suggestion-0"));

    expect(onChange).toHaveBeenCalledWith("Tina");
  });

  it("keeps suggestions visible after refocus within the blur dismiss window", () => {
    jest.useFakeTimers();
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    const field = screen.getByTestId("autocomplete-field");
    fireEvent(field, "focus");
    fireEvent(field, "blur");
    fireEvent(field, "focus");

    act(() => {
      jest.advanceTimersByTime(AUTOCOMPLETE_BLUR_DISMISS_MS);
    });

    expect(screen.getByTestId("autocomplete-suggestions")).toBeTruthy();

    jest.useRealTimers();
  });

  it("raises the container stacking while suggestions are visible", () => {
    const screen = renderWithAppProviders(
      <Autocomplete
        value=""
        label="Suchen"
        data={suggestions}
        showOnEmpty
        onChange={jest.fn()}
      />,
      { wrapNavigation: false }
    );

    fireEvent(screen.getByTestId("autocomplete-field"), "focus");

    const containerStyle = flattenStyle(
      screen.getByTestId("autocomplete-container").props.style
    );
    expect(Number(containerStyle.zIndex)).toBeGreaterThan(1);
  });
});
