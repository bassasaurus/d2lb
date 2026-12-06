import { Platform } from 'react-native';
import { usePlatformHeaderOptions } from '../components/PlatformChrome';
import AppHeaderTitle from '../components/AppHeaderTitle';
import NavigationMenuButton from '../components/NavigationMenuButton';
import { useAppTheme } from '../theme/ThemeProvider';
import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import FlightListScreen from "../Screens/FlightListScreen";
import FlightDetailScreen from "../Screens/FlightDetailScreen";
import FlightCreateScreen from "../Screens/FlightCreateScreen";
import FlightUpdateScreen from "../Screens/FlightUpdateScreen";
import ProfileEditScreen from '../profile/ProfileEditScreen';
import LessonDetailsScreen from '../lessons/LessonDetailsScreen';
import LessonFormScreen from '../lessons/LessonFormScreen';
import OfflineLessonScreen from '../lessons/OfflineLessonScreen';

import TailnumberCreateScreen from "../Screens/TailnumberCreateScreen";


const Stack = createStackNavigator();

function FlightStackNavigator() {
  const { colors } = useAppTheme();
  const platformHeader = usePlatformHeaderOptions();


  const forFade = ({ current }) => ({
    cardStyle: {
      opacity: current.progress,
    },
  });

  return (
    <Stack.Navigator screenOptions={{ ...platformHeader, headerTitle: AppHeaderTitle, headerLeft: () => <NavigationMenuButton mainPage={{ route: 'FlightList', label: 'Logbook' }} /> }}>
      <Stack.Screen
        name='FlightList'
        component={FlightListScreen}
        options={{
          title: "Logbook",
          // Keep glass ancestors opaque during iOS transitions.
          cardStyleInterpolator: Platform.OS === 'ios' ? undefined : forFade,
          cardStyle: { backgroundColor: colors.background },
          headerShown: false,
        }}
      />

      <Stack.Screen
        name='FlightDetail'
        component={FlightDetailScreen}
        options={{
          title: "Detail",
          headerBackTestID: "flight-detail-back",
          // Keep glass ancestors opaque during iOS transitions.
          cardStyleInterpolator: Platform.OS === 'ios' ? undefined : forFade,
          cardStyle: { backgroundColor: colors.background },
        }}
      />

      <Stack.Screen name="LessonDetails" component={LessonDetailsScreen} options={{title:'Lesson Details',cardStyle:{backgroundColor:colors.background}}} />
      <Stack.Screen name="LessonForm" component={LessonFormScreen} options={{title:'Lesson Details',cardStyle:{backgroundColor:colors.background}}} />
      <Stack.Screen name="OfflineLesson" component={OfflineLessonScreen} options={{title:'Lesson Details',cardStyle:{backgroundColor:colors.background}}} />
      <Stack.Screen
        name='FlightCreate'
        component={FlightCreateScreen}
        options={{
          title: "New Flight",
          // Keep glass ancestors opaque during iOS transitions.
          cardStyleInterpolator: Platform.OS === 'ios' ? undefined : forFade,
          cardStyle: { backgroundColor: colors.background },
        }}
      />

      <Stack.Screen
        name='FlightUpdate'
        component={FlightUpdateScreen}
        options={{
          title: "Update",
          // Keep glass ancestors opaque during iOS transitions.
          cardStyleInterpolator: Platform.OS === 'ios' ? undefined : forFade,
          cardStyle: { backgroundColor: colors.background },
        }}
      />

      <Stack.Screen
        name="MedicalEdit"
        component={ProfileEditScreen}
        options={{ title: 'Update Medical', cardStyle: { backgroundColor: colors.background } }}
      />

      <Stack.Screen
        name='TailnumberCreate'
        component={TailnumberCreateScreen}
        options={{
          title: "New Tailnumber",
          // Keep glass ancestors opaque during iOS transitions.
          cardStyleInterpolator: Platform.OS === 'ios' ? undefined : forFade,
          cardStyle: { backgroundColor: colors.background },
        }}
      />
    </Stack.Navigator>
  );
}

export default FlightStackNavigator;
