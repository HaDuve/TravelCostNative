import {
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import {
  FORM_ROW_SHORT_VALUE_START,
  FORM_ROW_VALUE_START,
} from "../../components/UI/FormCard";
import { pickerFieldProps } from "../../components/UI/picker-modal";
import { Colors, CONTROL_HEIGHT } from "../../constants/theme";

const fieldOf = (options?: Parameters<typeof pickerFieldProps>[0]) =>
  StyleSheet.flatten(pickerFieldProps(options).style as StyleProp<ViewStyle>);

const textOf = (style: unknown) =>
  StyleSheet.flatten(style as StyleProp<TextStyle>);

describe("pickerFieldProps", () => {
  it("frames a picker that stands alone like a text field", () => {
    const field = fieldOf();

    expect(field.borderWidth).toBe(1);
    expect(field.backgroundColor).toBe(Colors.surface);
    expect(field.minHeight).toBe(CONTROL_HEIGHT);
  });

  it("lets the value of a form row start where the label ends, without a frame of its own", () => {
    const props = pickerFieldProps({ variant: "row" });
    const field = fieldOf({ variant: "row" });

    expect(field.paddingLeft).toBe(FORM_ROW_VALUE_START);
    expect(field.borderWidth).toBe(0);
    expect(field.minHeight).toBe(CONTROL_HEIGHT);
    expect(textOf(props.labelStyle).textAlign).toBe("right");
    expect(textOf(props.placeholderStyle).textAlign).toBe("right");
  });

  it("starts a short value later, so that a long label keeps its room", () => {
    expect(fieldOf({ variant: "row", shortValue: true }).paddingLeft).toBe(
      FORM_ROW_SHORT_VALUE_START,
    );
    expect(parseFloat(FORM_ROW_SHORT_VALUE_START)).toBeGreaterThan(
      parseFloat(FORM_ROW_VALUE_START),
    );
  });

  it("has no label to make room for where the picker stands alone", () => {
    expect(fieldOf({ shortValue: true })).toEqual(fieldOf());
  });

  it("paints a field that is not valid", () => {
    expect(fieldOf({ valid: false }).borderColor).toBe(Colors.negative);
    expect(fieldOf({ valid: false, variant: "row" }).backgroundColor).toBe(
      Colors.negativeTint,
    );
  });

  it("keeps the value on one line and shrinks it a little before it is cut", () => {
    const { labelProps } = pickerFieldProps({ variant: "row" });

    expect(labelProps.numberOfLines).toBe(1);
    expect(labelProps.adjustsFontSizeToFit).toBe(true);
    expect(labelProps.minimumFontScale).toBeGreaterThanOrEqual(0.8);
  });
});
