import test from 'node:test';
import assert from 'node:assert/strict';
import { loadJsxModule, nodes } from './helpers/jsxModule.mjs';

for (const isDark of [false, true]) {
  test(`Terms screen uses ${isDark ? 'Dark' : 'Light'} mode, blocks unsafe links, and handles failed loads`, () => {
    const opened=[], emails=[], failed=[];
    const Terms = loadJsxModule(new URL('../app/settings/TermsOfServiceScreen.js', import.meta.url), {
      react: { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
        useState: value => [value, next => failed.push(next)] },
      'react-native': { ActivityIndicator: 'Spinner', View: 'View', Alert: { alert() {} }, Linking: { openURL: url => { opened.push(url); return Promise.resolve(); } } },
      'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
      'react-native-webview': { WebView: 'WebView' },
      '../components/AppText': 'Text', '../components/PlatformActionButton': 'Button',
      '../theme/ThemeProvider': { useAppTheme: () => ({ colors: { background: '#111', primary: '#ace' }, isDark }) },
      './publicDocuments': { documentBaseURL: 'https://direct2logbook.com', openPublicDocument() {} },
      './contactEmail': { openContactEmail: email => emails.push(email) },
    });
    const web = nodes(Terms()).find(node => node.type === 'WebView').props;
    assert.equal(web.source.uri, `https://direct2logbook.com/terms/mobile/?appearance=${isDark ? 'dark' : 'light'}`);
    assert.equal(web.javaScriptEnabled, false);
    assert.equal(web.thirdPartyCookiesEnabled, false);
    assert.equal(web.onShouldStartLoadWithRequest({ url: web.source.uri }), true);
    assert.equal(web.onShouldStartLoadWithRequest({ url: `${web.source.uri}#billing` }), true);
    for (const url of ['javascript:alert(1)', 'intent://app', 'http://evil.example']) assert.equal(web.onShouldStartLoadWithRequest({ url }), false);
    web.onShouldStartLoadWithRequest({ url: 'mailto:support@direct2logbook.com' });
    assert.deepEqual(emails, ['support@direct2logbook.com']);
    web.onShouldStartLoadWithRequest({ url: 'https://www.apple.com/legal/' });
    assert.deepEqual(opened, ['https://www.apple.com/legal/']);
    web.onHttpError({ nativeEvent: { url: 'https://unrelated.example/image' } });
    assert.equal(failed.length, 0);
    web.onHttpError({ nativeEvent: { url: web.source.uri } });
    assert.deepEqual(failed, [true]);
  });
}

test('native getting-started guide renders offline and Terms opens the registered screen', () => {
  const navigated=[];
  const Guide = loadJsxModule(new URL('../app/settings/GettingStartedScreen.js', import.meta.url), {
    '../onboarding/SetupChecklist': 'SetupChecklist',
    'react-native': { ScrollView: 'ScrollView', View: 'View' },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    '../components/AppText': 'Text', '../components/Card': 'Card', '../components/PlatformActionButton': 'Button',
    '../theme/ThemeProvider': { useAppTheme: () => ({ colors: { background: '#111' }, isDark: true }) },
    './publicDocuments': { openPublicDocument() {} }, './contactEmail': { openContactEmail() {} },
  });
  const tree = Guide({ navigation: { navigate: value => navigated.push(value) } });
  const cards = nodes(tree).filter(node => node.type === 'Card');
  assert.equal(cards.length, 8);
  nodes(tree).find(node => node.props?.title === 'Terms').props.onPress();
  assert.deepEqual(navigated, ['TermsOfService']);
});
