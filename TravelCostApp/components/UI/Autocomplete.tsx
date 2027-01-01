import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Pressable,
} from "react-native";
import React, { useEffect, useMemo, useState, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import PropTypes from "prop-types";

import {
  Colors,
  CONTROL_HEIGHT,
  Elevation,
  Pressed,
  Radius,
  scaled,
  Type,
} from "../../constants/theme";

const suggestionMenuStackStyle = {
  zIndex: 1000,
  elevation: 8,
};

/** Grace period after blur so the first tap can reach a suggestion while the keyboard closes */
export const AUTOCOMPLETE_BLUR_DISMISS_MS = 200;

/** How many suggestions are offered at once. */
const MAX_LISTED = 3;
const MAX_CHIPS = 8;

/**
 * A text field that offers what was typed before. The suggestions open
 * below the field and push the content after it down. "field" stands alone
 * with its label above it; "row" is a line of a card, with the label as its
 * placeholder. A search field offers its suggestions as one line of chips,
 * so that what it finds keeps its room. With showOnEmpty the chips are there
 * before the field is tapped, and they stay when one of them is picked, with
 * that one marked: nothing below the field moves when the keyboard opens or a
 * chip is tapped. Tapping the marked chip takes the search back.
 */
const Autocomplete = ({
  value: origValue,
  label,
  data,
  containerStyle = undefined,
  showOnEmpty = false,
  onChange: origOnChange,
  placeholder = undefined,
  variant = "field" as "field" | "row",
  hideLabel = false,
  suggestionsAs = "list" as "list" | "chips",
  suggestionsClipped = false,
  leadingIcon = undefined as
    | React.ComponentProps<typeof Ionicons>["name"]
    | undefined,
  onClear = undefined,
  clearLabel = undefined,
  style = {},
  menuStyle = {},
}) => {
  const isRow = variant === "row";
  const [value, setValue] = useState(origValue);
  const [menuVisible, setMenuVisible] = useState(false);
  const [filteredData, setFilteredData] = useState([]);
  const [isFocused, setIsFocused] = useState(false);
  // The chip that was tapped and the chips it stood among.
  const [picked, setPicked] = useState<{
    value: string;
    from: string[];
  } | null>(null);
  const isSelectingRef = useRef(false);
  const blurDismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const clearBlurDismiss = () => {
    if (blurDismissTimeoutRef.current) {
      clearTimeout(blurDismissTimeoutRef.current);
      blurDismissTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    setValue(origValue);
  }, [origValue]);

  useEffect(() => {
    if (origValue == "") setMenuVisible(false);
  }, [origValue]);

  useEffect(() => clearBlurDismiss, []);

  /**
   * Filters the data array based on the provided text and removes duplicate results.
   * @param {string} text - The text to filter the data array with.
   * @returns {Array} - The filtered data array.
   */
  function filterData(text: string) {
    const filteredData = data.filter(
      (val) => val?.toLowerCase()?.indexOf(text?.toLowerCase()) > -1,
    );
    // remove copies
    return [...new Set(filteredData)];
  }

  const selectSuggestion = (autotext: string) => {
    if (keepsChips && value === autotext) {
      // The marked chip is tapped again: the search is taken back.
      clearBlurDismiss();
      setPicked(null);
      setValue("");
      setMenuVisible(false);
      if (onClear) onClear();
      else origOnChange("");
      return;
    }
    if (value === autotext && !menuVisible) {
      return;
    }
    clearBlurDismiss();
    isSelectingRef.current = true;
    if (keepsChips) setPicked({ value: autotext, from: suggestions });
    origOnChange(autotext);
    setValue(autotext);
    setMenuVisible(false);
    isSelectingRef.current = false;
  };

  const handleSuggestionTouchStart = (autotext: string) => {
    // Apply on touch start so selection wins over keyboard-dismiss blur.
    selectSuggestion(autotext);
  };

  const scheduleBlurDismiss = () => {
    clearBlurDismiss();
    blurDismissTimeoutRef.current = setTimeout(() => {
      if (!isSelectingRef.current) {
        setMenuVisible(false);
      }
      blurDismissTimeoutRef.current = null;
    }, AUTOCOMPLETE_BLUR_DISMISS_MS);
  };

  const showsClear = !!onClear && !!value;

  const asChips = suggestionsAs === "chips";
  // A search field keeps its chips on the screen, focused or not: what is
  // below them stays where it is.
  const keepsChips = asChips && showOnEmpty;
  // An empty search field says what can be searched for, tapped or not.
  const isResting = keepsChips && !value;
  // Until the text is edited, a picked chip stays among the chips it was
  // picked from.
  const pickedFrom =
    keepsChips && picked && picked.value === value ? picked.from : null;
  const fittingValue = useMemo(
    () => (keepsChips && value && !pickedFrom ? filterData(value) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [keepsChips, value, pickedFrom, data],
  );
  const offered = isResting
    ? [...new Set(data)]
    : pickedFrom
      ? pickedFrom
      : keepsChips
        ? fittingValue
        : menuVisible && filteredData
          ? filteredData
          : [];
  const suggestions: string[] = offered.slice(
    0,
    asChips ? MAX_CHIPS : MAX_LISTED,
  );
  // What is searched for is typed as it is found: no capital, no correction.
  const searchTraits = asChips
    ? ({
        autoCapitalize: "none",
        autoCorrect: false,
        spellCheck: false,
        returnKeyType: "search",
      } as const)
    : null;

  return (
    <View
      testID="autocomplete-container"
      style={[
        containerStyle,
        { overflow: "visible", zIndex: menuVisible ? 10 : 1 },
      ]}
    >
      {label && !isRow && !hideLabel ? (
        <Text testID="autocomplete-label" style={styles.fieldLabel}>
          {label}
        </Text>
      ) : null}
      <View>
        <TextInput
          testID="autocomplete-field"
          accessibilityLabel={label}
          selectTextOnFocus
          onFocus={() => {
            clearBlurDismiss();
            setIsFocused(true);
            if (value?.length === 0) {
              setMenuVisible(true);
              if (showOnEmpty) setFilteredData([...new Set(data)]);
            }
          }}
          onBlur={() => {
            setIsFocused(false);
            if (isSelectingRef.current) {
              return;
            }
            scheduleBlurDismiss();
          }}
          placeholder={isRow ? placeholder || label : placeholder}
          placeholderTextColor={Colors.ink3}
          style={[
            styles.field,
            isRow ? styles.fieldRow : isFocused && styles.fieldFocused,
            !!leadingIcon && styles.fieldWithIcon,
            showsClear && styles.fieldWithClear,
            style,
          ]}
          inputMode="text"
          cursorColor={Colors.brand2}
          selectionColor={Colors.brand2}
          {...searchTraits}
          onChangeText={(text) => {
            origOnChange(text);
            if (text && text?.length > 0) {
              setFilteredData(filterData(text));
            } else if (text && text?.length === 0) {
              setFilteredData([]);
            }
            setMenuVisible(true);
            setValue(text);
          }}
          value={value}
        />
        {leadingIcon ? (
          <View pointerEvents="none" style={styles.leadingIcon}>
            <Ionicons
              name={leadingIcon}
              size={scaled(18)}
              color={Colors.ink3}
            />
          </View>
        ) : null}
        {showsClear ? (
          <Pressable
            testID="autocomplete-clear"
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            hitSlop={8}
            onPress={() => {
              clearBlurDismiss();
              setValue("");
              setMenuVisible(false);
              onClear();
            }}
            style={({ pressed }) => [styles.clear, pressed && Pressed.dim]}
          >
            <Ionicons
              name="close-circle"
              size={scaled(20)}
              color={Colors.ink4}
            />
          </Pressable>
        ) : null}
      </View>
      {suggestions.length > 0 && asChips && (
        <ScrollView
          testID="autocomplete-suggestions"
          horizontal
          keyboardShouldPersistTaps="always"
          showsHorizontalScrollIndicator={false}
          style={[styles.chips, suggestionsClipped && styles.chipsClipped]}
          contentContainerStyle={styles.chipsContent}
        >
          {suggestions.map((autotext, i) => {
            const isPicked = keepsChips && autotext === value;
            return (
              <Pressable
                key={i}
                testID={`autocomplete-suggestion-${i}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isPicked }}
                style={({ pressed }) => [
                  styles.chip,
                  isPicked && styles.chipPicked,
                  pressed && Pressed.dim,
                ]}
                onPress={() => selectSuggestion(autotext)}
              >
                <Text
                  testID={`autocomplete-suggestion-${i}-text`}
                  style={[styles.chipText, isPicked && styles.chipTextPicked]}
                  numberOfLines={1}
                >
                  {autotext}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {suggestions.length > 0 && !asChips && (
        <View
          testID="autocomplete-suggestions"
          style={[
            styles.suggestionsList,
            isRow && styles.suggestionsListRow,
            menuStyle,
            suggestionMenuStackStyle,
          ]}
        >
          {suggestions.map((autotext, i) => (
            <Pressable
              key={i}
              testID={`autocomplete-suggestion-${i}`}
              style={({ pressed }) => [
                styles.suggestionItem,
                (i > 0 || isRow) && styles.suggestionItemSeparated,
                isRow && styles.suggestionItemRow,
                pressed && styles.suggestionItemPressed,
              ]}
              onTouchStart={() => handleSuggestionTouchStart(autotext)}
              onPress={() => selectSuggestion(autotext)}
            >
              <Text
                testID={`autocomplete-suggestion-${i}-text`}
                pointerEvents="none"
                style={styles.suggestionText}
                numberOfLines={1}
              >
                {autotext}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  fieldLabel: {
    ...Type.footnoteStrong,
    color: Colors.ink2,
    marginBottom: 6,
    marginLeft: 4,
  },
  field: {
    minHeight: CONTROL_HEIGHT,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.lineStrong,
    backgroundColor: Colors.surface,
    color: Colors.ink,
    fontSize: scaled(17),
  },
  fieldFocused: {
    borderColor: Colors.brand2,
  },
  fieldWithIcon: {
    paddingLeft: 14 + scaled(18) + 10,
  },
  fieldWithClear: {
    paddingRight: 14 + scaled(20) + 8,
  },
  leadingIcon: {
    position: "absolute",
    left: 14,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  clear: {
    position: "absolute",
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  fieldRow: {
    paddingHorizontal: 0,
    borderWidth: 0,
    borderRadius: 0,
    backgroundColor: "transparent",
  },
  suggestionsList: {
    width: "100%",
    marginTop: 6,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    ...Elevation.raised,
  },
  // In a card the suggestions are more lines of it.
  suggestionsListRow: {
    marginTop: 0,
    borderRadius: 0,
    backgroundColor: "transparent",
    shadowOpacity: 0,
    elevation: 0,
  },
  suggestionItem: {
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  // lines up with what is typed above it
  suggestionItemRow: {
    paddingHorizontal: 0,
  },
  suggestionItemSeparated: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.line,
  },
  suggestionItemPressed: {
    backgroundColor: Colors.sunken,
  },
  suggestionText: {
    ...Type.callout,
  },
  chips: {
    flexGrow: 0,
    marginTop: 10,
    // the chips run to the edges of the field, and past them when scrolled
    overflow: "visible",
  },
  // Something stands beside the field: the chips end where the field ends.
  chipsClipped: {
    overflow: "hidden",
  },
  chipsContent: {
    gap: 8,
  },
  chip: {
    minHeight: 36,
    maxWidth: 240,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  chipText: {
    ...Type.subhead,
  },
  // The chip that is searched for, filled as the chosen pill of a switch
  // is. The weight stays: a chip that got wider would push its neighbours.
  chipPicked: {
    backgroundColor: Colors.brand,
    borderColor: Colors.brand,
  },
  chipTextPicked: {
    color: Colors.onBrand,
  },
});

export default Autocomplete;

Autocomplete.propTypes = {
  value: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  data: PropTypes.array.isRequired,
  containerStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  onChange: PropTypes.func.isRequired,
  showOnEmpty: PropTypes.bool,
  placeholder: PropTypes.string,
  variant: PropTypes.oneOf(["field", "row"]),
  /** The label is only read by VoiceOver: the field says what it is itself. */
  hideLabel: PropTypes.bool,
  /** "chips" puts the suggestions in one line that scrolls sideways. */
  suggestionsAs: PropTypes.oneOf(["list", "chips"]),
  /**
   * Chips run past the edges of the field to the edges of the screen. Set
   * when something stands beside the field: they would run over it.
   */
  suggestionsClipped: PropTypes.bool,
  /** An icon inside the field, before the text: a search field. */
  leadingIcon: PropTypes.string,
  /** Shows an X inside the field while it has text. */
  onClear: PropTypes.func,
  clearLabel: PropTypes.string,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  menuStyle: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
};
