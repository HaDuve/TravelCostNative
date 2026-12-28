import { statisticsCardTokens } from "../../styles/statistics-card-tokens";
import { layoutFor } from "../../util/layout";

describe("statisticsCardTokens", () => {
  it("leaves phones on their own sizes", () => {
    expect(
      statisticsCardTokens(layoutFor({ width: 390, height: 844 }))
    ).toBeUndefined();
  });

  it("counts the gap below a card in the tablet scroll offset", () => {
    const tokens = statisticsCardTokens(
      layoutFor({ width: 1032, height: 1376 })
    );

    expect(tokens?.periodCardOffset).toBe(
      Number(tokens?.periodCard.height) + Number(tokens?.periodCard.marginBottom)
    );
  });
});
