import React, {useMemo} from 'react';
import {useNavigation} from '@react-navigation/native';
import {flightHasSignedLesson, flightLessonPending} from '../forms/flightIndex.mjs';
import AppText from '../components/AppText';
import Card from '../components/Card';
import LessonLock from '../components/LessonLock';
import FlightForm from '../components/FlightForm';
import useFlightLessonStatus from '../api/useFlightLessonStatus';
import {saveLocalFlight} from '../storage/flights';
import {flightInitialValues, flightRouteIdentity, flightRouteParams, requireEditableFlight} from '../flights/flightRecord.mjs';
import useFlightRecord from '../flights/useFlightRecord';
import FlightRecordStatus from '../flights/FlightRecordStatus';

export default function FlightUpdateScreen({route}) {
  const navigation = useNavigation();
  const {flight, error, refresh, readCurrent} = useFlightRecord(flightRouteIdentity(route.params));
  useFlightLessonStatus({flightId: flight?.id, enabled: Boolean(flight?.id), onChange: refresh});
  const initialValues = useMemo(() => flight ? flightInitialValues(flight) : null, [flight]);
  if (!flight) return <FlightRecordStatus error={error} onRetry={refresh} />;
  if (flightHasSignedLesson(flight)) return <Card>
    <LessonLock size={18} /><AppText>This Flight Has Signed Lesson Details and Cannot Be Edited.</AppText>
  </Card>;
  if (flightLessonPending(flight)) return <Card><AppText>Awaiting Instructor Signature.</AppText></Card>;
  return <FlightForm onSave={async values => {
      const current = await readCurrent();
      requireEditableFlight(current.record);
      return saveLocalFlight(values, {expectedScope: current.scope});
    }} initialValues={initialValues}
    onEnterLessonDetails={item => navigation.replace('LessonDetails', {localId: item.local_id, startNew: true})}
    onSaved={item => navigation.popTo('FlightDetail', flightRouteParams(item))} />;
}
