import {
  keepTripSelection,
  patchActiveTripNameInList,
  updateTripNameInAllTripsCache,
} from "../../util/trip-summary-cache";

jest.mock("../../store/mmkv", () => ({
  getMMKVObject: jest.fn(),
  setMMKVObject: jest.fn(),
  MMKV_KEYS: {
    ALL_TRIPS_AS_OBJECT: "allTripsAsObject",
    ALL_TRIPS_AS_OBJECT_CACHE_ISO_DATE: "allTripsAsObjectCacheIsoDate",
  },
}));

import { getMMKVObject, setMMKVObject, MMKV_KEYS } from "../../store/mmkv";

describe("trip summary cache", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("updates a renamed trip inside today's cache", () => {
    (getMMKVObject as jest.Mock).mockReturnValue([
      { tripid: "t1", tripname: "", selected: true },
      { tripid: "t2", tripname: "Japan", selected: true },
    ]);

    updateTripNameInAllTripsCache("t1", "Home budget");

    expect(setMMKVObject).toHaveBeenCalledWith(MMKV_KEYS.ALL_TRIPS_AS_OBJECT, [
      { tripid: "t1", tripname: "Home budget", selected: true },
      { tripid: "t2", tripname: "Japan", selected: true },
    ]);
  });

  it("patches the Active trip name over a stale cached value", () => {
    const patched = patchActiveTripNameInList(
      [{ tripid: "t1", tripname: "", selected: true }],
      "t1",
      "Home budget"
    );

    expect(patched[0].tripname).toBe("Home budget");
  });

  describe("a list that is read again", () => {
    const read = [
      { tripid: "t1", tripname: "Home budget", selected: true },
      { tripid: "t2", tripname: "Japan", selected: true },
      { tripid: "t3", tripname: "Peru", selected: true },
    ];

    it("keeps the budgets unticked that were unticked on the screen", () => {
      const shown = [
        { tripid: "t1", tripname: "Home", selected: true },
        { tripid: "t2", tripname: "Japan", selected: false },
      ];

      expect(keepTripSelection(read, shown)).toEqual([
        { tripid: "t1", tripname: "Home budget", selected: true },
        { tripid: "t2", tripname: "Japan", selected: false },
        // new on the list: as it was read
        { tripid: "t3", tripname: "Peru", selected: true },
      ]);
    });

    it("is taken as it is the first time", () => {
      expect(keepTripSelection(read, [])).toBe(read);
    });
  });
});
