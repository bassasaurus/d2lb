import {flightRouteParams} from '../flights/flightRecord.mjs';
import {useIsFocused} from '@react-navigation/native';
import React,{useEffect,useRef,useState} from 'react';
import {Linking,Pressable,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import Card from '../components/Card';
import Text from '../components/AppText';
import Checkbox from '../components/Checkbox';
import PlatformActionButton from '../components/PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {lessonApi} from '../lessons/lessonApi';

export default function CertificateProgress({navigation,refreshToken}) {
  const {colors}=useAppTheme();const focused=useIsFocused();
  const [selection,setSelection]=useState({category:'A',aircraft_class:'',pathway:''});
  const [data,setData]=useState(null),[open,setOpen]=useState({}),[showNotes,setShowNotes]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  const active=useRef(false),generation=useRef(0),working=useRef(false),loadedSelection=useRef(null);
  const category=selection.category,aircraftClass=selection.aircraft_class,pathway=selection.pathway;
  useEffect(()=>{
    if(!focused)return;
    active.current=true;const version=++generation.current,controller=new AbortController();
    const selectionKey=JSON.stringify([category,aircraftClass,pathway]);
    if(loadedSelection.current!==selectionKey){setData(null);loadedSelection.current=selectionKey;}
    setError('');setBusy('');
    (async()=>{const client=await lessonApi(),result=await client.certificateProgress({category,aircraft_class:aircraftClass,pathway},controller.signal);
      if(active.current && generation.current===version && await client.current())setData(result);
    })().catch(failure=>{if(active.current && generation.current===version && failure.code!=='ERR_CANCELED')setError('Could Not Load Certificate Progress. Retry When Connected.');});
    return()=>{active.current=false;controller.abort();};
  },[category,aircraftClass,pathway,retry,focused,refreshToken]);
  const confirm=async(row)=>{
    if(working.current || !data)return;working.current=true;setBusy(row.key);setError('');
    const version=generation.current;
    try{const client=await lessonApi(),result=await client.confirmRequirement({category:data.category,aircraft_class:data.aircraft_class,pathway:data.pathway,requirement:row.key,action:row.manual?'clear':'complete'});
      if(active.current && version===generation.current && await client.current())setData(result);
    }catch{if(active.current && version===generation.current)setError('Confirmation Was Not Saved. Retry When Connected.');}
    finally{working.current=false;if(active.current)setBusy('');}
  };
  const openFlight=async(flight)=>{
    if(working.current)return;working.current=true;setBusy(`flight:${flight.pk}`);setError('');
    try{const client=await lessonApi(),item=await client.progressFlight(flight.pk);
      if(active.current && await client.current())navigation.navigate('ProgressFlightDetail',{...flightRouteParams(item),progressPreview:true});
    }catch{if(active.current)setError('Could Not Open This Flight. Retry When Connected.');}
    finally{working.current=false;if(active.current)setBusy('');}
  };
  const choices=(label,items,value,select)=><View style={{marginBottom:12}}><Text weight="600">{label}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{items.map(([key,name])=><Checkbox key={key} role="radio" label={name} multiline isChecked={key===value} disabled={!!busy} onPress={()=>select(key)} />)}</View></View>;
  return <View>
    {!!error && <Card style={{marginBottom:8}}><Text color={colors.danger} accessibilityLiveRegion="polite">{error}</Text><PlatformActionButton title="Retry" variant="text" onPress={()=>setRetry(v=>v+1)} disabled={!!busy} /></Card>}
    {!data && !error && <Card><Text>Loading Certificate Progress…</Text></Card>}
    {data && <>
      <Card style={{marginBottom:8}}>
        {choices('Category',data.categories,data.category,key=>setSelection({category:key,aircraft_class:'',pathway:''}))}
        {!!data.classes.length && choices('Class',data.classes,data.aircraft_class,key=>setSelection({category:data.category,aircraft_class:key,pathway:''}))}
        {!!data.pathways.length && choices('Experience Path',data.pathways,data.pathway,key=>setSelection({category:data.category,aircraft_class:data.aircraft_class,pathway:key}))}
        <PlatformActionButton title={showNotes?"Hide Calculation Notes":"Calculation Notes"} variant="text" onPress={()=>setShowNotes(value=>!value)} />
        {showNotes && <Text size={13} color={colors.muted}>{data.note}</Text>}
      </Card>
      {!!data.unsupported.length && <Card style={{marginBottom:8}}><Text color={colors.muted}>No Part 61 Checklist for This Selection: {data.unsupported.join(", ")}.</Text></Card>}
      {data.sections.map(section=><Card key={section.key} style={{marginBottom:8}}>
        <Pressable testID={`certificate-section-${section.key}`} accessibilityLabel={section.title} accessibilityRole="button" accessibilityState={{expanded:!!open[section.key]}} onPress={()=>setOpen(v=>({...v,[section.key]:!v[section.key]}))}
          style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:44}}>
          <Text weight="600" style={{flex:1}}>{section.title}</Text>
          {section.complete && <MaterialCommunityIcons name="check-bold" size={22} color={colors.success || colors.selectedText} accessibilityLabel="Complete" />}
          <MaterialCommunityIcons accessible={false} name={open[section.key]?'chevron-up':'chevron-down'} color={colors.text} size={22} />
        </Pressable>
        {open[section.key] && <>
          <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:12,marginVertical:8}}><PlatformActionButton title="FAA Requirements" variant="link" style={{paddingHorizontal:0,justifyContent:'flex-start'}} onPress={()=>Linking.openURL(section.source_url)} /><PlatformActionButton title="Eligibility" variant="link" style={{paddingHorizontal:0,marginLeft:'auto',justifyContent:'flex-end'}} onPress={()=>Linking.openURL(section.eligibility_url)} /></View>
          {section.rows.map(row=><View key={row.key} style={{borderTopWidth:1,borderTopColor:colors.border,paddingVertical:12,gap:6}}>
            {row.is_test_confirmation?<Checkbox label={row.label} multiline isChecked={row.manual} disabled={!!busy} onPress={()=>confirm(row)} />:<>
              <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}><Text weight="600" style={{flexGrow:1,flexBasis:180}}>{row.label}</Text>{row.met?<MaterialCommunityIcons name="check-bold" size={20} color={colors.success || colors.selectedText} accessibilityLabel="Met" />:<Text color={row.review?colors.warning:colors.muted}>{row.review?'Confirmation Required':row.remaining?`${row.remaining} Needed`:'—'}</Text>}</View>
              {!!row.required && <Text>{row.required}</Text>}<Text color={colors.muted}>Logged: {row.logged}</Text>
              {!!row.note && <Text size={13} color={colors.muted}>{row.note}</Text>}
              {[row.flight,...row.other_flights].filter(Boolean).map(flight=><PlatformActionButton key={flight.pk} title={`Index ${flight.logbook_number} · ${flight.route}`} variant="link" disabled={!!busy} onPress={()=>openFlight(flight)} />)}
              {row.can_mark && <PlatformActionButton title={busy===row.key?'Saving…':row.manual?'Confirmed':'Mark Completed'} variant="text" disabled={!!busy} onPress={()=>confirm(row)} />}
            </>}
          </View>)}
        </>}
      </Card>)}
    </>}
  </View>;
}
