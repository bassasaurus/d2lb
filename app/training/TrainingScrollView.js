import React from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ScrollView} from '../components/OverflowLists';

// Stack headers handle the top inset; preserve bottom/side space for every Training screen.
export default function TrainingScrollView({contentContainerStyle,...props}) {
  const insets=useSafeAreaInsets();
  return <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" {...props}
    contentContainerStyle={[{padding:12},contentContainerStyle,{paddingBottom:12+insets.bottom,
      paddingLeft:12+insets.left,paddingRight:12+insets.right}]} />;
}
