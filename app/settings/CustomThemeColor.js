import React, { useEffect, useId, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { isCustomAccent, normalizeHex, hexToHsv, hsvHex } from '../theme/customColor.mjs';
import { paletteFor } from '../theme/palettes.mjs';
import ThemeColorWheel from './ThemeColorWheel';

function SaturationSlider({ value, start, end, onChange, onInteractionChange }) {
  const { colors } = useAppTheme();
  const gradientId = useId().replace(/[^a-z0-9]/gi, '');
  const [width, setWidth] = useState(1);
  const move = event => onChange(Math.round(Math.max(0, Math.min(1, event.nativeEvent.locationX / width)) * 100));
  return <View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text>Saturation</Text><Text>{value}%</Text></View>
    <View accessible accessibilityRole="adjustable" accessibilityLabel="Saturation"
      accessibilityValue={{ min: 0, max: 100, now: value, text: `${value}%` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => onChange(Math.max(0, Math.min(100, value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponderCapture={() => true} onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onTouchStart={() => onInteractionChange(true)}
      onResponderGrant={event => { onInteractionChange(true); move(event); }} onResponderMove={move}
      onResponderRelease={() => onInteractionChange(false)} onResponderTerminate={() => onInteractionChange(false)}
      onTouchEnd={event => { if (!event.nativeEvent.touches?.length) onInteractionChange(false); }}
      onTouchCancel={() => onInteractionChange(false)}
      style={{ height: 44, justifyContent: 'center' }}>
      <Svg pointerEvents="none" width="100%" height={16} accessible={false}>
        <Defs><LinearGradient id={gradientId}><Stop offset="0" stopColor={start} /><Stop offset="1" stopColor={end} /></LinearGradient></Defs>
        <Rect width="100%" height={16} rx={8} fill={`url(#${gradientId})`} />
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, Math.min(width - 24, value / 100 * (width - 24))),
        width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.text, backgroundColor: colors.surface }} />
    </View>
  </View>;
}

export default function CustomThemeColor({ onInteractionChange, onPresetSelected }) {
  const { accent, scheme, colors, saving, setAccent } = useAppTheme();
  const initial = isCustomAccent(accent) ? accent : colors.primary;
  const [selection, setSelection] = useState(() => hexToHsv(initial));
  const [hexInput, setHexInput] = useState(initial);
  useEffect(() => () => onInteractionChange(false), [onInteractionChange]);
  const hex = normalizeHex(hexInput);
  const draft = hsvHex(selection);
  const preview = paletteFor(scheme, draft);
  const choose = next => { setSelection(next); setHexInput(hsvHex(next)); };
  return <View style={{ marginTop: 16 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
      <Text accessibilityRole="header" size={18} weight="600">Custom Color</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Default Theme Color" accessibilityState={{ disabled: saving }} disabled={saving}
        hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
        onPress={() => setAccent('default').then(onPresetSelected).catch(() => Alert.alert('Theme Color Not Saved', 'Please try again. Your previous color is unchanged.'))}
        style={{ marginLeft: 'auto', minHeight: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
        <Text size={18} weight="600" color={saving ? colors.muted : colors.primary}
          style={{ textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false, lineHeight: 22 }}>Default</Text>
      </Pressable>
    </View>
    <ThemeColorWheel selection={selection} onChange={choose} onInteractionChange={onInteractionChange} />
    <SaturationSlider value={Math.round(selection.s * 100)} start={hsvHex({ ...selection, s: 0 })}
      end={hsvHex({ ...selection, s: 1 })} onChange={value => choose({ ...selection, s: value / 100 })} onInteractionChange={onInteractionChange} />
    <Text nativeID="theme-hex-label" style={{ marginBottom: 4 }}>Hex Color</Text>
    <TextInput accessibilityLabel="Hex Color" accessibilityLabelledBy="theme-hex-label" value={hexInput}
      onChangeText={value => { setHexInput(value); const normalized = normalizeHex(value); if (normalized) setSelection(hexToHsv(normalized)); }}
      placeholder="#RRGGBB" placeholderTextColor={colors.placeholder} autoCapitalize="characters" autoCorrect={false}
      maxLength={7} style={{ color: colors.text, backgroundColor: colors.surface, borderColor: hex ? colors.border : colors.danger,
        borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 44, fontSize: 17 }} />
    {!hex && <Text color={colors.danger}>Enter a Valid Hex Color.</Text>}
    <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: preview.selected }}>
      <Text color={preview.selectedText} weight="600">Selected Item Preview</Text>
    </View>
    <Text size={12} color={colors.muted} style={{ marginTop: 8 }}>Light and Dark Shades Adjust for Readability.</Text>
    <PlatformActionButton title={hex === accent ? 'Selected' : 'Use Custom Color'} disabled={saving || !hex || hex === accent}
      onPress={() => setAccent(hex).catch(() => Alert.alert('Theme Color Not Saved', 'Please try again. Your previous color is unchanged.'))} />
  </View>;
}
