import { Pressable, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge } from "react-native-paper";
import { useEffect, useState } from "react";
import { getCatSymbolMMKV } from "../../util/category";
import { TOUCH_TARGET } from "../../constants/theme";

export type IconButtonProps = {
  icon: string;
  size?: number;
  color?: string;
  badge?: boolean;
  badgeText?: string;
  badgeStyle?: ViewStyle;
  onPress: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  onLongPress?: () => void;
  buttonStyle?: any;
  onPressStyle?: ViewStyle;
  category?: string;
  /** What the button does, for VoiceOver. */
  accessibilityLabel?: string;
  testID?: string;
};

const IconButton = ({
  icon,
  size,
  color,
  badge,
  badgeText,
  badgeStyle,
  onPress,
  onPressIn,
  onPressOut,
  onLongPress,
  buttonStyle = {},
  onPressStyle = {},
  category,
  accessibilityLabel,
  testID,
}: IconButtonProps) => {
  const [overrideIcon, setCatSymbol] = useState(null);
  useEffect(() => {
    async function setCatSymbolAsync() {
      const newCatSymbol = getCatSymbolMMKV(category);
      setCatSymbol(newCatSymbol);
    }
    if (category) setCatSymbolAsync();
  }, [category]);
  const content = (
    <Ionicons name={overrideIcon ?? icon} size={size} color={color} />
  );
  const badgeJSX = badge ? (
    <View style={{ marginBottom: (-1 * size) / 4 }}>
      <Badge style={badgeStyle} size={size / 4}>
        {badgeText}
      </Badge>
    </View>
  ) : (
    <></>
  );

  // The glyph may be small; a finger still gets 44 points.
  const drawn = (size ?? 0) + 2 * BUTTON_PADDING;
  const slop = Math.max(0, Math.ceil((TOUCH_TARGET - drawn) / 2));

  return (
    <Pressable
      testID={testID}
      hitSlop={slop}
      accessibilityRole={accessibilityLabel ? "button" : undefined}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={({ pressed }) => [
        styles.buttonContainer,
        buttonStyle,
        pressed && styles.pressed,
        pressed && onPressStyle,
      ]}
    >
      {badgeJSX}
      {content}
    </Pressable>
  );
};

export default IconButton;

const BUTTON_PADDING = 8;

const styles = StyleSheet.create({
  buttonContainer: {
    borderRadius: 24,
    padding: BUTTON_PADDING,
  },
  pressed: {
    opacity: 0.55,
  },
});
