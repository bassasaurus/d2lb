import React from 'react';
import { PlatformCreateAction } from './PlatformChrome';

export default function BottomCreateButton({ title, onPress, horizontalPadding = 12 }) {
  return <PlatformCreateAction title={title} onPress={onPress} horizontalPadding={horizontalPadding} />;
}
