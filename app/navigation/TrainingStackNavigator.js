import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import NavigationMenuButton from '../components/NavigationMenuButton';
import TrainingScreen from '../endorsements/TrainingScreen';
import EndorsementScreen from '../endorsements/EndorsementScreen';
import {useAppTheme} from '../theme/ThemeProvider';
const Stack=createStackNavigator();
export default function TrainingStackNavigator() {
  const {colors}=useAppTheme();
  return <Stack.Navigator screenOptions={{cardStyle:{backgroundColor:colors.background}}}>
    <Stack.Screen name="TrainingOverview" component={TrainingScreen} options={{title:'Training',headerLeft:()=><NavigationMenuButton />}} />
    <Stack.Screen name="EndorsementCreate" component={EndorsementScreen} options={{title:'Add Endorsement'}} />
  </Stack.Navigator>;
}
