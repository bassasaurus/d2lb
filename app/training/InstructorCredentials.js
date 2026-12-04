import React,{useState} from 'react';
import {View} from 'react-native';
import Text from '../components/AppText';
import AppTextInput from '../components/AppTextInput';
import Checkbox from '../components/Checkbox';
import MonthYearPicker from '../settings/MonthYearPicker';
import PrimaryActionButton from '../components/PrimaryActionButton';
import {useAppTheme} from '../theme/ThemeProvider';

export default function InstructorCredentials({fields,onSubmit}) {
  const {colors}=useAppTheme();
  const [values,setValues]=useState(()=>Object.fromEntries(fields.map(field=>[field.name,field.value || ''])));
  const [busy,setBusy]=useState(false),[errors,setErrors]=useState({}),[message,setMessage]=useState('');
  const edit=(name,value)=>{setValues(current=>({...current,[name]:value}));setErrors({});setMessage('');};
  const submit=async()=>{setBusy(true);setMessage('');try{await onSubmit(values);}catch(error){setErrors(error.response?.data?.errors || {});setMessage(error.response?.data?.detail || 'Could Not Confirm Instructor Details. Retry When Connected.');}finally{setBusy(false);}};
  return <><Text size={20} weight="600">Instructor Details</Text><Text>Enter Your Credentials, Then Review Before Signing.</Text>
    {fields.map(field=><View key={field.name} style={{marginTop:8}}><Text weight="600" style={{marginBottom:4}}>{field.label}</Text>
      {field.type==='month'?<MonthYearPicker label={field.label} value={values[field.name]} disabled={busy} invalid={!!errors[field.name] || (field.required && !values[field.name])} onChange={value=>edit(field.name,value)} />
        :field.choices?.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{field.choices.filter(([key])=>key).map(([key,label])=><Checkbox key={key} label={label} role="radio" multiline isChecked={values[field.name]===key} disabled={busy} onPress={()=>edit(field.name,key)} />)}</View>
          :<AppTextInput testID={`instructor-credentials-${field.name}`} accessibilityLabel={field.label} value={values[field.name]} editable={!busy} isValid={!errors[field.name] && (!field.required || Boolean(values[field.name]?.trim()))} returnKeyType="done" blurOnSubmit maxLength={field.max_length || undefined} autoCapitalize={field.name.includes('certificate')?'characters':'words'} onChangeText={value=>edit(field.name,field.name.includes('certificate')?value.toUpperCase():value)} />}
      {!!errors[field.name] && <Text color={colors.danger}>{errors[field.name].join(' ')}</Text>}
    </View>)}
    {!!message && <Text color={colors.danger} accessibilityLiveRegion="polite">{message}</Text>}
    <PrimaryActionButton title={busy?'Checking…':'Review Endorsement'} disabled={busy || fields.some(field=>field.required && !values[field.name])} onPress={submit} />
  </>;
}
