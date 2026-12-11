import {flightRouteParams} from '../flights/flightRecord.mjs';
import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Linking, Modal, Pressable, ScrollView, View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Text from '../components/AppText';
import Card from '../components/Card';
import {useAppTheme} from '../theme/ThemeProvider';
import {formatDate, formatDateTime} from '../formatting/dates.mjs';
import {flightScope, flightStore, tokenPartition} from '../storage/flights';
import {session} from '../auth/session';
import api from '../api/axiosConfig';
import {monitoring} from '../monitoring';
import {lessonApi} from '../lessons/lessonApi';
import {fetchFlightStatistics} from './flightStatistics.mjs';

const hours = value => value == null ? '—' : `${Number(value).toFixed(1)} hr`;
const integer = value => Number(value).toLocaleString('en-US', {maximumFractionDigits:0});
const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthLabel = value => {const [year,month] = value.split('-');return `${monthNames[Number(month)-1]} ${year}`;};
const signed = value => `${Number(value)>0?'+':''}${Number(value).toFixed(1)}`;
function StatCard({title,children,action}) { return <Card style={{marginBottom:12}}>{(title || action) && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginBottom:10}}><Text accessibilityRole="header" size={18} weight="600" style={{flexShrink:1}}>{title}</Text>{action}</View>}{children}</Card>; }
function Bars({rows,aircraft=false,onSelect}) {
  const {colors}=useAppTheme();
  const max=Math.max(1,...rows.map(row=>Number(row.hours)));
  return rows.map((row,index)=><View key={row.label} style={{marginBottom:10}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:4}}>{onSelect ? <Pressable accessibilityRole="link" accessibilityLabel={`${row.label} Routes`} accessibilityHint="Opens monthly Routes on the website" onPress={()=>onSelect(index)} style={{minHeight:44,justifyContent:'center',flexShrink:1}}><Text weight="600" color={colors.primary}>{row.label}</Text></Pressable> : <Text weight="600" style={{flexShrink:1}}>{row.label}</Text>}<Text>{hours(row.hours)}{aircraft?` · ${Number(row.percent).toFixed(1)}%`:''}</Text></View>
    <View accessible={false} style={{height:8,backgroundColor:colors.border,borderRadius:4,overflow:'hidden'}}><View style={{height:8,width:`${Number(row.hours)/max*100}%`,backgroundColor:colors.primary,borderRadius:4}} /></View>
  </View>);
}
export default function FlightStatistics({navigation,refreshToken}) {
  const {colors}=useAppTheme(),focused=useIsFocused();
  const [year,setYear]=useState(null),[report,setReport]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[picker,setPicker]=useState(false),[retry,setRetry]=useState(0),[opening,setOpening]=useState(false),[distanceUnit,setDistanceUnit]=useState(null);
  const active=useRef(false),loadVersion=useRef(0),reportYear=useRef(null);
  useEffect(()=>{
    if(!focused)return;
    active.current=true;const version=++loadVersion.current,controller=new AbortController();
    setBusy(true);setError('');setOpening(false);
    if(reportYear.current!==year)setReport(null);
    reportYear.current=year;
    (async()=>{
      const partition=await tokenPartition(),token=await session.getToken(),scope=await flightScope(),store=await flightStore();
      const current=async()=>active.current && loadVersion.current===version && await tokenPartition()===partition;
      const data=await fetchFlightStatistics({store,scope,year,isCurrent:current,onCached:setReport,
        fetchSnapshot:async()=>(await api.get('/api/mobile/flight-statistics/',{params:year?{year}:{},signal:controller.signal,pinnedToken:token})).data});
      if(data && await current())setReport(data);
    })().catch(failure=>{
      if(active.current && loadVersion.current===version && failure.code!=='ERR_CANCELED') {
        setError(failure.response?.status===404?'Statistics Are Temporarily Unavailable. Please Try Again.':'Could Not Update Stats. Saved Results May Be Out of Date.');
        monitoring.report(failure,{resource:'flight-statistics',action:'download',phase:'failed'});
      }
    }).finally(()=>{if(active.current && loadVersion.current===version)setBusy(false);});
    return()=>{active.current=false;controller.abort();};
  },[year,retry,refreshToken,focused]);
  const openFlight=async(flightId)=>{
    if(opening)return;setOpening(true);setError('');
    try {const client=await lessonApi(),item=await client.progressFlight(flightId);
      if(active.current && await client.current())navigation.navigate('StatsFlightDetail',{...flightRouteParams(item),statsPreview:true});
    } catch {if(active.current)setError('Could Not Open This Flight. Retry When Connected.');}
    finally {if(active.current)setOpening(false);}
  };
  const webRoutes=async(path)=>{try {await Linking.openURL(`${api.defaults.baseURL.replace(/\/$/,'')}/flights/routes/${path}`);}catch{setError('Could Not Open Routes on the Website.');}};
  const link=(label,onPress,hint)=><Pressable accessibilityRole="link" accessibilityHint={hint} disabled={opening} onPress={onPress} style={{minHeight:44,justifyContent:'center'}}><Text color={colors.primary}>{label}</Text></Pressable>;
  return <View>
    {!!error && <Card style={{marginBottom:12}}><Text color={colors.danger} accessibilityLiveRegion="polite">{error}</Text><Pressable accessibilityRole="button" onPress={()=>setRetry(n=>n+1)} style={{minHeight:44,justifyContent:'center'}}><Text color={colors.primary}>Retry</Text></Pressable></Card>}
    {busy && <ActivityIndicator color={colors.primary} accessibilityLabel="Updating Stats" style={{marginVertical:8}} />}
    {report && <>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:12}}>
        <Text size={18} weight="700" accessibilityRole="header" style={{flex:1}}>{report.summary.flights} Flights · {hours(report.summary.hours)} · {report.year}</Text>
        <Pressable testID="statistics-year-picker" accessibilityRole="button" accessibilityLabel={`Select Statistics Year, ${report.year}`} onPress={()=>setPicker(true)} style={{minHeight:44,paddingHorizontal:12,borderWidth:1,borderColor:colors.border,borderRadius:8,flexDirection:'row',alignItems:'center',gap:8}}><Text>{report.year}</Text><MaterialCommunityIcons name="chevron-down" size={20} color={colors.muted}/></Pressable>
      </View>
      <StatCard title="Year-over-Year Flying">
        <Text size={12} color={colors.muted} style={{marginBottom:12}}>Jan 1–{formatDate(report.comparison.cutoff)} Compared With Jan 1–{formatDate(report.comparison.previous_cutoff)}.</Text>
        {report.comparison.rows.map(row=><View key={row.label} style={{marginBottom:12}}><Text weight="600">{row.label}</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,marginTop:4}}>
            <View><Text size={12} color={colors.muted}>{report.comparison.previous_year}</Text><Text>{row.unit?hours(row.previous):row.previous}</Text></View>
            <View><Text size={12} color={colors.muted}>{report.year}</Text><Text>{row.unit?hours(row.current):row.current}</Text></View>
            <View><Text size={12} color={colors.muted}>Change</Text><Text>{row.unit?`${signed(row.difference)} hr`:`${Number(row.difference)>0?'+':''}${row.difference}`}</Text><Text size={12} color={colors.muted}>{row.percent==null?'No Prior-Year Baseline':`${signed(row.percent)}%`}</Text></View>
          </View></View>)}
      </StatCard>
      <StatCard>
        <Text accessibilityRole="header" size={18} weight="600">Highest-Hour Month</Text><Text size={26} weight="600">{hours(report.career.highest_month?.hours)}</Text>
        {report.career.highest_month && <>{link(monthLabel(report.career.highest_month.month),()=>webRoutes(`${report.career.highest_month.month.slice(0,4)}/${['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'][Number(report.career.highest_month.month.slice(5,7))-1]}/`),'Opens monthly Routes on the website')}<Text size={12} color={colors.muted}>{report.career.highest_month.flights} Flights</Text></>}
        <Text accessibilityRole="header" size={18} weight="600" style={{marginTop:12}}>Busiest Year</Text><Text size={26} weight="600">{hours(report.career.busiest_year?.hours)}</Text>
        {report.career.busiest_year && <>{link(String(report.career.busiest_year.year),()=>webRoutes(`${report.career.busiest_year.year}/`),'Opens yearly Routes on the website')}<Text size={12} color={colors.muted}>{report.career.busiest_year.flights} Flights</Text></>}
        <Text accessibilityRole="header" size={18} weight="600" style={{marginTop:12}}>Unique Airports Visited</Text><Text size={26} weight="600">{report.career.airport_count}</Text>
      </StatCard>
      <StatCard title="Monthly Hours" action={<Text size={12} color={colors.muted} style={{flexShrink:1}}>{hours(report.summary.hours)} in {report.year}</Text>}><Bars rows={report.months} onSelect={index=>webRoutes(`${report.year}/${monthNames[index].slice(0,3).toLowerCase()}/`)}/></StatCard>
      <StatCard title="Average Flight Duration"><Text size={26} weight="600">{hours(report.summary.average)}</Text><Text size={12} color={colors.muted}>Across {report.summary.flights} Dated Flights in {report.year}.</Text>
        {report.longest && <><Text weight="600" style={{marginTop:10}}>Longest</Text>{link(`${hours(report.longest.duration)} - ${report.longest.route}`,()=>openFlight(report.longest.pk))}<Text weight="600">Shortest</Text>{link(`${hours(report.shortest.duration)} - ${report.shortest.route}`,()=>openFlight(report.shortest.pk))}</>}
      </StatCard>
      <StatCard title="Airport Activity"><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:12}}><View style={{flex:1}}><Text size={26} weight="600">{report.airport_count}</Text><Text color={colors.muted}>Airports Visited</Text><Text size={26} weight="600" style={{marginTop:12}}>{report.new_airports}</Text><Text color={colors.muted}>First Visits in {report.year}</Text></View>
        {!!report.new_airport_list.length && <View style={{width:'55%',alignItems:'flex-end'}}><Text size={12} color={colors.muted}>New Airports</Text><View style={{alignSelf:'stretch',flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',columnGap:8}}>{report.new_airport_list.map(airport=><Pressable key={airport.id} accessibilityRole="link" accessibilityLabel={airport.code} accessibilityHint={`${airport.name}, first-visit flight`} disabled={opening} onPress={()=>openFlight(airport.first_flight_pk)} style={{minWidth:44,minHeight:44,paddingHorizontal:4,alignItems:'center',justifyContent:'center'}}><Text color={colors.primary}>{airport.code}</Text></Pressable>)}</View></View>}
      </View></StatCard>
      <StatCard title="Top 10 Most-Visited Airports">{report.top_airports.map((airport,index)=><View key={airport.id} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:colors.border}}><Text color={colors.muted}>{index+1}</Text><View style={{flex:1}}><Text weight="600">{airport.code}</Text><Text size={12} color={colors.muted}>{airport.name}</Text></View><Text>{airport.visits} Visits</Text></View>)}
        {!report.top_airports.length && <Text color={colors.muted}>No Resolved Airport Visits for This Year.</Text>}
        {!!report.unresolved_routes && <Text size={12} color={colors.muted} style={{marginTop:8}}>{report.unresolved_routes} Flights Contain Unresolved Route Identifiers; Only Resolved Airports Are Counted.</Text>}
      </StatCard>
      <StatCard title="Aircraft Mix">{report.aircraft.length?<Bars rows={report.aircraft} aircraft/>:<Text color={colors.muted}>No Aircraft Flights Logged for This Year.</Text>}</StatCard>
      {report.distance && <StatCard title="Distance" action={report.distance.values && (<View accessibilityRole="tablist" accessibilityLabel="Distance Units" style={{flexDirection:'row',borderWidth:1,borderColor:colors.border,borderRadius:6,overflow:'hidden'}}>
              {[['nm','NM'],['mi','mi'],['km','km']].map(([unit,label])=><Pressable key={unit} accessibilityRole="tab" accessibilityLabel={`Distance in ${label}`} accessibilityState={{selected:(distanceUnit || report.distance.unit || 'nm')===unit}} onPress={()=>setDistanceUnit(unit)} style={{minWidth:34,minHeight:36,alignItems:'center',justifyContent:'center',backgroundColor:(distanceUnit || report.distance.unit || 'nm')===unit?colors.drawerSelected:'transparent'}}><Text size={12}>{label}</Text></Pressable>)}
            </View>)}><Text size={26} weight="600">{report.distance.values?.[distanceUnit || report.distance.unit || 'nm'] || report.distance.formatted}</Text><Text size={12} color={colors.muted}>Across {report.distance.flights} Flights in {report.year}.</Text>
        {[['Around Earth',`${Number(report.distance.earth_laps).toFixed(1)} Times`],['To the Moon',`${Number(report.distance.moon_percent).toFixed(2)}%`],['To the Sun',`${Number(report.distance.sun_percent).toFixed(4)}%`],['Bananas, End to End',integer(report.distance.bananas)],['Average Bananas per Flight',integer(report.distance.average_bananas)]].map(([label,value])=><View key={label} style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:8,paddingVertical:8,borderBottomWidth:1,borderBottomColor:colors.border}}><Text color={colors.muted} style={{flexShrink:1}}>{label}</Text><Text>{value}</Text></View>)}
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8,paddingTop:4}}>
          <Text color={colors.muted}>Lifetime Distance</Text>
          <View style={{flexDirection:'row',alignItems:'center',gap:8,marginLeft:'auto'}}>
<Text>{report.distance.lifetime_values?.[distanceUnit || report.distance.unit || 'nm'] ? `${report.distance.lifetime_values[distanceUnit || report.distance.unit || 'nm']} ${{nm:'NM',mi:'mi',km:'km'}[distanceUnit || report.distance.unit || 'nm']}` : report.distance.lifetime_formatted || '—'}</Text>
          </View>
        </View>
        {!!report.distance.local_flights && <Text size={12} color={colors.muted} style={{marginTop:8}}>{report.distance.local_flights} Local Flights Estimated at 40 mi Each.</Text>}
        {!!report.distance.unavailable && <Text size={12} color={colors.muted} style={{marginTop:8}}>{report.distance.unavailable} Flights Excluded Due to Unresolved Airports or Missing Coordinates.</Text>}
      </StatCard>}
      <Text size={12} color={colors.muted}>Downloaded {formatDateTime(report.downloaded_at)}</Text>
    </>}
    <Modal visible={picker} transparent animationType="fade" onRequestClose={()=>setPicker(false)}><View style={{flex:1,justifyContent:'center',backgroundColor:'#0008',padding:24}}><Card style={{maxHeight:'75%'}}><Text size={18} weight="600">Select Year</Text><ScrollView>{report?.years.map(value=><Pressable key={value} testID={`statistics-year-${value}`} accessibilityRole="button" accessibilityState={{selected:report.year===value}} onPress={()=>{setPicker(false);setYear(value);}} style={{padding:12,minHeight:44,backgroundColor:report.year===value?colors.drawerSelected:'transparent'}}><Text>{value}</Text></Pressable>)}</ScrollView><Pressable accessibilityRole="button" onPress={()=>setPicker(false)} style={{minHeight:44,justifyContent:'center'}}><Text color={colors.primary}>Cancel</Text></Pressable></Card></View></Modal>
  </View>;
}
