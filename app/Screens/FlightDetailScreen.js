import { lessonEntryTitle, flightLessonRequired } from '../lessons/lessonWorkflow.mjs';
import PlatformActionButton from '../components/PlatformActionButton';
import { flightIndex, flightHasSignedLesson, flightLessonPending } from '../forms/flightIndex.mjs';
import useFlightLessonStatus from '../api/useFlightLessonStatus';
import RecordIssue from '../components/RecordIssue';
import RecordSyncIndicator from '../components/RecordSyncIndicator';
import useFlightRecord from '../flights/useFlightRecord';
import FlightRecordStatus from '../flights/FlightRecordStatus';
import {flightRouteIdentity, flightRouteParams} from '../flights/flightRecord.mjs';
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
  const identity = flightRouteIdentity(route.params);
  const {flight: item, scope, error, refresh} = useFlightRecord(identity);
  const localId = item?.local_id || identity.localId;
  const [viewportHeight, setViewportHeight] = useState(0);
  useFlightLessonStatus({flightId: item?.id, enabled: Boolean(item?.id), onChange: refresh});

  const [mapReady, setMapReady] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const markers = (item?.app_markers || []).filter(marker => validCoordinate(marker.coordinates));
  const polylines = (item?.app_polylines?.coordinates || []).filter(validCoordinate);
  const fitKey = JSON.stringify(routeFitCoordinates(polylines, markers));
  const fitCoordinates = useMemo(() => JSON.parse(fitKey), [fitKey]);
  const hasMap = !item?.simulator && fitCoordinates.length > 0;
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
      await (await flightStore()).remove(account, localId, item);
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

  if (!item) return <FlightRecordStatus error={error} onRetry={refresh} />;
  return (
    <View testID="flight-detail" style={styles.container}>
      <View onLayout={event => setViewportHeight(event.nativeEvent.layout.height)} style={{ flex: 1, padding: 12, gap: 8 }}>
        <Card compact>
          <FlightHeader accentText wrapRoute index={flightIndex(item)} syncIndicator={<RecordSyncIndicator compact item={item} scope={scope} index={flightIndex(item)} />} locked={flightHasSignedLesson(item)}
            lessonRequired={flightLessonRequired(item)}
            pendingSignoff={flightLessonPending(item) && !flightHasSignedLesson(item)}
            date={item.date} type={item.aircraft_type}
            reg={sessionIdentifier(item)} dur={item.duration}
            route={item.route} crew={flightCrewLabel(item)} />
          <RecordIssue item={item} kind="flight" navigation={navigation} />
        </Card>
        <ScrollView testID="flight-details-scroll" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
          <AppearanceTextScope><DetailsPanel flight={item} style={{ flexGrow: 1 }} showMileage={!hasMap} /></AppearanceTextScope>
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
        <MapDistanceOverlay flight={item} width={mapSize.width} />
      </View>

      }
      </View>
        <View style={{ paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 8) }}>
          <Card style={{ paddingVertical: 4 }}>
          {(route.params.progressPreview || route.params.statsPreview) ? <PlatformActionButton title={route.params.statsPreview ? 'Back to Stats' : 'Back to Certificate Progress'} variant="text"
            onPress={() => navigation.goBack()} /> : <>
          <PlatformActionButton title={lessonEntryTitle(item)} variant="text"
            style={{ marginVertical: 0, minHeight: 44, paddingVertical: 6 }}
            onPress={() => navigation.navigate('LessonDetails', { localId, startNew: lessonEntryTitle(item) === 'Add Lesson Details' })} />
          <View accessible={false} style={{height: 1, backgroundColor: colors.border}} />
          <RecordActions compact divided recordName="flight" locked={flightHasSignedLesson(item)} pending={flightLessonPending(item)}
            onDelete={showAlert}
            onUpdate={() => navigation.navigate("FlightUpdate", flightRouteParams(item))} />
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
