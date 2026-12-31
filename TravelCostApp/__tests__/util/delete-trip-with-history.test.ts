/**
 * Deleting a Trip takes its Expenses and Split history with it, in one write. Databases
 * whose rules do not allow that yet still delete the Trip.
 */
jest.mock("axios", () => ({
  __esModule: true,
  default: {
    patch: jest.fn(),
    delete: jest.fn(),
    defaults: {},
    interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  },
}));
jest.mock("../../util/firebase-auth", () => ({
  getValidIdToken: jest.fn(async () => "tok"),
}));
jest.mock("../../util/error", () => ({ __esModule: true, default: jest.fn() }));

import axios from "axios";
import safeLogError from "../../util/error";
import { deleteTrip } from "../../util/http";

const patch = axios.patch as jest.Mock;
const del = axios.delete as jest.Mock;
const refused = () =>
  Object.assign(new Error("Request failed with status code 401"), {
    response: { status: 401, data: { error: "Permission denied" } },
  });

beforeEach(() => {
  jest.clearAllMocks();
  patch.mockResolvedValue({ status: 200 });
  del.mockResolvedValue({ status: 200 });
});

describe("deleteTrip", () => {
  it("removes the Trip, its Expenses and its Split history in one write", async () => {
    expect(await deleteTrip("trip-1")).toEqual({ status: 200 });

    expect(patch).toHaveBeenCalledTimes(1);
    const [url, body] = patch.mock.calls[0];
    expect(new URL(url).pathname).toBe("/.json");
    expect(body).toEqual({
      "trips/trip-1": null,
      "splitHistory/trip-1": null,
      "expenses/trip-1": null,
    });
    expect(del).not.toHaveBeenCalled();
  });

  it("still deletes the history when only the rules for the Expenses' own node are missing", async () => {
    patch.mockRejectedValueOnce(refused());

    expect(await deleteTrip("trip-1")).toEqual({ status: 200 });

    expect(patch).toHaveBeenLastCalledWith(expect.anything(), {
      "trips/trip-1": null,
      "splitHistory/trip-1": null,
    });
    expect(del).not.toHaveBeenCalled();
  });

  it("still deletes the Trip when the rules do not allow deleting its history yet", async () => {
    patch.mockRejectedValue(refused());

    expect(await deleteTrip("trip-1")).toEqual({ status: 200 });

    expect(del).toHaveBeenCalledTimes(1);
    expect(new URL(del.mock.calls[0][0]).pathname).toBe("/trips/trip-1.json");
  });

  it("does not report a deleted Trip when the connection fails", async () => {
    patch.mockRejectedValue(new Error("Network Error"));

    expect(await deleteTrip("trip-1")).toBeUndefined();

    expect(del).not.toHaveBeenCalled();
    expect(safeLogError).toHaveBeenCalled();
  });

  it("does not report a deleted Trip when both writes are refused", async () => {
    patch.mockRejectedValue(refused());
    del.mockRejectedValue(refused());

    expect(await deleteTrip("trip-1")).toBeUndefined();
  });

  it.each([[""], [undefined]])("sends nothing without a trip id (%p)", async (tripid) => {
    expect(await deleteTrip(tripid as string)).toBeUndefined();

    expect(patch).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });
});
