import React, { useContext } from 'react';
import { Linking, Platform } from 'react-native';
import AppContext from '../components/AppContext';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';

export default function TrainingNotificationsCard() {
  const { trainingPush } = useContext(AppContext);
  const status = trainingPush?.status;
  return <Card style={{ marginBottom: 12 }}>
    <Text accessibilityRole="header" size={18} weight="600">Allow Notifications</Text>
    <Text>Signature Requests, Signed Training Records{Platform.OS === 'android' ? ', and App Updates' : ''}. Email Remains Available.</Text>
    <Text>{status === 'enabled' ? 'Enabled on This Device' : status === 'needs-build' ? 'Available After the Next App Build' : status === 'unavailable' ? 'Could Not Connect. Email Notifications Remain Available.' : status === 'loading' ? 'Checking Notification Settings…' : 'Not Enabled on This Device'}</Text>
    {status !== 'needs-build' && status !== 'loading' && <PlatformActionButton variant={status === 'enabled' || status === 'denied' ? 'link' : 'text'}
      title={status === 'enabled' || status === 'denied' ? 'Open Notification Settings' : 'Enable Notifications'}
      onPress={status === 'enabled' || status === 'denied' ? () => Linking.openSettings() : trainingPush?.enable} />}
  </Card>;
}
