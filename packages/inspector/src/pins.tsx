import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { Box } from "./use-targets";

const place = (box: Box): CSSProperties => ({
  ...box,
  ["--top" as string]: `${box.top}px`,
  ["--left" as string]: `${box.left}px`,
  ["--right" as string]: `${document.documentElement.clientWidth - box.left - box.width}px`,
});

interface PinsProps {
  boxes: (Box | null)[];
  active: number | undefined;
}

export const Pins = ({ boxes, active }: PinsProps) =>
  createPortal(
    <div aria-hidden="true" className="inspector-pins">
      {boxes.map(
        (box, index) =>
          box && (
            <div key={index} className="absolute" style={place(box)}>
              {index === active && <span className="inspector-outline" />}
              <span className="inspector-pin" data-active={index === active}>
                {index + 1}
              </span>
            </div>
          ),
      )}
    </div>,
    document.body,
  );
