import React from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import PropTypes from "prop-types";

import AppModal from "./AppModal";
import { GlobalStyles } from "../../constants/styles";
import { useLayoutProfile } from "../../store/layout-context";

type InfoModalProps = {
  isVisible: boolean;
  title: string;
  text: string;
  onClose: () => void;
  testID?: string;
  contentTestID?: string;
};

/** What every "i" button opens: a title and a short explanation. */
const InfoModal = ({
  isVisible,
  title,
  text,
  onClose,
  testID,
  contentTestID,
}: InfoModalProps) => {
  const layout = useLayoutProfile();
  return (
    <AppModal
      isVisible={isVisible}
      onClose={onClose}
      title={title}
      testID={testID}
      closeTestID="info-modal-close"
      backdropTestID="info-modal-backdrop"
      contentTestID={contentTestID}
    >
      <ScrollView style={styles.scroll} alwaysBounceVertical={false}>
        <Text
          style={[
            styles.text,
            {
              fontSize: layout.type(16),
              lineHeight: layout.type(23),
              paddingBottom: layout.space(1),
            },
          ]}
        >
          {text}
        </Text>
      </ScrollView>
    </AppModal>
  );
};

export default InfoModal;

InfoModal.propTypes = {
  isVisible: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired,
  text: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  testID: PropTypes.string,
  contentTestID: PropTypes.string,
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  text: { color: GlobalStyles.colors.textColor },
});
