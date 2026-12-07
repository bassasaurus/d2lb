import React, { useEffect, useId, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Pattern } from 'react-native-svg';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { isCustomAccent, normalizeHex, hexToHsv, hsvHex, alphaPercent, withAlpha, hasCustomColorChanges } from '../theme/customColor.mjs';
import { paletteFor } from '../theme/palettes.mjs';

function ColorSlider({ label, value, max = 100, stops, checkerboard = false, onChange, onInteractionChange }) {
  const { colors } = useAppTheme();
  const gradientId = useId().replace(/[^a-z0-9]/gi, '');
  const [width, setWidth] = useState(1);
  const move = event => onChange(Math.round(Math.max(0, Math.min(1, event.nativeEvent.locationX / width)) * max));
  return <View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text>{label}</Text><Text>{value}{label === 'Alpha' ? '%' : '°'}</Text></View>
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value, text: `${value}${label === 'Alpha' ? '%' : ' degrees'}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => onChange(Math.max(0, Math.min(max, value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))))}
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
        <Defs>
          <Pattern id={`${gradientId}checks`} width={12} height={12} patternUnits="userSpaceOnUse">
            <Rect width={12} height={12} fill="#FFFFFF" /><Rect width={6} height={6} fill="#B0B0B0" /><Rect x={6} y={6} width={6} height={6} fill="#B0B0B0" />
          </Pattern>
          <LinearGradient id={gradientId}>{stops.map((stop, index) => <Stop key={index} offset={index / (stops.length - 1)} stopColor={stop.color} stopOpacity={stop.opacity ?? 1} />)}</LinearGradient>
        </Defs>
        {checkerboard && <Rect width="100%" height={16} rx={8} fill={`url(#${gradientId}checks)`} />}
        <Rect width="100%" height={16} rx={8} fill={`url(#${gradientId})`} />
      </Svg>
      <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, Math.min(width - 24, value / max * (width - 24))),
        width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.text, backgroundColor: colors.surface }} />
    </View>
  </View>;
}

export default function CustomThemeColor({ onInteractionChange }) {
  const { accent, scheme, colors, saving, setAccent } = useAppTheme();
  const initial = isCustomAccent(accent) ? accent : colors.accentText;
  const [selection, setSelection] = useState(() => hexToHsv(initial));
  const [alpha, setAlpha] = useState(() => Math.round(colors.accentAlpha * 100));
  const [hexInput, setHexInput] = useState(initial);
  useEffect(() => () => onInteractionChange(false), [onInteractionChange]);
  const hex = normalizeHex(hexInput);
  const draft = withAlpha(hsvHex(selection), alpha);
  const preview = paletteFor(scheme, draft);
  const choose = (next, opacity = alpha) => { setSelection(next); setAlpha(opacity); setHexInput(withAlpha(hsvHex(next), opacity)); };
  return <View style={{ marginTop: 16 }}>
    <Text accessibilityRole="header" size={18} weight="600" style={{ marginBottom: 8 }}>Custom Color</Text>
    <ColorSlider label="Color" value={Math.round(selection.h)} max={360}
      stops={['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000'].map(color => ({ color }))}
      onChange={value => choose({ h: value, s: 1, v: 1 })} onInteractionChange={onInteractionChange} />
    <ColorSlider label="Alpha" value={alpha} checkerboard
      stops={[{ color: hsvHex(selection), opacity: 0 }, { color: hsvHex(selection), opacity: 1 }]}
      onChange={value => choose(selection, value)} onInteractionChange={onInteractionChange} />
    <Text nativeID="theme-hex-label" style={{ marginBottom: 4 }}>Hex Color</Text>
    <TextInput accessibilityLabel="Hex Color" accessibilityLabelledBy="theme-hex-label" value={hexInput}
      onChangeText={value => { setHexInput(value); const normalized = normalizeHex(value); if (normalized) { setSelection(hexToHsv(normalized)); setAlpha(alphaPercent(normalized)); } }}
      placeholder="#RRGGBB or #RRGGBBAA" placeholderTextColor={colors.placeholder} autoCapitalize="characters" autoCorrect={false}
      maxLength={9} style={{ color: colors.text, backgroundColor: colors.surface, borderColor: hex ? colors.border : colors.danger,
        borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 44, fontSize: 17 }} />
    {!hex && <Text color={colors.danger}>Enter a Valid Hex Color.</Text>}
    <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: preview.accentBackground }}>
      <Text color={preview.accentOnBackground} weight="600">Selected Item Preview</Text>
    </View>
    <Text size={12} color={colors.muted} style={{ marginTop: 8 }}>Light and Dark Shades Adjust for Readability.</Text>
    {hasCustomColorChanges(initial, hexInput) && <PlatformActionButton title="Use Custom Color" disabled={saving || !hex}
      onPress={() => setAccent(hex).catch(() => Alert.alert('Theme Color Not Saved', 'Please try again. Your previous color is unchanged.'))} />}
  </View>;
}
