import Toast, {
  BaseToast,
  ErrorToast,
  ToastConfig,
} from "react-native-toast-message";
import React from "react";
import { StyleSheet, View } from "react-native";
import { GlobalStyles } from "../../constants/styles";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import LoadingBarOverlay from "./LoadingBarOverlay";
import { Text, TextStyle, ViewStyle } from "react-native";

import { i18n } from "../../i18n/i18n";

import * as Progress from "react-native-progress";
import { Ionicons } from "@expo/vector-icons";
import ActionRow from "./ActionRow";
import { ActionRowTokens } from "../../styles/action-row-tokens";
import { ModalTokens } from "../../styles/modal-tokens";
import { getMMKVString, MMKV_KEYS, setMMKVString } from "../../store/mmkv";
import { DEVELOPER_MODE } from "../../confAppConstants";
import { isPremiumMember } from "../Premium/PremiumConstants";
import { shouldShowOnboarding } from "../Rating/firstStartUtil";
import { Pressable } from "react-native";
import { constantScale, dynamicScale } from "../../util/scalingUtil";
import { DeviceType, deviceType } from "expo-device";
import { OnboardingFlags } from "../../types/onboarding";

const MINHEIGHT = dynamicScale(60, true);
const MINHEIGHT_LOADINGBAR = dynamicScale(88, true);
const MAXHEIGHT = dynamicScale(100, true);
const MINWIDTH = dynamicScale(250);
const MAXWIDTH = dynamicScale(350);

const CONTENTCONTAINERSTYLE: ViewStyle = { paddingLeft: dynamicScale(10) };
/** The library's default #979797 is only 2.75:1 on this surface. */
const TEXT2STYLE: TextStyle = {
  fontSize: dynamicScale(15, false, 0.5),
  fontWeight: "400",
  color: GlobalStyles.colors.gray700,
};
const SIZESTYLES: ViewStyle = {
  minHeight: MINHEIGHT,
  maxHeight: MAXHEIGHT,
  minWidth: MINWIDTH,
  maxWidth: MAXWIDTH,
};

const toastConfig: ToastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      style={[
        {
          borderLeftColor: GlobalStyles.colors.primary500,
          backgroundColor: GlobalStyles.colors.backgroundColor,
        },
        SIZESTYLES,
        shadowRegressionStyles.toastSurface,
      ]}
      contentContainerStyle={CONTENTCONTAINERSTYLE}
      text1Style={{
        fontSize: dynamicScale(17, false, 0.5),
        fontWeight: "500",
      }}
      text2Style={TEXT2STYLE}
      text1NumberOfLines={2}
      text2NumberOfLines={2}
      onPress={() => Toast.hide()}
    />
  ),
  error: (props) => (
    <ErrorToast
      {...props}
      style={[
        {
          borderLeftColor: GlobalStyles.colors.error500,
          backgroundColor: GlobalStyles.colors.backgroundColor,
          minHeight: MINHEIGHT,
        },
        SIZESTYLES,
        shadowRegressionStyles.toastSurface,
      ]}
      contentContainerStyle={CONTENTCONTAINERSTYLE}
      text1Style={{
        fontSize: dynamicScale(17, false, 0.5),
        fontWeight: "500",
      }}
      text2Style={TEXT2STYLE}
      text1NumberOfLines={2}
      text2NumberOfLines={2}
      onPress={() => Toast.hide()}
    />
  ),
  loading: (props) => {
    const { progress } = props.props;
    const isTablet = deviceType === DeviceType.TABLET;
    const size = isTablet ? "large" : "small";
    const progressValid =
      progress && typeof progress == "number" && progress >= 0 && progress <= 1;
    const barWidth = dynamicScale(260, false, 0.4);
    const loadingColor = GlobalStyles.colors.cat8;
    const unfilledColor = GlobalStyles.colors.gray600;
    const loadingBarJSX = progressValid ? (
      <View style={shadowRegressionStyles.toastProgressBarTrack}>
        <Progress.Bar
          style={{
            marginTop: dynamicScale(-22, true),
            marginLeft: dynamicScale(14),
          }}
          progress={progress}
          color={loadingColor}
          unfilledColor={unfilledColor}
          borderWidth={0}
          borderRadius={dynamicScale(8, false, 0.5)}
          height={constantScale(14, 0.5)}
          width={barWidth}
        ></Progress.Bar>
      </View>
    ) : (
      <></>
    );
    return (
      <View style={[styles.toastLoadingOuter, shadowRegressionStyles.toastSurface]}>
        <BaseToast
          {...props}
          style={[
            {
              borderLeftColor: GlobalStyles.colors.cat8,
              backgroundColor: GlobalStyles.colors.backgroundColor,
            },
            SIZESTYLES,
            shadowRegressionStyles.toastSurface,
            progressValid && {
              minHeight: MINHEIGHT_LOADINGBAR,
              paddingBottom: dynamicScale(16, true),
            },
          ]}
          contentContainerStyle={CONTENTCONTAINERSTYLE}
          text1Style={{
            fontSize: dynamicScale(17, false, 0.5),
            fontWeight: "500",
          }}
          text2Style={TEXT2STYLE}
          text1NumberOfLines={2}
          text2NumberOfLines={2}
          renderTrailingIcon={() => (
            <View
              style={{
                flex: 1,
                marginRight: dynamicScale(30),
                marginTop: progressValid
                  ? dynamicScale(12, true)
                  : dynamicScale(18, true),
                maxHeight: MAXHEIGHT / 2,
                maxWidth: dynamicScale(20),
              }}
            >
              <LoadingBarOverlay
                containerStyle={{ maxHeight: MAXHEIGHT / 4 }}
                size={size}
                noText
              ></LoadingBarOverlay>
            </View>
          )}
          onPress={() => Toast.hide()}
        />
        {loadingBarJSX}
      </View>
    );
  },
  banner: (props) => (
    <View style={[styles.banner, shadowRegressionStyles.toastSurface]}>
      <ActionRow
        tier="gradient"
        label={props.text1 ?? ""}
        hint={props.text2}
        icon="diamond-outline"
        showChevron={false}
        onPress={() => props.onPress()}
        style={styles.bannerRow}
      />
      <Pressable
        testID="toast-banner-close"
        accessibilityRole="button"
        accessibilityLabel={i18n.t("close")}
        onPress={() => Toast.hide()}
        style={styles.bannerClose}
      >
        <Ionicons
          name="close"
          size={ModalTokens.closeIconSize}
          color={GlobalStyles.colors.gray700}
        />
      </Pressable>
    </View>
  ),
  deletedExpense: (props) => {
    const onUndo = props.props?.onUndo as (() => void | Promise<void>) | undefined;
    const onDismissUndo = props.props?.onDismissUndo as (() => void) | undefined;
    return (
      <View
        style={[
          {
            flexDirection: "row",
            borderLeftWidth: 5,
            borderLeftColor: GlobalStyles.colors.primary500,
            backgroundColor: "#FFF",
            borderRadius: dynamicScale(6),
          },
          SIZESTYLES,
          shadowRegressionStyles.toastSurface,
        ]}
      >
        <Pressable
          style={[
            CONTENTCONTAINERSTYLE,
            {
              flex: 1,
              justifyContent: "center",
              paddingVertical: dynamicScale(8),
            },
          ]}
          onPress={() => {
            onDismissUndo?.();
            Toast.hide();
          }}
        >
          {(props.text1?.length ?? 0) > 0 && (
            <Text
              style={{
                fontSize: dynamicScale(17, false, 0.5),
                fontWeight: "500",
              }}
              numberOfLines={2}
            >
              {props.text1}
            </Text>
          )}
          {(props.text2?.length ?? 0) > 0 && (
            <Text
              style={TEXT2STYLE}
              numberOfLines={2}
            >
              {props.text2}
            </Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            void onUndo?.();
          }}
          style={{
            justifyContent: "center",
            paddingHorizontal: dynamicScale(12),
          }}
        >
          <Text
            style={{
              color: GlobalStyles.colors.primary500,
              fontSize: dynamicScale(16, false, 0.5),
              fontWeight: "600",
            }}
          >
            {i18n.t("undo")}
          </Text>
        </Pressable>
      </View>
    );
  },
};

function isCalledToday() {
  const bannerTime = getMMKVString(MMKV_KEYS.BANNER_TIME);
  const today = new Date();
  const bannerDate = new Date(bannerTime);
  setMMKVString(MMKV_KEYS.BANNER_TIME, today.toISOString());
  if (DEVELOPER_MODE || !bannerTime) return false;
  if (
    today.getDate() === bannerDate.getDate() &&
    today.getMonth() === bannerDate.getMonth() &&
    today.getFullYear() === bannerDate.getFullYear()
  ) {
    return true;
  }
  return false;
}

interface NavigationProp {
  navigate: (screen: string) => void;
}

export async function showBanner(
  navigation: NavigationProp,
  onboardingFlags?: OnboardingFlags,
  props: Record<string, unknown> = {}
) {
  const isPremium = !DEVELOPER_MODE && (await isPremiumMember());
  if (isPremium || isCalledToday()) return;

  if (onboardingFlags) {
    const shouldShowOnboardingFlow = await shouldShowOnboarding();
    const { freshlyCreated } = onboardingFlags;

    if (shouldShowOnboardingFlow || freshlyCreated) {
      return;
    }
  }

  Toast.show({
    type: "banner",
    text1: i18n.t("bannerText1"),
    text2: i18n.t("bannerText2"),
    autoHide: false,
    position: "top",
    topOffset: dynamicScale(10, true),
    onPress: () => {
      navigation.navigate("Paywall");
    },
    ...props,
  });
}

const ToastComponent = () => {
  return (
    <Toast
      topOffset={dynamicScale(10, true)}
      bottomOffset={dynamicScale(40, true)}
      config={toastConfig}
      position={"bottom"}
    />
  );
};

export default ToastComponent;

const styles = StyleSheet.create({
  toastLoadingOuter: {
    flex: 1,
  },
  banner: {
    width: MAXWIDTH,
    maxWidth: "95%",
    borderRadius: ActionRowTokens.borderRadius,
  },
  bannerRow: {
    marginBottom: 0,
    paddingRight: ModalTokens.touchTarget,
  },
  bannerClose: {
    position: "absolute",
    top: 0,
    right: 0,
    width: ModalTokens.touchTarget,
    height: ModalTokens.touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
});
