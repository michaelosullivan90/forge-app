/** The shape of the route (no map tiles, so it works offline and in Expo Go). */
import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { colors, radius } from '@/theme/tokens';

export function RouteTrace({ path, height = 180 }: { path: [number, number][]; height?: number }) {
  if (path.length < 2) return null;
  // Equirectangular projection around the route's middle latitude (fine for a few km).
  const midLat = (path.reduce((s, p) => s + p[0], 0) / path.length) * (Math.PI / 180);
  const xy = path.map(([lat, lon]) => [lon * Math.cos(midLat), -lat] as const);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const w = 300;
  const pad = 12;
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = (Math.min(w, height) - pad * 2) / span;
  const offX = (w - (maxX - minX) * scale) / 2;
  const offY = (height - (maxY - minY) * scale) / 2;
  const pts = xy.map(([x, y]) => [offX + (x - minX) * scale, offY + (y - minY) * scale]);
  const [sx, sy] = pts[0];
  const [ex, ey] = pts[pts.length - 1];
  return (
    <View style={{ height, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, overflow: 'hidden' }} accessible accessibilityLabel="Route shape">
      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`}>
        <Polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={colors.accent} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={sx} cy={sy} r={5} fill={colors.text} />
        <Circle cx={ex} cy={ey} r={5} fill={colors.accent} stroke={colors.bg} strokeWidth={2} />
      </Svg>
    </View>
  );
}
