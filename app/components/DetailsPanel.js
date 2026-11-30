import { useMemo } from 'react';
import React from "react";
import { View, StyleSheet } from "react-native";
import AppText from "./AppText";
import Mileage from './Mileage';
import { launchLabel } from '../forms/launchMethods.mjs';
import { useAppTheme } from '../theme/ThemeProvider';

function DetailsPanel({ route }) {
  const { styles: STYLES } = useAppTheme();
  const styles = useMemo(() => createStyles(STYLES), [STYLES]);
  const approaches = route.params.item.approaches;
  return (
    <View>
      {!!route.params.item.launch_method && <AppText style={{marginBottom: 8}}>Launch Method: {launchLabel(route.params.item.launch_method)}</AppText>}
      {route.params.item.simulator && <View style={{ marginBottom: 8 }}>
        <AppText weight="600">Aircraft Represented: {route.params.item.aircraft_type}</AppText>
        <AppText>{route.params.item.device_type || 'Sim (device type not recorded)'}{route.params.item.device_id ? ` · ${route.params.item.device_id}` : ''}</AppText>
        <AppText>Simulator time — excluded from aircraft flight totals.</AppText>
      </View>}
      {!route.params.item.simulator && <AppText style={{ marginBottom: 8 }}>Operating Rule: {route.params.item.operating_rule ? `Part ${route.params.item.operating_rule}` : Array.isArray(route.params.item.legacy_operating_rules) && route.params.item.legacy_operating_rules.length ? route.params.item.legacy_operating_rules.map(rule => `Part ${rule}`).join(' / ') : 'Not Recorded'}</AppText>}
      {/* third row */}
      <View style={styles.rowContainer}>
        <View style={styles.firstColumn}>
          <View style={styles.rowContainer}>
            <AppText size={16} color={STYLES.black}>
              Landings:{" "}
            </AppText>
            {route.params.item.landings_day ? (
              <AppText size={16} color={STYLES.black}>
                Day {route.params.item.landings_day}{" "}
              </AppText>
            ) : null}
            {route.params.item.landings_night ? (
              <AppText size={16} color={STYLES.black}>
                Night {route.params.item.landings_night}{route.params.item.night_full_stop_count != null ? ` (${route.params.item.night_full_stop_count} Full Stops)` : ''}{" "}
              </AppText>
            ) : null}
          </View>
        </View>
        <View style={styles.secondColumn}></View>
        <View style={styles.thirdColumn}>
          <AppText size={16} color={STYLES.black}>
            {route.params.item.instructor ? "  CFI" : ""}
          </AppText>
        </View>
      </View>
      {/* fourth row */}
      <View style={styles.rowContainer}>
        <View style={styles.firstColumn}>
          <View style={styles.rowContainer}>
            <AppText size={16} color={STYLES.black}>
              Conditions:{" "}
            </AppText>
            {route.params.item.night ? (
              <AppText size={16} color={STYLES.black}>
                Night {route.params.item.night}
                {"  "}
              </AppText>
            ) : null}
            {route.params.item.instrument ? (
              <AppText size={16} color={STYLES.black}>
                Inst {route.params.item.instrument}
                {"  "}
              </AppText>
            ) : null}
            {route.params.item.simulated_instrument ? (
              <AppText size={16} color={STYLES.black}>
                Hood {route.params.item.simulated_instrument}
                {"  "}
              </AppText>
            ) : null}
          </View>
        </View>
        <View style={styles.thirdColumn}>
          <AppText size={16} color={STYLES.black}>
            {route.params.item.cross_country ? "XC" : ""}
            {route.params.item.simulator ? "Sim" : ""}
          </AppText>
        </View>
      </View>
      <View style={styles.rowContainer}>
        <View style={styles.firstColumn}>
          <View style={styles.rowContainer}>
            <AppText size={16} color={STYLES.black}>
              Approaches:{" "}
            </AppText>
            {approaches.map((appr, index) => (
              <AppText size={16} color={STYLES.black} key={index}>
                {appr.approach_type + "-"}
                {appr.number + " "}
              </AppText>
            ))}
          </View>
        </View>
        <View style={styles.thirdColumn}>
          {route.params.item.hold ? <AppText size={16}>Holding</AppText> : null}
          {!!route.params.item.simulator && !!route.params.item.training_program && <AppText size={16}>Part {route.params.item.training_program}</AppText>}
          {route.params.item.intercepting_tracking ? <AppText size={16}>Intercepting and Tracking</AppText> : null}
        </View>
      </View>
      {/* fifth row */}
      <View style={styles.rowContainer}>
        <View style={styles.firstColumn}>
          <AppText size={16}>Remarks: {route.params.item.remarks}</AppText>
        </View>
      </View>
      {!route.params.item.simulator && <Mileage flight={route.params.item} />}
    </View>
  );
}

const createStyles = STYLES => StyleSheet.create({
  rowContainer: {
    flexDirection: "row",
    paddingBottom: 5,
  },
  firstColumn: {
    flex: 1.1,
    flexDirection: "column",
  },
  secondColumn: {
    flex: 2,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  thirdColumn: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-end",
  },
});

export default DetailsPanel;
