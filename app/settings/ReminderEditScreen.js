import { resetReminderPreferences } from './reminderStorage';
import { formFeedback } from '../forms/errorFeedback.mjs';
import FormKeyboardAvoidingView from '../components/FormKeyboardAvoidingView';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { usePreventRemove } from '@react-navigation/native';
import api from '../api/axiosConfig';
import { completeReferenceRows } from '../api/referenceRows.mjs';
import Text from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import PlatformActionButton from '../components/PlatformActionButton';
import FieldValueButton from '../components/FieldValueButton';
import PrimaryActionButton from '../components/PrimaryActionButton';
import ScrollableFormCard from '../components/ScrollableFormCard';
import { useAppTheme } from '../theme/ThemeProvider';
import { milestoneClassifications, crewPositions, flightConditions, flightReviewTypes, reminderDateLabel, reminderKinds, reminderTypeDescriptions, remindersUrl } from './reminders';

function localDateValue(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export default function ReminderEditScreen({ navigation, route }) {
  const { colors } = useAppTheme();
  const reminder = route.params?.reminder;
  const initialKind = reminder?.kind ?? route.params?.kind ?? 'expiration';
  const regulatory = ['expiration', 'flight_review', 'instructor_renewal', 'ipc'].includes(initialKind);
  const kindChoices = reminderKinds.filter(([value]) => ['expiration', 'flight_review', 'instructor_renewal', 'ipc'].includes(value) === regulatory);
  const [classification, setClassification] = useState(reminder?.classification ?? '');
  const [condition, setCondition] = useState(reminder?.condition ?? '');
  const [instructorStart, setInstructorStart] = useState(reminder?.instructor_period_start ?? '');
  const [ipcCategory, setIpcCategory] = useState(reminder?.ipc_category ?? '');
  const [ipcDate, setIpcDate] = useState(reminder?.ipc_completed_date ?? '');
  const [title, setTitle] = useState(reminder?.title ?? '');
  const [kind, setKind] = useState(initialKind);
  useEffect(() => {
    navigation.setOptions({ title: reminderKinds.find(([key]) => key === kind)?.[1] || 'Reminder' });
  }, [navigation, kind]);
  const [lastDate, setLastDate] = useState(reminder?.last_qualifying_date ?? '');
  const [completionType, setCompletionType] = useState(reminder?.completion_type ?? '');
  const [dueDate, setDueDate] = useState(reminder?.due_date ?? '');
  const [targetHours, setTargetHours] = useState(reminder?.target_hours ?? '');
  const [aircraft, setAircraft] = useState(reminder?.aircraft ?? null);
  const [crewPosition, setCrewPosition] = useState(reminder?.crew_position ?? '');
  const [companyInput, setCompanyInput] = useState(reminder?.company);
  const [profileCompany, setProfileCompany] = useState(null);
  const [startDate, setStartDate] = useState(reminder?.company_start_date ?? '');
  const [endDate, setEndDate] = useState(reminder?.company_end_date ?? '');
  const [aircraftChoices, setAircraftChoices] = useState(null);
  const [aircraftLoadFailed, setAircraftLoadFailed] = useState(false);
  const [aircraftRetry, setAircraftRetry] = useState(0);
  const [showAircraft, setShowAircraft] = useState(false);
  const [datePicker, setDatePicker] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const saveInProgress = useRef(false);
  const saved = useRef(false);

  const expiration = kind === 'expiration';
  const flightReview = kind === 'flight_review';
  const instructorRenewal = kind === 'instructor_renewal';
  const ipc = kind === 'ipc';
  const dated = expiration || flightReview || instructorRenewal || ipc;
  const crewMilestone = kind === 'crew_in_type';
  const typeMilestone = crewMilestone || kind === 'time_in_type';
  const companyMilestone = kind === 'company_time';
  const initialCompany = reminder ? reminder.company ?? '' : profileCompany ?? '';
  const company = companyInput ?? initialCompany;
  const invalidPeriod = Boolean(startDate && endDate && endDate < startDate);
  const selectedAircraft = aircraftChoices?.find(row => row.id === aircraft);
  const dirty = (kind === 'category_class' && classification !== (reminder?.classification ?? '')) || (instructorRenewal && instructorStart !== (reminder?.instructor_period_start ?? '')) ||
    (ipc && (ipcDate !== (reminder?.ipc_completed_date ?? '') || ipcCategory !== (reminder?.ipc_category ?? ''))) || (kind === 'flight_condition' && condition !== (reminder?.condition ?? '')) || (flightReview && (lastDate !== (reminder?.last_qualifying_date ?? '') || completionType !== (reminder?.completion_type ?? ''))) || (expiration && title !== (reminder?.title ?? '')) || kind !== initialKind ||
    (expiration ? dueDate !== (reminder?.due_date ?? '') : targetHours !== (reminder?.target_hours ?? '')) ||
    (typeMilestone && aircraft !== (reminder?.aircraft ?? null)) ||
    (crewMilestone && crewPosition !== (reminder?.crew_position ?? '')) ||
    (companyMilestone && (company !== initialCompany ||
      startDate !== (reminder?.company_start_date ?? '') || endDate !== (reminder?.company_end_date ?? '')));

  useEffect(() => {
    if (!typeMilestone) return;
    const controller = new AbortController();
    setAircraftLoadFailed(false);
    api.get('/api/aircraft/', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setAircraftChoices(completeReferenceRows(data));
    }).catch(() => {
      if (!controller.signal.aborted) setAircraftLoadFailed(true);
    });
    return () => controller.abort();
  }, [typeMilestone, aircraftRetry]);

  useEffect(() => {
    if (!companyMilestone || reminder || profileCompany !== null) return;
    const controller = new AbortController();
    api.get('/api/mobile/profile/', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted && typeof data.account?.company === 'string') {
        setProfileCompany(data.account.company.trim());
      }
    }).catch(() => {
      // The company can still be entered manually.
    });
    return () => controller.abort();
  }, [companyMilestone, reminder, profileCompany]);

  usePreventRemove(dirty || saving, ({ data }) => {
    if (saved.current) {
      navigation.dispatch(data.action);
    } else if (saveInProgress.current) {
      Alert.alert('Saving reminder', 'Please wait until the save finishes.');
    } else {
      Alert.alert('Discard changes?', 'Your edits to this reminder haven’t been saved.', [
        { text: 'Keep Editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
      ]);
    }
  });

  async function save() {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setSaving(true);
    setError('');
    const values = {
      title: expiration ? title.trim() : '',
      kind,
      instructor_period_start: instructorRenewal ? instructorStart : null,
      ipc_completed_date: ipc ? ipcDate : null,
      ipc_category: ipc ? ipcCategory : '',
      condition: kind === 'flight_condition' ? condition : '',
      classification: kind === 'category_class' ? classification : '',
      due_date: expiration ? dueDate : null,
      last_qualifying_date: flightReview ? lastDate : null,
      completion_type: flightReview ? completionType : '',
      target_hours: dated ? null : targetHours.trim().replace(',', '.'),
      aircraft: typeMilestone ? aircraft : null,
      crew_position: crewMilestone ? crewPosition : '',
      company: companyMilestone ? company.trim() : '',
      company_start_date: companyMilestone ? startDate : null,
      company_end_date: companyMilestone && endDate ? endDate : null,
    };
    try {
      if (reminder) await api.put(`${remindersUrl}${reminder.id}/`, values);
      else await api.post(remindersUrl, values);
      try {
        if (reminder) await resetReminderPreferences(reminder.id);
        if (ipc || reminder?.kind === 'ipc') {
          for (const id of ['instrument-currency', 'instrument-currency-A', 'instrument-currency-R']) await resetReminderPreferences(id);
        }
      } catch { Alert.alert('Reminder saved', 'Could not reset its alert preferences. Use Show Now in Manage Reminders.'); }
      saved.current = true;
      navigation.goBack();
    } catch (requestError) {
      const response = requestError.response;
      setError(response?.status === 400 && response.data
        ? Object.values(formFeedback(requestError, 'reminder').fields).join('\n') || formFeedback(requestError, 'reminder').status
        : response?.status === 404 && reminder
          ? 'This reminder is no longer available. Go back to refresh the list.'
          : 'Couldn’t save the reminder. Check your connection and try again.');
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  function dateInput(label, value, setValue, optional = false) {
    const open = datePicker === label;
    const pickerDate = value ? new Date(`${value}T12:00:00`) : new Date();
    return <>
      <Text weight="600" style={styles.heading}>{label}</Text>
      <View style={{ borderWidth: !optional && !value ? 1 : 0, borderColor: colors.danger, borderRadius: 5 }}><FieldValueButton title={value ? reminderDateLabel(value) : 'Select Date'}
        accessibilityLabel={value ? `${label}, ${reminderDateLabel(value)}` : `Select ${label}`}
        outlined={false} disabled={saving} onPress={() => setDatePicker(label)} /></View>
      {optional && value !== '' && <PlatformActionButton title="Clear End Date" variant="text" disabled={saving}
        onPress={() => { setValue(''); setDatePicker(null); }} />}
      {open && <DateTimePicker mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'}
        value={pickerDate}
        onChange={(event, date) => {
          if (Platform.OS !== 'ios') setDatePicker(null);
          if (event.type === 'set' && date) setValue(localDateValue(date));
        }} />}
      {open && Platform.OS === 'ios' && <PlatformActionButton title="Done" variant="text" onPress={() => {
        if (!value) setValue(localDateValue(pickerDate));
        setDatePicker(null);
      }} />}
    </>;
  }

  return <FormKeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollableFormCard footer={<PrimaryActionButton title={saving ? 'Saving…' : 'Save'} onPress={save}
      disabled={saving || (kind === 'category_class' && !classification) || (kind === 'flight_condition' && !condition) || (instructorRenewal ? !instructorStart : ipc ? !ipcDate || !ipcCategory : flightReview ? !lastDate || !completionType : expiration ? !title.trim() || !dueDate : !targetHours.trim()) ||
        (typeMilestone && (!selectedAircraft || aircraftLoadFailed)) || (crewMilestone && !crewPosition) ||
        (companyMilestone && (!company.trim() || !startDate || invalidPeriod))} />}>
      <Text weight="600" style={styles.heading}>{regulatory ? 'Reminder Type' : 'Milestone Type'}</Text>
      {kindChoices.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" disabled={saving}
        accessibilityState={{ checked: kind === key, disabled: saving }}
        style={[styles.choice, { borderColor: kind === key ? colors.selectedBorder : colors.border,
          backgroundColor: kind === key ? colors.selected : colors.surface }]}
        onPress={() => { setKind(key); setDatePicker(null); }}>
        <View style={{ flex: 1 }}><Text color={kind === key ? colors.selectedText : colors.selectionText}>{label}</Text>{reminderTypeDescriptions[key] && <Text color={kind === key ? colors.selectedText : colors.muted}>{reminderTypeDescriptions[key]}</Text>}</View>
        {kind === key && <Text color={colors.selectedText} accessible={false}>✓</Text>}
      </Pressable>)}
      {expiration && <>
        <Text weight="600">Title</Text>
        <AppTextInput accessibilityLabel="Title" placeholder="Reminder title" maxLength={80} autoCapitalize="sentences"
          value={title} onChangeText={setTitle} isValid={Boolean(title.trim())} editable={!saving} />
      </>}
      {kind === 'category_class' && <>
        <Text weight="600" style={styles.heading}>Category / Class</Text>
        {milestoneClassifications.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" disabled={saving}
          accessibilityState={{checked: classification === key, disabled: saving}}
          style={[styles.choice, {borderColor: classification === key ? colors.selectedBorder : !classification ? colors.danger : colors.border,
            backgroundColor: classification === key ? colors.selected : colors.surface}]}
          onPress={() => setClassification(key)}>
          <Text color={classification === key ? colors.selectedText : colors.selectionText}>{label}</Text>{classification === key && <Text color={colors.selectedText} accessible={false}>✓</Text>}
        </Pressable>)}
      </>}
      {kind === 'flight_condition' && <>
        <Text weight="600" style={styles.heading}>Flight Condition</Text>
        {flightConditions.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" disabled={saving}
          accessibilityState={{ checked: condition === key, disabled: saving }}
          style={[styles.choice, { borderColor: condition === key ? colors.selectedBorder : !condition ? colors.danger : colors.border,
            backgroundColor: condition === key ? colors.selected : colors.surface }]}
          onPress={() => setCondition(key)}>
          <Text color={condition === key ? colors.selectedText : colors.selectionText}>{label}</Text>{condition === key && <Text color={colors.selectedText} accessible={false}>✓</Text>}
        </Pressable>)}
      </>}
      {instructorRenewal ? <>
        {dateInput('Recent Experience Period Start Date', instructorStart, setInstructorStart)}
        <Text color={colors.muted}>Use the start month shown on your recent-experience record, including the retained month after early renewal. Review scheduled at month-end, 24 months later.</Text>
      </> : ipc ? <>
        <Text weight="600" style={styles.heading}>Aircraft Category</Text>
        {[['A', 'Airplane'], ['R', 'Helicopter'], ['PL', 'Powered-Lift'], ['AS', 'Airship']].map(([key, label]) => <Pressable key={key}
          accessibilityRole="radio" accessibilityState={{ checked: ipcCategory === key, disabled: saving }} disabled={saving}
          style={[styles.choice, { borderColor: ipcCategory === key ? colors.selectedBorder : !ipcCategory ? colors.danger : colors.border,
            backgroundColor: ipcCategory === key ? colors.selected : colors.surface }]}
          onPress={() => setIpcCategory(key)}>
          <Text color={ipcCategory === key ? colors.selectedText : colors.selectionText}>{label}</Text>{ipcCategory === key && <Text color={colors.selectedText} accessible={false}>✓</Text>}
        </Pressable>)}
        {dateInput('IPC Completion Date', ipcDate, setIpcDate)}
        <Text color={colors.muted}>Dates are based on your logged approaches, holding, and IPC entries. Update any missing records.</Text>
      </> : flightReview ? <>
        {dateInput('Last Qualifying Date', lastDate, setLastDate)}
        <Text weight="600" style={styles.heading}>Completion Type</Text>
        {flightReviewTypes.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" disabled={saving}
          accessibilityState={{ checked: completionType === key, disabled: saving }}
          style={[styles.choice, { borderColor: completionType === key ? colors.selectedBorder : !completionType ? colors.danger : colors.border,
            backgroundColor: completionType === key ? colors.selected : colors.surface }]}
          onPress={() => setCompletionType(key)}>
          <Text color={completionType === key ? colors.selectedText : colors.selectionText}>{label}</Text>{completionType === key && <Text color={colors.selectedText} accessible={false}>✓</Text>}
        </Pressable>)}
        <Text color={colors.muted} style={styles.heading}>Use a qualifying event under 14 CFR 61.56. WINGS requires a completed phase. Review scheduled at month-end, 24 months after completion.</Text>
      </> : expiration ? dateInput('Due Date', dueDate, setDueDate) : <>
        {typeMilestone && <>
          <Text weight="600" style={styles.heading}>Aircraft Type</Text>
          {aircraftLoadFailed ? <>
            <Text color={colors.danger}>Couldn’t load aircraft.</Text>
            <PlatformActionButton title="Try Again" variant="text" onPress={() => setAircraftRetry(value => value + 1)} />
          </> : aircraftChoices === null ? <Text color={colors.muted}>Loading aircraft…</Text>
            : aircraftChoices.length === 0 ? <Text color={colors.muted}>Add an aircraft to your logbook first.</Text>
              : <>
                <FieldValueButton title={selectedAircraft?.aircraft_type ?? 'Choose Aircraft Type'} outlined={false}
                  disabled={saving} onPress={() => setShowAircraft(value => !value)} />
                {showAircraft && aircraftChoices.map(row => <FieldValueButton key={row.id} title={row.aircraft_type} outlined={false} disabled={saving} onPress={() => { setAircraft(row.id); setShowAircraft(false); }} />)}
              </>}
        </>}
        {crewMilestone && <>
          <Text weight="600" style={styles.heading}>Crew Position</Text>
          {crewPositions.map(([key, label]) => <Pressable key={key} accessibilityRole="radio" disabled={saving}
            accessibilityState={{ checked: crewPosition === key, disabled: saving }}
            style={[styles.choice, { borderColor: crewPosition === key ? colors.selectedBorder : !crewPosition ? colors.danger : colors.border,
              backgroundColor: crewPosition === key ? colors.selected : colors.surface }]}
            onPress={() => setCrewPosition(key)}>
            <Text color={crewPosition === key ? colors.selectedText : colors.selectionText}>{label}</Text>
            {crewPosition === key && <Text color={colors.selectedText} accessible={false}>✓</Text>}
          </Pressable>)}
        </>}
        {companyMilestone && <>
          <Text weight="600" style={styles.heading}>Company</Text>
          <AppTextInput accessibilityLabel="Company" placeholder="Enter company name"
            maxLength={50} autoCapitalize="words" value={company} onChangeText={setCompanyInput} isValid={Boolean(company.trim())} editable={!saving} />
          {profileCompany === '' && <Text color={colors.muted}>Add a company in your profile to prefill future milestones.</Text>}
          {dateInput('Start Date', startDate, setStartDate)}
          {dateInput('End Date (optional)', endDate, setEndDate, true)}
          <Text color={colors.muted}>All flights in this date range count. Leave the end date blank for an ongoing job.</Text>
          {invalidPeriod && <Text color={colors.danger}>End date must be on or after the start date.</Text>}
        </>}
        <Text weight="600" style={styles.heading}>Target Hours</Text>
        <AppTextInput accessibilityLabel="Target Hours" placeholder="##.#" keyboardType="decimal-pad"
          value={targetHours} onChangeText={setTargetHours} isValid={Number(targetHours) > 0} editable={!saving} />
      </>}
      {error !== '' && <Text color={colors.danger} style={styles.heading} accessibilityLiveRegion="polite">{error}</Text>}
    </ScrollableFormCard>
  </FormKeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  heading: { marginTop: 10 },
  choice: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 10, marginTop: 8, borderRadius: 10, borderWidth: 1 },
});
