import React from 'react';
import {View} from 'react-native';
import Text from '../components/AppText';
import {useAppTheme} from '../theme/ThemeProvider';

export default function EndorsementTitle({children,size=18,color}) {
  const {colors}=useAppTheme();
  return <View><Text accessibilityRole="header" size={size} weight="600" color={color}>{children}</Text>
    <View accessible={false} style={{borderBottomWidth:1,borderBottomColor:colors.border,marginVertical:8}} />
  </View>;
}
