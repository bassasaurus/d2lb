import React, { useId, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { hsvHex, wheelSelection } from '../theme/customColor.mjs';

const point = angle => [120 + 112 * Math.cos(angle * Math.PI / 180), 120 - 112 * Math.sin(angle * Math.PI / 180)];
const wedges = Array.from({ length: 120 }, (_, index) => {
  const angle = index * 3, start = point(angle), end = point(angle + 3.2);
  return { color: hsvHex({ h: angle + 1.5, s: 1, v: 1 }), path: `M120 120 L${start[0]} ${start[1]} A112 112 0 0 0 ${end[0]} ${end[1]} Z` };
});

export default function ThemeColorWheel({ selection, onChange, onInteractionChange }) {
  const [size, setSize] = useState(280);
  const gradientId = useId().replace(/[^a-z0-9]/gi, '');
  const move = event => onChange({ ...selection, ...wheelSelection(event.nativeEvent.locationX, event.nativeEvent.locationY, size) });
  const angle = selection.h * Math.PI / 180;
  const x = 120 + 112 * selection.s * Math.cos(angle), y = 120 - 112 * selection.s * Math.sin(angle);
  return <View testID="custom-theme-color-wheel" accessible accessibilityRole="adjustable" accessibilityLabel="Color Wheel"
    accessibilityHint="Adjust hue. Additional actions adjust saturation, or enter a hex color below."
    accessibilityValue={{ text: `Hue ${Math.round(selection.h)} degrees, Saturation ${Math.round(selection.s * 100)} percent` }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'moreSaturation', label: 'Increase Saturation' }, { name: 'lessSaturation', label: 'Decrease Saturation' }]}
    onAccessibilityAction={event => {
      const name = event.nativeEvent.actionName;
      if (name === 'increment' || name === 'decrement') onChange({ ...selection, h: (selection.h + (name === 'increment' ? 5 : -5) + 360) % 360 });
      else onChange({ ...selection, s: Math.max(0, Math.min(1, selection.s + (name === 'moreSaturation' ? .05 : -.05))) });
    }}
    onLayout={event => setSize(event.nativeEvent.layout.width)}
    onStartShouldSetResponderCapture={() => true} onStartShouldSetResponder={() => true}
    onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
    onTouchStart={() => onInteractionChange(true)}
    onResponderGrant={event => { onInteractionChange(true); move(event); }} onResponderMove={move}
    onResponderRelease={() => onInteractionChange(false)} onResponderTerminate={() => onInteractionChange(false)}
    onTouchEnd={event => { if (!event.nativeEvent.touches?.length) onInteractionChange(false); }}
    onTouchCancel={() => onInteractionChange(false)}
    style={{ width: '100%', maxWidth: 280, aspectRatio: 1, alignSelf: 'center', marginBottom: 12 }}>
    <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 240 240" accessible={false}>
      <Defs><RadialGradient id={gradientId} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} /></RadialGradient></Defs>
      {wedges.map((wedge, index) => <Path key={index} d={wedge.path} fill={wedge.color} />)}
      <Circle cx={120} cy={120} r={112} fill={`url(#${gradientId})`} />
      <Circle cx={x} cy={y} r={7} fill="none" stroke="#FFFFFF" strokeWidth={4} />
      <Circle cx={x} cy={y} r={7} fill="none" stroke="#14181F" strokeWidth={1.5} />
    </Svg>
  </View>;
}
