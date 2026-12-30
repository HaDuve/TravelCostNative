import React, { useCallback, useContext, useEffect, useState } from "react";
import {
  type NavigationProp,
  type ParamListBase,
  useNavigation,
} from "@react-navigation/native";

import { i18n } from "../../i18n/i18n";
import { getMMKVString, MMKV_KEYS } from "../../store/mmkv";
import { TripContext } from "../../store/trip-context";
import { UserContext } from "../../store/user-context";
import { openPaywall } from "../../util/paywall";
import { PREMIUM_IDEAS, saveIdeasState } from "../../util/premium-ideas";
import { getRate } from "../../util/currencyExchange";
import { toDateTimeLabel } from "../../util/dateTime";
import { exchangeRateLine } from "../../util/exchange-rate-line";
import SettingsGroup, { type SettingsMessage } from "./SettingsGroup";
import SettingsRow from "./SettingsRow";

const NO_RATE = -1;

const lastUpdate = () =>
  getMMKVString(MMKV_KEYS.CURRENCY_EXCHANGE_LAST_UPDATE) || null;

type ShownRate = { pair: string; rate: number; updatedAt: string | null };

/** The rate new Expenses are converted with: Trip currency to last used currency. */
const ExchangeRateGroup = () => {
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { tripCurrency } = useContext(TripContext);
  const { lastCurrency, isPremium } = useContext(UserContext);
  const [shown, setShown] = useState<ShownRate | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [message, setMessage] = useState<SettingsMessage | null>(null);

  const pair = `${tripCurrency} → ${lastCurrency}`;

  const load = useCallback(
    async (forceNewRate: boolean) => {
      let rate = NO_RATE;
      try {
        rate = Number(await getRate(tripCurrency, lastCurrency, forceNewRate));
      } catch {
        // Stays without a rate; the row says so.
      }
      return { pair, rate: rate > 0 ? rate : NO_RATE, updatedAt: lastUpdate() };
    },
    [pair, tripCurrency, lastCurrency],
  );

  const hasTwoCurrencies =
    Boolean(tripCurrency && lastCurrency) && tripCurrency !== lastCurrency;

  useEffect(() => {
    if (!hasTwoCurrencies) return;
    let isCurrent = true;
    load(false).then((next) => {
      if (isCurrent) setShown(next);
    });
    return () => {
      isCurrent = false;
    };
  }, [hasTwoCurrencies, load]);

  if (!hasTwoCurrencies) return null;

  const current = shown?.pair === pair ? shown : null;
  const isMissing = current?.rate === NO_RATE;
  // The first rate is for everyone, Premium gets a new one before the usual 48 hours.
  const canRefresh = isPremium || isMissing;

  const refresh = async () => {
    if (!canRefresh) {
      openPaywall(navigation, "exchange_rate");
      return;
    }
    setMessage(null);
    setIsRefreshing(true);
    const before = lastUpdate();
    const next = await load(true);
    setIsRefreshing(false);
    // getRate falls back to the stored rate, only the timestamp tells a new one.
    const isNew = next.rate !== NO_RATE && next.updatedAt !== before;
    if (next.rate !== NO_RATE) setShown(next);
    if (isNew && PREMIUM_IDEAS.trialSteps) saveIdeasState({ hasNewRate: true });
    if (!isNew) {
      setMessage({ text: i18n.t("settingsRateFailed"), isError: true });
    }
  };

  return (
    <SettingsGroup
      title={i18n.t("settingsGroupRate")}
      message={message}
      testID="settings-rate"
    >
      <SettingsRow
        testID="settings-rate-current"
        label={
          current && !isMissing
            ? exchangeRateLine(tripCurrency, lastCurrency, current.rate)
            : pair
        }
        hint={
          isMissing
            ? i18n.t("settingsRateUnavailable")
            : current?.updatedAt
              ? i18n.t("settingsUpdatedAt", {
                  date: toDateTimeLabel(current.updatedAt),
                })
              : // Keeps the height while the rate loads.
                " "
        }
      />
      <SettingsRow
        testID="settings-rate-refresh"
        label={i18n.t(
          canRefresh ? "settingsRateRefresh" : "settingsRateRefreshPremium",
        )}
        icon={canRefresh ? "refresh-outline" : "diamond-outline"}
        isBusy={isRefreshing}
        onPress={refresh}
      />
    </SettingsGroup>
  );
};

export default ExchangeRateGroup;
