import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  ScrollView,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import Markdown, { MarkdownProps } from "react-native-markdown-display";
import React, { useContext, useEffect } from "react";
import PropTypes from "prop-types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { i18n } from "../i18n/i18n";

import {
  getChatGPT_Response,
  GPT_RequestType,
  GPT_getGoodDeal,
  GPT_getPrice,
} from "../util/chatGPTrequest";
import { expenseFormLocalPriceHint } from "../util/expense-form-local-price-hint";
import { Colors, Elevation, Radius, scaled, Type } from "../constants/theme";
import { Image } from "react-native";
import InfoButton from "../components/UI/InfoButton";
import InfoModal from "../components/UI/InfoModal";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import { useLayoutProfile } from "../store/layout-context";
import { NetworkContext } from "../store/network-context";
import Toast from "react-native-toast-message";
import { trackEvent } from "../util/vexo-tracking";
import { VexoEvents } from "../util/vexo-constants";

const GPTDealScreen = ({ route, navigation }) => {
  const {
    price,
    currency,
    country,
    product,
    inclusiveDayCount = 1,
    duplOrSplit = 0,
    alreadyDividedAmountByDays = false,
  } = route.params;

  const layout = useLayoutProfile();
  const insets = useSafeAreaInsets();
  const [isInfoVisible, setIsInfoVisible] = React.useState(false);

  // useState isFetching
  const [isFetching, setIsFetching] = React.useState(true);
  const [answer, setAnswer] = React.useState("- no answer yet -");
  const [streamingBubbles, setStreamingBubbles] = React.useState([]);
  const [currentStreamIndex, setCurrentStreamIndex] = React.useState(0);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [loadingPhase, setLoadingPhase] = React.useState("searching");
  const { isConnected, strongConnection } = useContext(NetworkContext);
  const isOnline = isConnected && strongConnection;

  useEffect(() => {
    async function getGPT_Response() {
      if (answer !== "- no answer yet -") {
        return;
      }
      setIsFetching(true);

      if (!price || price === "" || isNaN(Number(price))) {
        try {
          const getPrice: GPT_getPrice = {
            requestType: GPT_RequestType.getPrice,
            product: product,
            currency: currency,
            country: country,
            inclusiveDayCount,
          };

          const response = await getChatGPT_Response(getPrice, setLoadingPhase);
          if (response) {
            setAnswer(response.content);
            startStreaming(response.content);

            // Track GPT price lookup usage
            trackEvent(VexoEvents.GPT_RECOMMENDATION_USED, {
              requestType: "getPrice",
              product: product,
              currency: currency,
              country: country,
            });
          }
        } catch (error) {
          console.error(error);
          Toast.show({
            type: "error",
            text1: i18n.t("chatGPTError"),
            text2: error,
          });
          navigation.pop();
        }
        setIsFetching(false);
        return;
      }
      try {
        const goodDeal: GPT_getGoodDeal = {
          requestType: GPT_RequestType.getGoodDeal,
          product: product,
          price: price,
          currency: currency,
          country: country,
          inclusiveDayCount,
          duplOrSplit,
          alreadyDividedAmountByDays,
        };

        const response = await getChatGPT_Response(goodDeal, setLoadingPhase);
        if (response && response.content) {
          setAnswer(response.content);
          startStreaming(response.content);

          // Track GPT deal recommendation usage
          trackEvent(VexoEvents.GPT_RECOMMENDATION_USED, {
            requestType: "getGoodDeal",
            product: product,
            price: price,
            currency: currency,
            country: country,
          });
        }
      } catch (error) {
        console.error(error);
        Toast.show({
          type: "error",
          text1: "Chat GPT Error",
          text2: error,
        });
        navigation.pop();
      }
      setIsFetching(false);
    }
    if (!isOnline) {
      Toast.show({
        type: "error",
        text1: "Chat GPT Error",
        text2: "No Internet connection. Please try again later",
      });
      navigation.pop();
      return;
    }
    getGPT_Response();
  }, [
    country,
    currency,
    price,
    product,
    answer,
    inclusiveDayCount,
    duplOrSplit,
    alreadyDividedAmountByDays,
  ]);

  const startStreaming = (content) => {
    // Split content into chapters/sections by double newlines
    const sections = content.split(/\n\s*\n/).filter((section) => {
      const trimmed = section.trim();
      // Filter out empty sections, sections with only punctuation, or very short content
      return (
        trimmed !== "" && trimmed.length > 3 && !/^[.,!?;:\s-]+$/.test(trimmed)
      );
    });
    setStreamingBubbles([]);
    setCurrentStreamIndex(0);
    setIsStreaming(true);

    sections.forEach((section, index) => {
      setTimeout(() => {
        // Clean each section and preserve single line breaks within chapters
        const cleanSection = section.trim();
        setStreamingBubbles((prev) => [...prev, cleanSection]);
        if (index === sections.length - 1) {
          setIsStreaming(false);
        }
      }, index * 2000); // 2 second delay between chapters
    });
  };

  async function handleRegenerate() {
    // regenerate getGoodDeal and set new answer
    setIsFetching(true);
    setAnswer("- no answer yet -");
    setStreamingBubbles([]);
    setIsStreaming(true);
    try {
      const goodDeal: GPT_getGoodDeal = {
        requestType: GPT_RequestType.getGoodDeal,
        product: product,
        price: price,
        currency: currency,
        country: country,
        inclusiveDayCount,
        duplOrSplit,
        alreadyDividedAmountByDays,
      };

      const response = await getChatGPT_Response(goodDeal, setLoadingPhase);
      if (response) {
        setAnswer(response.content);
        startStreaming(response.content);
      }
    } catch (error) {
      console.error(error);
      Toast.show({
        type: "error",
        text1: "Chat GPT Error",
        text2: error,
      });
      navigation.pop();
    }
    setIsFetching(false);
  }
  const question = expenseFormLocalPriceHint({
    product,
    country,
    price,
    currency,
    inclusiveDayCount,
    duplOrSplit,
    alreadyDividedAmountByDays,
  });

  return (
    <View style={styles.container}>
      <ModalScreenHeader
        title={i18n.t("getLocalPriceTitle")}
        leading="back"
        leadingTestID="gpt-deal-back"
        onLeadingPress={() => navigation.pop()}
        trailing={
          <View style={styles.headerAction}>
            <InfoButton
              testID="gpt-deal-info"
              accessibilityLabel={i18n.t("gptInfoTitle")}
              onPress={() => setIsInfoVisible(true)}
            />
          </View>
        }
      />
      <ScrollView
        style={styles.chat}
        contentContainerStyle={{
          paddingHorizontal: layout.space(3),
          paddingTop: layout.space(1),
          paddingBottom: Math.max(insets.bottom, layout.space(3)) + 16,
          gap: 12,
        }}
      >
        {/* What was asked, as the Traveller's own line */}
        <View style={styles.userBubbleContainer}>
          <View style={styles.userBubble}>
            <Text style={styles.userBubbleText}>{question}</Text>
          </View>
        </View>

        {/* The answer arrives one paragraph at a time */}
        {streamingBubbles.map((line, index) => (
          <Animated.View
            key={index}
            style={styles.aiBubbleContainer}
            entering={FadeInUp.delay(200).duration(500)}
          >
            {/* one face per answer, next to its latest paragraph */}
            {index === streamingBubbles.length - 1 && !isFetching ? (
              <Image
                source={require("../assets/chatgpt-logo.jpeg")}
                style={styles.aiAvatar}
              />
            ) : (
              <View style={styles.aiAvatar} />
            )}
            <View style={styles.aiBubble}>
              <Markdown style={markdownStyles}>{line}</Markdown>
            </View>
          </Animated.View>
        ))}

        {isFetching && (
          <View style={styles.aiBubbleContainer}>
            <Image
              source={require("../assets/chatgpt-logo.jpeg")}
              style={styles.aiAvatar}
            />
            <View style={[styles.aiBubble, styles.typingBubble]}>
              <ActivityIndicator size="small" color={Colors.brand2} />
              <Text style={styles.typingText}>
                {loadingPhase === "searching"
                  ? i18n.t("gptSearchingWeb")
                  : loadingPhase === "analyzing"
                    ? i18n.t("gptAnalyzingData")
                    : i18n.t("askingChatGpt")}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
      <InfoModal
        isVisible={isInfoVisible}
        title={i18n.t("gptInfoTitle")}
        text={i18n.t("gptInfoText")}
        onClose={() => setIsInfoVisible(false)}
      />
    </View>
  );
};

export default GPTDealScreen;

GPTDealScreen.propTypes = {
  route: PropTypes.object,
  navigation: PropTypes.object,
};

const BODY = Type.callout;

const markdownStyles: MarkdownProps["style"] = {
  body: {
    color: Colors.ink,
    fontSize: BODY.fontSize,
    lineHeight: BODY.lineHeight,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 4,
    color: Colors.ink,
  },
  heading1: {
    ...Type.headline,
    marginBottom: 4,
  },
  heading2: {
    ...Type.calloutStrong,
    marginBottom: 4,
  },
  strong: {
    fontWeight: "600",
    color: Colors.ink,
  },
  em: {
    fontStyle: "italic",
    color: Colors.ink,
  },
  s: {
    textDecorationLine: "line-through",
    color: Colors.ink3,
  },
  list_item: {
    marginBottom: 2,
  },
  bullet_list: {
    marginBottom: 4,
  },
  ordered_list: {
    marginBottom: 4,
  },
  blockquote: {
    backgroundColor: Colors.sunken,
    borderLeftWidth: 3,
    borderLeftColor: Colors.brand2,
    paddingLeft: 8,
    marginLeft: 0,
  },
  table: {
    borderWidth: 1,
    borderColor: Colors.line,
    borderRadius: Radius.xs,
    marginVertical: 4,
  },
  th: {
    backgroundColor: Colors.sunken,
    fontWeight: "600",
    padding: 6,
  },
  td: {
    padding: 6,
  },
  hr: {
    backgroundColor: Colors.line,
    height: 1,
    marginVertical: 8,
  },
  link: {
    color: Colors.brand2,
    textDecorationLine: "underline",
  },
};

const AVATAR = scaled(28);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
  },
  headerAction: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  chat: {
    flex: 1,
  },
  userBubbleContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  userBubble: {
    maxWidth: "84%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    backgroundColor: Colors.brand,
  },
  userBubbleText: {
    ...Type.callout,
    color: Colors.onBrand,
  },
  aiBubbleContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  aiAvatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
  },
  aiBubble: {
    flexShrink: 1,
    maxWidth: "84%",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    backgroundColor: Colors.surface,
    ...Elevation.card,
  },
  typingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  typingText: {
    ...Type.subhead,
    color: Colors.ink2,
    flexShrink: 1,
  },
});
