import React, { useContext, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { ActivityIndicator } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import BlurPremium from "../components/Premium/BlurPremium";
import ActionRow from "../components/UI/ActionRow";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import SelectCategoryIcon from "../components/UI/selectCategoryIcon";
import { GlobalStyles } from "../constants/styles";
import { i18n } from "../i18n/i18n";
import { setExpenseCat } from "../store/mmkv";
import { NetworkContext } from "../store/network-context";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";
import { Category, getCategoryLabel } from "../util/category";
import { CATEGORY_ICON_CHOICES } from "../util/category-icons";
import {
  changeCategoryList,
  commitCategoryEdit,
  commitNewCategory,
  createCategoryListStore,
} from "../util/category-list";
import safeLogError from "../util/error";
import { layoutFor } from "../util/layout";
import { VexoEvents } from "../util/vexo-constants";
import { trackEvent } from "../util/vexo-tracking";

interface CategoryEditorScreenProps {
  route: {
    params?: {
      /** The category to edit; leave out to make a new one. */
      category?: Category;
      /** Opened from the category picker: use the new category right away. */
      pickAfterSave?: boolean;
      /** With pickAfterSave: the Expense form the picker was opened from. */
      expenseId?: string;
    };
  };
  navigation: any;
}

/** A plain tag until the User picks something better, so a name is enough. */
const NEW_CATEGORY_ICON = "pricetag-outline";
const ICON_CELL_MIN_WIDTH = 56;

const CategoryEditorScreen = ({
  navigation,
  route,
}: CategoryEditorScreenProps) => {
  const category = route.params?.category;
  const pickAfterSave = route.params?.pickAfterSave;
  const expenseId = route.params?.expenseId;
  const { width, height } = useWindowDimensions();
  const layout = layoutFor({ width, height });
  const insets = useSafeAreaInsets();
  const { tripid } = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const netCtx = useContext(NetworkContext);
  const isOnline = netCtx.isConnected && netCtx.strongConnection;
  const categoryStore = useMemo(() => createCategoryListStore(), []);

  const [name, setName] = useState(category ? getCategoryLabel(category) : "");
  const [icon, setIcon] = useState(category?.icon ?? NEW_CATEGORY_ICON);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [sheetHeight, setSheetHeight] = useState(height);
  const nameRef = useRef<TextInput>(null);

  const icons = useMemo(() => {
    const own = category?.icon;
    return own && !CATEGORY_ICON_CHOICES.includes(own)
      ? [own, ...CATEGORY_ICON_CHOICES]
      : CATEGORY_ICON_CHOICES;
  }, [category?.icon]);
  const gridWidth = width - layout.space(2) * 2;
  const columns = Math.max(1, Math.floor(gridWidth / ICON_CELL_MIN_WIDTH));

  function showError(message: string) {
    setError(message);
    AccessibilityInfo.announceForAccessibility(message);
  }

  function leaveWith(saved: Category) {
    if (!pickAfterSave) {
      navigation.popTo("ManageCategory", { savedCat: saved.cat });
      return;
    }
    if (expenseId) {
      setExpenseCat(expenseId, { expenseId, category: saved.cat });
      // Past the picker, back to the Expense form.
      navigation.pop(2);
      return;
    }
    navigation.replace("ManageExpense", {
      pickedCat: saved.cat,
      iconName: saved.icon,
    });
  }

  async function save() {
    if (isSaving) return;
    if (!name.trim()) {
      showError(i18n.t("categoryAddMissingName"));
      nameRef.current?.focus();
      return;
    }

    setError(null);
    setIsSaving(true);
    let isDuplicate = false;
    let saved = category;
    const result = await changeCategoryList(
      categoryStore,
      tripid,
      (current) => {
        const commit = category
          ? commitCategoryEdit(current, category, { name, icon })
          : commitNewCategory(current, name, icon);
        if (commit.status === "rejected") {
          isDuplicate = true;
          return null;
        }
        // A new category is the last one on the list.
        saved = category ?? commit.list.at(-1);
        return commit.list;
      },
      { isOnline }
    );
    setIsSaving(false);

    if (isDuplicate) {
      showError(i18n.t("categoryNameDuplicate"));
      nameRef.current?.focus();
      return;
    }
    if (result.status === "offline") {
      showError(i18n.t("alertNeedOnlineCategory"));
      return;
    }
    if (result.status === "error") {
      safeLogError(result.error);
      showError(i18n.t("toastErrorSaveCategories"));
      return;
    }

    if (category) {
      trackEvent(VexoEvents.CATEGORY_EDITED, {
        oldName: getCategoryLabel(category),
        newName: name.trim(),
        icon,
      });
    } else {
      trackEvent(VexoEvents.CATEGORY_CREATED, {
        categoryName: saved.catString,
        icon,
      });
    }
    await userCtx.loadCatListFromAsyncInCtx("async");
    leaveWith(saved);
  }

  return (
    <View
      style={styles.container}
      onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior="padding"
        // An iOS sheet starts below the top of the screen, and the keyboard
        // already covers the bottom inset.
        keyboardVerticalOffset={height - sheetHeight - insets.bottom}
      >
        <ModalScreenHeader
          title={i18n.t(category ? "editCategory" : "catNewString")}
          leading={pickAfterSave ? "close" : "back"}
          leadingTestID="category-editor-leave"
          onLeadingPress={() => navigation.goBack()}
          trailing={
            category ? (
              <Pressable
                testID="category-editor-delete"
                accessibilityRole="button"
                accessibilityLabel={i18n.t("deleteCategory")}
                hitSlop={8}
                disabled={isSaving}
                style={({ pressed }) => [
                  styles.delete,
                  pressed && GlobalStyles.pressed,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  // The list deletes it, so its Undo stays on screen.
                  navigation.popTo("ManageCategory", {
                    deleteCat: category.cat,
                  });
                }}
              >
                <Ionicons
                  name="trash-outline"
                  size={layout.type(24)}
                  color={GlobalStyles.colors.error500}
                />
              </Pressable>
            ) : undefined
          }
        />
        <View
          style={[
            styles.nameRow,
            { gap: layout.space(2), paddingHorizontal: layout.space(4) },
          ]}
        >
          <View style={styles.preview} testID="category-editor-preview">
            <Ionicons
              name={icon as React.ComponentProps<typeof Ionicons>["name"]}
              size={layout.type(28)}
              color={GlobalStyles.colors.primary700}
            />
          </View>
          <TextInput
            ref={nameRef}
            testID="category-editor-name"
            style={[styles.nameInput, { fontSize: layout.type(20) }]}
            accessibilityLabel={i18n.t("newCatNamePlaceholder")}
            placeholder={i18n.t("newCatNamePlaceholder")}
            placeholderTextColor={GlobalStyles.colors.gray700}
            value={name}
            // The keyboard would cover the paywall card.
            autoFocus={!category && userCtx.isPremium}
            autoCapitalize="sentences"
            autoComplete="off"
            clearButtonMode="while-editing"
            returnKeyType="done"
            onChangeText={(text) => {
              setName(text);
              setError(null);
            }}
          />
        </View>
        <ScrollView
          testID="category-editor-icons"
          style={styles.icons}
          contentContainerStyle={[
            styles.iconGrid,
            { padding: layout.space(2) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {icons.map((iconName) => (
            <View
              key={iconName}
              style={[styles.iconCell, { width: `${100 / columns}%` }]}
            >
              <SelectCategoryIcon
                iconName={iconName}
                selectedIconName={icon}
                setSelectedIconName={(selected) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIcon(selected);
                }}
              />
            </View>
          ))}
        </ScrollView>
        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: layout.space(2),
              paddingTop: layout.space(1),
              paddingBottom: Math.max(insets.bottom, layout.space(2)),
            },
          ]}
        >
          {error ? (
            <Text
              testID="category-editor-error"
              accessibilityRole="alert"
              style={[
                styles.error,
                { fontSize: layout.type(15), marginBottom: layout.space(1) },
              ]}
            >
              {error}
            </Text>
          ) : null}
          <View>
            <ActionRow
              testID="category-editor-save"
              tier="primary"
              label={i18n.t(category ? "saveChanges" : "add")}
              icon="checkmark-circle-outline"
              showChevron={false}
              disabled={isSaving}
              style={styles.footerAction}
              onPress={() => void save()}
            />
            {isSaving ? (
              <ActivityIndicator
                testID="category-editor-saving"
                size="small"
                color={GlobalStyles.colors.primary700}
                style={styles.saving}
              />
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
      <BlurPremium canBack featureHintKey="paywallHintCustomCategories" />
    </View>
  );
};

export default CategoryEditorScreen;

CategoryEditorScreen.propTypes = {
  route: PropTypes.object.isRequired,
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  preview: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GlobalStyles.colors.primary50,
  },
  nameInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    color: GlobalStyles.colors.textColor,
    borderBottomWidth: 1,
    borderBottomColor: GlobalStyles.colors.primary700,
  },
  icons: {
    flex: 1,
  },
  iconGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  iconCell: {
    alignItems: "center",
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: GlobalStyles.colors.gray500,
  },
  footerAction: {
    marginBottom: 0,
  },
  error: {
    color: GlobalStyles.colors.error500,
    textAlign: "center",
  },
  saving: {
    position: "absolute",
    right: 16,
    top: 0,
    bottom: 0,
  },
  delete: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
