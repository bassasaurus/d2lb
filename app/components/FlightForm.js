import {useFlightReferences} from './flightForm/useFlightReferences';
import {useFlightDraftActions} from './flightForm/useFlightDraftActions';
import {useFlightSubmission} from './flightForm/useFlightSubmission';
import { flightRelationErrors } from '../forms/flightRelations.mjs';
import { createFlightSchema } from '../forms/flightSchema.mjs';
import { useDurationLegs } from './flightForm/useDurationLegs';
import { createFlightFormStyles } from './flightForm/styles';
import SimulatorFields from './flightForm/SimulatorFields';
import DurationFields from './flightForm/DurationFields';
import ExperienceFields from './flightForm/ExperienceFields';
import NightFields from './flightForm/NightFields';
import ApproachFields from './flightForm/ApproachFields';
import { applyAircraftFlightDefaults } from '../forms/aircraftFlightDefaults.mjs';
import { simulatorEntryErrors } from '../forms/simulatorEntry.mjs';
import { isGliderFlight, launchChoices, launchMethodErrors, prepareLaunchEntry, changeFlightAircraft } from '../forms/launchMethods.mjs';
import DateField from './DateField';
import { flightFormAction } from '../drafts/flightFormAction.mjs';
import FormKeyboardAvoidingView from './FormKeyboardAvoidingView';
import PlatformActionButton from './PlatformActionButton';
import PrimaryActionButton from './PrimaryActionButton';
import { hasRequiredSoloLandings } from '../forms/landingRequirements.mjs';
import { hasRequiredFlightRole, toggleFlightRole } from '../forms/flightRoles.mjs';
import ScrollableFormCard from './ScrollableFormCard';
import RouteInput from '../airports/RouteInput';
import PickerOverlayHost from './PickerOverlayHost';
import DraftForm from '../drafts/DraftForm';
import { useEffect, useMemo } from 'react';
import { useFormikContext } from 'formik';
import React, { useState, useRef } from "react";
import { View, Pressable, useWindowDimensions } from 'react-native';
import Text from './AppText';

import AircraftPicker from "./AircraftPicker";
import AppTextInput from "./AppTextInput";
import { OPERATING_RULES } from '../forms/operatingRules.mjs';
import TailnumberPicker from "./TailnumberPicker";
import AppText from "./AppText";
import Checkbox from "./Checkbox";
import ActivityModal from "./ActivityModal";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useAppTheme } from '../theme/ThemeProvider';
import { FORM_SPACING, textInputHeight } from '../theme/layout.mjs';

function RefreshReferenceValidation({ records }) {
  const { validateForm } = useFormikContext();
  useEffect(() => { validateForm(); }, [records, validateForm]);
  return null;
}

function FlightForm({ initialValues, onSave, onSaved, onEnterLessonDetails, onDraftSaved, noDefaultAircraft = false, onChooseDefault, commitDateOnSelection = false }) {
  const { styles: STYLES } = useAppTheme();
  const styles = useMemo(() => createFlightFormStyles(STYLES), [STYLES]);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [roleWidth, setRoleWidth] = useState(0);
  const roleColumns = Math.max(1, Math.min(3, Math.floor((roleWidth || windowWidth - 52) / (80 * fontScale))));
  const ruleColumns = Math.max(1, Math.min(5, Math.floor((windowWidth - 52) / (100 * fontScale))));
  const draft = useFlightDraftActions({onDraftSaved, onChooseDefault});
  const {references: referenceData, aircraft: aircraftRecords, selectedAircraft} = useFlightReferences();
  const airportCheck = useRef(null);
  const [defaultSuggestionDismissed, setDefaultSuggestionDismissed] = useState(false);
  const [formCount, setFormCount] = useState(() => Math.max(0, ...initialValues.approaches.map((item, index) => item.approach_type || item.number ? index : 0)));
  const [scanningTailnumber, setScanningTailnumber] = useState(false);
  const flightSchema = createFlightSchema({ initialValues, airportCheck, selectedAircraft, references: () => referenceData.current });
  const legs = useDurationLegs(flightSchema.fields.duration);
  const submission = useFlightSubmission({save: onSave, draft, selectedAircraft, onSaved, onEnterLessonDetails, onReset: legs.reset});

  return (
    <FormKeyboardAvoidingView
      style={{ flex: 1 }}
    >
      <PickerOverlayHost>
          <DraftForm kind="flight" recordKey={initialValues.local_id || initialValues.id || 'new'} draftHandle={draft.handle} savedNavigation={draft.savedNavigation} onResume={values => setFormCount(Math.max(0, ...values.approaches.map((item, index) => item.approach_type || item.number ? index : 0)))}
            renderLayout={({ content, form: { values, isValid, isSubmitting, handleSubmit }, draftBlocked }) => {
              const valid = isValid && !Object.keys(flightRelationErrors(values, referenceData.current)).length && !Object.keys(simulatorEntryErrors(values, {aircraftCategory: selectedAircraft(values)?.aircraft_category})).length && !Object.keys(launchMethodErrors(values, selectedAircraft(values))).length && hasRequiredFlightRole(values) && hasRequiredSoloLandings(values);
              const action = flightFormAction({ valid, date: values.date, allowDraft: Boolean(onDraftSaved) });
              return (
              <ScrollableFormCard cardStyle={styles.container} keyboardDismissMode="on-drag"
                footer={<View style={{flexDirection: 'row', gap:12}}>
                  {!values.dual && <View style={{flex:1}}><PrimaryActionButton testID="flight-save"
                    title={draft.saving ? "Saving Draft…" : !valid && onDraftSaved ? "Save Draft" : "Save"}
                    onPress={() => {submission.setLessonIntent(false);return action === 'draft' ? draft.save() : handleSubmit();}}
                    disabled={draftBlocked || scanningTailnumber || action === 'disabled' || isSubmitting || draft.saving} /></View>}
                  {values.dual && onEnterLessonDetails && <View style={{flex:1}}><PrimaryActionButton title="Save & Enter Lesson Details" testID="flight-save-lesson"
                    onPress={() => {submission.setLessonIntent(true);handleSubmit();}}
                    disabled={draftBlocked || scanningTailnumber || !valid || isSubmitting || draft.saving} /></View>}
                </View>}>
                {noDefaultAircraft && !defaultSuggestionDismissed && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <Pressable accessibilityRole="link" onPress={draft.chooseDefault} hitSlop={{ top: 8, left: 8, right: 8 }} style={{ flex: 1, minHeight: 28, paddingVertical: 4, justifyContent: 'center' }}>
                    <Text style={{ color: STYLES.blue }}>Choose a default aircraft</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss default aircraft suggestion"
                    onPress={() => setDefaultSuggestionDismissed(true)} hitSlop={{ top: 8, left: 4, right: 8 }}
                    style={{ minWidth: 28, minHeight: 28, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name="close" size={20} color={STYLES.muted} />
                  </Pressable>
                </View>}
                {content}
              </ScrollableFormCard>
            ); }}
            validateOnMount={true}
            initialValues={initialValues}
            validationSchema={flightSchema}
            onSubmit={submission.submit}
          >
            {({
              values,
              errors,
              status,
              handleChange,
              setFieldValue,
              setValues,
              handleBlur,
            }) => (
              <>
                <RefreshReferenceValidation records={aircraftRecords} />
                {status && <Text accessibilityLiveRegion="polite" style={styles.errors}>{status}</Text>}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                <DateField testID="flight-date" value={values.date}
                  isValid={Boolean(values.date) && !errors.date}
                  onChange={value => setFieldValue('date', value)} onBlur={handleBlur('date')}
                  commitOnSelection={commitDateOnSelection} />

                  </View>
                  <View style={{ paddingTop: 6 }}><Checkbox label="Sim" isChecked={Boolean(values.simulator)}
                    onPress={() => setValues(prepareLaunchEntry(toggleFlightRole(values, 'simulator'), selectedAircraft(values)))} /></View>
                </View>
                <View>
                  {errors.date ? (
                    <Text style={styles.errors}>{errors.date}</Text>
                  ) : (
                    <View></View>
                  )}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <AircraftPicker placeholder={values.simulator ? "Aircraft Represented" : "Aircraft Type"}
                      initialValue={values.aircraft_type} isValid={Boolean(values.aircraft_type) && !errors.aircraft_type && !flightRelationErrors(values, referenceData.current).aircraft_type}
                      fieldName="aircraft_type" setFieldValue={(name, value) => name === 'aircraft_type'
                        ? setValues(applyAircraftFlightDefaults(changeFlightAircraft(values, value, aircraftRecords.find(row => row.aircraft_type === value)), aircraftRecords.find(row => row.aircraft_type === value), Boolean(initialValues.id || initialValues.local_id)))
                        : setFieldValue(name, value)} onBlur={handleBlur('aircraft_type')} />
                    {!!(errors.aircraft_type || flightRelationErrors(values, referenceData.current).aircraft_type) && <Text style={styles.errors}>{errors.aircraft_type || flightRelationErrors(values, referenceData.current).aircraft_type}</Text>}
                  </View>

{!values.simulator && values.aircraft_type ? <View style={{ flex: 1 }}>
                  <TailnumberPicker initialValue={values.registration} isValid={!errors.registration && !flightRelationErrors(values, referenceData.current).registration}
                    setFieldValue={setFieldValue} filterBy={values.aircraft_type} aircraftId={values.aircraft_type}
                    onBlur={handleBlur('registration')} aircraft_type={values.aircraft_type}
                    beforeCreate={() => draft.handle.current?.flush()} onScanBusyChange={setScanningTailnumber} />


                  {!!(errors.registration || flightRelationErrors(values, referenceData.current).registration) && <Text style={styles.errors}>{errors.registration || flightRelationErrors(values, referenceData.current).registration}</Text>}
                </View> : null}
                </View>
                {!values.simulator && <View style={{ marginTop: 8 }}>
                  <AppText>Operating Rule</AppText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 }}>
                    {OPERATING_RULES.map(([code, label]) => <View key={code} style={{ width: `${100 / ruleColumns}%`, paddingRight: 6 }}>
                      <Checkbox label={label} isChecked={values.operating_rule === code}
                        onPress={() => setFieldValue('operating_rule', values.operating_rule === code ? '' : code)} />
                    </View>)}
                  </View>
                  {!!errors.operating_rule && <Text style={styles.errors}>{errors.operating_rule}</Text>}
                </View>}
                {isGliderFlight(values, selectedAircraft(values)) && <View style={{marginTop: 10, marginBottom: 6}}>
                  <AppText weight="600">Launch Method</AppText>
                  <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6}}>
                    {launchChoices(selectedAircraft(values)).map(([key, label]) => <Pressable key={key} testID={`launch-${key.toLowerCase()}`}
                      accessibilityRole="radio" accessibilityState={{checked: values.launch_method === key}}
                      onPress={() => setFieldValue('launch_method', key)}
                      style={{padding: 10, borderRadius: 5, borderWidth: 1, backgroundColor: values.launch_method === key ? STYLES.selected : STYLES.surface, borderColor: values.launch_method === key ? STYLES.selectedBorder : !values.launch_method ? STYLES.danger : STYLES.grey}}>
                      <AppText color={values.launch_method === key ? STYLES.selectedText : STYLES.selectionText}>{label}</AppText>
                    </Pressable>)}
                  </View>
                  {/* Show the launch requirement while other required fields are still incomplete. */}
                  {!!launchMethodErrors(values, selectedAircraft(values)).launch_method &&
                    <Text style={styles.errors}>{launchMethodErrors(values, selectedAircraft(values)).launch_method}</Text>}
                </View>}
                <SimulatorFields values={values} errors={errors} handleChange={handleChange} handleBlur={handleBlur}
                  setFieldValue={setFieldValue} initialValues={initialValues} styles={styles} theme={STYLES} />
                {!values.simulator && <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <RouteInput onCheck={result => { airportCheck.current = result; }} />
                  </View>
                  <View style={{ marginTop: FORM_SPACING.field, height: textInputHeight(fontScale), justifyContent: 'center' }}>
                    <Checkbox label="XC" isChecked={!!values.cross_country}
                      onPress={() => setValues(current => toggleFlightRole(current, 'cross_country'))} />
                  </View>
                </View>}
                <DurationFields values={values} errors={errors} handleBlur={handleBlur} setFieldValue={setFieldValue}
                  styles={styles} theme={STYLES} legs={legs} fontScale={fontScale} />

                <ExperienceFields values={values} errors={errors} setValues={setValues} setFieldValue={setFieldValue}
                  styles={styles} fontScale={fontScale} roleColumns={roleColumns} onRoleLayout={setRoleWidth} />
                <NightFields values={values} errors={errors} setFieldValue={setFieldValue} fontScale={fontScale} />
                <ApproachFields values={values} errors={errors} setFieldValue={setFieldValue} formCount={formCount}
                  setFormCount={setFormCount} fontScale={fontScale} />

                <AppTextInput
                  isValid={!errors.remarks}
                  style={{
                    paddingRight: 10,
                    paddingLeft: 10,
                    height: 80,
                    marginTop: 10,
                    borderWidth: 1,
                    borderRadius: STYLES.borderRadius,
                    borderColor: errors.remarks ? STYLES.danger : STYLES.grey,
                  }}
                  testID="flight-remarks"
                  value={values.remarks}
                  onChangeText={(val) => {
                    setFieldValue("remarks", val);
                  }}
                  placeholder='Remarks'
                  autoCorrect={false}
                  multiline={true}
                ></AppTextInput>
                <View>
                  {errors.remarks ? (
                    <Text style={styles.errors}>{errors.remarks}</Text>
                  ) : (
                    <View></View>
                  )}
                </View>

              </>
            )}
          </DraftForm>
          <ActivityModal />
      </PickerOverlayHost>
    </FormKeyboardAvoidingView>
  );
}


export default FlightForm;
