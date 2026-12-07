import test from 'node:test';
import assert from 'node:assert/strict';
import { GETTING_STARTED, publicDocumentURL } from '../app/settings/helpContent.mjs';

test('guide includes offline, conflict, signature, export, and billing boundaries', () => {
  const text = GETTING_STARTED.map(step => step.text).join(' ');
  for (const required of ['30-day trial', 'not a synced flight', 'conflict', 'not signed until confirmed',
    'Print PDF', 'uninstalling the app does not cancel', 'Never include passwords']) assert.ok(text.includes(required), required);
  assert.equal(new Set(GETTING_STARTED.map(step => step.title)).size, GETTING_STARTED.length);
});
test('document URLs use fixed paths and the current light/dark appearance', () => {
  assert.equal(publicDocumentURL('https://direct2logbook.com/', 'terms', true), 'https://direct2logbook.com/terms/mobile/?appearance=dark');
  assert.equal(publicDocumentURL('http://127.0.0.1:8000', 'guide'), 'http://127.0.0.1:8000/getting-started/?appearance=light');
  for (const name of ['https://evil.example', '../api', '__proto__', 'constructor']) assert.throws(() => publicDocumentURL('https://direct2logbook.com', name));
});
