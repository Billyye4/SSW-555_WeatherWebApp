import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AlertBanner } from './AlertBanner.js';
import { Location } from '../models/Location.js';

const portOrange = new Location({ name: 'Port Orange', countryCode: 'US', latitude: 29.09, longitude: -80.98 });

test('summary says it is checking while alerts load', () => {
  assert.deepEqual(AlertBanner.summary(portOrange, undefined), { kind: 'checking', text: 'Checking for alerts in Port Orange…' });
});

test('summary says there are no active alerts when the check finds none', () => {
  assert.deepEqual(AlertBanner.summary(portOrange, []), { kind: 'clear', text: '✓ No active alerts for Port Orange.' });
});

test('summary says the check failed instead of claiming there are no alerts', () => {
  assert.deepEqual(AlertBanner.summary(portOrange, null), { kind: 'failed', text: "Couldn't check for alerts in Port Orange right now." });
});

test('summary is empty when there are alerts, since they are listed', () => {
  assert.equal(AlertBanner.summary(portOrange, [{ id: 'a', title: 'Tornado Watch', severity: 'Extreme' }]), null);
});
