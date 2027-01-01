import { i18n } from "../i18n/i18n";
import * as Localization from "expo-localization";

import { getCurrencySymbol } from "./currencySymbol";

const numberFormatCache = new Map<string, Intl.NumberFormat>();

/** Intl.NumberFormat is slow to construct (very much so on Hermes): reuse per locale + options. */
function getNumberFormat(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = numberFormatCache.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormatCache.set(key, format);
  }
  return format;
}

export function formatExpenseWithCurrency(
  amount: number | string,
  currency?: string,
  options?: Intl.NumberFormatOptions,
  localeOverride?: string,
): string {
  if (typeof amount === "string") amount = Number(amount);
  if (isNaN(amount)) {
    // safeLogError("calling formatExpenseWithCurrency with a NaN");
    return "";
  }

  if (!currency) {
    return amount.toFixed(2);
  }
  const locale =
    localeOverride ||
    (Localization.getLocales()[0] && Localization.getLocales()[0].languageTag
      ? Localization.getLocales()[0].languageTag
      : "en-US");

  const fractionOptions: Intl.NumberFormatOptions = {
    style: "currency",
    currency: currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
    ...options,
  };
  const formatOptions: Intl.NumberFormatOptions = {
    style: "currency",
    currency: currency,
    currencyDisplay: "narrowSymbol",
    // maximumFractionDigits: 0,
    minimumFractionDigits: 2,
    ...options,
  };

  // A sum of cents can end up a hair beside a whole number. It reads as that
  // number then: "162", not "162.00" next to a plain "240".
  const isWhole = amount % 1 === 0 || Math.round(amount * 100) % 100 === 0;
  if (isWhole) {
    try {
      return getNumberFormat(locale, fractionOptions)
        .format(Math.round(amount) + 0) // + 0: no "-0"
        .replace(currency, getCurrencySymbol(currency));
    } catch (error) {
      return amount.toFixed(2) + " " + getCurrencySymbol(currency);
    }
  } else {
    try {
      return getNumberFormat(locale, formatOptions)
        .format(amount)
        .replace(currency, getCurrencySymbol(currency));
    } catch (error) {
      return amount.toFixed(0) + " " + getCurrencySymbol(currency);
    }
  }
}

/** What formatExpenseWithCurrency puts before and after the number: "€" + "" in English, "" + " €" in German. */
export function getCurrencyAffixes(currency?: string): {
  prefix: string;
  suffix: string;
} {
  if (!currency) return { prefix: "", suffix: "" };
  const match = /^(\D*)\d[\d.,]*(.*)$/.exec(
    formatExpenseWithCurrency(0, currency),
  );
  if (!match) return { prefix: "", suffix: ` ${getCurrencySymbol(currency)}` };
  return { prefix: match[1], suffix: match[2] };
}

/** Stands between the name of a period and its sum in a screen title. */
export const TITLE_SEPARATOR = " · ";

/**
 * A screen title as the two lines of a header: "Food · This month · €40" is
 * "Food" with "This month · €40" below it.
 */
export function splitScreenTitle(title: string | null | undefined): {
  title: string;
  subtitle?: string;
} {
  const whole = title ?? "";
  const at = whole.indexOf(TITLE_SEPARATOR);
  if (at === -1) return { title: whole };
  return {
    title: whole.slice(0, at),
    subtitle: whole.slice(at + TITLE_SEPARATOR.length),
  };
}

export function processTitleStringFilteredPiecharts(
  periodName: string,
  tripCurrency: string,
  itemData: {
    item: {
      sumCat: number;
    };
  },
) {
  // period name can be translated or not
  const nonTranslatedPeriodNames = [
    "day",
    "week",
    "month",
    "year",
    "total",
    "all",
  ];
  const dictionaryToTranslate = {
    day: "today",
    week: "thisWeek",
    month: "thisMonth",
    year: "thisYear",
    // the Overview calls the whole Trip "total": its title read "total · €127"
    total: "totalLabel",
    all: "totalLabel",
  };
  // only the bare name: "Yesterday" contains "day" too
  if (nonTranslatedPeriodNames.includes(periodName)) {
    periodName = i18n.t(dictionaryToTranslate[periodName]);
  }
  // "Yesterday · €9" carries the sum of the whole period: keep its name only.
  const sumStart = periodName.lastIndexOf(TITLE_SEPARATOR.trim());
  const name = (
    sumStart === -1 ? periodName : periodName.slice(0, sumStart)
  ).trim();
  return (
    name +
    TITLE_SEPARATOR +
    formatExpenseWithCurrency(itemData.item.sumCat, tripCurrency)
  );
}

export function truncateString(str: string, n: number) {
  if (!str || str?.length < 1 || n < 1) return "";
  return str?.length > n ? str.slice(0, n - 1) + "..." : str;
}

type CompactScale = { threshold: number; suffixes: Record<string, string> };

const COMPACT_SCALES: CompactScale[] = [
  {
    threshold: 1_000_000_000,
    suffixes: { en: "b", de: " Mrd.", fr: " Md", ru: " млрд" },
  },
  {
    threshold: 1_000_000,
    suffixes: { en: "m", de: " Mio.", fr: " M", ru: " млн" },
  },
  {
    threshold: 1_000,
    suffixes: { en: "k", de: "k", fr: "k", ru: "k" },
  },
];

function languageFromLocale(locale: string): string {
  return locale.slice(0, 2).toLowerCase();
}

function formatCompactMantissa(
  absAmount: number,
  language: string,
): { mantissa: string; suffix: string } | null {
  let scaleEntry =
    COMPACT_SCALES.find(({ threshold }) => absAmount >= threshold) ?? null;
  if (!scaleEntry) return null;

  let scale = scaleEntry.threshold;
  let rounded = Number((absAmount / scale).toFixed(1));

  // Carry to the next larger scale when rounding reaches 1000 (e.g. 999999 → 1 Mio.)
  const scaleIndex = COMPACT_SCALES.findIndex((s) => s.threshold === scale);
  if (rounded >= 1000 && scaleIndex > 0) {
    scaleEntry = COMPACT_SCALES[scaleIndex - 1];
    scale = scaleEntry.threshold;
    rounded = Number((absAmount / scale).toFixed(1));
  }

  const decimalSep = language === "en" ? "." : ",";
  const mantissa = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace(".", decimalSep);

  return {
    mantissa,
    suffix: scaleEntry.suffixes[language] ?? scaleEntry.suffixes.en,
  };
}

function currencySymbolGoesFirst(locale: string, currency: string): boolean {
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(1);
    const currencyIndex = parts.findIndex((p) => p.type === "currency");
    const numberIndex = parts.findIndex(
      (p) => p.type === "integer" || p.type === "decimal",
    );
    return (
      currencyIndex !== -1 && numberIndex !== -1 && currencyIndex < numberIndex
    );
  } catch {
    return languageFromLocale(locale) === "en";
  }
}

/**
 * Space-saving compact currency amount (k / Mio. / Mrd. etc.).
 * Used when the full formatExpenseWithCurrency string does not fit.
 */
export function formatCompactExpenseWithCurrency(
  amount: number | string,
  currency?: string,
  locale = "en",
): string {
  if (typeof amount === "string") amount = Number(amount);
  if (isNaN(amount)) {
    return "";
  }
  if (!currency) {
    return formatExpenseWithCurrency(amount, currency, undefined, locale);
  }

  const abs = Math.abs(amount);
  const language = languageFromLocale(locale);
  const compact = formatCompactMantissa(abs, language);
  if (!compact) {
    return formatExpenseWithCurrency(amount, currency, undefined, locale);
  }

  const sign = amount < 0 ? "-" : "";
  const body = `${sign}${compact.mantissa}${compact.suffix}`;
  const symbol = getCurrencySymbol(currency);

  return currencySymbolGoesFirst(locale, currency)
    ? `${symbol}${body}`
    : `${body}${symbol}`;
}
