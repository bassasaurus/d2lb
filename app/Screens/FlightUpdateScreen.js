import { flightHasSignedLesson, flightLessonPending } from '../forms/flightIndex.mjs';
import AppText from '../components/AppText';
import Card from '../components/Card';
import LessonLock from '../components/LessonLock';
import React, { useContext } from "react";
import { Alert } from "react-native";
import FlightForm from "../components/FlightForm";
import { saveLocalFlight } from "../storage/flights";
import AppContext from "../components/AppContext";

import { useNavigation } from "@react-navigation/native";

function FlightUpdateScreen({ route }) {
  const apiData = JSON.parse(JSON.stringify(route.params.item));

  const Context = useContext(AppContext);
  const navigation = useNavigation();

  Object.keys(apiData).forEach(function (key) {
    if (apiData[key] === null && key !== 'legacy_operating_rules') {
      apiData[key] = "";
    }
    while (apiData.approaches.length < 4) {
      apiData.approaches.push({ approach_type: "", number: "" });
    }
  });

  const update = data => saveLocalFlight(data);

  if (flightHasSignedLesson(route.params.item)) return <Card>
    <LessonLock size={18} /><AppText>This Flight Has Signed Lesson Details and Cannot Be Edited.</AppText>
  </Card>;
  if (flightLessonPending(route.params.item)) return <Card>
    <AppText>Awaiting Instructor Signature.</AppText>
  </Card>;
  return <FlightForm method={update} initialValues={apiData} onEnterLessonDetails={item => navigation.replace('LessonDetails', {localId:item.local_id,startNew:true})} onSaved={item => navigation.popTo("FlightDetail", { item })}></FlightForm>;
}

export default FlightUpdateScreen;
