import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadJsxModule} from './helpers/jsxModule.mjs';
import {hookHarness} from './helpers/hookHarness.mjs';
function harness() {
  const hooks=hookHarness(), effects=[], contexts=[];
  const react={...hooks.react,createContext:initial=>{const context={value:initial,Provider:'Provider'};contexts.push(context);return context;},
    useContext:context=>context.value,useEffect:callback=>effects.push(callback)};
  const url=new URL('../app/context/AppProviders.js',import.meta.url);
  // One module instance is important: all hooks must see the same contexts.
  const api=loadJsxModule(url,{react},{},null);
  return {api,contexts,effects,render:hooks.render};
}
test('session context exposes identity state and sign-out without token or offline record copies',()=>{
  const h=harness();const signOut=()=>{};
  const tree=h.render(()=>h.api.SessionProvider({isSignedIn:true,reason:null,version:4,signOut,children:'child'}));
  assert.deepEqual(Object.keys(tree.props.value).sort(),['isSignedIn','reason','signOut','version']);
  assert.equal(tree.props.children,'child');h.contexts[0].value=tree.props.value;
  assert.equal(h.api.useAuthSession().signOut,signOut);
});
test('activity has independent state and clears on session change',()=>{
  const h=harness();const render=()=>h.render(()=>h.api.ActivityProvider({sessionVersion:1}));
  let tree=render();assert.equal(tree.props.value.visible,false);
  tree.props.value.setVisible(true);tree=render();assert.equal(tree.props.value.visible,true);
  h.effects.at(-1)();assert.equal(render().props.value.visible,false);
});
test('form guard registry remains stable across renders and is isolated from session/notification state',()=>{
  const h=harness();const render=()=>h.render(()=>h.api.FormGuardsProvider({}));
  const registry=render().props.value;registry.current.set('flight',()=>({dirty:true}));
  assert.equal(render().props.value,registry);assert.equal(registry.current.get('flight')().dirty,true);
  h.contexts[2].value=registry;assert.equal(h.api.useFormGuards(),registry);
});
test('notifications expose their own value and actions without unrelated app state',()=>{
  const h=harness(),value={status:'enabled',enable:()=>{}};
  const tree=h.api.TrainingNotificationsProvider({value,children:'settings'});
  h.contexts[3].value=tree.props.value;assert.equal(h.api.useTrainingNotifications(),value);
  assert.equal(tree.props.children,'settings');
});
test('missing providers fail explicitly rather than silently losing guards or session actions',()=>{
  const {api}=harness();
  for(const name of ['useAuthSession','useActivity','useFormGuards','useTrainingNotifications'])assert.throws(()=>api[name](),/inside its provider/);
});
test('the app does not keep a second flight collection and consumers no longer use a broad context',()=>{
  const app=readFileSync(new URL('../App.js',import.meta.url),'utf8');
  assert.doesNotMatch(app,/flightListValue|offlineFlightsValue|AppContext/);
  assert.match(app,/<SessionProvider/);assert.match(app,/<FormGuardsProvider/);
});
