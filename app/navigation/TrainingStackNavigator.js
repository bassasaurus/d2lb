import { usePlatformHeaderOptions } from '../components/PlatformChrome';
import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import AppHeaderTitle from '../components/AppHeaderTitle';
import NavigationMenuButton from '../components/NavigationMenuButton';
import {useAppTheme} from '../theme/ThemeProvider';
import TrainingScreen from '../training/TrainingScreen';
import FlightDetailScreen from '../Screens/FlightDetailScreen';
import EndorsementChoicesScreen from '../training/EndorsementChoicesScreen';
import InstructorResultScreen from '../training/InstructorResultScreen';
import InstructorSignScreen from '../training/InstructorSignScreen';
import EndorsementPdfScreen from '../training/EndorsementPdfScreen';
import TrainingRecordScreen from '../training/TrainingRecordScreen';
import LessonDetailsScreen from '../lessons/LessonDetailsScreen';
import OfflineLessonScreen from '../lessons/OfflineLessonScreen';
import LessonFormScreen from '../lessons/LessonFormScreen';
const Stack=createStackNavigator();
export default function TrainingStackNavigator({route}){
  const instructorDestination=route.name==='Instructor Records';
  const title=instructorDestination?'Instructor Records':'Training';
  const {colors}=useAppTheme();
  const platformHeader = usePlatformHeaderOptions();
  return <Stack.Navigator screenOptions={{...platformHeader,headerTitle:AppHeaderTitle,cardStyle:{backgroundColor:colors.background},headerLeft:()=> <NavigationMenuButton mainPage={{route:'TrainingHome',label:title}} />}}>
    <Stack.Screen name="TrainingHome" component={TrainingScreen} initialParams={{instructorDestination}} options={{title,headerLeft:()=> <NavigationMenuButton />}} />
    <Stack.Screen name="ProgressFlightDetail" component={FlightDetailScreen} options={{title:'Flight Detail',headerLeft:()=> <NavigationMenuButton mainPage={{route:'TrainingHome',label:'Certificate Progress'}} />}} />
    <Stack.Screen name="EndorsementChoices" component={EndorsementChoicesScreen} options={{title:'New Endorsement'}} />
    <Stack.Screen name="InstructorResult" component={InstructorResultScreen} options={{title:'Student Test Result'}} />
    <Stack.Screen name="InstructorSign" component={InstructorSignScreen} options={{title:'Instructor Signature'}} />
    <Stack.Screen name="EndorsementPDF" component={EndorsementPdfScreen} options={{title:'Endorsement PDF'}} />
    <Stack.Screen name="EndorsementForm" component={LessonFormScreen} options={{title:'Endorsement'}} />
    <Stack.Screen name="LessonDetails" component={LessonDetailsScreen} options={{title:'Lesson Details'}} />
    <Stack.Screen name="OfflineLesson" component={OfflineLessonScreen} options={{title:'Lesson Details'}} />
    <Stack.Screen name="LessonForm" component={LessonFormScreen} options={{title:'Lesson Details'}} />
    <Stack.Screen name="GroundRecord" component={TrainingRecordScreen} options={{title:'Ground Training'}} />
    <Stack.Screen name="LessonRecord" component={TrainingRecordScreen} options={{title:'Lesson Details'}} />
    <Stack.Screen name="EndorsementRecord" component={TrainingRecordScreen} options={{title:'Endorsement'}} />
  </Stack.Navigator>;
}
