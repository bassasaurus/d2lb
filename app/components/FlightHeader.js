import { formatDate } from '../formatting/dates.mjs';
import React, {useState} from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import AppText from './AppText';
import LessonLock from './LessonLock';
import { useAppTheme } from '../theme/ThemeProvider';

// Compact at ordinary text sizes; stack the same details for larger accessibility text.
export default function FlightHeader({ accentText = false, index, syncIndicator, locked = false, pendingSignoff = false, lessonRequired = false, wrapRoute = false, date, type, reg, dur, route, crew }) {
  const { colors } = useAppTheme();
  const secondaryColor = accentText ? colors.primary : colors.muted;
  const {fontScale}=useWindowDimensions();
  const expanded=fontScale>1.3;
  const [yearWidth,setYearWidth]=useState(null);
  const displayDate = formatDate(date, '');
  const split = displayDate.lastIndexOf(', ');
  const day = split >= 0 ? displayDate.slice(0, split) : displayDate;
  const year = split >= 0 ? displayDate.slice(split + 2) : '';
  return <View style={[styles.row,expanded && {flexDirection:'column',alignItems:'stretch'}]}>
    <View style={[styles.date,expanded && {width:undefined}]} accessible={!syncIndicator} accessibilityLabel={index ? `Index ${index}, ${displayDate}${locked ? ", signed lesson, locked against editing" : ""}` : displayDate}>
      {expanded?<AppText size={16} color={colors.primary} weight="bold">{displayDate}</AppText>:<>
        <AppText size={16} color={colors.primary} weight="bold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{day}</AppText>
        {!!year && <AppText size={16} color={colors.primary} weight="bold" style={{alignSelf:'flex-start'}} onLayout={event=>setYearWidth(event.nativeEvent.layout.width)}>{year}</AppText>}
      </>}
      {(!!index || syncIndicator) && <View style={styles.index}>
        {syncIndicator ? <View style={{width:yearWidth || 40*fontScale}}>{syncIndicator}</View> : <AppText size={11} color={secondaryColor} style={styles.indexText} numberOfLines={1}>{index}</AppText>}
        {locked && <LessonLock size={11*fontScale} color={accentText ? colors.primary : undefined} />}
      </View>}
    </View>
    <View style={[styles.aircraft,expanded && {flex:undefined}]}>
      <AppText size={16} color={colors.primary} weight="bold" numberOfLines={expanded?undefined:1}
        adjustsFontSizeToFit={!expanded} minimumFontScale={0.75} style={expanded?undefined:styles.center}>{type}{' '}{reg}</AppText>
      {!!route && <AppText size={16} color={accentText ? colors.primary : colors.text} numberOfLines={expanded || wrapRoute?undefined:1} ellipsizeMode="middle"
        adjustsFontSizeToFit={!expanded && !wrapRoute} minimumFontScale={0.8} style={expanded?undefined:styles.center}>{route}</AppText>}
      {(pendingSignoff || lessonRequired) && <AppText size={12} color={secondaryColor} style={[styles.center,{marginTop:4}]}>{pendingSignoff ? 'Pending Signoff' : 'Lesson Details Required'}</AppText>}
    </View>
    <View style={[styles.duration,expanded && {width:undefined,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8}]}>
      <AppText size={16} color={colors.primary} weight="bold" numberOfLines={expanded?undefined:1}
        adjustsFontSizeToFit={!expanded} minimumFontScale={0.8} style={styles.right}>{dur}</AppText>
      {!!crew && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:4}}>
        <AppText size={14} color={accentText ? colors.primary : undefined} style={[styles.right,{flexShrink:1}]}>{crew}</AppText>
      </View>}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 5 },
  date: { width: 78, flexShrink: 0, alignSelf: 'stretch' },
  index: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 'auto', paddingTop: 4 },
  indexText: { lineHeight: 14, includeFontPadding: false },
  aircraft: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  duration: { width: 76, flexShrink: 0, fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
});
