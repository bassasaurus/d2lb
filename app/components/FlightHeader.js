import { formatDate } from '../formatting/dates.mjs';
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import AppText from './AppText';
import LessonLock from './LessonLock';
import { useAppTheme } from '../theme/ThemeProvider';

// Compact at ordinary text sizes; stack the same details for larger accessibility text.
export default function FlightHeader({ index, locked = false, pendingSignoff = false, lessonRequired = false, date, type, reg, dur, route, crew }) {
  const { colors } = useAppTheme();
  const {fontScale}=useWindowDimensions();
  const expanded=fontScale>1.3;
  const dualReceived=crew?.split(' ').includes('Dual');
  const displayDate = formatDate(date, '');
  const split = displayDate.lastIndexOf(', ');
  const day = split >= 0 ? displayDate.slice(0, split) : displayDate;
  const year = split >= 0 ? displayDate.slice(split + 2) : '';
  return <View style={[styles.row,expanded && {flexDirection:'column',alignItems:'stretch'}]}>
    <View style={[styles.date,expanded && {width:undefined}]} accessible accessibilityLabel={index ? `Index ${index}, ${displayDate}${locked ? ", signed lesson, locked against editing" : ""}` : displayDate}>
      {!!index && <View style={styles.index}>
        <AppText size={11} color={colors.muted} style={styles.indexText} numberOfLines={1}>Index {index}</AppText>
      </View>}
      {expanded?<AppText size={16} color={colors.primary} weight="bold">{displayDate}</AppText>:<>
        <AppText size={16} color={colors.primary} weight="bold" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{day}</AppText>
        {!!year && <AppText size={16} color={colors.primary} weight="bold">{year}</AppText>}
      </>}
    </View>
    <View style={[styles.aircraft,expanded && {flex:undefined}]}>
      <AppText size={16} color={colors.primary} weight="bold" numberOfLines={expanded?undefined:1}
        adjustsFontSizeToFit={!expanded} minimumFontScale={0.75} style={expanded?undefined:styles.center}>{type}{' '}{reg}</AppText>
      {!!route && <AppText size={16} color={colors.text} numberOfLines={expanded?undefined:1} ellipsizeMode="middle"
        adjustsFontSizeToFit={!expanded} minimumFontScale={0.8} style={expanded?undefined:styles.center}>{route}</AppText>}
      {(pendingSignoff || lessonRequired) && <AppText size={12} color={colors.muted} style={[styles.center,{marginTop:4}]}>{pendingSignoff ? 'Pending Signoff' : 'Lesson Details Required'}</AppText>}
    </View>
    <View style={[styles.duration,dualReceived && !expanded && {width:76},expanded && {width:undefined,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8}]}>
      <AppText size={16} color={colors.primary} weight="bold" numberOfLines={expanded?undefined:1}
        adjustsFontSizeToFit={!expanded} minimumFontScale={0.8} style={styles.right}>{dur}</AppText>
      {!!crew && <View style={{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:4}}>
        <AppText size={dualReceived?16:undefined} numberOfLines={expanded || dualReceived?undefined:1} adjustsFontSizeToFit={!expanded && !dualReceived} minimumFontScale={0.75} style={[styles.right,{flexShrink:1}]}>{crew}</AppText>
        {dualReceived && locked && <LessonLock size={14*fontScale} />}
      </View>}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  date: { width: 78, flexShrink: 0 },
  index: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  indexText: { lineHeight: 14, includeFontPadding: false },
  aircraft: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  duration: { width: 50, flexShrink: 0, fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
});
