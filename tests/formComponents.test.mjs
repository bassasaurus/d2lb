import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {loadJsxModule,nodes} from './helpers/jsxModule.mjs';
import {paletteFor} from '../app/theme/palettes.mjs';

const flatten = style => Array.isArray(style) ? Object.assign({},...style.map(flatten)) : {...style};
const control = (tree,type) => nodes(tree).find(node=>node.type===type);

for (const scheme of ['light','dark']) {
  test(`${scheme}: fields forward controlled values, callbacks, accessibility and feedback without extra spacing`,()=>{
    const colors=paletteFor(scheme,'#FF000080');
    const Field=loadJsxModule(new URL('../app/components/FormField.js',import.meta.url),{
      './AppText':'AppText','./AppTextInput':'AppTextInput',
      '../theme/ThemeProvider':{useAppTheme:()=>({colors})},
    });
    const writes=[];const change=value=>writes.push(value);const blur=()=>writes.push('blur');
    const tree=Field({label:'Full Stops',value:'0',error:'Check the count.',onChangeText:change,onBlur:blur,
      testID:'full-stops',accessibilityLabel:'Night Full Stops',keyboardType:'number-pad',style:{flex:1}});
    const input=control(tree,'AppTextInput');
    assert.equal(input.props.value,'0');assert.equal(input.props.isValid,false);
    assert.equal(input.props.testID,'full-stops');assert.equal(input.props.accessibilityLabel,'Night Full Stops');
    assert.equal(input.props.keyboardType,'number-pad');assert.deepEqual(tree.props.style,{flex:1});
    input.props.onChangeText('3');input.props.onBlur();assert.deepEqual(writes,['3','blur']);
    const labels=nodes(tree).filter(node=>node.type==='AppText');
    assert.deepEqual(labels.map(node=>node.props.children),['Full Stops','Check the count.']);
    assert.equal(flatten(labels[1].props.style).color,colors.danger);
    const outlineOnly=Field({value:'',isValid:false});
    assert.equal(control(outlineOnly,'AppTextInput').props.isValid,false);
    assert.equal(nodes(outlineOnly).filter(node=>node.type==='AppText').length,0);
  });
  for (const fontScale of [1,2]) {
    test(`${scheme}: form sections preserve borders, legend size, spacing and large-text placement at ${fontScale}x`,()=>{
      const colors=paletteFor(scheme,'#00FF0080');
      const Section=loadJsxModule(new URL('../app/components/FormSection.js',import.meta.url),{
        './AppText':'AppText','react-native':{View:'View',useWindowDimensions:()=>({fontScale})},
        '../theme/ThemeProvider':{useAppTheme:()=>({colors})},
      });
      const tree=Section({legend:'Night',testID:'night',children:'fields',style:{paddingTop:6}});
      assert.deepEqual(flatten(tree.props.style),{borderWidth:1,borderColor:colors.border,borderRadius:10,
        padding:10,marginTop:12,marginBottom:4,paddingTop:6});
      const label=control(tree,'AppText');
      assert.equal(label.props.size,14);assert.equal(label.props.weight,'600');
      assert.deepEqual(flatten(label.props.style),{position:'absolute',left:12,paddingHorizontal:6,lineHeight:20,
        backgroundColor:colors.surface,top:-10*fontScale});
      assert.equal(tree.props.children[1],'fields');assert.equal(tree.props.testID,'night');
      assert.equal(flatten(Section({legend:'Role',invalid:true}).props.style).borderColor,colors.danger);
      const plain=Section({children:'device fields'});
      assert.equal(flatten(plain.props.style).marginTop,10);
      assert.equal(nodes(plain).some(node=>node.type==='AppText'),false);
    });
  }
}

test('SaveButton retains Save, Saving and Saved behavior and forwards action props',()=>{
  const Save=loadJsxModule(new URL('../app/components/SaveButton.js',import.meta.url),{'./PlatformActionButton':'ActionButton'});
  for (const [changed,busy,disabled,title,state,blocked] of [
    [true,false,false,'Save','idle',false],[false,false,false,'Saved','saved',true],
    [true,true,false,'Saving…','idle',true],[false,true,false,'Saving…','idle',true],
    [true,false,true,'Save','idle',true],
  ]) {
    let calls=0;const onPress=()=>calls++;
    const tree=Save({changed,busy,disabled,onPress,style:{marginTop:12},accessibilityLabel:'Save Certificate'});
    assert.equal(tree.props.title,title);assert.equal(tree.props.state,state);assert.equal(tree.props.disabled,blocked);
    assert.equal(tree.props.onPress,onPress);assert.equal(tree.props.accessibilityLabel,'Save Certificate');
    assert.deepEqual(tree.props.style,{marginTop:12});
    if (!blocked) tree.props.onPress();
    assert.equal(calls,blocked?0:1);
  }
});

test('semantic button wrappers preserve explicit state, callbacks and accessibility props',()=>{
  for (const [file,extra,tone] of [['PrimaryActionButton',{},'positive'],['PlatformActionButton',{},'default'],['PlatformActionButton',{destructive:true},'danger']]) {
    const Wrapper=loadJsxModule(new URL(`../app/components/${file}.js`,import.meta.url),{'./AppButton':'AppButton'});
    const onPress=()=>{};
    const props={title:'Stored',state:'saved',disabled:true,variant:'outlined',testID:'save',accessibilityHint:'Already stored',onPress,...extra};
    const tree=Wrapper(props);
    assert.equal(tree.props.tone,tone);
    for (const name of ['title','state','disabled','variant','testID','accessibilityHint','onPress'])assert.equal(tree.props[name],props[name]);
  }
});

function dateField(platform,{scheme='light',fontScale=1,commitOnSelection=false,value='12/11/2026'}={}) {
  const state=[];let cursor;const writes=[];let blurs=0;
  const colors=paletteFor(scheme,'default');
  const Field=loadJsxModule(new URL('../app/components/DateField.js',import.meta.url),{
    react:{...React,useState:initial=>{const slot=cursor++;if (!(slot in state))state[slot]=initial;
      return [state[slot],next=>{state[slot]=typeof next==='function'?next(state[slot]):next;}];}},
    'react-native':{View:'View',Pressable:'Pressable',Modal:'Modal',Platform:{OS:platform},useWindowDimensions:()=>({fontScale})},
    '@react-native-community/datetimepicker':'DateTimePicker','./AppTextInput':'AppTextInput','./PlatformActionButton':'ActionButton',
    '../theme/ThemeProvider':{useAppTheme:()=>({colors,isDark:scheme==='dark'})},
  });
  const render=()=>{cursor=0;return Field({value,onChange:next=>writes.push(next),onBlur:()=>blurs++,isValid:!!value,
    testID:'flight-date',commitOnSelection});};
  const open=()=>control(render(),'Pressable').props.onPress();
  return {render,open,writes,colors,blurs:()=>blurs};
}

test('Android date selection commits on Set, dismisses without writing, and reopens the saved date',()=>{
  const h=dateField('android');
  assert.equal(control(h.render(),'DateTimePicker'),undefined);
  assert.equal(control(h.render(),'AppTextInput').props.value,'Dec 11, 2026');
  control(h.render(),'AppTextInput').props.onBlur();assert.equal(h.blurs(),1);
  h.open();let picker=control(h.render(),'DateTimePicker');
  assert.equal(picker.props.display,'default');assert.equal(picker.props.value.getDate(),11);
  picker.props.onChange({type:'dismissed'},new Date(2026,11,10,12));
  assert.deepEqual(h.writes,[]);assert.equal(control(h.render(),'DateTimePicker'),undefined);
  h.open();picker=control(h.render(),'DateTimePicker');
  picker.props.onChange({type:'set'},new Date(2026,11,10,12));
  assert.deepEqual(h.writes,['12/10/2026']);assert.equal(control(h.render(),'DateTimePicker'),undefined);
});

for (const scheme of ['light','dark']) for (const fontScale of [1,2]) {
  test(`iOS ${scheme} ${fontScale}x: date selection retains Done/Cancel, theme and sheet dimensions`,()=>{
    const h=dateField('ios',{scheme,fontScale});h.open();
    let tree=h.render();let picker=control(tree,'DateTimePicker');
    assert.equal(picker.props.themeVariant,scheme);
    assert.equal(picker.props.display,fontScale>1.5?'spinner':'inline');
    assert.deepEqual(flatten(picker.props.style),{width:'100%',backgroundColor:h.colors.surface});
    const modal=control(tree,'Modal');assert.equal(modal.props.animationType,'slide');
    assert.equal(nodes(modal).find(node=>node.props?.style?.maxWidth===420).props.style.width,'94%');
    picker.props.onValueChange(null,new Date(2026,11,9,12));assert.deepEqual(h.writes,[]);
    nodes(h.render()).find(node=>node.props?.title==='Cancel').props.onPress();
    assert.deepEqual(h.writes,[]);assert.equal(control(h.render(),'Modal'),undefined);
    h.open();picker=control(h.render(),'DateTimePicker');assert.equal(picker.props.value.getDate(),11);
    picker.props.onValueChange(null,new Date(2026,11,8,12));
    nodes(h.render()).find(node=>node.props?.title==='Done').props.onPress();
    assert.deepEqual(h.writes,['12/8/2026']);assert.equal(control(h.render(),'Modal'),undefined);
  });
}

test('iOS create mode commits the selected date immediately and preserves invalid empty input feedback',()=>{
  const h=dateField('ios',{commitOnSelection:true,value:''});
  const input=control(h.render(),'AppTextInput');assert.equal(input.props.isValid,false);assert.equal(input.props.placeholder,'Select date');
  h.open();control(h.render(),'DateTimePicker').props.onValueChange(null,new Date(2026,11,7,12));
  assert.deepEqual(h.writes,['12/7/2026']);assert.equal(control(h.render(),'Modal'),undefined);
});
