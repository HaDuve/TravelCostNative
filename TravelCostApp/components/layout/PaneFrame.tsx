import * as React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import PropTypes from "prop-types";

import { PaneWidthContext } from "../../store/pane-width-context";

type PaneFrameProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * One column of a desktop screen. Tells the charts inside how wide it is,
 * because they size themselves from the window otherwise.
 */
export default function PaneFrame({ children, style, testID }: PaneFrameProps) {
  const [width, setWidth] = React.useState<number | null>(null);

  return (
    <View
      testID={testID}
      style={style}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <PaneWidthContext.Provider value={width}>
        {children}
      </PaneWidthContext.Provider>
    </View>
  );
}

PaneFrame.propTypes = {
  children: PropTypes.node.isRequired,
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  testID: PropTypes.string,
};
