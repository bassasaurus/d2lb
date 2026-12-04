import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from '../AppText';
import Text from '../AppText';
import AppTextInput from '../AppTextInput';

function LegControls({expanded,children}) {
  return expanded?<View style={{flexDirection:'row',alignItems:'flex-start'}}>{children}</View>:<>{children}</>;
}

export default function DurationFields({ values, errors, handleBlur, setFieldValue, styles, theme: STYLES, legs, fontScale=1 }) {
  const expanded=fontScale>1.3;
  const { addedDuration, setAddedDuration, legEntryVisible, setLegEntryVisible, setLegAdditions, lastLegAddition, canAddLeg } = legs;
  return (<><View
  style={{
    flexDirection: expanded?"column":"row",
  }}
>
  <View style={{ flexDirection: "column", flex: expanded?undefined:values.simulator ? 1 : 0.7 }}>
    <AppTextInput
      testID="flight-duration"
      isValid={errors.duration ? false : true}
      value={values.duration}
      onChangeText={(val) => {
        setFieldValue("duration", val);
        setLegAdditions([]);
      }}
      placeholder='##.#'
      accessibilityLabel="Duration"
      autoCorrect={false}
      keyboardType={"numeric"}
      clearButtonMode={"while-editing"}
      onBlur={() => {
        handleBlur("duration");
      }}
    ></AppTextInput>
    <View>
      {errors.duration ? (
        <Text style={styles.errors}>{errors.duration}</Text>
      ) : (
        <View>
          <AppText>Duration</AppText>
        </View>
      )}
    </View>
  </View>
  {!values.simulator && <LegControls expanded={expanded}>
    <TouchableOpacity accessibilityRole="button"
      accessibilityLabel={legEntryVisible ? 'Hide leg duration' : 'Show leg duration'}
      accessibilityState={{ expanded: legEntryVisible }}
      testID="flight-leg-plus"
      style={{ minWidth: 44, minHeight: 44, alignItems: 'center', paddingTop: 11 }}
      onPress={() => setLegEntryVisible(visible => !visible)}>
      <MaterialCommunityIcons name="plus" size={30}
        color={legEntryVisible && canAddLeg(values.duration) ? STYLES.black : STYLES.success} />
    </TouchableOpacity>
    <View pointerEvents={legEntryVisible ? 'auto' : 'none'}
      accessibilityElementsHidden={!legEntryVisible}
      importantForAccessibility={legEntryVisible ? 'auto' : 'no-hide-descendants'}
      style={{ flexDirection: 'column', flex: expanded?1:0.3, opacity: legEntryVisible ? 1 : 0 }}>
      <AppTextInput key={legEntryVisible ? 'leg-visible' : 'leg-hidden'} value={addedDuration}
        editable={legEntryVisible}
        isValid={!addedDuration || canAddLeg(values.duration)}
        placeholder="##.#" accessibilityLabel="Next Leg Duration"
        testID="flight-leg-duration" keyboardType="decimal-pad"
        autoFocus={legEntryVisible} onChangeText={setAddedDuration} />
      <AppText>Next leg</AppText>
    </View>
    <View style={{ width: 44 }}>
    {legEntryVisible && canAddLeg(values.duration) &&
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Add leg time to duration"
        testID="flight-leg-equals"
        style={{ minWidth: 44, minHeight: 44, alignItems: 'center', paddingTop: 11 }}
        onPress={() => {
        if (!canAddLeg(values.duration)) return;
        const total = ((Math.round(Number(values.duration) * 10)
          + Math.round(Number(addedDuration) * 10)) / 10).toFixed(1);
        setLegAdditions(history => [...history, { before: String(values.duration), total }]);
        setFieldValue('duration', total);
        setAddedDuration('');
        setLegEntryVisible(false);
        }}>
        <MaterialCommunityIcons name="equal" size={30} color={STYLES.success} />
      </TouchableOpacity>}
    </View>
    <View style={{ width: 44 }}>
    {lastLegAddition && String(values.duration) === lastLegAddition.total &&
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Undo added leg time"
        testID="flight-leg-undo"
        style={{ minWidth: 44, minHeight: 44, alignItems: 'center', paddingTop: 11, marginLeft: 'auto' }}
        onPress={() => {
          setFieldValue('duration', lastLegAddition.before);
          setLegAdditions(history => history.slice(0, -1));
        }}>
        <MaterialCommunityIcons name="undo" size={30} color={STYLES.danger} />
      </TouchableOpacity>}
    </View>
  </LegControls>}
</View>
  {!errors.duration && Number(values.duration) > 30 && Number(values.duration) <= 60 &&
    <AppText testID="flight-duration-review" accessibilityLiveRegion="polite" style={{ color: STYLES.muted, marginTop: 4 }}>
      Duration Exceeds 30 Hours. Please Verify.
    </AppText>}
  </>);
}
