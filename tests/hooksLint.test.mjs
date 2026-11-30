import test from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

const eslint = new ESLint();
async function hookErrors(code) {
  const [result] = await eslint.lintText(code, { filePath: 'app/HookLintExample.js' });
  return result.messages.filter(message => message.ruleId?.startsWith('react-hooks/'));
}

test('hook lint rejects conditional calls and treats them as errors', async () => {
  const messages = await hookErrors(`import {useState} from 'react';
    export default function Example({enabled}) { if (enabled) useState(0); return null; }`);
  assert.ok(messages.some(message => message.ruleId === 'react-hooks/rules-of-hooks' && message.severity === 2));
});

test('hook lint rejects callbacks with stale dependencies', async () => {
  const messages = await hookErrors(`import {useCallback} from 'react';
    export default function Example({value}) { return useCallback(() => value, []); }`);
  assert.ok(messages.some(message => message.ruleId === 'react-hooks/exhaustive-deps' && message.severity === 2));
});

test('focused effects retain explicit refresh triggers with complete dependencies', async () => {
  const messages = await hookErrors(`import {useEffect} from 'react';
    import {useIsFocused} from '@react-navigation/native';
    export default function Example({refreshKey, value}) {
      const focused = useIsFocused();
      useEffect(() => { if (!focused) return; void value; }, [focused, refreshKey, value]);
      return null;
    }`);
  assert.deepEqual(messages, []);
});
