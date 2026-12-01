import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATING_RULES, operatingRuleErrors } from '../app/forms/operatingRules.mjs';
import { prepareFlightEntry } from '../app/forms/simulatorEntry.mjs';
import { compareVersions } from '../app/sync/comparison.mjs';
test('actual flights require one supported operating rule', () => {
  for (const [rule] of OPERATING_RULES) assert.deepEqual(operatingRuleErrors({operating_rule:rule}),{});
  for (const rule of ['', '92','91/135',null]) assert.ok(operatingRuleErrors({operating_rule:rule}).operating_rule);
});
test('historical missing/ambiguous classifications remain editable', () => {
  assert.deepEqual(operatingRuleErrors({operating_rule:'',legacy_operating_rules:[]},true),{});
  assert.deepEqual(operatingRuleErrors({operating_rule:'',legacy_operating_rules:['91','135']},true),{});
  assert.deepEqual(operatingRuleErrors({},true),{});
  assert.ok(operatingRuleErrors({operating_rule:'',legacy_operating_rules:null},true).operating_rule);
  assert.ok(operatingRuleErrors({operating_rule:'',legacy_operating_rules:[]},false).operating_rule);
});
test('simulators clear aircraft operating rules while actual flights preserve the selection', () => {
  assert.equal(prepareFlightEntry({simulator:true,operating_rule:'121'}).operating_rule,'');
  assert.equal(prepareFlightEntry({simulator:false,operating_rule:'135'}).operating_rule,'135');
});
test('sync conflict review shows changes to a flight rule', () => {
  const field = compareVersions('flight',{operating_rule:'91'},{operating_rule:'121'}).find(row=>row.key==='operating_rule');
  assert.equal(field.changed,true);
  assert.equal(field.localValue,'Part 91');
  assert.equal(field.serverValue,'Part 121');
});


test('historical snapshots cannot excuse an unsupported operating rule', () => {
  for (const operating_rule of ['92','91/135'])
    assert.ok(operatingRuleErrors({operating_rule,legacy_operating_rules:['91','135']},true).operating_rule);
});
