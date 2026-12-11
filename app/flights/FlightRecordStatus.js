import React from 'react';
import {ActivityIndicator, View} from 'react-native';
import Card from '../components/Card';
import AppText from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';

export default function FlightRecordStatus({error, onRetry}) {
  const {colors} = useAppTheme();
  if (error) return <Card><AppText color={colors.danger}>{error}</AppText><PlatformActionButton title="Retry" onPress={onRetry} /></Card>;
  return <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}><ActivityIndicator /></View>;
}
