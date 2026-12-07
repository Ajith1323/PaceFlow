import { useEffect, useMemo, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Circle, Polyline, PROVIDER_GOOGLE, UrlTile, type LatLng } from 'react-native-maps';

import { AppText } from '@/components/ui';
import { segmentsOf } from '@/engines/gps/route';
import type { TrackPoint } from '@/engines/gps/track';
import { useTheme } from '@/theme/ThemeProvider';

import { OSM_ATTRIBUTION, OSM_TILE_URL, useMapSource } from './mapProvider';

export type RouteMapProps = {
  points: readonly TrackPoint[];
  /** Latest position (may be newer than the last accepted point). */
  current?: LatLng | null;
  /** Keep the camera centred on the current position (live tracking). */
  follow?: boolean;
  /** Fit the whole route in view (summary). */
  fitRoute?: boolean;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
};

export function RouteMap({ points, current, follow, fitRoute, style, interactive = true }: RouteMapProps) {
  const { colors, scheme } = useTheme();
  const source = useMapSource();
  const ref = useRef<MapView>(null);
  const lines = useMemo(() => segmentsOf(points), [points]);
  const first = points[0];
  const last = points.at(-1);
  const center = current ?? (last ? { latitude: last.latitude, longitude: last.longitude } : null);

  // Follow the runner, at most once per new position.
  useEffect(() => {
    if (!follow || !center) return;
    ref.current?.animateCamera({ center, zoom: 17 }, { duration: 500 });
  }, [follow, center?.latitude, center?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const fit = () => {
    if (!fitRoute || points.length < 2) return;
    ref.current?.fitToCoordinates(
      points.map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
      { edgePadding: { top: 48, right: 48, bottom: 48, left: 48 }, animated: false },
    );
  };

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors.surfaceMuted }, style]}>
      <MapView
        ref={ref}
        style={{ flex: 1 }}
        provider={source === 'google' ? PROVIDER_GOOGLE : undefined}
        mapType={source === 'osm' ? 'none' : 'standard'}
        userInterfaceStyle={scheme}
        initialCamera={center ? { center, zoom: 16, heading: 0, pitch: 0 } : undefined}
        showsUserLocation={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        rotateEnabled={false}
        pitchEnabled={false}
        onMapReady={fit}
        accessibilityLabel={points.length > 1 ? 'Map of your route' : 'Map of your location'}
      >
        {source === 'osm' && <UrlTile urlTemplate={OSM_TILE_URL} maximumZ={19} shouldReplaceMapContent />}
        {lines.map((line, i) => (
          <Polyline key={i} coordinates={line} strokeColor={colors.primary} strokeWidth={5} lineCap="round" lineJoin="round" />
        ))}
        {first && fitRoute && (
          <Circle center={first} radius={6} fillColor={colors.success} strokeColor="#FFFFFF" strokeWidth={2} />
        )}
        {center && (
          <Circle center={center} radius={7} fillColor={fitRoute ? colors.danger : colors.primary} strokeColor="#FFFFFF" strokeWidth={3} />
        )}
      </MapView>
      {source === 'osm' && (
        <View style={{ position: 'absolute', right: 6, bottom: 4, backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 4, borderRadius: 3 }}>
          <AppText variant="caption" style={{ fontSize: 10, color: '#333' }}>
            {OSM_ATTRIBUTION}
          </AppText>
        </View>
      )}
    </View>
  );
}
