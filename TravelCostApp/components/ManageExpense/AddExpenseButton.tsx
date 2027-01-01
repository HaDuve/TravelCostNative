import React, { Alert, Pressable, StyleSheet, View } from "react-native";
import { Colors, Pressed, scaled } from "../../constants/theme";
import {
  ADD_BUTTON_BOTTOM,
  ADD_BUTTON_SIZE,
} from "../../styles/add-button-tokens";
import { shadowRegressionStyles } from "../../styles/shadow-regression-styles";
import * as Haptics from "expo-haptics";
import Animated, { SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import PropTypes from "prop-types";
import { SettingsContext } from "../../store/settings-context";
import { TripContext } from "../../store/trip-context";
import { AuthContext } from "../../store/auth-context";
import { reloadApp } from "../../util/appState";
import { ExpensesContext } from "../../store/expenses-context";
import {
  ExpenseData,
  findMostDuplicatedDescriptionExpenses,
} from "../../util/expense";
import { expensesForTemplateSelection } from "../../util/template-expense-pool";
import uniqBy from "lodash.uniqby";
import { buildTemplateExpenseData } from "../../util/expense-template";
import { trackEvent } from "../../util/vexo-tracking";
import { VexoEvents } from "../../util/vexo-constants";
import ExpenseTemplatePickerModal from "./ExpenseTemplatePickerModal";
import ActionRow from "../UI/ActionRow";
import SidebarItem from "../layout/SidebarItem";
import { i18n } from "../../i18n/i18n";

const PageLength = 20;

/** "sidebar" spells out both actions; "fab" hides templates behind a long press. */
type AddExpenseButtonProps = {
  navigation: { navigate: (screen: string, params?: object) => void };
  variant?: "fab" | "sidebar";
};

const AddExpenseButton = ({
  navigation,
  variant = "fab",
}: AddExpenseButtonProps) => {
  const { settings } = useContext(SettingsContext);
  const tripCtx = useContext(TripContext);
  const authCtx = useContext(AuthContext);
  const expCtx = useContext(ExpensesContext);

  const templateSourceExpenses = useMemo(
    () => expensesForTemplateSelection(expCtx.expenses),
    [expCtx.expenses]
  );

  const lastExpenses: ExpenseData[] = uniqBy(
    [...templateSourceExpenses].sort((a, b) => {
      return (b.editedTimestamp ?? 0) - (a.editedTimestamp ?? 0);
    }),
    "description"
  );

  const topDuplicates = findMostDuplicatedDescriptionExpenses(
    templateSourceExpenses
  );

  const [lastExpensesNumber, setLastExpensesNumber] = useState(PageLength);
  const [templatePickerVisible, setTemplatePickerVisible] = useState(false);

  const topTemplateExpenses = [
    ...topDuplicates,
    ...lastExpenses.slice(0, lastExpensesNumber).filter((exp) => {
      return !topDuplicates.some((e: ExpenseData) => e.id === exp.id);
    }),
  ];

  const valid = useRef(false);

  useEffect(() => {
    if (templatePickerVisible && (!lastExpenses || lastExpenses.length < 1)) {
      setTemplatePickerVisible(false);
    }
  }, [lastExpenses, templatePickerVisible]);

  useEffect(() => {
    valid.current =
      tripCtx.tripid &&
      authCtx.uid &&
      tripCtx.travellers &&
      tripCtx.travellers?.length > 0;
  }, [tripCtx.tripid, authCtx.uid, tripCtx.travellers?.length]);
  const skipCatScreen = settings.skipCategoryScreen;

  const closeTemplatePicker = useCallback(() => {
    setTemplatePickerVisible(false);
    setLastExpensesNumber(PageLength);
  }, []);

  const handleSelectTemplate = useCallback(
    (item: ExpenseData) => {
      let data: ExpenseData;
      try {
        data = buildTemplateExpenseData(item);
      } catch {
        return;
      }

      closeTemplatePicker();

      trackEvent(VexoEvents.TEMPLATE_EXPENSE_SELECTED, {
        templateDescription: data.description,
        templateCategory: data.category,
        templateCurrency: data.currency,
      });

      navigation.navigate("ManageExpense", {
        pickedCat: data.category,
        tempValues: { ...data },
      });
    },
    [closeTemplatePicker, navigation]
  );

  const pressHandler = useCallback(async () => {
    const retryTimeout = 5000;
    const startTime = Date.now();

    const retryFunction = async () => {
      valid.current =
        tripCtx.tripid &&
        authCtx.uid &&
        tripCtx.travellers &&
        tripCtx.travellers?.length > 0;

      if (!valid.current && Date.now() - startTime < retryTimeout) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await retryFunction();
      } else {
        if (!valid.current) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          Alert.alert(
            "Loading Data",
            "Please try again later, alternatively login again or restart the App",
            [
              {
                text: "Cancel",
                onPress: () => {
                  return;
                },
                style: "cancel",
              },
              {
                text: "Restart",
                onPress: () => {
                  reloadApp();
                },
              },
              {
                text: "Login",
                onPress: () => {
                  authCtx.logout(tripCtx.tripid);
                  reloadApp();
                },
              },
            ]
          );
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

          trackEvent(VexoEvents.ADD_EXPENSE_BUTTON_PRESSED, {
            skipCategoryScreen: skipCatScreen,
          });

          skipCatScreen &&
            navigation.navigate("ManageExpense", {
              pickedCat: "undefined",
            });
          !skipCatScreen && navigation.navigate("CategoryPick");
        }
      }
    };
    retryFunction();
  }, [authCtx, navigation, skipCatScreen, tripCtx.travellers, tripCtx.tripid]);

  const openTemplatePicker = useCallback(() => {
    const templatesCount = lastExpenses?.length ?? 0;
    const hasTemplates = templatesCount > 0;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    trackEvent(VexoEvents.ADD_EXPENSE_BUTTON_LONGPRESS, {
      hasTemplates,
      templatesCount,
    });

    if (!hasTemplates) {
      return;
    }

    setTemplatePickerVisible(true);
  }, [lastExpenses]);

  const handleLoadMoreTemplates = useCallback(() => {
    const maxNumber = lastExpenses.length;
    const newNumber = Math.max(maxNumber, lastExpensesNumber + PageLength);
    setLastExpensesNumber(newNumber);
  }, [lastExpenses.length, lastExpensesNumber]);

  const templatePicker = (
    <ExpenseTemplatePickerModal
      isVisible={templatePickerVisible}
      onClose={closeTemplatePicker}
      templates={topTemplateExpenses}
      topDuplicateCount={topDuplicates.length}
      onSelectTemplate={handleSelectTemplate}
      onLoadMore={handleLoadMoreTemplates}
    />
  );

  if (variant === "sidebar") {
    return (
      <View style={styles.sidebarActions}>
        {templatePicker}
        <ActionRow
          testID="add-expense-sidebar"
          tier="primary"
          label={i18n.t("addExp")}
          icon="add-outline"
          showChevron={false}
          // "Ausgabe hinzufügen" is a little wider than the sidebar
          singleLine
          onPress={pressHandler}
          style={styles.sidebarAction}
        />
        {lastExpenses.length > 0 && (
          <SidebarItem
            testID="add-expense-templates"
            label={i18n.t("templateExpenses")}
            onPress={openTemplatePicker}
            renderIcon={(color) => (
              <Ionicons name="copy-outline" size={20} color={color} />
            )}
          />
        )}
      </View>
    );
  }

  return (
    <>
      {templatePicker}
      <Animated.View
        pointerEvents="box-none"
        style={styles.fabSlot}
        entering={SlideInDown}
        exiting={SlideOutDown}
      >
        <Pressable
          testID="add-expense-fab"
          accessibilityRole="button"
          accessibilityLabel={i18n.t("addExp")}
          accessibilityHint={
            lastExpenses.length > 0 ? i18n.t("templateExpenses") : undefined
          }
          style={({ pressed }) => [
            styles.addButton,
            shadowRegressionStyles.addExpenseFab,
            pressed && Pressed.scale,
          ]}
          onPress={pressHandler}
          onLongPress={openTemplatePicker}
        >
          <Ionicons name="add" size={scaled(32)} color={Colors.onBrand} />
        </Pressable>
      </Animated.View>
    </>
  );
};

export default AddExpenseButton;

AddExpenseButton.propTypes = {
  navigation: PropTypes.object.isRequired,
  variant: PropTypes.oneOf(["fab", "sidebar"]),
};

const styles = StyleSheet.create({
  sidebarActions: {
    gap: 4,
  },
  sidebarAction: {
    marginBottom: 0,
  },
  /** Floats over the end of the list, in the middle above the tab bar. */
  fabSlot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: ADD_BUTTON_BOTTOM,
    alignItems: "center",
  },
  addButton: {
    width: ADD_BUTTON_SIZE,
    height: ADD_BUTTON_SIZE,
    borderRadius: ADD_BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
