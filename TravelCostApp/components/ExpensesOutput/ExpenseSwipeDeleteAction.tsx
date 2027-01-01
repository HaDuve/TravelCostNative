import { StyleSheet, View } from "react-native";

import IconButton from "../UI/IconButton";
import { Colors, scaled } from "../../constants/theme";
import { i18n } from "../../i18n/i18n";

type ExpenseSwipeDeleteActionProps = {
  onPress: () => void;
};

/** The red area that a swipe uncovers behind an Expense row. */
function ExpenseSwipeDeleteAction({ onPress }: ExpenseSwipeDeleteActionProps) {
  return (
    <View testID="expense-swipe-delete-action" style={styles.container}>
      <IconButton
        icon="trash"
        accessibilityLabel={i18n.t("delete")}
        color={Colors.onBrand}
        size={scaled(24)}
        onPress={onPress}
        buttonStyle={styles.button}
      />
    </View>
  );
}

export default ExpenseSwipeDeleteAction;

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    width: scaled(76),
    backgroundColor: Colors.negative,
  },
  button: {
    alignSelf: "stretch",
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
