import SetupChecklist from '../onboarding/SetupChecklist';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Text from '../components/AppText';
import Card from '../components/Card';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { GETTING_STARTED } from './helpContent.mjs';
import { openPublicDocument } from './publicDocuments';
import { openContactEmail } from './contactEmail';
export default function GettingStartedScreen({ navigation }) {
  const { colors, isDark } = useAppTheme();
  return <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView contentContainerStyle={{ padding: 12, gap: 8 }}>
      <SetupChecklist navigation={navigation} show />
      {GETTING_STARTED.map((step, index) => <Card key={step.title}>
        <Text accessibilityRole="header" size={18} weight="600">{index + 1}. {step.title}</Text>
        <Text style={{ marginTop: 6 }}>{step.text}</Text>
      </Card>)}
      <Card><View style={{ gap: 4 }}>
        <PlatformActionButton title="Read the Full Guide" variant="link" onPress={() => openPublicDocument('guide', isDark)} />
        <PlatformActionButton title="FAQ and Support" variant="link" onPress={() => openPublicDocument('faq', isDark)} />
        <PlatformActionButton title="Contact Support" variant="link" onPress={() => openContactEmail()} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <PlatformActionButton title="Terms" variant="link" onPress={() => navigation.navigate('TermsOfService')} />
          <Text color={colors.muted} accessible={false}>|</Text>
          <PlatformActionButton title="Privacy" variant="link" onPress={() => navigation.navigate('PrivacyPolicy')} />
        </View>
      </View></Card>
    </ScrollView>
  </SafeAreaView>;
}
