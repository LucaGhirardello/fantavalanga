import makeQr from 'qrcode-generator';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

const CRISP = { shapeRendering: 'crispEdges' } as object;

/** A QR code drawn as squares (dark on white, with the quiet border scanners need). */
export function QrCode({ value, size = 180, label }: { value: string; size?: number; label: string }) {
  const { count, cells } = useMemo(() => {
    const qr = makeQr(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const list: [number, number][] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) list.push([c, r]);
    return { count: n, cells: list };
  }, [value]);
  const quiet = 2;
  const total = count + quiet * 2;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ backgroundColor: '#FFFFFF', padding: 4, borderRadius: 8 }}>
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`} {...CRISP}>
        <Rect x={0} y={0} width={total} height={total} fill="#FFFFFF" />
        {cells.map(([x, y]) => (
          <Rect key={`${x}:${y}`} x={x + quiet} y={y + quiet} width={1} height={1} fill="#0E2240" />
        ))}
      </Svg>
    </View>
  );
}
