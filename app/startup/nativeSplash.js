import { Appearance } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

// Capture the native launch appearance before saved app preferences are restored.
export const launchScheme = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
// Run at module load, before React commits its first frame.
const held = SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: false, duration: 0 });
let hiding;
export function hideNativeSplash() {
  if (!hiding) hiding = held.then(() => SplashScreen.hideAsync());
  return hiding;
}
