import { formatDateTime } from '../formatting/dates.mjs';
import PlatformActionButton from '../components/PlatformActionButton';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, View } from 'react-native';
import { Formik, useFormikContext } from 'formik';
import { flightScope } from '../storage/flights';
import { session } from '../auth/session';
import { useAppTheme } from '../theme/ThemeProvider';
import Text from '../components/AppText';
import UnsavedFormGuard from '../components/UnsavedFormGuard';
import { draftKey, fingerprint } from './draftStore.mjs';
import { localDraftStore as store } from './localDraftStore';


export default function DraftForm({ kind, recordKey = 'new', draftHandle, savedNavigation, onResume, contentStyle, renderLayout, children, ...props }) {
  return <Formik {...props}>{formik => <DraftBoundary kind={kind} recordKey={recordKey}
    draftHandle={draftHandle} savedNavigation={savedNavigation} onResume={onResume} contentStyle={contentStyle} renderLayout={renderLayout}>
    {children(formik)}
  </DraftBoundary>}</Formik>;
}

function DraftBoundary({ kind, recordKey, draftHandle, savedNavigation, onResume, contentStyle, renderLayout, children }) {
  const form = useFormikContext();
  const { colors } = useAppTheme();
  const [state, setState] = useState({ loading: true, pending: null, message: null });
  const initial = useRef(form.initialValues);
  const owner = useRef(session.snapshot());
  const key = useRef(null);
  const current = useRef();
  const mounted = useRef(true);
  const completed = useRef(false);
  const timer = useRef(null);
  const enabled = useRef(false);
  const touched = useRef(false);
  const generation = useRef(0);
  current.current = form;
  const update = useCallback(change => { if (mounted.current) setState(value => ({ ...value, ...change })); }, []);
  const sameSession = useCallback(() => session.snapshot().version === owner.current.version && Boolean(session.snapshot().token), []);
  const cancelTimer = useCallback(() => { clearTimeout(timer.current); timer.current = null; }, []);
  const flush = useCallback(async () => {
    cancelTimer();
    if (!key.current || !enabled.current || completed.current || !sameSession()) return;
    const { dirty, values } = current.current;
    const thisGeneration = ++generation.current;
    if (!dirty && !touched.current) return;
    touched.current = true;
    try {
      if (dirty) await store.save(key.current, initial.current, values);
      else await store.remove(key.current);
      if (thisGeneration === generation.current) update({ message: dirty ? 'Draft saved on this device' : null, error: null });
    } catch (error) {
      update({ message: null, error: 'Draft could not be saved. Keep this form open and retry.' });
      throw new Error('Could not save your draft.');
    }
  }, [cancelTimer, sameSession, update]);
  const load = useCallback(async () => {
    update({ loading: true, error: null });
    try {
      const scope = await flightScope();
      if (!sameSession()) return;
      key.current = draftKey(scope, kind, recordKey);
      const pending = await store.load(key.current);
      if (!sameSession()) return;
      enabled.current = !pending;
      update({ loading: false, pending, blocked: false });
    } catch (error) {
      update({ loading: false, blocked: true, error: 'Could not read your saved draft. Retry or discard it before editing.' });
    }
  }, [kind, recordKey, sameSession, update]);
  async function discard() {
    cancelTimer();
    ++generation.current;
    if (!key.current) throw new Error('Draft storage is unavailable. Try again.');
    await store.remove(key.current);
    enabled.current = true;
    touched.current = false;
    update({ pending: null, blocked: false, error: null, message: null });
  }
  // Form submitters call this only after their local/server save has succeeded.
  draftHandle.current = {
    flush,
    async complete() {
      completed.current = true;
      cancelTimer();
      ++generation.current;
      try { if (key.current) await store.remove(key.current); }
      catch { Alert.alert('Record saved', 'The unfinished draft could not be removed. Discard it if offered when you reopen this form.'); }
    },
    discard,
    async discardAndClose() {
      await discard();
      completed.current = true;
    },
  };
  useEffect(() => {
    mounted.current = true;
    load();
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'active') flush().catch(() => {});
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      flush().catch(() => {});
    };
  }, [flush, load]);
  const serialized = fingerprint(form.values);
  const dirty = form.dirty;
  const hasPending = Boolean(state.pending);
  useEffect(() => {
    if (enabled.current && !completed.current) {
      if (dirty) update({ message: 'Saving draft…' });
      cancelTimer();
      timer.current = setTimeout(() => { flush().catch(() => {}); }, 400);
    }
    return cancelTimer;
  }, [serialized, state.loading, hasPending, dirty, cancelTimer, flush, update]);

  const pending = state.pending;
  const stale = pending && !String(recordKey).startsWith('new') && pending.baseline !== fingerprint(initial.current);
  const action = (title, onPress, danger = false) => (
    <PlatformActionButton title={title} variant="text" destructive={danger} onPress={onPress} />
  );
  const confirmDiscard = () => Alert.alert('Discard saved draft?', 'This removes only the unfinished draft on this device.', [
    { text: 'Keep draft', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: () => discard().catch(error => update({ error: error.message })) },
  ]);
  const draftBlocked = Boolean(state.loading || pending || state.blocked);
  const content = <>
    <UnsavedFormGuard savedNavigation={savedNavigation} draftHandle={draftHandle} />
    {state.loading ? <Text style={{ color: colors.muted, marginVertical: 8 }}>Checking for an unfinished draft…</Text>
      : pending || state.blocked ? <View style={{ padding: 12, marginVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 6, backgroundColor: colors.selected }}>
        <Text style={{ fontWeight: '600' }}>{pending ? `Unfinished ${kind} saved · ${formatDateTime(pending.updatedAt)}` : 'Draft recovery unavailable'}</Text>
        {stale && <Text>This record changed since the draft was saved. Discard this older draft to edit the current record.</Text>}
        {state.error && <Text style={{ color: colors.danger }}>{state.error}</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {pending && !stale && action('Resume draft', () => {
            enabled.current = true;
            touched.current = true;
            form.setValues(pending.values);
            onResume?.(pending.values);
            update({ pending: null, message: 'Draft saved on this device' });
          })}
          {state.blocked && action('Retry', load)}
          {action('Discard', confirmDiscard, true)}
        </View>
      </View> : <View>
        {state.message && <Text accessibilityLiveRegion="polite" style={{ color: colors.muted, fontSize: 12, marginVertical: 8 }}>{state.message}</Text>}
        {state.error && <><Text style={{ color: colors.danger }}>{state.error}</Text>{action('Retry draft save', () => flush().catch(() => {}))}</>}
      </View>}
    <View pointerEvents={draftBlocked ? 'none' : 'auto'}
      accessibilityElementsHidden={draftBlocked}
      importantForAccessibility={draftBlocked ? 'no-hide-descendants' : 'auto'}
      style={[{ opacity: draftBlocked ? 0.5 : 1 }, contentStyle]}>
      {children}
    </View>
  </>;
  return renderLayout ? renderLayout({ content, form, draftBlocked }) : content;
}
