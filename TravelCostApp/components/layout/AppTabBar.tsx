import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import * as Haptics from "expo-haptics";
import PropTypes from "prop-types";

import { Colors, scaled, Type } from "../../constants/theme";

export const TAB_BAR_HEIGHT = scaled(54);
export const TAB_ICON_SIZE = scaled(24);

/**
 * The tab bar of phones and tablets: every tab with its icon and its name.
 * The bottom safe area below it is painted by BottomInset.
 */
export default function AppTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  return (
    <View testID="app-tab-bar" accessibilityRole="tablist" style={styles.bar}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const label =
          typeof options.tabBarLabel === "string"
            ? options.tabBarLabel
            : (options.title ?? route.name);
        const color = isFocused ? Colors.brand : Colors.ink3;

        return (
          <Pressable
            key={route.key}
            testID={`tab-${route.name}`}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: isFocused }}
            style={styles.item}
            onPress={() => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate(route.name, route.params);
              }
            }}
            onLongPress={() => {
              navigation.emit({ type: "tabLongPress", target: route.key });
            }}
          >
            {({ pressed }) => (
              <View style={[styles.content, pressed && styles.pressed]}>
                {options.tabBarIcon?.({
                  focused: isFocused,
                  color,
                  size: TAB_ICON_SIZE,
                })}
                {/* A long name gets a little smaller before it loses its end. */}
                <Text
                  numberOfLines={1}
                  allowFontScaling={false}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  style={[styles.label, { color }]}
                >
                  {label}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

AppTabBar.propTypes = {
  state: PropTypes.object.isRequired,
  descriptors: PropTypes.object.isRequired,
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    height: TAB_BAR_HEIGHT,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.lineStrong,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    // as wide as its tab: that is the room a name has to fit into
    alignSelf: "stretch",
    alignItems: "center",
    gap: 3,
    paddingTop: 2,
    paddingHorizontal: 2,
  },
  pressed: {
    opacity: 0.55,
  },
  label: {
    ...Type.tab,
    alignSelf: "stretch",
    textAlign: "center",
  },
});
