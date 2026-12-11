import InitialLogbookProgress from '../components/InitialLogbookProgress';
import { connectionNotice, syncConnectionFailure } from '../api/connectionNotice.mjs';
import { canAttemptApiSync } from '../api/autoSync.mjs';
import NetInfo from '@react-native-community/netinfo';
import * as Network from 'expo-network';
import api from '../api/axiosConfig';
import { subscribeAutoSync } from '../api/autoSync.mjs';
import RecordIssue from '../components/RecordIssue';
import { FlatList } from '../components/OverflowLists';
import React, { useCallback, useState } from 'react';
import { Platform, RefreshControl } from 'react-native';
import Card from '../components/Card';
import AircraftListCard from './AircraftListCard';
import { listTailnumbers } from '../storage/tailnumbers';
import Text from '../components/AppText';
import { useFocusEffect } from '@react-navigation/native';
import { listAircraft, aircraftScope } from '../storage/aircraft';
import { selectedDefaultType, aircraftWithDefault } from '../storage/flightDefaults.mjs';
import { flightScope, flightStore, tokenPartition } from '../storage/flights';
import {requestLogbookSync} from '../api/requestSync';
import { useAppTheme } from '../theme/ThemeProvider';
import { FloatingCreateAction, useCreateActionClearance } from '../components/PlatformChrome';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AircraftListScreen({ navigation }) {
  const { styles: STYLES } = useAppTheme();
  const actionClearance = useCreateActionClearance('New Aircraft');
  const [rows, setRows] = useState([]);
  const [tailnumberCounts, setTailnumberCounts] = useState({});
  const [deletions, setDeletions] = useState([]);
  const [defaultIssue, setDefaultIssue] = useState(null);
  const [notice, setNotice] = useState(null);
  const [initialProgress, setInitialProgress] = useState({ label: 'Opening Your Aircraft' });
  const [refreshing, setRefreshing] = useState(false);
  const refresh = React.useRef();
  const [defaultType, setDefaultType] = useState('');
  const [defaultScope, setDefaultScope] = useState(null);
  const defaultBusy = React.useRef(false);
  const defaultVersion = React.useRef(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    let running = false;
    let noticeTimer;
    function showConnection(connected, error = '', airplaneMode = false) {
      if (!active) return;
      clearTimeout(noticeTimer);
      const next = connectionNotice(connected, error, airplaneMode);
      setNotice(next);
      if (next?.durationMs) noticeTimer = setTimeout(() => { if (active) setNotice(null); }, next.durationMs);
    }
    const loadDefault = async () => {
      const version = defaultVersion.current;
      const scope = await flightScope();
      const [records, tailnumbers] = await Promise.all([
        (await flightStore()).list(aircraftScope(scope)), listTailnumbers(scope),
      ]);
      if (active && !defaultBusy.current && version === defaultVersion.current && await flightScope() === scope) {
        const counts = {};
        for (const tail of tailnumbers) counts[tail.aircraft] = (counts[tail.aircraft] || 0) + 1;
        setTailnumberCounts(counts);
        setDefaultType(selectedDefaultType(records));
        setDefaultIssue(records.find(row => row._default_preference && row.needs_attention) || null);
        setDefaultScope(scope);
      }
    };
    const load = async (upload = true) => {
      if (running) return;
      running = true;
      try {
        const partition = await tokenPartition();
        if (active && upload) setInitialProgress({ label: 'Opening Your Aircraft' });
        const local = await listAircraft();
        if (active) setRows(local);
        await loadDefault();
        if (upload) {
          let connected = false;
          let syncError = '';
          let airplaneMode = false;
          try {
            const network = await NetInfo.fetch();
            if (canAttemptApiSync(network, api.defaults.baseURL)) {
              if (active) setInitialProgress({ label: 'Syncing Aircraft and Registrations' });
              await requestLogbookSync();
              connected = true;
            } else if (Platform.OS === 'android') {
              try { airplaneMode = await Network.isAirplaneModeEnabledAsync(); } catch { /* Use Not Connected. */ }
            }
          } catch (error) {
            const failure = syncConnectionFailure(error);
            connected = failure.connected;
            syncError = failure.error;
          }
          if (await tokenPartition() !== partition) return;
          showConnection(connected, syncError, airplaneMode);
        }
        if (await tokenPartition() !== partition) return;
        const records = await listAircraft();
        await loadDefault();
        const store = await flightStore();
        const scope = aircraftScope(await flightScope());
        const deleted = await store.deletedRecords(scope);
        if (active) {
          setRows(records);
          setDeletions(deleted.filter(row => row.needs_attention));
        }
      } catch { showConnection(false, 'Unable to load aircraft. Pull down to retry.'); }
      finally { running = false; if (active) { setRefreshing(false); setInitialProgress(null); } }
    };
    refresh.current = load;
    load();
    const unsubscribe = subscribeAutoSync((event, error) => {
      if (event === 'completed') showConnection(true);
      if (event === 'failed' && error) {
        const failure = syncConnectionFailure(error);
        showConnection(failure.connected, failure.error);
      }
      if (event === 'completed' || event === 'failed') load(false);
    });
    return () => { active = false; clearTimeout(noticeTimer); unsubscribe(); refresh.current = null; setDefaultScope(null); };
  }, []));
  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, paddingHorizontal: 12, paddingTop: 12, backgroundColor: STYLES.itemBackground }}>
    {notice ? <Text style={{ paddingVertical: 4, textAlign: 'center', color: notice.error ? STYLES.danger : STYLES.muted }} accessibilityLiveRegion="polite">{notice.message}</Text> : null}
    {defaultIssue && <Card compact style={{ marginBottom: 6 }}>
      <Text weight="600">Default aircraft</Text>
      <RecordIssue item={defaultIssue} kind="aircraft" navigation={navigation} />
    </Card>}
    {deletions.map(item => <Card compact key={item.local_id} style={{ marginBottom: 6 }}>
      <Text>{item.aircraft_type} · Deletion requested</Text>
      <RecordIssue item={item} kind="aircraft" navigation={navigation} />
    </Card>)}
    <FlatList contentContainerStyle={{ paddingBottom: actionClearance }} overflowIndicatorInsets={{ after: actionClearance }} data={aircraftWithDefault(rows, defaultType)} keyExtractor={item => item.local_id} refreshControl={<RefreshControl refreshing={refreshing} tintColor={STYLES.blue} colors={[STYLES.blue]} progressBackgroundColor={STYLES.itemBackground} onRefresh={() => { setRefreshing(true); refresh.current?.(); }} />}
      ListEmptyComponent={initialProgress ? <InitialLogbookProgress progress={initialProgress} /> : <Text>No aircraft saved yet. Add an aircraft or pull down while connected.</Text>}
      extraData={[defaultType, defaultScope, tailnumberCounts]}
      renderItem={({ item }) => <AircraftListCard item={item} navigation={navigation}
        tailnumberCount={defaultScope ? tailnumberCounts[item.aircraft_type] || 0 : null}
        scope={defaultScope ? aircraftScope(defaultScope) : undefined} />} />
    <FloatingCreateAction title="New Aircraft" testID="new-aircraft-action" onPress={() => navigation.navigate('AircraftForm')} />
  </SafeAreaView>;
}
