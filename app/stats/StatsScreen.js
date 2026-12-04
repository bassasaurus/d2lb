import TrainingTabs from '../training/TrainingTabs';
import FlightStatistics from './FlightStatistics';
import IacraSummary, {LaunchCounts} from './IacraSummary';
import { formatDateTime } from '../formatting/dates.mjs';
import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView } from '../components/OverflowLists';
import Card from '../components/Card';
import Text from '../components/AppText';
import { useAppTheme } from '../theme/ThemeProvider';
import api from '../api/axiosConfig';
import syncFlightData from '../api/syncFlightData';
import SyncStatusNotice from '../components/SyncStatusNotice';
import { refreshStats } from './statsRefresh.mjs';
import { monitoring } from '../monitoring';
import { flightScope, flightStore, tokenPartition } from '../storage/flights';
import { aircraftScope } from '../storage/aircraft';
import { tailnumberScope } from '../storage/tailnumberRecords.mjs';
import { METRICS, RECENCY, metricValue, validateSummary } from './summary.mjs';

function Values({ row, fields }) {
  const { colors } = useAppTheme();
  return fields.map(([key, label]) => <View key={key}
    style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 }}>
    <Text style={{ flex: 1, color: colors.muted }}>{label}</Text>
    <Text style={{ fontVariant: ['tabular-nums'] }}>{metricValue(key, row[key])}</Text>
  </View>);
}
function Breakdown({ row, title, previewFields = [], primary = false, launches }) {
  const [expanded, setExpanded] = useState(false);
  const { colors } = useAppTheme();
  return <Card style={{ marginBottom: primary ? 20 : 8, paddingVertical: 0 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${metricValue('total_time', row.total_time)}`}
      accessibilityHint="Expand or collapse details" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)}
      style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text size={primary ? 18 : undefined} weight={primary ? '700' : '600'} style={{ flex: 1 }}>{title}</Text>
      <View pointerEvents="none" style={{ position: 'absolute', left: '50%', marginLeft: -11, top: '50%', marginTop: -11 }}>
        <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} color={colors.muted} size={22} />
      </View>
      <Text size={primary ? 22 : undefined} weight={primary ? '700' : '600'} numberOfLines={1}
        style={{ textAlign: 'right', fontVariant: ['tabular-nums'] }}>{metricValue('total_time', row.total_time)}</Text>
    </Pressable>
    {previewFields.length > 0 && <View style={{ paddingBottom: expanded ? 0 : 12 }}>
      <Values row={row} fields={previewFields} />
    </View>}
    {expanded && <View style={{ paddingBottom: 12 }}>
      <Values row={row} fields={METRICS.slice(1).filter(([key]) => !previewFields.some(([previewKey]) => previewKey === key))} />
      {launches && <LaunchCounts row={launches} />}
      <Text weight="600" style={{ marginTop: 12, marginBottom: 4 }}>Recency</Text>
      <Values row={row} fields={RECENCY} />
    </View>}
  </Card>;
}
function InstrumentCredit({ report }) {
  const [expanded, setExpanded] = useState(false);
  const { colors } = useAppTheme();
  return <Card style={{ marginTop: 12, marginBottom: 8 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
      accessibilityLabel="Instrument–Airplane device credit" onPress={() => setExpanded(value => !value)}
      style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text weight="600" style={{ flex: 1 }}>Instrument–Airplane Device Credit</Text>
      <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={colors.muted} />
      <Text weight="600">{metricValue('hours', report.device_credit)}</Text>
    </Pressable>
    {expanded && <View>
      <Text style={{ color: colors.muted, marginBottom: 8 }}>{report.basis}</Text>
      {report.rows.map(row => <View key={row.type} style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Text weight="600">{row.type}</Text>
          <Text>{metricValue('hours', row.eligible)} / {metricValue('hours', row.limit)}</Text>
        </View>
        <Text style={{ color: colors.muted }}>Logged instrument: {metricValue('hours', row.logged)}</Text>
      </View>)}
      <Text weight="600" style={{ marginBottom: 8 }}>Estimated device credit: {metricValue('hours', report.device_credit)} / {metricValue('hours', report.combined_limit)} hours</Text>
      <Text style={{ color: colors.muted }}>{report.note}</Text>
    </View>}
  </Card>;
}
export default function StatsScreen({navigation}) {
  const { colors } = useAppTheme();
  const [tab, setTab] = useState('totals');
  const [snapshot, setSnapshot] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState({ visible: true, message: 'Checking totals…', error: false });
  const [note, setNote] = useState('Saved totals for your full logbook.');
  const [refreshKey, setRefreshKey] = useState(0);
  const refreshRef = useRef(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    let noticeTimer;
    const noteTimer = setTimeout(() => { if (active) setNote(''); }, 5000);
    const controller = new AbortController();
    setNote(refreshKey ? 'Totals are calculated automatically after each record update.' : 'Saved totals for your full logbook.');
    const phase = message => { if (active) setNotice({ visible: true, message, error: false }); };
    const load = async () => {
      setRefreshing(true);
      phase('Checking totals…');
      try {
        const partition = await tokenPartition();
        const current = async () => active && await tokenPartition() === partition;
        const scope = await flightScope();
        const store = await flightStore();
        const cachedRows = await store.reference(scope, 'totals-stats');
        let cached;
        if (cachedRows[0]) {
          try { cached = validateSummary(cachedRows[0]); } catch { /* Replace invalid snapshots. */ }
        }
        if (cached && await current()) setSnapshot(cached);
        const result = await refreshStats({ store, scope, referenceScopes: value => [aircraftScope(value), tailnumberScope(value)],
          cached, sync: syncFlightData, validate: validateSummary, reportFailure: monitoring.report, isCurrent: current, onPhase: phase,
          fetchSnapshot: async () => (await api.get('/api/mobile/stats/', { signal: controller.signal })).data });
        if (!result || !await current()) return;
        setSnapshot(result.snapshot);
        if (result.pending) {
          setNotice({ visible: true, error: true,
            message: `${result.pending} pending change(s). Saved totals may be out of date.\nPull down to retry.` });
        } else {
          phase('Totals are current.');
          noticeTimer = setTimeout(() => { if (active) setNotice(value => ({ ...value, visible: false })); }, 5000);
        }
      } catch (failure) {
        if (active) setNotice({ visible: true, error: true, message: failure.response?.status === 404
          ? 'Totals & Stats needs the matching Django API update.\nPull down to retry after deployment.'
          : 'Sync could not finish. Showing saved totals.\nPull down to retry.' });
      } finally { if (active) setRefreshing(false); }
    };
    refreshRef.current = () => setRefreshKey(key => key + 1);
    load();
    return () => { active = false; clearTimeout(noteTimer); clearTimeout(noticeTimer); controller.abort(); refreshRef.current = null; };
  }, [refreshKey]));
  const all = snapshot?.totals.find(row => row.total.trim().toLowerCase() === 'all');
  const categories = snapshot?.totals.filter(row => row !== all && (Number(row.total_time) > 0 || Number(row.simulator) > 0)) || [];
  return <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { if (!refreshing) refreshRef.current?.(); }} />}>
      <TrainingTabs tabs={[["totals","All Totals"],["aircraft","Aircraft Totals"],["statistics","Stats"]]} value={tab} label="Totals and Statistics Sections" onChange={setTab} />
      <SyncStatusNotice visible={notice.visible} message={notice.message} error={notice.error} />
      {tab === 'statistics' ? <FlightStatistics navigation={navigation} refreshToken={`${refreshKey}:${snapshot?.downloaded_at || ''}`} /> : <>
      {refreshing && !snapshot && <ActivityIndicator color={colors.primary} />}
      {snapshot && <>
        {note ? <Text style={{ color: colors.muted, marginBottom: 6, textAlign: 'center' }}>{note}</Text> : null}
        <Text style={{ color: colors.muted, marginBottom: 16, textAlign: 'center' }}>Downloaded {formatDateTime(snapshot.downloaded_at)}</Text>

        {tab === 'totals' && <>
        {all ? <Breakdown row={all} title="All Totals" primary previewFields={METRICS.slice(1, 4)} />
          : <Text style={{ marginBottom: 16 }}>No overall total available yet.</Text>}
        {categories.length > 0 && <Text size={18} weight="600" style={{ marginBottom: 10 }}>By Category and Class</Text>}
        {categories.map((row, index) => <Breakdown key={`${row.total}:${index}`} row={row} title={row.display_name || row.total} launches={row.total === 'GL' ? snapshot.iacra?.launches.find(item => item.code === 'GL') : undefined} previewFields={METRICS.slice(1, 4).filter(([key]) => Number(row[key]) > 0)} />)}
        </>}
        {tab === 'aircraft' && <>{!snapshot.aircraft.length && <Text>No Aircraft Totals Available Yet.</Text>}
        {snapshot.aircraft.map((row, index) => <Breakdown key={`${row.aircraft_type}:${index}`} row={row} title={row.aircraft_type} />)}</>}
        {tab === 'totals' && <>
        {snapshot.iacra && <IacraSummary report={snapshot.iacra} />}
        {!!snapshot.simulator_program_totals?.length && <Card>
          <Text size={18} weight="600" style={{ marginBottom: 8 }}>Simulator Training Programs</Text>
          {snapshot.simulator_program_totals.map(row => <View key={row.program} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text weight="600">{row.label}</Text><Text>{metricValue('hours', row.total)}</Text></View>
            <Text color={colors.muted}>FFS {metricValue('hours', row.ffs)} · FTD {metricValue('hours', row.ftd)} · ATD {metricValue('hours', row.atd)}{Number(row.unclassified) > 0 ? ` · Unclassified ${metricValue('hours', row.unclassified)}` : ''}</Text>
          </View>)}
          <Text color={colors.muted} size={12}>Logged hours, separate from aircraft flight totals. Course-specific credit is not calculated.</Text>
        </Card>}
        {snapshot.instrument_device_credit && <InstrumentCredit report={snapshot.instrument_device_credit} />}
        </>}
      </>}
      {!snapshot && !refreshing && !notice.error && <Text>No summary available yet.</Text>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}
