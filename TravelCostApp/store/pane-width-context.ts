import { createContext } from "react";

/** Width of the desktop column around a component, null outside of one. */
export const PaneWidthContext = createContext<number | null>(null);
