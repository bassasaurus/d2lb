import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {usePlatformHeaderOptions} from '../components/PlatformChrome';
import AppHeaderTitle from '../components/AppHeaderTitle';
import NavigationMenuButton from '../components/NavigationMenuButton';
import {useAppTheme} from '../theme/ThemeProvider';
import StatsScreen from '../stats/StatsScreen';
import FlightDetailScreen from '../Screens/FlightDetailScreen';
const Stack=createStackNavigator();
export default function StatsStackNavigator() {
  const {colors}=useAppTheme(),platformHeader=usePlatformHeaderOptions();
  return <Stack.Navigator screenOptions={{...platformHeader,headerTitle:AppHeaderTitle,cardStyle:{backgroundColor:colors.background}}}>
    <Stack.Screen name="StatsHome" component={StatsScreen} options={{title:'Totals & Stats',headerLeft:()=> <NavigationMenuButton/>}}/>
    <Stack.Screen name="StatsFlightDetail" component={FlightDetailScreen} options={{title:'Flight Detail',headerLeft:()=> <NavigationMenuButton mainPage={{route:'StatsHome',label:'Stats'}}/>}}/>
  </Stack.Navigator>;
}
