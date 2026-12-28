import React from "react";
import { TextInput } from "react-native";
import { render } from "@testing-library/react-native";
import Input from "../../components/ManageExpense/Input";
import { i18n } from "../../i18n/i18n";

describe("amount input", () => {
  const before = i18n.locale;
  afterEach(() => {
    i18n.locale = before;
  });

  it("labels the number pad button in the app language", () => {
    i18n.locale = "de";
    const { UNSAFE_getByType } = render(
      <Input
        label="Preis"
        style={undefined}
        inputStyle={undefined}
        inputAccessoryViewID={undefined}
        invalid={false}
        autoFocus={false}
        textInputConfig={{ keyboardType: "decimal-pad", value: "1500" }}
      />,
    );

    expect(
      UNSAFE_getByType(TextInput).props.inputAccessoryViewButtonLabel,
    ).toBe("Fertig");
  });
});
