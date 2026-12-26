import { useResize } from "src/hooks/useResize";
import type { PanelPosition } from "src/types/internal/PanelPosition";
import { assertUnreachable } from "src/utils/assertUnreachable";
import { MIN_PANEL_SIZE } from "src/utils/constants/panel";

// The handle lies along the panel's free edge.
const toOrientation = (position: PanelPosition) => {
  if (position === "bottom") {
    return "horizontal";
  }

  if (position === "right") {
    return "vertical";
  }

  return assertUnreachable(position);
};

type ResizeHandleProps = {
  position: PanelPosition;
  size: number;
  onSizeChange: (size: number) => void;
};

export const ResizeHandle = (props: ResizeHandleProps) => {
  const { handlePointerDown, handleKeyDown, maximumSize } = useResize({
    position: () => props.position,
    size: () => props.size,
    onSizeChange: (size) => props.onSizeChange(size),
  });

  return (
    <div
      class="resize"
      data-position={props.position}
      role="separator"
      aria-orientation={toOrientation(props.position)}
      aria-label="Resize devtools"
      aria-valuemin={MIN_PANEL_SIZE}
      aria-valuemax={Math.max(maximumSize(), props.size)}
      aria-valuenow={props.size}
      aria-valuetext={`${props.size} pixels`}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
    />
  );
};
