import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Text from '../components/AppText';
import { useAppTheme } from '../theme/ThemeProvider';

export default function PreviousLessonSignoffs({ lessons = [], renderLesson }) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  if (!lessons.length) return null;
  return <View style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityLabel="Previous Lesson Sign-offs" onPress={() => setOpen(value => !value)}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, minHeight:44, gap: 8 }}>
      <Text weight="600" style={{flex:1}}>Previous Lesson Sign-offs ({lessons.length})</Text>
      <MaterialCommunityIcons accessible={false} name={open ? 'chevron-up' : 'chevron-down'} size={22} color={colors.text} />
    </Pressable>
    {open && lessons.map(renderLesson)}
  </View>;
}
