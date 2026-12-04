import { subscribeAutoSync } from '../api/autoSync.mjs';
import RecordIssue from '../components/RecordIssue';
import { FlatList } from '../components/OverflowLists';
import { tailnumberScope } from '../storage/tailnumberRecords.mjs';
import React, { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';
import Card from '../components/Card';
import AircraftListCard from './AircraftListCard';
import { listTailnumbers } from '../storage/tailnumbers';
import Text from '../components/AppText';
import { useFocusEffect } from '@react-navigation/native';
import { listAircraft, aircraftScope } from '../storage/aircraft';
import { selectedDefaultType, aircraftWithDefault } from '../storage/flightDefaults.mjs';
import { flightScope, flightStore } from '../storage/flights';
import syncFlightData from '../api/syncFlightData';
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
  const [status, setStatus] = useState('Loading saved aircraft…');
  const [refreshing, setRefreshing] = useState(false);
  const refresh = React.useRef();
  const [defaultType, setDefaultType] = useState('');
  const [defaultScope, setDefaultScope] = useState(null);
  const defaultBusy = React.useRef(false);
  const defaultVersion = React.useRef(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    let running = false;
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
        const local = await listAircraft();
        if (active) setRows(local);
        await loadDefault();
        let offline = false;
        if (upload) {
          try { await syncFlightData(); } catch { offline = true; }
        }
        const records = await listAircraft();
        await loadDefault();
        const store = await flightStore();
        const scope = aircraftScope(await flightScope());
        const pending = await store.pendingCount(scope) + await store.pendingCount(tailnumberScope(await flightScope()));
        const deleted = await store.deletedRecords(scope);
        if (active) {
          setRows(records);
          setDeletions(deleted.filter(row => row.needs_attention));
          setStatus(offline || pending ? 'Saved on this device.' : '');
        }
      } catch (error) { if (active) setStatus('Unable to load aircraft. Pull down to retry.'); }
      finally { running = false; if (active) setRefreshing(false); }
    };
    refresh.current = load;
    load();
    const unsubscribe = subscribeAutoSync(event => {
      if (event === 'completed' || event === 'failed') load(false);
    });
    return () => { active = false; unsubscribe(); refresh.current = null; setDefaultScope(null); };
  }, []));
  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, paddingHorizontal: 12, paddingTop: 12, backgroundColor: STYLES.itemBackground }}>
    {status.trim() ? <Text style={{ paddingVertical: 12, textAlign: 'center' }} accessibilityLiveRegion="polite">{status}</Text> : null}
    {defaultIssue && <Card compact style={{ marginBottom: 6 }}>
      <Text weight="600">Default aircraft</Text>
      <RecordIssue item={defaultIssue} kind="aircraft" navigation={navigation} />
    </Card>}
    {deletions.map(item => <Card compact key={item.local_id} style={{ marginBottom: 6 }}>
      <Text>{item.aircraft_type} · Deletion requested</Text>
      <RecordIssue item={item} kind="aircraft" navigation={navigation} />
    </Card>)}
    <FlatList contentContainerStyle={{ paddingBottom: actionClearance }} overflowIndicatorInsets={{ after: actionClearance }} data={aircraftWithDefault(rows, defaultType)} keyExtractor={item => item.local_id} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); refresh.current?.(); }} />}
      ListEmptyComponent={<Text>No aircraft saved yet. Add an aircraft or pull down while connected.</Text>}
      extraData={[defaultType, defaultScope, tailnumberCounts]}
      renderItem={({ item }) => <AircraftListCard item={item} navigation={navigation}
        tailnumberCount={defaultScope ? tailnumberCounts[item.aircraft_type] || 0 : null}
        scope={defaultScope ? aircraftScope(defaultScope) : undefined} />} />
    <FloatingCreateAction title="New Aircraft" testID="new-aircraft-action" onPress={() => navigation.navigate('AircraftForm')} />
  </SafeAreaView>;
}
