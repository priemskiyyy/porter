import type { Accessor } from "solid-js";

import type { PanelPosition } from "src/types/internal/PanelPosition";
import { assertUnreachable } from "src/utils/assertUnreachable";
import {
  EDGE_MARGIN,
  KEYBOARD_STEP,
  MIN_PANEL_SIZE,
} from "src/utils/constants/panel";

// A touch or a pen can cancel a drag, and the pointer capture can be lost, without a pointerup.
const DRAG_END_EVENTS = Object.freeze([
  "pointerup",
  "pointercancel",
  "lostpointercapture",
]);

export const useResize = ({
  position,
  size,
  onSizeChange,
}: {
  position: Accessor<PanelPosition>;
  size: Accessor<number>;
  onSizeChange: (size: number) => void;
}) => {
  const availableSpace = () => {
    const current = position();

    if (current === "bottom") {
      return window.innerHeight;
    }

    if (current === "right") {
      return window.innerWidth;
    }

    return assertUnreachable(current);
  };

  const maximumSize = () => availableSpace() - EDGE_MARGIN;

  const clamp = (value: number) =>
    Math.min(Math.max(value, MIN_PANEL_SIZE), maximumSize());

  // Dragging the handle away from its edge grows the panel on either axis.
  const dragDistance = (start: PointerEvent, move: PointerEvent) => {
    const current = position();

    if (current === "bottom") {
      return start.clientY - move.clientY;
    }

    if (current === "right") {
      return start.clientX - move.clientX;
    }

    return assertUnreachable(current);
  };

  // The arrow that points away from the edge grows the panel.
  const arrowKeys = () => {
    const current = position();

    if (current === "bottom") {
      return { grow: "ArrowUp", shrink: "ArrowDown" };
    }

    if (current === "right") {
      return { grow: "ArrowLeft", shrink: "ArrowRight" };
    }

    return assertUnreachable(current);
  };

  const handlePointerDown = (
    event: PointerEvent & { currentTarget: HTMLElement },
  ) => {
    const handle = event.currentTarget;
    const startSize = size();

    const handlePointerMove = (move: PointerEvent) => {
      onSizeChange(clamp(startSize + dragDistance(event, move)));
    };

    const drag = new AbortController();
    const handleDragEnd = () => drag.abort();

    handle.setPointerCapture(event.pointerId);
    handle.addEventListener("pointermove", handlePointerMove, {
      signal: drag.signal,
    });

    for (const type of DRAG_END_EVENTS) {
      handle.addEventListener(type, handleDragEnd, { signal: drag.signal });
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const { grow, shrink } = arrowKeys();

    if (event.key === grow) {
      event.preventDefault();
      onSizeChange(clamp(size() + KEYBOARD_STEP));

      return;
    }

    if (event.key === shrink) {
      event.preventDefault();
      onSizeChange(clamp(size() - KEYBOARD_STEP));
    }
  };

  return { handlePointerDown, handleKeyDown, maximumSize };
};
