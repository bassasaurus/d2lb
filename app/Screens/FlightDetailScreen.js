import { lessonEntryTitle, flightLessonRequired } from '../lessons/lessonWorkflow.mjs';
import PlatformActionButton from '../components/PlatformActionButton';
import { flightIndex, flightHasSignedLesson, flightLessonPending } from '../forms/flightIndex.mjs';
import useFlightLessonStatus from '../api/useFlightLessonStatus';
import RecordIssue from '../components/RecordIssue';
import RecordSyncIndicator from '../components/RecordSyncIndicator';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Card from '../components/Card';
import { ScrollView } from '../components/OverflowLists';
import { routeFitCoordinates, routeMapPadding, validCoordinate } from '../maps/routeBounds.mjs';
import FlightHeader from '../components/FlightHeader';
import { flightCrewLabel } from '../forms/flightRoles.mjs';
import { sessionIdentifier } from '../forms/simulatorEntry.mjs';
import { CARD_RADIUS } from '../theme/layout.mjs';
import { useMemo } from 'react';
import React, { useRef, useState, useEffect } from "react";
import MapView, { Callout, Marker, Polyline } from "react-native-maps";
import { StyleSheet, View, Alert } from "react-native";

import { AppearanceTextScope, useAppTheme } from '../theme/ThemeProvider';
import { flightStore, flightScope } from "../storage/flights";
import AppText from "../components/AppText";
import DetailsPanel from "../components/DetailsPanel";
import MapDistanceOverlay from "../components/MapDistanceOverlay";
import { DARK_MAP_STYLE } from "../theme/mapStyle";
import RecordActions from "../components/RecordActions";





function FlightDetailScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { styles: STYLES, colors, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(STYLES), [STYLES]);
  const mapRef = useRef(null);
  const deleting = useRef(false);
  const localId = route.params.item.local_id;
  const [scope, setScope] = useState(null);
  const [viewportHeight, setViewportHeight] = useState(0);
  useFlightLessonStatus({ flightId: route.params.item.id, onChange: records => {
    const current = records.find(row => row.local_id === localId);
    if (current) navigation.setParams({ item: current });
  } });
  useFocusEffect(React.useCallback(() => {
    let active = true;
    const reload = async () => {
      const account = await flightScope();
      const current = (await (await flightStore()).list(account)).find(row => row.local_id === localId);
      if (active) setScope(account);
      if (active && current) navigation.setParams({ item: current });
    };
    reload().catch(() => {});
    return () => { active = false; };
  }, [localId, navigation]));

  const [mapReady, setMapReady] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const markers = (route.params.item.app_markers || []).filter(marker => validCoordinate(marker.coordinates));
  const polylines = (route.params.item.app_polylines?.coordinates || []).filter(validCoordinate);
  const fitKey = JSON.stringify(routeFitCoordinates(polylines, markers));
  const fitCoordinates = useMemo(() => JSON.parse(fitKey), [fitKey]);
  const hasMap = !route.params.item.simulator && fitCoordinates.length > 0;
  useEffect(() => {
    if (!mapReady || !mapSize.width || !mapSize.height || !hasMap) return;
    let active = true;
    requestAnimationFrame(() => {
      if (!active || !mapRef.current) return;
      if (fitCoordinates.length === 1) {
        mapRef.current.animateToRegion({ ...fitCoordinates[0], latitudeDelta: 0.05, longitudeDelta: 0.05 }, 0);
      } else {
        mapRef.current.fitToCoordinates(fitCoordinates, {
          edgePadding: routeMapPadding(mapSize.width, mapSize.height), animated: false,
        });
      }
    });
    return () => { active = false; };
  }, [mapReady, mapSize.width, mapSize.height, fitCoordinates, hasMap]);

  const deleteItem = async () => {
    if (deleting.current) return;
    deleting.current = true;
    try {
      const account=await flightScope();
      if (!scope || account!==scope) throw new Error('Account Changed.');
      await (await flightStore()).remove(account, localId, route.params.item);
      navigation.popTo("FlightList", { deletedFlightId: localId });
    } catch (error) {
      Alert.alert("Flight not deleted", "Please try again.");
    } finally {
      deleting.current = false;
    }
  };

  const showAlert = () =>
    Alert.alert("Are you sure?", "This can't be undone", [
      {
        text: "Delete",
        style: "destructive",
        onPress: deleteItem,
      },
      { text: "Cancel", style: "cancel" },
    ]);

  return (
    <View testID="flight-detail" style={styles.container}>
      <View onLayout={event => setViewportHeight(event.nativeEvent.layout.height)} style={{ flex: 1, padding: 12, gap: 8 }}>
        <Card compact>
          <FlightHeader accentText wrapRoute index={flightIndex(route.params.item)} locked={flightHasSignedLesson(route.params.item)}
            lessonRequired={flightLessonRequired(route.params.item)}
            pendingSignoff={flightLessonPending(route.params.item) && !flightHasSignedLesson(route.params.item)}
            date={route.params.item.date} type={route.params.item.aircraft_type}
            reg={sessionIdentifier(route.params.item)} dur={route.params.item.duration}
            route={route.params.item.route} crew={flightCrewLabel(route.params.item)} />
          <RecordIssue item={route.params.item} kind="flight" navigation={navigation} />
          <RecordSyncIndicator item={route.params.item} scope={scope} />
        </Card>
        <ScrollView testID="flight-details-scroll" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
          <AppearanceTextScope><DetailsPanel route={route} style={{ flexGrow: 1 }} showMileage={!hasMap} /></AppearanceTextScope>
        </ScrollView>

      {hasMap && <View style={[styles.mapView, { height: viewportHeight ? Math.min(250, viewportHeight * 0.4) : 250, flexShrink: 0 }]}>
        <MapView
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          customMapStyle={isDark ? DARK_MAP_STYLE : []}
          userInterfaceStyle={isDark ? "dark" : "light"}
          ref={mapRef}
          onMapReady={() => setMapReady(true)}
          onLayout={event => {
            const { width, height } = event.nativeEvent.layout;
            setMapSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
          }}
          maxZoomLevel={14}
          toolbarEnabled={false}
        >
          {markers.map((marker) => (
            <Marker
              key={marker.key}
              coordinate={marker.coordinates}
              accessibilityLabel={marker.title}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={[styles.airportLabel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <AppText numberOfLines={1} size={11} weight="600" color={colors.primary}>
                  {marker.iata || marker.icao || marker.title}
                </AppText>
              </View>
              <Callout tooltip style={{ width: 180 }}>
                <View style={[styles.airportCallout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <AppText size={12} color={colors.text} style={{ lineHeight: 16 }}>{marker.title || marker.iata || marker.icao}</AppText>
                </View>
              </Callout>
            </Marker>
          ))}

          <Polyline
            strokeColor={STYLES.blue}
            strokeWidth={2}
            geodesic={true}
            coordinates={polylines}
          />
        </MapView>
        <MapDistanceOverlay flight={route.params.item} width={mapSize.width} />
      </View>

      }
      </View>
        <View style={{ paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 8) }}>
          <Card style={{ paddingVertical: 4 }}>
          {(route.params.progressPreview || route.params.statsPreview) ? <PlatformActionButton title={route.params.statsPreview ? 'Back to Stats' : 'Back to Certificate Progress'} variant="text"
            onPress={() => navigation.goBack()} /> : <>
          <PlatformActionButton title={lessonEntryTitle(route.params.item)} variant="text"
            style={{ marginVertical: 0, minHeight: 44, paddingVertical: 6 }}
            onPress={() => navigation.navigate('LessonDetails', { localId, startNew: lessonEntryTitle(route.params.item) === 'Add Lesson Details' })} />
          <RecordActions compact recordName="flight" locked={flightHasSignedLesson(route.params.item)} pending={flightLessonPending(route.params.item)}
            onDelete={showAlert}
            onUpdate={() => navigation.navigate("FlightUpdate", { item: route.params.item })} />
          </>}
          </Card>
        </View>
    </View>
  );
}

const createStyles = STYLES => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: STYLES.itemBackground,
    flexDirection: "column",
    justifyContent: "flex-start",
  },
  mapView: { borderRadius: CARD_RADIUS, borderWidth: 1, borderColor: STYLES.border, overflow: 'hidden' },
  airportCallout: { width: 180, paddingHorizontal: 8, paddingVertical: 5, borderWidth: 1, borderRadius: CARD_RADIUS },
  airportLabel: {
    minWidth: 30, maxWidth: 84, paddingHorizontal: 4, paddingVertical: 2,
    borderWidth: 1, borderRadius: 4, alignItems: "center",
  },
});

export default FlightDetailScreen;
