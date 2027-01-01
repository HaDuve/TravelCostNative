import * as React from "react";
import { Platform, StyleSheet } from "react-native";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import TripHistoryItem from "./TripHistoryItem";
import TripSwipeLeaveAction from "./TripSwipeLeaveAction";

export type TripListRowProps = {
  tripid: string;
  trips: string[];
  index: number;
  canLeave: boolean;
  onLeavePress: (tripid: string) => void;
  onSwipeableOpen: (index: number) => void;
  setRowRef: (index: number, ref: Swipeable | null) => void;
  onSwitch?: (tripid: string) => void;
  switchingTripId?: string | null;
  /**
   * Takes the whole height it is given: in a row of two, the shorter card
   * ends where the longer one does.
   */
  fill?: boolean;
};

function TripListRow({
  tripid,
  trips,
  index,
  canLeave,
  onLeavePress,
  onSwipeableOpen,
  setRowRef,
  onSwitch,
  switchingTripId,
  fill = false,
}: TripListRowProps) {
  const card = (
    <TripHistoryItem
      tripid={tripid}
      trips={trips}
      onSwitch={onSwitch}
      switchingTripId={switchingTripId}
      fill={fill}
    />
  );
  const fillStyle = fill ? styles.fill : undefined;

  if (!canLeave) {
    return card;
  }

  const leaveAction = () => (
    <TripSwipeLeaveAction onPress={() => void onLeavePress(tripid)} />
  );

  if (Platform.OS === "android") {
    return (
      <GestureHandlerRootView style={fillStyle}>
        <Swipeable
          containerStyle={fillStyle}
          childrenContainerStyle={fillStyle}
          renderLeftActions={leaveAction}
          onSwipeableOpen={() => onSwipeableOpen(index)}
          ref={(ref) => {
            setRowRef(index, ref);
          }}
          overshootFriction={8}
        >
          {card}
        </Swipeable>
      </GestureHandlerRootView>
    );
  }

  return (
    <Swipeable
      containerStyle={fillStyle}
      childrenContainerStyle={fillStyle}
      renderRightActions={leaveAction}
      onSwipeableOpen={() => onSwipeableOpen(index)}
      ref={(ref) => {
        setRowRef(index, ref);
      }}
      overshootFriction={8}
    >
      {card}
    </Swipeable>
  );
}

export default TripListRow;

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
