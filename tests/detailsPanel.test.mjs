import test from 'node:test';
import assert from 'node:assert/strict';
import {loadJsxModule, nodes} from './helpers/jsxModule.mjs';

test('day and night labels align left with values right at phone and narrow widths',()=>{
  for(const width of [393,320]) {
    const Panel=loadJsxModule(new URL('../app/components/DetailsPanel.js',import.meta.url),{
      'react-native':{View:'View',useWindowDimensions:()=>({width,fontScale:1})},
      './AppText':'Text','./Card':'Card','./Mileage':'Mileage',
      '../theme/ThemeProvider':{useAppTheme:()=>({colors:{muted:'gray',border:'gray'}})},
    });
    const tree=nodes(Panel({route:{params:{item:{night:1.2,landings_day:3,landings_night:2,night_full_stop_count:1}}}}));
    const texts=tree.filter(n=>n.type==='Text');
    const labels=texts.filter(n=>['Day Landings','Actual Instrument','Simulated Instrument','Night','Night Landings','Night Full Stop'].includes(n.props.children));
    assert.deepEqual(labels.map(n=>n.props.children),['Day Landings','Actual Instrument','Simulated Instrument','Night','Night Landings','Night Full Stop']);
    assert.equal(labels[0].props.style.textAlign,'left');
    for(const n of labels)assert.equal(n.props.style.textAlign,'left');
    const values=texts.filter(n=>!labels.includes(n));
    assert.ok(values.slice(0,6).every(n=>n.props.style.textAlign==='right'));
  }
});
