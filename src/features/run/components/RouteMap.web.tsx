import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

import type { RouteMapProps } from './RouteMap';

/**
 * Web preview: native maps aren't available in the browser, so the route is drawn
 * as a scaled line on a plain background (used for development previews).
 */
export function RouteMap({ points, current, style, fitRoute }: RouteMapProps) {
  const { colors } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const all = [...points.map((p) => ({ latitude: p.latitude, longitude: p.longitude })), ...(current ? [current] : [])];
  const pad = 24;
  let project = (_lat: number, _lng: number) => ({ x: size.w / 2, y: size.h / 2 });
  if (all.length > 1 && size.w > 0) {
    const lats = all.map((p) => p.latitude);
    const lngs = all.map((p) => p.longitude);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const cos = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const spanX = Math.max((maxLng - minLng) * cos, 1e-6);
    const spanY = Math.max(maxLat - minLat, 1e-6);
    const scale = Math.min((size.w - pad * 2) / spanX, (size.h - pad * 2) / spanY);
    const offX = (size.w - spanX * scale) / 2;
    const offY = (size.h - spanY * scale) / 2;
    project = (lat, lng) => ({ x: offX + (lng - minLng) * cos * scale, y: offY + (maxLat - lat) * scale });
  }

  const segments: string[] = [];
  let seg = -1;
  for (const p of points) {
    const { x, y } = project(p.latitude, p.longitude);
    if (p.segment !== seg) {
      segments.push('');
      seg = p.segment;
    }
    segments[segments.length - 1] += `${x},${y} `;
  }
  const here = current ?? points.at(-1);
  const herePt = here ? project(here.latitude, here.longitude) : null;
  const startPt = points[0] ? project(points[0].latitude, points[0].longitude) : null;

  return (
    <View onLayout={onLayout} style={[{ backgroundColor: colors.surfaceMuted, overflow: 'hidden' }, style]} accessibilityLabel="Route preview">
      {size.w > 0 && (
        <Svg width={size.w} height={size.h}>
          {segments.map((pts, i) => (
            <Polyline key={i} points={pts} fill="none" stroke={colors.primary} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {startPt && fitRoute && <Circle cx={startPt.x} cy={startPt.y} r={7} fill={colors.success} stroke="#fff" strokeWidth={2} />}
          {herePt && <Circle cx={herePt.x} cy={herePt.y} r={8} fill={fitRoute ? colors.danger : colors.primary} stroke="#fff" strokeWidth={3} />}
        </Svg>
      )}
      <AppText variant="caption" color="textSubtle" style={{ position: 'absolute', left: 8, bottom: 6, fontSize: 10 }}>
        Map preview (web)
      </AppText>
    </View>
  );
}
