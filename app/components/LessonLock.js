import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '../theme/ThemeProvider';

// Bootstrap Icons Lock Fill (MIT), matching the website's themed lock.
export default function LessonLock({ size = 11 }) {
  const { colors } = useAppTheme();
  return <Svg width={size} height={size} viewBox="0 0 16 16" fill={colors.text}
    accessibilityLabel="Signed Lesson Details. Flight locked against editing." role="img">
    <Path d="M8 1a2 2 0 0 1 2 2v4H6V3a2 2 0 0 1 2-2m3 6V3a3 3 0 0 0-6 0v4a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2" />
  </Svg>;
}
