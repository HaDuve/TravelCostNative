import React, { useContext } from "react";
import { StyleSheet, Text, View } from "react-native";

import { GlobalStyles } from "../../constants/styles";
import { UserContext } from "../../store/user-context";
import { dynamicScale } from "../../util/scalingUtil";

const ProfileIdentity = () => {
  const userName = useContext(UserContext).userName ?? "";

  return (
    <View style={styles.identity} testID="profile-identity">
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{userName.charAt(0)}</Text>
      </View>
      <Text style={styles.userText} numberOfLines={1}>
        {userName}
      </Text>
    </View>
  );
};

export default ProfileIdentity;

const styles = StyleSheet.create({
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: dynamicScale(12, false, 0.5),
    paddingTop: dynamicScale(8, true),
    paddingBottom: dynamicScale(12, true),
  },
  avatar: {
    height: dynamicScale(36, false, 0.5),
    width: dynamicScale(36, false, 0.5),
    borderRadius: dynamicScale(36, false, 0.5),
    backgroundColor: GlobalStyles.colors.gray500,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: dynamicScale(18, false, 0.5),
    fontWeight: "bold",
    color: GlobalStyles.colors.primary700,
  },
  userText: {
    flex: 1,
    fontSize: dynamicScale(18, false, 0.5),
    fontWeight: "600",
    color: GlobalStyles.colors.textColor,
  },
});
