import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {loadJsxModule,nodes} from './helpers/jsxModule.mjs';
const require=createRequire(import.meta.url);
const rows=[{program:'121',label:'Part 121',total:'4.2',ffs:'4.2',ftd:'0',atd:'0',unclassified:'0'}];

test('Simulator Training starts collapsed and exposes the correct chevron and toggle', () => {
  for(const expanded of [false,true]) {
    let changed;
    const Training=loadJsxModule(new URL('../app/stats/SimulatorTraining.js',import.meta.url), {
      react:{...require('react'),useState:()=>[expanded,value=>{changed=value(expanded);}]},
      '../components/Card':'Card','../components/AppText':'Text',
    });
    const tree=nodes(Training({rows}));
    const toggle=tree.find(node=>node.props?.accessibilityRole==='button');
    assert.equal(toggle.props.accessibilityLabel,'Simulator Training');
    assert.equal(toggle.props.accessibilityState.expanded,expanded);
    assert.ok(tree.some(node=>node.props?.name===(expanded?'chevron-up':'chevron-down')));
    assert.equal(tree.some(node=>node.type==='Text'&&node.props.children==='Part 121'),expanded);
    toggle.props.onPress();
    assert.equal(changed,!expanded);
  }
});
