import { formatExpenseWithCurrency } from "../../util/string";

const format = (amount: number) =>
  formatExpenseWithCurrency(amount, "EUR", undefined, "en-US");

describe("amounts that are whole but for a float error", () => {
  it("prints a sum that is a hair beside a whole number without cents", () => {
    expect(format(161.99999999999997)).toBe("€162");
    expect(format(162.00000000000003)).toBe("€162");
    expect(format(240)).toBe("€240");
  });

  it("keeps the cents of an amount that has some", () => {
    expect(format(161.99)).toBe("€161.99");
    expect(format(12.5)).toBe("€12.50");
    expect(format(0.01)).toBe("€0.01");
  });

  it("has no minus for an amount that rounds to nothing", () => {
    expect(format(-0.0000001)).toBe("€0");
    expect(format(-12.5)).toBe("-€12.50");
  });
});
