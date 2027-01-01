import { ActionRowTokens, actionRowCardShell } from "../../styles/action-row-tokens";
import { GlobalStyles } from "../../constants/styles";

describe("action-row-tokens", () => {
  it("locks variant C surface contrast against page background", () => {
    expect(ActionRowTokens.surface).toBe("#FFFFFF");
    expect(ActionRowTokens.surface).not.toBe(GlobalStyles.colors.backgroundColor);
  });

  it("exports a co-located card shell for shadow regression", () => {
    expect(actionRowCardShell.backgroundColor).toBe(ActionRowTokens.surface);
    expect(actionRowCardShell.borderWidth).toBe(ActionRowTokens.borderWidth);
    expect(actionRowCardShell.borderColor).toBe(ActionRowTokens.borderColor);
  });

  it("dims and shrinks a little while pressed", () => {
    expect(ActionRowTokens.press).toEqual({
      opacity: 0.72,
      transform: [{ scale: 0.985 }],
    });
  });
});
