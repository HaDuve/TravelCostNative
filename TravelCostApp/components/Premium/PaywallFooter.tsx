import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";
import { MODAL_MAX_WIDTH } from "../../util/modal-frame-layout";

/** The fixed bottom of the Premium page, as wide as the cards above. */
const PaywallFooter = ({ children }: React.PropsWithChildren) => {
  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.footer,
        {
          paddingHorizontal: layout.space(3),
          paddingTop: layout.space(2),
          paddingBottom: Math.max(insets.bottom, layout.space(2)),
        },
      ]}
    >
      <View
        style={[
          styles.content,
          {
            gap: layout.space(1),
            maxWidth: MODAL_MAX_WIDTH - 2 * layout.space(3),
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
};

export default PaywallFooter;

const styles = StyleSheet.create({
  footer: {
    backgroundColor: GlobalStyles.colors.backgroundColor,
    borderTopColor: GlobalStyles.colors.gray500,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  content: {
    alignSelf: "center",
    width: "100%",
  },
});
