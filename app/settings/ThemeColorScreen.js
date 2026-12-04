import React, { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Text from '../components/AppText';
import Card from '../components/Card';
import { useAppTheme } from '../theme/ThemeProvider';
import { ACCENT_OPTIONS, paletteFor } from '../theme/palettes.mjs';
import CustomThemeColor from './CustomThemeColor';

export default function ThemeColorScreen() {
  const { accent, scheme, colors, saving, setAccent } = useAppTheme();
  const scroll = useRef(null);
  const [interacting, setInteracting] = useState(false);
  const [pickerVersion, setPickerVersion] = useState(0);
  const resetPicker = useCallback(() => setPickerVersion(version => version + 1), []);
  const onPickerInteraction = useCallback(active => {
    // Update the native scroller immediately, before a drag can become a page pan.
    scroll.current?.setNativeProps({ scrollEnabled: !active, canCancelContentTouches: !active });
    setInteracting(active);
  }, []);
  return <ScrollView ref={scroll} testID="theme-color-scroll" scrollEnabled={!interacting} canCancelContentTouches={!interacting}
    style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 12 }}
    keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
    <Card>
      <Text accessibilityRole="header" size={18} weight="600" style={{ marginBottom: 12 }}>Theme Color</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ACCENT_OPTIONS.map(option => {
          const selected = accent === option.id;
          const swatch = paletteFor(scheme, option.id);
          return <Pressable key={option.id} testID={`theme-color-${option.id}`} accessibilityRole="radio"
            accessibilityLabel={option.label} accessibilityState={{ checked: selected, disabled: saving }} disabled={saving}
            onPress={() => setAccent(option.id).then(resetPicker).catch(() => Alert.alert('Theme Color Not Saved', 'Please try again. Your previous color is unchanged.'))}
            style={{ flexBasis: '30%', flexGrow: 1, minWidth: 90, minHeight: 80, padding: 12,
              borderRadius: 12, borderWidth: selected ? 2 : 1, borderColor: selected ? colors.selectedBorder : colors.border,
              backgroundColor: selected ? colors.selected : colors.surface, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: swatch.actionBlue, alignItems: 'center', justifyContent: 'center' }}>
              {selected && <MaterialCommunityIcons name="check" size={22} color={swatch.onAction} accessible={false} />}
            </View>
            <Text size={16} weight="600" color={selected ? colors.selectedText : colors.text} style={{ textAlign: 'center' }}>{option.label}</Text>
          </Pressable>;
        })}
      </View>
      <CustomThemeColor key={`${accent}:${scheme}:${pickerVersion}`} onInteractionChange={onPickerInteraction} onPresetSelected={resetPicker} />
    </Card>
  </ScrollView>;
}
