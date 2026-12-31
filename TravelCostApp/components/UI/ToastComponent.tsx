import Toast, { ToastConfig } from "react-native-toast-message";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Colors, Pressed, Radius, scaled, Type } from "../../constants/theme";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import { i18n } from "../../i18n/i18n";
import ActionRow from "./ActionRow";
import MeterBar from "../charts/MeterBar";
import { TAB_BAR_HEIGHT } from "../layout/AppTabBar";
import { ActionRowTokens } from "../../styles/action-row-tokens";
import {
  ADD_BUTTON_BOTTOM,
  ADD_BUTTON_SIZE,
  ADD_BUTTON_TOAST_GAP,
} from "../../styles/add-button-tokens";
import { ModalTokens } from "../../styles/modal-tokens";
import { useLayoutProfile } from "../../store/layout-context";
import { getMMKVString, MMKV_KEYS, setMMKVString } from "../../store/mmkv";
import { DEVELOPER_MODE } from "../../confAppConstants";
import { openPaywall } from "../../util/paywall";
import { isPremiumMember } from "../Premium/PremiumConstants";
import { shouldShowOnboarding } from "../Rating/firstStartUtil";
import { OnboardingFlags } from "../../types/onboarding";

const MINHEIGHT = scaled(56);
const MAXWIDTH = 420;
const SCREEN_MARGIN = 16;
const TOP_OFFSET = 10;
// Clear of the tab bar and of the add button above it, at every device size.
export const BOTTOM_OFFSET =
  TAB_BAR_HEIGHT + ADD_BUTTON_BOTTOM + ADD_BUTTON_SIZE + ADD_BUTTON_TOAST_GAP;
// Next to the sidebar there is no tab bar and no add button to clear.
export const DESKTOP_BOTTOM_OFFSET = 24;

type Tone = "success" | "error" | "loading";

type ToastCardProps = {
  tone: Tone;
  text1?: string;
  text2?: string;
  onPress: () => void;
  /** Between 0 and 1: draws a bar under the text. */
  progress?: number;
  /** A text button on the right, such as "Undo". */
  action?: { label: string; onPress: () => void };
};

/** What every toast looks like: a white card with an icon that says how it went. */
function ToastCard({
  tone,
  text1,
  text2,
  onPress,
  progress,
  action,
}: ToastCardProps) {
  const { width } = useWindowDimensions();
  const hasProgress =
    typeof progress === "number" && progress >= 0 && progress <= 1;

  return (
    <View
      style={[
        styles.card,
        shadowRegressionStyles.toastSurface,
        { width: Math.min(width - SCREEN_MARGIN * 2, MAXWIDTH) },
      ]}
    >
      <Pressable
        accessibilityRole="alert"
        onPress={onPress}
        style={styles.body}
      >
        {tone === "loading" ? (
          <ActivityIndicator
            testID="toast-loading-spinner"
            size="small"
            color={Colors.brand2}
            style={styles.icon}
          />
        ) : (
          <Ionicons
            name={tone === "error" ? "alert-circle" : "checkmark-circle"}
            size={scaled(22)}
            color={tone === "error" ? Colors.negative : Colors.positive}
            style={styles.icon}
          />
        )}
        <View style={styles.texts}>
          {!!text1 && (
            <Text numberOfLines={2} style={styles.text1}>
              {text1}
            </Text>
          )}
          {!!text2 && (
            <Text numberOfLines={2} style={styles.text2}>
              {text2}
            </Text>
          )}
          {hasProgress && (
            <View
              style={[
                styles.progress,
                shadowRegressionStyles.toastProgressBarTrack,
              ]}
            >
              <MeterBar progress={progress} color={Colors.brand2} height={4} />
            </View>
          )}
        </View>
      </Pressable>
      {action && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && Pressed.dim]}
        >
          <Text style={styles.actionText}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const toastConfig: ToastConfig = {
  success: (props) => (
    <ToastCard
      tone="success"
      text1={props.text1}
      text2={props.text2}
      onPress={() => Toast.hide()}
    />
  ),
  error: (props) => (
    <ToastCard
      tone="error"
      text1={props.text1}
      text2={props.text2}
      onPress={() => Toast.hide()}
    />
  ),
  loading: (props) => (
    <ToastCard
      tone="loading"
      text1={props.text1}
      text2={props.text2}
      progress={props.props?.progress}
      onPress={() => Toast.hide()}
    />
  ),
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
        style={({ pressed }) => [styles.bannerClose, pressed && Pressed.dim]}
      >
        <Ionicons
          name="close"
          size={ModalTokens.closeIconSize}
          color={Colors.onLime}
        />
      </Pressable>
    </View>
  ),
  deletedExpense: (props) => {
    const onUndo = props.props?.onUndo as
      | (() => void | Promise<void>)
      | undefined;
    const onDismissUndo = props.props?.onDismissUndo as
      | (() => void)
      | undefined;
    return (
      <ToastCard
        tone="success"
        text1={props.text1}
        text2={props.text2}
        onPress={() => {
          onDismissUndo?.();
          Toast.hide();
        }}
        action={{
          label: i18n.t("undo"),
          onPress: () => {
            void onUndo?.();
          },
        }}
      />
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
  navigate: (screen: string, params?: object) => void;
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
    topOffset: TOP_OFFSET,
    onPress: () => {
      openPaywall(navigation, "banner");
    },
    ...props,
  });
}

const ToastComponent = () => {
  const { isDesktop } = useLayoutProfile();
  return (
    <Toast
      topOffset={TOP_OFFSET}
      bottomOffset={isDesktop ? DESKTOP_BOTTOM_OFFSET : BOTTOM_OFFSET}
      config={toastConfig}
      position={"bottom"}
    />
  );
};

export default ToastComponent;

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MINHEIGHT,
    borderRadius: Radius.lg,
  },
  body: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  icon: {
    flexShrink: 0,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  text1: {
    ...Type.subheadStrong,
  },
  // The library's default #979797 is only 2.75:1 on this surface.
  text2: {
    ...Type.footnote,
    color: Colors.ink2,
  },
  progress: {
    flexDirection: "row",
    marginTop: 8,
    borderRadius: Radius.pill,
  },
  action: {
    alignSelf: "stretch",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: Colors.line,
  },
  actionText: {
    ...Type.subheadStrong,
    color: Colors.brand,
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
