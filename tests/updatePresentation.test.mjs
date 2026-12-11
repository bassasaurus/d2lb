import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {loadJsxModule, nodes} from './helpers/jsxModule.mjs';
const require = createRequire(import.meta.url);

test('first-sync shows a spinner before totals are known and real percentage after a page arrives', () => {
  const Progress = loadJsxModule(new URL('../app/components/InitialLogbookProgress.js', import.meta.url), {
    'react-native':{View:'View',ActivityIndicator:'Spinner'}, './AppText':'Text', './Card':'Card',
    '../theme/ThemeProvider':{useAppTheme:()=>({colors:{primary:'blue',border:'gray',muted:'gray'}})},
  });
  const opening = nodes(Progress({progress:{label:'Opening Your Logbook'}}));
  assert.ok(opening.some(node=>node.type==='Spinner'));
  assert.ok(!opening.some(node=>node.props?.accessibilityRole==='progressbar'));
  const downloading = nodes(Progress({progress:{label:'Downloading',loaded:25,total:100}}));
  assert.equal(downloading.find(node=>node.props?.accessibilityRole==='progressbar').props.accessibilityValue.now,25);
  assert.ok(downloading.some(node=>node.type==='Text' && node.props.children.join('')==='Downloading · 25 of 100 Flights'));
});
