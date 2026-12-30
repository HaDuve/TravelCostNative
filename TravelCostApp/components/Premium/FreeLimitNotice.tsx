import React from "react";
import { useNavigation } from "@react-navigation/native";

import { i18n } from "../../i18n/i18n";
import { openPaywall, type PaywallSource } from "../../util/paywall";
import ActionRow from "../UI/ActionRow";

type FreeLimitNoticeProps = {
  text: string;
  source: PaywallSource;
};

/** Says that a free limit is reached or close, before someone runs into it. */
const FreeLimitNotice = ({ text, source }: FreeLimitNoticeProps) => {
  const navigation = useNavigation();
  return (
    <ActionRow
      testID={`free-limit-${source}`}
      tier="gradient"
      icon="diamond-outline"
      label={text}
      hint={i18n.t("freeLimitHint")}
      style={{ marginBottom: 0 }}
      onPress={() => openPaywall(navigation as never, source)}
    />
  );
};

export default FreeLimitNotice;
