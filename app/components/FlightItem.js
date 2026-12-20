import { flightLessonRequired } from '../lessons/lessonWorkflow.mjs';
import { flightIndex, flightHasSignedLesson, flightLessonPending } from '../forms/flightIndex.mjs';
import { sessionIdentifier } from '../forms/simulatorEntry.mjs';
import RecordIssue from './RecordIssue';
import RecordSyncIndicator from './RecordSyncIndicator';
import Card from './Card';
import FlightHeader from './FlightHeader';
import { useMemo } from 'react';
import React from 'react';
import { StyleSheet } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';

function FlightItem({ date, route, type, reg, dur, crew, item, navigation, scope }) {
  const { styles: STYLES } = useAppTheme();
  const styles = useMemo(() => createStyles(STYLES), [STYLES]);
  return <Card compact style={styles.itemContainer}>
    <FlightHeader accentText wrapRoute index={flightIndex(item)} syncIndicator={<RecordSyncIndicator compact item={item} scope={scope} index={flightIndex(item)} />} locked={flightHasSignedLesson(item)} lessonRequired={flightLessonRequired(item)} pendingSignoff={flightLessonPending(item) && !flightHasSignedLesson(item)} date={date} type={type} reg={sessionIdentifier(item)} dur={dur} route={route} crew={crew} />
    <RecordIssue item={item} kind="flight" navigation={navigation} />
  </Card>;
}
const createStyles = STYLES => StyleSheet.create({
  itemContainer: { width: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  route: { flex: 1, minWidth: 0 },
  crew: { flexShrink: 0, textAlign: 'right' },
});
export default React.memo(FlightItem);
