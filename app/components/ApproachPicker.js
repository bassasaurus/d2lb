import { approachLabel, approachOptions } from '../forms/approachChoices.mjs';
import { FlatList } from './OverflowLists';
import { useMemo } from 'react';
import React, { useState } from "react";
import { View, StyleSheet, Modal, Pressable, TouchableOpacity } from 'react-native';
import Text from './AppText';
import PlatformActionButton from './PlatformActionButton';

import AppTextInput from "./AppTextInput";

import { useAppTheme } from '../theme/ThemeProvider';
import FlatListItemSeparator from "./FlatListItemSeparator";

function ApproachPicker({
  setFieldValue,
  approachKey,
  approachValue,
  numberKey,
  numberValue,
  typeError,
  countError,
  airportInput,
  runwayInput,
}) {
  const { styles: STYLES } = useAppTheme();
  const styles = useMemo(() => createStyles(STYLES), [STYLES]);
  const [visible, setVisible] = useState(false);
  const [data, setData] = useState("");

  const fetchData = () => {
    setData(approachOptions(approachValue));
  };

  const renderItem = ({ item }) => (
    <View style={styles.container}>
      <TouchableOpacity
        accessibilityState={{selected:item.value === approachValue}}
        style={{backgroundColor:item.value === approachValue ? STYLES.selected : STYLES.surface,borderRadius:5}}
        onPress={() => {
          setVisible(false);
          setFieldValue(approachKey, item.value);
        }}
      >
        <Text style={[styles.listItem, item.value === approachValue && {color:STYLES.selectedText}]}>{item.label}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1, minWidth: 0 }}>
        {airportInput}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Pressable
            testID={approachKey}
            accessibilityRole="button"
            accessibilityLabel="Approach Type"
            onPress={() => {
              fetchData();
              setVisible(true);
            }}
          >
            <View pointerEvents={"none"}>
              <AppTextInput
                accessibilityLabel="Approach Type"
                isValid={!typeError}
                value={airportInput ? approachValue : approachLabel(approachValue)}
                placeholder={airportInput ? "Type" : "Approach Type"}
              ></AppTextInput>
            </View>
          </Pressable>
        </View>

        {runwayInput}
        <View style={{ width: 44 }}><AppTextInput
          testID={numberKey}
          accessibilityLabel="Number of Approaches"
          isValid={!countError}
          placeholder='#'
          keyboardType='numeric'
          clearButtonMode={"never"}
          value={String(numberValue ?? '')}
          onChangeText={(val) => setFieldValue(numberKey, val)}
        ></AppTextInput>
        </View>

        <View style={{ flexDirection: "row" }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
            }}
          ></View>
        </View>
      </View>
      <View style={styles.centeredView}>
        <Modal animationType='slide' transparent={true} visible={visible} onRequestClose={() => setVisible(false)}>
          <View style={styles.modalView}>
            <PlatformActionButton variant="text" title="Cancel" onPress={() => setVisible(false)} />
            <FlatList
              data={data}
              renderItem={renderItem}
              keyExtractor={(item) => item.id.toString()}
              ItemSeparatorComponent={FlatListItemSeparator}
            />
          </View>
        </Modal>
      </View>
    </>
  );
}

const createStyles = STYLES => StyleSheet.create({
  container: {},

  modalView: {
    margin: 20,
    backgroundColor: STYLES.surface,
    borderRadius: 20,
    padding: 35,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 2,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  listItem: {
    fontFamily: STYLES.font,
    fontSize: 20,
    color: STYLES.blue,
    marginTop: 20,
  },

  centeredView: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 0,
  },
});

export default ApproachPicker;
