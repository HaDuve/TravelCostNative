import { formatExpenseWithCurrency } from "./string";

const MAX_BASE_AMOUNT = 100000;

/**
 * "€1 = ₫27,500". From a weak currency the base amount grows until the result
 * says something: "₫10,000 = €0.36" and not "₫1 = €0.00".
 */
export function exchangeRateLine(
  base: string,
  target: string,
  rate: number,
): string {
  let amount = 1;
  while (amount * rate < 0.1 && amount < MAX_BASE_AMOUNT) amount *= 10;
  return `${formatExpenseWithCurrency(amount, base)} = ${formatExpenseWithCurrency(
    amount * rate,
    target,
  )}`;
}
