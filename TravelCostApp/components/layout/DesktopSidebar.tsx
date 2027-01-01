import * as React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import PropTypes from "prop-types";

import AddExpenseButton from "../ManageExpense/AddExpenseButton";
import SidebarItem from "./SidebarItem";
import { Colors, Type } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";
import { TripContext } from "../../store/trip-context";
import { SIDEBAR_WIDTH } from "../../util/layout";

/** Replaces the tab bar on desktop windows: same tabs, with their names. */
export default function DesktopSidebar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { tripName } = React.useContext(TripContext);

  return (
    <View testID="desktop-sidebar" style={styles.sidebar}>
      <View style={styles.header}>
        <Image source={require("../../assets/icon2.png")} style={styles.logo} />
        <Text numberOfLines={2} style={styles.tripName}>
          {tripName || i18n.t("myBudgets")}
        </Text>
      </View>

      <AddExpenseButton navigation={navigation} variant="sidebar" />

      <View style={styles.items}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isActive = state.index === index;
          const label =
            typeof options.tabBarLabel === "string"
              ? options.tabBarLabel
              : route.name;

          return (
            <SidebarItem
              key={route.key}
              testID={`desktop-sidebar-${route.name}`}
              label={label}
              isActive={isActive}
              renderIcon={(color) =>
                options.tabBarIcon?.({ focused: isActive, color, size: 22 })
              }
              onPress={() => {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isActive && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              }}
            />
          );
        })}
      </View>

      <SidebarItem
        testID="desktop-sidebar-settings"
        label={i18n.t("settingsTab")}
        renderIcon={(color) => (
          <Ionicons name="settings-outline" size={22} color={color} />
        )}
        onPress={() => navigation.navigate("Settings")}
      />
    </View>
  );
}

DesktopSidebar.propTypes = {
  state: PropTypes.object.isRequired,
  descriptors: PropTypes.object.isRequired,
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  sidebar: {
    width: SIDEBAR_WIDTH,
    paddingHorizontal: 12,
    paddingTop: 20,
    paddingBottom: 12,
    backgroundColor: Colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: Colors.lineStrong,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  logo: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  tripName: {
    ...Type.headline,
    flex: 1,
  },
  items: {
    flex: 1,
    gap: 2,
    marginTop: 16,
  },
});
