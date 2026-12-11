import {useRef, useState} from 'react';
import {Alert} from 'react-native';

export function useFlightDraftActions({onDraftSaved, onChooseDefault}) {
  const handle = useRef(null);
  const savedNavigation = useRef(false);
  const working = useRef(false);
  const [saving, setSaving] = useState(false);
  async function save() {
    if (working.current) return;
    working.current = true;setSaving(true);
    try {
      await handle.current.flush();
      savedNavigation.current = true;
      onDraftSaved();
    } catch {
      Alert.alert('Could not save draft', 'Keep this form open and try again.');
    } finally {
      working.current = false;setSaving(false);
    }
  }
  async function chooseDefault() {
    try {
      await handle.current?.flush();
      onChooseDefault?.();
    } catch {
      Alert.alert('Could not save your draft', 'Keep this form open and try again.');
    }
  }
  return {handle, savedNavigation, saving, save, chooseDefault};
}
