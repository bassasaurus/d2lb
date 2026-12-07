import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import { useAppTheme } from '../theme/ThemeProvider';
import { publicDocumentURL } from './helpContent.mjs';
import { documentBaseURL, openPublicDocument } from './publicDocuments';
import { openContactEmail } from './contactEmail';
export default function TermsOfServiceScreen() {
  const { colors, isDark } = useAppTheme();
  const uri = publicDocumentURL(documentBaseURL, 'terms', isDark);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  function allowNavigation(request) {
    if (request.url.split('#')[0] === uri) return true;
    if (['mailto:admin@direct2logbook.com', 'mailto:support@direct2logbook.com'].includes(request.url)) {
      openContactEmail(request.url.slice(7));
    } else if (request.isTopFrame !== false && request.url.startsWith('https://')) {
      Linking.openURL(request.url).catch(() => Alert.alert('Could Not Open Link', 'Please try again.'));
    }
    return false;
  }
  return <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
    {failed ? <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text style={{ textAlign: 'center' }}>Couldn’t load the Terms of Service. Check your connection and try again.</Text>
      <PlatformActionButton title="Try Again" variant="text" onPress={() => { setAttempt(value => value + 1); setFailed(false); }} />
      <PlatformActionButton title="Open in Browser" variant="link" onPress={() => openPublicDocument('terms', isDark)} />
    </View> : <WebView key={`${uri}:${attempt}`} source={{ uri }} style={{ backgroundColor: colors.background }}
      originWhitelist={['*']} javaScriptEnabled={false} thirdPartyCookiesEnabled={false} setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={allowNavigation} startInLoadingState
      renderLoading={() => <ActivityIndicator color={colors.primary} />}
      onError={() => setFailed(true)} onHttpError={({ nativeEvent }) => { if (nativeEvent.url === uri) setFailed(true); }} />}
  </SafeAreaView>;
}
