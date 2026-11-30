import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import Card from '../components/Card';
import Text from '../components/AppText';
import PlatformActionButton from '../components/PlatformActionButton';
import SignaturePad from '../signature/SignaturePad';
import { useAppTheme } from '../theme/ThemeProvider';
import api from '../api/axiosConfig';
import {session} from '../auth/session';
import { flightScope } from '../storage/flights';
import { endorsementStore } from './storage';
import { formatDate } from '../formatting/dates.mjs';
import { RESPONSIBILITY } from './capture.mjs';
export default function EndorsementsCard({
  flight,
  navigation
}) {
  const {
    colors
  } = useAppTheme();
  const [rows, setRows] = useState([]),
    [invitations, setInvitations] = useState([]),
    [open, setOpen] = useState(null),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(false),
    [loadError, setLoadError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      const scope = await flightScope();
      const read = async () => {
        const all = await endorsementStore.list(scope);
        if (active) setRows(all.filter(row => row.flight_local_id === (flight.local_id || `server:${flight.id}`) || !!flight.id && row.flight_id === flight.id));
      };
      await read();
      if (flight.id) try {
        const response = await api.get(`/api/mobile/flights/${flight.id}/endorsements/`);
        if (active && (await flightScope()) === scope && Array.isArray(response.data.endorsements)) {
          setInvitations(response.data.invitations || []);
          await endorsementStore.cache(scope, flight, response.data.endorsements);
          await read();
        }
      } catch {/* Cached signed copies remain available offline. */}
    };
    load().catch(() => {
      if (active) setLoadError('Saved endorsements could not be read. Keep your downloaded copies and try again.');
    });
    const timer = setInterval(() => load().catch(() => {}), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [flight.id, flight.local_id, refresh]));
  return <Card style={{
    marginTop: 12
  }}>
    <View style={{
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center'
    }}><Text size={18} weight="600">Lesson Details</Text>
      <PlatformActionButton title="Add Lesson Details" variant="text" onPress={() => navigation.navigate('EndorsementCreate', {
        item: flight
      })} /></View>
    {!!loadError && <Text color={colors.danger}>{loadError}</Text>}
    {invitations.map(item => <View key={item.id}><Text color={colors.muted}>Awaiting Instructor Signature</Text>
      <PlatformActionButton title="Resend" variant="text" disabled={busy} onPress={async()=>{
        setBusy(true);
        try{const token=await session.getToken();await api.post(`/api/mobile/endorsements/invitations/${item.id}/resend/`,{}, {pinnedToken:token});Alert.alert('Invitation Resent','Use the newest email link.');}
        catch(failure){Alert.alert('Could not resend',failure.response?.data?.detail || 'Connect and try again.');}
        finally{setBusy(false);}
      }} /></View>)}
    {!rows.length && !invitations.length && !loadError && <Text color={colors.muted}>No endorsements recorded.</Text>}
    {rows.map(row => {
      const id = row.request.submission_id,
        server = row.server,
        request = row.request,
        expanded = open === id;
      return <View key={id} style={{
        marginTop: 12
      }}>
        <PlatformActionButton variant="text" title={`${server?.kind_label || server?.kind || request.kind} — ${formatDate(server?.completed_date || flight.date)}`} onPress={() => setOpen(expanded ? null : id)} />
        {!!server?.invalidation && <Text color={colors.danger}>Invalidated · {server.invalidation.reason}</Text>}
        <Text color={row.error ? colors.warning : colors.muted}>{server?.replaced_by_id ? `Replaced by endorsement ${server.replaced_by_id}` : row.state === 'synced' ? 'Signed and synced' : 'Saved — delivery pending'}</Text>
        {!!row.error && <Text color={colors.warning}>{row.error}</Text>}
        {expanded && <View style={{
          gap: 8,
          marginVertical: 8
        }}>
          <Text>{server?.body || request.expected_body}</Text>
          <Text>{server?.document?.instructor_name || request.instructor_name} · Certificate {server?.document?.instructor_certificate || request.instructor_certificate}</Text>
          <SignaturePad strokes={row.state === 'synced' ? [] : request.strokes || []} signature={server?.signature} disabled onChange={() => {}} />
          <Text size={12} color={colors.muted}>Flight index {server?.flight_reference || server?.flight_index || flight.id || 'assigned after sync'}</Text>
          {!!server?.fingerprint && <Text size={12} color={colors.muted}>SHA-256: {server.fingerprint}</Text>}
          {(server?.deliveries || []).map(delivery => <Text key={delivery.recipient}>{delivery.recipient === 'pilot' ? 'Pilot' : 'Instructor'}: {delivery.accepted_at ? 'Email sent' : delivery.failed ? 'Delivery needs retry' : 'Delivery pending'}</Text>)}
          {!!server && <View style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12
          }}>
            <PlatformActionButton title="Download / Print PDF" variant="text" disabled={busy} onPress={async () => {
              setBusy(true);
              let file;
              try {
                const response = await api.get(`/api/mobile/endorsements/${server.id}/pdf/`, {
                  responseType: 'arraybuffer'
                });
                file = new File(Paths.cache, `endorsement-${server.id}.pdf`);
                file.create({
                  overwrite: true
                });
                file.write(new Uint8Array(response.data));
                if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable');
                await Sharing.shareAsync(file.uri, {
                  mimeType: 'application/pdf',
                  UTI: 'com.adobe.pdf'
                });
              } catch {
                Alert.alert('PDF unavailable', 'Connect and try again. Your signed copy is also sent by email.');
              } finally {
                try {
                  file?.delete();
                } catch {/* Temporary copy cleanup only. */}
                setBusy(false);
              }
            }} />
            <PlatformActionButton title="Retry Pending Copies" variant="text" disabled={busy} onPress={async () => {
              setBusy(true);
              try {
                await api.post(`/api/mobile/endorsements/${server.id}/retry/`);
                setRefresh(value => value + 1);
              } catch {
                Alert.alert('Delivery pending', 'Connect and try again.');
              } finally {
                setBusy(false);
              }
            }} />
          </View>}
          <Text size={12} color={colors.muted}>{RESPONSIBILITY}</Text>
        </View>}
      </View>;
    })}
  </Card>;
}
