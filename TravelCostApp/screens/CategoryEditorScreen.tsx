import React, { useContext, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import * as Haptics from "expo-haptics";

import BlurPremium from "../components/Premium/BlurPremium";
import FormFooter from "../components/UI/FormFooter";
import IconChip from "../components/UI/IconChip";
import ModalForm from "../components/UI/ModalForm";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import RoundIconButton from "../components/UI/RoundIconButton";
import SelectCategoryIcon from "../components/UI/selectCategoryIcon";
import { Colors, Radius, scaled } from "../constants/theme";
import { i18n } from "../i18n/i18n";
import { setExpenseCat } from "../store/mmkv";
import { NetworkContext } from "../store/network-context";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";
import { Category, getCategoryLabel } from "../util/category";
import { categoryColor } from "../util/category-color";
import { CATEGORY_ICON_CHOICES } from "../util/category-icons";
import {
  changeCategoryList,
  commitCategoryEdit,
  commitNewCategory,
  createCategoryListStore,
  isCategoryFreeToEdit,
  isNewCategoryFree,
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
const ICON_CARD_PADDING = 8;
/** A new category has no color yet; it gets the next free one when saved. */
const NEW_CATEGORY_COLOR = Colors.brand2;

const CategoryEditorScreen = ({
  navigation,
  route,
}: CategoryEditorScreenProps) => {
  const category = route.params?.category;
  const pickAfterSave = route.params?.pickAfterSave;
  const expenseId = route.params?.expenseId;
  const { width, height } = useWindowDimensions();
  const layout = layoutFor({ width, height });
  const { tripid } = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const netCtx = useContext(NetworkContext);
  const isOnline = netCtx.isConnected && netCtx.strongConnection;
  const categoryStore = useMemo(() => createCategoryListStore(), []);

  const [name, setName] = useState(category ? getCategoryLabel(category) : "");
  const [icon, setIcon] = useState(category?.icon ?? NEW_CATEGORY_ICON);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const nameRef = useRef<TextInput>(null);
  // Decided on opening: saving may use up the free one.
  const [isFree] = useState(() => {
    const list = categoryStore.getCached() ?? [];
    return category
      ? isCategoryFreeToEdit(list, category.cat)
      : isNewCategoryFree(list);
  });

  const icons = useMemo(() => {
    const own = category?.icon;
    return own && !CATEGORY_ICON_CHOICES.includes(own)
      ? [own, ...CATEGORY_ICON_CHOICES]
      : CATEGORY_ICON_CHOICES;
  }, [category?.icon]);
  const gridWidth = width - layout.space(3) * 2 - ICON_CARD_PADDING * 2;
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
    <View style={styles.container}>
      <ModalForm>
        <ModalScreenHeader
          title={i18n.t(category ? "editCategory" : "catNewString")}
          leading={pickAfterSave ? "close" : "back"}
          leadingTestID="category-editor-leave"
          onLeadingPress={() => navigation.goBack()}
          trailing={
            category ? (
              <View style={styles.delete}>
                <RoundIconButton
                  testID="category-editor-delete"
                  icon="trash-outline"
                  tone="danger"
                  size={36}
                  accessibilityLabel={i18n.t("deleteCategory")}
                  onPress={() => {
                    if (isSaving) return;
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    // The list deletes it, so its Undo stays on screen.
                    navigation.popTo("ManageCategory", {
                      deleteCat: category.cat,
                    });
                  }}
                />
              </View>
            ) : undefined
          }
        />
        <View
          style={[
            styles.nameRow,
            {
              gap: layout.space(2),
              marginHorizontal: layout.space(3),
              marginTop: layout.space(1),
            },
          ]}
        >
          <IconChip
            testID="category-editor-preview"
            icon={icon}
            color={
              category ? categoryColor(category.cat) : NEW_CATEGORY_COLOR
            }
            size={44}
          />
          <TextInput
            ref={nameRef}
            testID="category-editor-name"
            style={styles.nameInput}
            accessibilityLabel={i18n.t("newCatNamePlaceholder")}
            placeholder={i18n.t("newCatNamePlaceholder")}
            placeholderTextColor={Colors.ink4}
            selectionColor={Colors.brand2}
            cursorColor={Colors.brand2}
            value={name}
            // The keyboard would cover the paywall card.
            autoFocus={!category && (isFree || userCtx.isPremium)}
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
          contentContainerStyle={{
            paddingHorizontal: layout.space(3),
            paddingTop: layout.space(3),
            paddingBottom: layout.space(4),
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.iconGrid}>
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
          </View>
        </ScrollView>
        <FormFooter
          label={i18n.t(category ? "saveChanges" : "add")}
          onPress={() => void save()}
          isBusy={isSaving}
          error={error}
          actionTestID="category-editor-save"
          errorTestID="category-editor-error"
          busyTestID="category-editor-saving"
        />
      </ModalForm>
      {isFree ? null : (
        <BlurPremium canBack featureHintKey="paywallHintCustomCategories" />
      )}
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
    backgroundColor: Colors.canvas,
  },
  // Name and icon side by side: what the category will look like in a list.
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  nameInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    fontSize: scaled(20),
    fontWeight: "600",
    color: Colors.ink,
  },
  icons: {
    flex: 1,
  },
  iconGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: ICON_CARD_PADDING,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
  },
  iconCell: {
    alignItems: "center",
  },
  delete: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
