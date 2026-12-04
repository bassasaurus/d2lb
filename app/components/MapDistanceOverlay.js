import React from 'react';
import { Platform, View } from 'react-native';
import GlassSurface from './GlassSurface';
import Mileage from './Mileage';
import { useAppTheme } from '../theme/ThemeProvider';

export default function MapDistanceOverlay({ flight, width }) {
  const { colors } = useAppTheme();
  const material = Platform.OS === 'android';
  return <View testID="map-distance-overlay" style={{ position: 'absolute', top: 8, right: 8,
    maxWidth: Math.max(0, width - 16) }}>
    <GlassSurface interactive bordered={false}
      fallbackColor={material ? `${colors.chromeSurface}D9` : undefined}
      style={{ paddingHorizontal: 8, borderRadius: 12, overflow: 'hidden',
        ...(material ? { elevation: 2, shadowColor: colors.shadow } : {}) }}>
      <Mileage flight={flight} overlay />
    </GlassSurface>
  </View>;
}
