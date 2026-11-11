import { memo, useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import type { Px } from '@/features/pixel/scenes';

// No anti-aliasing between the squares (not in the typings of react-native-svg).
const CRISP = { shapeRendering: 'crispEdges' } as object;

interface Props {
  width: number;
  height: number;
  /** Whole-number zoom. */
  scale: number;
  draw: (px: Px) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Draws a pixel-art scene as crisp SVG squares (works on the web and on the phone).
 * `draw` should be stable (or memoised) so the scene is not rebuilt for nothing.
 */
export const PixelCanvas = memo(function PixelCanvas({ width, height, scale, draw, style }: Props) {
  const rects = useMemo(() => {
    const list: { c: string; x: number; y: number; w: number; h: number }[] = [];
    draw((c, x, y, w = 1, h = 1) => {
      if (w > 0 && h > 0) list.push({ c, x, y, w, h });
    });
    return list;
  }, [draw]);
  const s = Math.max(1, Math.round(scale));
  return (
    <Svg width={width * s} height={height * s} viewBox={`0 0 ${width} ${height}`} style={style} {...CRISP}>
      {rects.map((r, i) => (
        <Rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.c} />
      ))}
    </Svg>
  );
});
