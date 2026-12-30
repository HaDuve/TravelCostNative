import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import PropTypes from "prop-types";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

import { alertDestructive } from "../components/Errors/Alert";
import BlurPremium from "../components/Premium/BlurPremium";
import ActionRow from "../components/UI/ActionRow";
import ModalScreenHeader from "../components/UI/ModalScreenHeader";
import ToastComponent from "../components/UI/ToastComponent";
import { GlobalStyles } from "../constants/styles";
import { i18n } from "../i18n/i18n";
import { NetworkContext } from "../store/network-context";
import { TripContext } from "../store/trip-context";
import { UserContext } from "../store/user-context";
import { Category, getCategoryLabel } from "../util/category";
import {
  changeCategoryList,
  createCategoryListStore,
  defaultTripCategoryList,
  insertCategoryAt,
  isCategoryFreeToEdit,
  isDefaultCategoryList,
  isNewCategoryFree,
  ownCategories,
  readCategoryList,
  removeCategoryAt,
  UNDO_DELETE_CATEGORY_WINDOW_MS,
} from "../util/category-list";
import safeLogError from "../util/error";
import { openPaywall } from "../util/paywall";
import { layoutFor } from "../util/layout";
import { VexoEvents } from "../util/vexo-constants";
import { trackEvent } from "../util/vexo-tracking";

interface ManageCategoryScreenProps {
  route: {
    params?: {
      /** Set by the editor: the category to delete, with Undo, on return. */
      deleteCat?: string;
      /** Set by the editor: the category that was just added or changed. */
      savedCat?: string;
    };
  };
  navigation: any;
}

const ROW_MIN_HEIGHT = 56;

const ManageCategoryScreen = ({
  navigation,
  route,
}: ManageCategoryScreenProps) => {
  const layout = layoutFor(useWindowDimensions());
  const insets = useSafeAreaInsets();
  const { tripid } = useContext(TripContext);
  const userCtx = useContext(UserContext);
  const netCtx = useContext(NetworkContext);
  const isOnline = netCtx.isConnected && netCtx.strongConnection;

  const categoryStore = useMemo(() => createCategoryListStore(), []);
  // null until the trip's own list is known. Showing the defaults meanwhile
  // would present someone's categories as gone.
  const [categoryList, setCategoryList] = useState<Category[] | null>(() => {
    const cached = categoryStore.getCached();
    return cached?.length ? cached : null;
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);
  const listRef = useRef<FlatList<Category>>(null);
  // Counts local changes, so a slower read cannot put an old list back.
  const changeCount = useRef(0);

  // Someone with the one free category looks after it here. Deleting it must
  // not lock the screen while Undo is still on it.
  const list = categoryList ?? [];
  const hasFreeCategory = ownCategories(list).some(({ cat }) =>
    isCategoryFreeToEdit(list, cat)
  );
  const [isOpenForFree, setIsOpenForFree] = useState(hasFreeCategory);
  if (hasFreeCategory && !isOpenForFree) setIsOpenForFree(true);
  const isLocked = (category?: Category) =>
    !userCtx.isPremium &&
    !(category
      ? isCategoryFreeToEdit(list, category.cat)
      : isNewCategoryFree(list));

  const loadCategories = useCallback(async () => {
    const startedAt = changeCount.current;
    const list = await readCategoryList(categoryStore, tripid, { isOnline });
    if (startedAt === changeCount.current) {
      setCategoryList(list);
    }
  }, [categoryStore, isOnline, tripid]);

  useFocusEffect(
    useCallback(() => {
      const cached = categoryStore.getCached();
      if (cached?.length) {
        setCategoryList(cached);
      }
      void loadCategories();
    }, [categoryStore, loadCategories])
  );

  async function refresh() {
    setIsRefreshing(true);
    try {
      await loadCategories();
    } finally {
      setIsRefreshing(false);
    }
  }

  /** Shows the change at once and takes it back when it could not be saved. */
  async function saveChange(
    change: (current: Category[]) => Category[]
  ): Promise<boolean> {
    const previousList = categoryList ?? defaultTripCategoryList();
    changeCount.current += 1;
    setCategoryList(change(previousList));

    const result = await changeCategoryList(categoryStore, tripid, change, {
      isOnline,
    });
    if (result.status === "saved" || result.status === "unchanged") {
      setCategoryList(result.list);
      await userCtx.loadCatListFromAsyncInCtx("async");
      return true;
    }

    setCategoryList(previousList);
    if (result.status === "offline") {
      Alert.alert(i18n.t("alertOffline"), i18n.t("alertNeedOnlineCategory"));
      return false;
    }
    safeLogError(result.error);
    Alert.alert(i18n.t("error"), i18n.t("toastErrorSaveCategories"));
    return false;
  }

  async function deleteCategory(cat: string) {
    const index = (categoryList ?? []).findIndex((item) => item.cat === cat);
    if (index < 0) return;
    const removed = categoryList[index];

    const isSaved = await saveChange((current) => {
      const at = current.findIndex((item) => item.cat === cat);
      if (at < 0) return current;
      const { list } = removeCategoryAt(current, at);
      // An empty list loads as the defaults everywhere, so show that now.
      return list.length > 0 ? list : defaultTripCategoryList();
    });
    if (!isSaved) return;

    trackEvent(VexoEvents.CATEGORY_DELETED, {
      categoryName: removed.catString,
      icon: removed.icon,
    });
    Toast.show({
      type: "deletedExpense",
      text1: i18n.t("toastDeletedCategory", { name: getCategoryLabel(removed) }),
      visibilityTime: UNDO_DELETE_CATEGORY_WINDOW_MS,
      autoHide: true,
      position: "bottom",
      bottomOffset: footerHeight + layout.space(1),
      props: {
        onUndo: () => {
          Toast.hide();
          return saveChange((current) =>
            current.some((item) => item.cat === cat)
              ? current
              : insertCategoryAt(current, removed, index)
          );
        },
      },
    });
  }

  const deleteCat = route.params?.deleteCat;
  useEffect(() => {
    if (!deleteCat) return;
    navigation.setParams({ deleteCat: undefined });
    void deleteCategory(deleteCat);
    // Runs once per request from the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteCat]);

  const savedCat = route.params?.savedCat;
  const scrolledToCat = useRef<string | undefined>(undefined);
  function showSavedCategory() {
    if (!savedCat || scrolledToCat.current === savedCat) return;
    if (categoryList?.at(-1)?.cat !== savedCat) return;
    scrolledToCat.current = savedCat;
    listRef.current?.scrollToEnd({ animated: true });
  }

  function restoreDefaults() {
    alertDestructive(
      i18n.t("restoreDefaultCategories"),
      i18n.t("sureResetCategories"),
      i18n.t("restore"),
      () => void saveChange(() => defaultTripCategoryList())
    );
  }

  function openEditor(category?: Category) {
    Toast.hide();
    if (isLocked(category)) {
      openPaywall(navigation, "custom_categories");
      return;
    }
    navigation.navigate("CategoryEditor", { category });
  }

  function renderCategory({ item }: { item: Category }) {
    const label = getCategoryLabel(item);
    return (
      <Pressable
        testID={`manage-category-row-${item.cat}`}
        accessibilityRole="button"
        accessibilityLabel={i18n.t("editCategoryA11y", { name: label })}
        style={({ pressed }) => [
          styles.row,
          { gap: layout.space(3), paddingHorizontal: layout.space(4) },
          item.cat === savedCat && styles.savedRow,
          pressed && styles.pressedRow,
        ]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          openEditor(item);
        }}
      >
        <Ionicons
          name={item.icon as React.ComponentProps<typeof Ionicons>["name"]}
          size={layout.type(24)}
          color={GlobalStyles.colors.textColor}
        />
        <Text
          style={[styles.rowLabel, { fontSize: layout.type(17) }]}
          numberOfLines={2}
        >
          {label}
        </Text>
        <Ionicons
          name={isLocked(item) ? "lock-closed-outline" : "chevron-forward"}
          size={layout.type(18)}
          color={GlobalStyles.colors.gray600}
        />
      </Pressable>
    );
  }

  return (
    <View style={styles.container}>
      <ModalScreenHeader
        testID="manage-category-header"
        title={i18n.t("editCategories")}
        leading="back"
        leadingTestID="manage-category-back"
        onLeadingPress={() => navigation.goBack()}
      />
      {categoryList === null ? (
        <View style={styles.loading} testID="manage-category-loading">
          <ActivityIndicator
            size="large"
            color={GlobalStyles.colors.primary500}
          />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          testID="manage-category-list"
          style={styles.list}
          data={categoryList}
          renderItem={renderCategory}
          keyExtractor={(item, index) => `${item.cat}-${index}`}
          extraData={savedCat}
          ItemSeparatorComponent={Separator}
          refreshing={isRefreshing}
          onRefresh={() => void refresh()}
          onContentSizeChange={showSavedCategory}
          ListFooterComponent={
            isDefaultCategoryList(categoryList) || !userCtx.isPremium ? null : (
              <Pressable
                testID="manage-category-reset"
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.restore,
                  {
                    paddingHorizontal: layout.space(4),
                    marginTop: layout.space(3),
                  },
                  pressed && styles.pressedRow,
                ]}
                onPress={restoreDefaults}
              >
                <Text
                  style={[styles.restoreText, { fontSize: layout.type(15) }]}
                >
                  {i18n.t("restoreDefaultCategories")}
                </Text>
              </Pressable>
            )
          }
        />
      )}
      <View
        testID="manage-category-footer"
        onLayout={({ nativeEvent }) => {
          // 0 while another sheet covers this one.
          if (nativeEvent.layout.height > 0) {
            setFooterHeight(nativeEvent.layout.height);
          }
        }}
        style={[
          styles.footer,
          {
            paddingHorizontal: layout.space(2),
            paddingTop: layout.space(1),
            paddingBottom: Math.max(insets.bottom, layout.space(2)),
          },
        ]}
      >
        <ActionRow
          testID="manage-category-new"
          tier="primary"
          label={i18n.t("catNewString")}
          icon="add-outline"
          showChevron={false}
          style={styles.footerAction}
          onPress={() => openEditor()}
        />
      </View>
      {isOpenForFree ? null : (
        <BlurPremium canBack featureHintKey="paywallHintCustomCategories" />
      )}
      {/* This screen is an iOS sheet, which covers the root Toast and its Undo. */}
      <ToastComponent />
    </View>
  );
};

const Separator = () => <View style={styles.separator} />;

export default ManageCategoryScreen;

ManageCategoryScreen.propTypes = {
  route: PropTypes.object.isRequired,
  navigation: PropTypes.object.isRequired,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: ROW_MIN_HEIGHT,
    paddingVertical: 8,
  },
  savedRow: {
    backgroundColor: GlobalStyles.colors.primary50,
  },
  pressedRow: {
    opacity: 0.6,
  },
  rowLabel: {
    flex: 1,
    color: GlobalStyles.colors.textColor,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
    backgroundColor: GlobalStyles.colors.gray600,
  },
  restore: {
    minHeight: 48,
    justifyContent: "center",
  },
  restoreText: {
    color: GlobalStyles.colors.gray700,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: GlobalStyles.colors.gray500,
    backgroundColor: GlobalStyles.colors.backgroundColor,
  },
  footerAction: {
    marginBottom: 0,
  },
});
