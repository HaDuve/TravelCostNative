import { useContext } from "react";

import { useLayoutProfile } from "../../store/layout-context";
import { PaneWidthContext } from "../../store/pane-width-context";
import { useWindowSize } from "../Hooks/useWindowSize";

export function useChartContainerWidth() {
  const layout = useLayoutProfile();
  const { width: windowWidth } = useWindowSize();
  const paneWidth = useContext(PaneWidthContext);

  return paneWidth ?? Math.min(windowWidth, layout.contentMaxWidth);
}
