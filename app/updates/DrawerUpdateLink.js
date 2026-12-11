import React from 'react';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppUpdate } from './UpdateAvailable';

export default function DrawerUpdateLink() {
  const { release, opening, open } = useAppUpdate();
  if (!release) return null;
  return <PlatformActionButton testID="drawer-app-update" title="Update" variant="link"
    accessibilityLabel={`Update to version ${release.version}`} disabled={opening} onPress={open}
    style={{ marginVertical: 0, paddingVertical: 0, minHeight: 44 }} />;
}
