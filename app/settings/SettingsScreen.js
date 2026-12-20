import { verificationAvailable, verifySentryException } from '../monitoring';
import TrainingNotificationsCard from './TrainingNotificationsCard';
import React from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Text from '../components/AppText';
import Card from '../components/Card';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import SyncSettings from './SyncSettings';
import DefaultsCard from './DefaultsCard';
import InstructorFeaturesCard from './InstructorFeaturesCard';
import PilotCertificateCard from './PilotCertificateCard';
import { openContactEmail } from './contactEmail';

export default function SettingsScreen({ navigation }) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  return <ScrollView testID="settings-scroll" style={{ flex: 1, backgroundColor: colors.background }}
    automaticallyAdjustsScrollIndicatorInsets={false}
    scrollIndicatorInsets={{ top: 0, right: 2, bottom: insets.bottom, left: 0 }}
    indicatorStyle={isDark ? 'white' : 'black'}
    persistentScrollbar={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
    contentContainerStyle={{ padding: 12, paddingBottom: 12 + (Platform.OS === 'android' ? insets.bottom : 0), flexGrow: 1 }}>
    <Card style={{ marginBottom: 12 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 4 }}>
      <Text accessibilityRole="header" size={18} weight="600">Appearance</Text>
      <PlatformActionButton title="Theme Color" variant="link" onPress={() => navigation.navigate('ThemeColor')}
        style={{ minHeight: 44, marginVertical: 0, paddingVertical: 6, paddingHorizontal: 8 }} />
    </View>
    </Card>
    <InstructorFeaturesCard />
    <DefaultsCard />
    <PilotCertificateCard />
    <TrainingNotificationsCard />
    <SyncSettings navigation={navigation} />
    {verificationAvailable && <Card compact style={{ marginBottom: 4 }}>
      <PlatformActionButton title="Send Test Exception" variant="text" onPress={() =>
        Alert.alert('Verify Sentry?', 'This sends a deliberate test exception and its replay. Your logbook is unchanged.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Send Test', onPress: async () => {
            try {
              const result = await verifySentryException();
              if (result) Alert.alert(result.flushed ? 'Test exception submitted' : 'Test exception queued', `Diagnostic reference: ${result.eventId}`);
            } catch { Alert.alert('Test could not complete', 'Please try again when connected.'); }
          } },
        ])} />
    </Card>}

    <View style={{ marginTop: 'auto', paddingTop: 8 }}>
      <Card compact style={{ marginBottom: 4, paddingVertical: 4 }}>
        <PlatformActionButton title="Getting Started" variant="link" onPress={() => navigation.navigate('GettingStarted')} />
        <PlatformActionButton title="Contact Support" variant="link" onPress={() => openContactEmail()} />
        <Text size={12} style={{ color: colors.muted, textAlign: 'center', paddingHorizontal: 8, paddingBottom: 4 }}>Opens email with app details and a diagnostic reference.</Text>
      </Card>
    </View>
  </ScrollView>;
}
