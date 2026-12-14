import React from 'react';
import { StyleSheet, View } from 'react-native';
import PlatformActionButton from './PlatformActionButton';
import LessonLock from './LessonLock';
import AppText from './AppText';
import { CONTROL_SPACING } from '../theme/layout.mjs';
import { useAppTheme } from '../theme/ThemeProvider';

export default function RecordActions({ onDelete, onUpdate, recordName = 'record', locked = false, pending = false, compact = false, divided = false }) {
  const { colors } = useAppTheme();
  const buttonStyle = compact ? styles.compactButton : undefined;
  return <View style={styles.row}>
    {onDelete && <View style={styles.action}>
      <PlatformActionButton title="Delete" style={buttonStyle} variant="text" destructive accessibilityLabel={`Delete ${recordName}`}
        onPress={onDelete} />
    </View>}
    {divided && onDelete && <View accessible={false} style={{width: 1, height: 20, backgroundColor: colors.border}} />}
    <View style={styles.action}>
      {locked ? <View style={{ alignItems: 'center' }}><LessonLock size={18} /></View> : pending ? <View style={[styles.pending, buttonStyle]}><AppText size={17} weight="600" maxFontSizeMultiplier={2} color={colors.muted} style={{textAlign:'center'}}
        accessibilityLabel="Pending Signoff">Pending Signoff</AppText></View> : <PlatformActionButton title="Update" style={buttonStyle} variant="text" accessibilityLabel={`Update ${recordName}`}
        onPress={onUpdate} />}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 0 },
  pending: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, marginVertical: CONTROL_SPACING, alignItems: 'center', justifyContent: 'center' },
  compactButton: { marginVertical: 0, minHeight: 44, paddingVertical: 6, paddingHorizontal: 8 },
  action: { flex: 1, minHeight: 44, justifyContent: 'center' },
});
