import * as Device from 'expo-device';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export function deviceMetadata() {
  return {
    device_model: Device.modelName || 'Unknown',
    platform: ['ios', 'android'].includes(Platform.OS) ? Platform.OS : 'unknown',
    os_version: String(Device.osVersion || Platform.Version || ''),
    app_version: Application.nativeApplicationVersion || Constants.expoConfig?.version || '',
  };
}
