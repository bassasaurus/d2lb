import React from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../theme/ThemeProvider';

// Solid Material lock, kept aligned with the flight index.
export default function LessonLock({ size = 11, color }) {
  const { colors } = useAppTheme();
  return <MaterialIcons name="lock" size={size} color={color || colors.text}
    accessibilityLabel="Signed Lesson Details. Flight locked against editing." accessibilityRole="image" />;
}
