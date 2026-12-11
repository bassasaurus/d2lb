import React, {useState} from 'react';
import {Modal, Platform, Pressable, View, useWindowDimensions} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import moment from 'moment';
import AppTextInput from './AppTextInput';
import PlatformActionButton from './PlatformActionButton';
import {useAppTheme} from '../theme/ThemeProvider';
import {formatDate} from '../formatting/dates.mjs';

/**
 * Controlled calendar field; Android commits on Set, iOS supports Done or immediate selection.
 * @param {{value: string, onChange: (value: string) => void, onBlur?: () => void,
 *   isValid: boolean, testID?: string, commitOnSelection?: boolean, valueFormat?: string}} props
 */
export default function DateField({value, onChange, onBlur, isValid, testID,
  commitOnSelection = false, valueFormat = 'M/D/YYYY'}) {
  const {colors, isDark} = useAppTheme();
  const {fontScale} = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [calendarDate, setCalendarDate] = useState(new Date());
  const commit = date => {onChange(moment(date).format(valueFormat));setOpen(false);};
  return <>
    <Pressable testID={testID} onPress={() => {
      const parsed = moment(value, valueFormat, true);
      setCalendarDate(parsed.isValid() ? parsed.toDate() : new Date());
      setOpen(true);
    }}>
      <View pointerEvents="none"><AppTextInput isValid={isValid} value={formatDate(value, '')}
        onChangeText={onChange} placeholder="Select date" onBlur={onBlur} /></View>
    </Pressable>
    {open && Platform.OS === 'android' && <DateTimePicker value={calendarDate} mode="date" display="default"
      onChange={(event, date) => {setOpen(false);if (date && event.type === 'set') commit(date);}} />}
    {open && Platform.OS === 'ios' && <Modal animationType="slide" transparent visible onRequestClose={() => setOpen(false)}>
      <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)'}}>
        <View style={{width: '94%', maxWidth: 420, padding: 12, backgroundColor: colors.surface, borderRadius: 16}}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
            <PlatformActionButton variant="text" title="Cancel" onPress={() => setOpen(false)} />
            <PlatformActionButton variant="text" title="Done" onPress={() => commit(calendarDate)} />
          </View>
          <DateTimePicker value={calendarDate} mode="date" display={fontScale > 1.5 ? 'spinner' : 'inline'}
            themeVariant={isDark ? 'dark' : 'light'} style={{width: '100%', backgroundColor: colors.surface}}
            onValueChange={(_, date) => {if (commitOnSelection) commit(date);else setCalendarDate(date);}} />
        </View>
      </View>
    </Modal>}
  </>;
}
