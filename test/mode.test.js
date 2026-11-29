import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONSENT_VERSION, grantConsent, hasConsent, LOCAL, modeOf, MODES, TV, usesPage } from '../extension/core/mode.js';

test('an install starts in the zero-injection mode', () => {
  assert.equal(modeOf(null), LOCAL);
  assert.equal(modeOf({}), LOCAL);
  assert.equal(modeOf({ mode: 'something' }), LOCAL);
  assert.deepEqual(MODES, [LOCAL, TV]);
  assert.equal(usesPage(LOCAL), false);
  assert.equal(usesPage(TV), true);
});

test('the high-comfort mode needs a consent of the warning that is current', () => {
  const granted = grantConsent(1700000000000);
  assert.equal(modeOf({ mode: TV, consent: granted }), TV);
  assert.equal(modeOf({ mode: TV }), LOCAL);
  assert.equal(modeOf({ mode: TV, consent: { granted: false } }), LOCAL);
  assert.equal(modeOf({ mode: TV, consent: { ...granted, v: CONSENT_VERSION - 1 } }), LOCAL, 'an old warning asks again');
  assert.equal(hasConsent(granted), true);
  assert.equal(hasConsent({ granted: true, v: '1' }), true, 'a stored version is a number when it is read');
});

test('the consent record says which warning it accepted and when', () => {
  const record = grantConsent(1700000000000);
  assert.deepEqual(record, { v: CONSENT_VERSION, granted: true, at: 1700000000000 });
  assert.ok(Date.parse(new Date(grantConsent().at)) > 0, 'a default timestamp is a real time');
});
