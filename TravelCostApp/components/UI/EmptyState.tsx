import * as React from "react";
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Colors, scaled, Type } from "../../constants/theme";

type EmptyStateProps = {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  /** One short line that says what is missing. */
  title?: string;
  /** What to do about it. */
  text?: string;
  /** Actions under the text. */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** What a list or a page shows when it has nothing to show. */
function EmptyState({
  icon,
  title,
  text,
  children,
  style,
  testID,
}: EmptyStateProps) {
  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={styles.mark}>
        <Ionicons name={icon} size={scaled(28)} color={Colors.brand2} />
      </View>
      {!!title && <Text style={styles.title}>{title}</Text>}
      {!!text && <Text style={styles.text}>{text}</Text>}
      {!!children && <View style={styles.actions}>{children}</View>}
    </View>
  );
}

export default EmptyState;

const styles = StyleSheet.create({
  container: {
    alignSelf: "center",
    alignItems: "center",
    width: "100%",
    maxWidth: 400,
    paddingHorizontal: 32,
    paddingVertical: 32,
  },
  mark: {
    width: scaled(64),
    height: scaled(64),
    borderRadius: scaled(32),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.tint,
    marginBottom: 16,
  },
  title: {
    ...Type.headline,
    textAlign: "center",
  },
  text: {
    ...Type.subhead,
    color: Colors.ink2,
    textAlign: "center",
    marginTop: 4,
  },
  actions: {
    alignSelf: "stretch",
    marginTop: 20,
    gap: 12,
  },
});
