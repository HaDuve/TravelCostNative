import { splitScreenTitle, TITLE_SEPARATOR } from "../../util/string";
import { tripHeaderName } from "../../util/trip-display-name";
import { i18n } from "../../i18n/i18n";

describe("a screen title as the two lines of a header", () => {
  it("puts the sum of a period below its name", () => {
    expect(splitScreenTitle(`Yesterday${TITLE_SEPARATOR}€9`)).toEqual({
      title: "Yesterday",
      subtitle: "€9",
    });
  });

  it("keeps the period and the sum of a part together below its name", () => {
    expect(
      splitScreenTitle(
        `Food & Drinks${TITLE_SEPARATOR}This month${TITLE_SEPARATOR}€40`,
      ),
    ).toEqual({ title: "Food & Drinks", subtitle: "This month · €40" });
  });

  it("is one line for a title without a sum", () => {
    expect(splitScreenTitle("Tomorrow")).toEqual({ title: "Tomorrow" });
    expect(splitScreenTitle(undefined)).toEqual({ title: "" });
  });
});

describe("the name of a Trip in the header of a screen", () => {
  it("is the name it was given", () => {
    expect(tripHeaderName({ tripName: "Bali Winter" })).toBe("Bali Winter");
    expect(
      tripHeaderName({ tripName: "Bali Winter", isImplicitDefault: true }),
    ).toBe("Bali Winter");
  });

  it('is "Your budget" for the Trip a new Traveller starts with', () => {
    expect(tripHeaderName({ tripName: "", isImplicitDefault: true })).toBe(
      i18n.t("yourBudget"),
    );
  });

  it("is empty while a Trip is still loading", () => {
    expect(tripHeaderName({ tripName: "" })).toBe("");
    expect(tripHeaderName({ tripName: null, isImplicitDefault: false })).toBe(
      "",
    );
  });
});
