import { restingSearchSuggestions } from "../../util/search-suggestions";

const categoryLabels = new Map([
  ["food", "Food"],
  ["transport", "Transport"],
  ["accomodation", "Accommodation"],
  ["flights", "Flights"],
  ["cat-1", "Diving"],
]);

const expense = (category: string, description: string) => ({
  category,
  description,
});

describe("what an empty search field offers", () => {
  it("leads with the Travellers of a shared Trip", () => {
    expect(
      restingSearchSuggestions({
        travellerNames: ["Alice", "Bob", "Chen", "Dana"],
        expenses: [],
        categoryLabels,
      }),
    ).toEqual(["Alice", "Bob", "Chen"]);
  });

  it("leaves the own name out when nobody else is in the Trip", () => {
    expect(
      restingSearchSuggestions({
        travellerNames: ["Alice"],
        expenses: [expense("food", "Ramen")],
        categoryLabels,
      }),
    ).toEqual(["Food"]);
  });

  it("offers the categories of the Trip that most Expenses are in, by their name on the screen", () => {
    expect(
      restingSearchSuggestions({
        travellerNames: ["Alice"],
        expenses: [
          expense("transport", "Taxi"),
          expense("cat-1", "Fun dive"),
          expense("cat-1", "Night dive"),
          expense("cat-1", "Wreck dive"),
          expense("food", "Ramen"),
          expense("food", "Sushi"),
          expense("flights", "Home"),
        ],
        categoryLabels,
      }),
    ).toEqual(["Diving", "Food", "Transport"]);
  });

  it("offers a Description only when it comes up more than once", () => {
    expect(
      restingSearchSuggestions({
        travellerNames: ["Alice"],
        expenses: [
          expense("food", "Coffee"),
          expense("food", "Ramen"),
          expense("food", " Coffee "),
          expense("food", "Water"),
          expense("food", "Water"),
          expense("food", "Water"),
          expense("food", "Beer"),
          expense("food", "Beer"),
        ],
        categoryLabels,
      }),
    ).toEqual(["Food", "Water", "Coffee"]);
  });

  it("offers nothing twice, whatever the capitals", () => {
    expect(
      restingSearchSuggestions({
        travellerNames: ["Food", "Bob"],
        expenses: [expense("food", "food"), expense("food", "food")],
        categoryLabels,
      }),
    ).toEqual(["Food", "Bob"]);
  });

  it("skips Expenses without a Description or with a category the Trip no longer has", () => {
    expect(
      restingSearchSuggestions({
        travellerNames: [],
        expenses: [
          { category: "gone", description: "" },
          { category: null, description: null },
          {},
        ],
        categoryLabels,
      }),
    ).toEqual([]);
  });
});
