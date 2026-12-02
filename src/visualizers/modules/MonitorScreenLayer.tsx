import type { ReactNode } from "react";
import { barrelDistortion } from "@remotion/effects/barrel-distortion";
import { HtmlInCanvas } from "remotion";

const screenEffects = [
  barrelDistortion({ amount: 0.1 }),
];

type Props = {
  children: ReactNode;
  htmlInCanvasSupported: boolean;
  height: number;
  left: number;
  top: number;
  width: number;
};

export function MonitorScreenLayer({
  children,
  htmlInCanvasSupported,
  height,
  left,
  top,
  width,
}: Props) {
  return (
    <div
      style={{
        height,
        left,
        pointerEvents: "none",
        position: "absolute",
        top,
        width,
      }}
    >
      {htmlInCanvasSupported ? (
        <HtmlInCanvas
          effects={screenEffects}
          height={height}
          width={width}
          style={{ height: "100%", width: "100%" }}
        >
          {children}
        </HtmlInCanvas>
      ) : (
        children
      )}
    </div>
  );
}
