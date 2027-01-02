import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOld, sinceWhen, betterPlace, checkPerson, cleanPhone, helpText, isExact, joinNames, metersApart, mergeResult, secondsLeft, showPhone } from './alert.ts';

const mom = { id: '1', name: 'Mom', phone: '+12565550142' };
const dre = { id: '2', name: 'Dre', phone: '+12565550117' };
const renee = { id: '3', name: 'Renee', phone: '+12565550163' };

test('phone numbers are cleaned, and partial ones are refused', () => {
  assert.equal(cleanPhone('(256) 555-0142'), '+12565550142');
  assert.equal(cleanPhone('1 256 555 0142'), '+12565550142');
  assert.equal(cleanPhone('+44 7700 900123'), '+447700900123');
  for (const bad of ['', '911', '555-0142', '25655501421', '+1 256 555', '256555014x', '256-555-0142 ext 5']) {
    assert.equal(cleanPhone(bad), null, bad);
  }
  assert.equal(showPhone('+12565550142'), '(256) 555-0142');
});

test('a person needs a name, a new number, and a free place', () => {
  assert.equal(checkPerson({ name: ' ', phone: '2565550142' }, []).ok, false);
  assert.equal(checkPerson({ name: 'Mum', phone: '256 555 0142' }, [mom]).ok, false);
  assert.equal(checkPerson({ name: 'Al', phone: '2565550199' }, Array(20).fill(mom)).ok, false);
  assert.deepEqual(checkPerson({ name: ' Al ', phone: '2565550199' }, [mom, dre]), {
    ok: true, name: 'Al', phone: '+12565550199',
  });
});

test('names read naturally', () => {
  assert.equal(joinNames([mom]), 'Mom');
  assert.equal(joinNames([mom, dre]), 'Mom and Dre');
  assert.equal(joinNames([mom, dre, renee]), 'Mom, Dre and Renee');
  assert.equal(joinNames([mom, dre, renee, mom, dre, renee]), 'Mom, Dre, Renee and 3 more');
});

test('the text is honest about where the location came from', () => {
  const now = 10_000_000;
  const place = { latitude: 34.7, longitude: -86.6, accuracyMeters: 10, at: now };
  assert.match(helpText(place, now, '9:41 PM'), /^I need help\. I am here:\nGPS 34\.700000, -86\.600000 \(within 33 ft\)\nhttps:\/\/maps\.google\.com\/\?q=34\.700000,-86\.600000\nPlease call me now\. Sent 9:41 PM/);
  assert.match(helpText(place, now, 'x', { name: 'Jay', phone: '+12565550142', notes: 'Asthma' }), /This is Jay, \(256\) 555-0142\. Please call me now\. Sent x\.\nAbout me: Asthma$/);
  assert.match(helpText({ ...place, at: now - 12 * 60000 }, now, ''), /I was here 12 minutes ago/);
  assert.match(helpText(null, now, ''), /could not find my location/);
});

test('a sent text is never downgraded, and an unsent one is never called sent', () => {
  assert.equal(mergeResult('sent', 'cancelled'), 'sent');
  assert.equal(mergeResult('own', 'cancelled'), 'own');
  assert.equal(mergeResult('cancelled', 'unknown'), 'unknown');
  assert.equal(mergeResult('opening', 'cancelled'), 'cancelled');
});

test('the countdown follows the clock', () => {
  assert.equal(secondsLeft(3000, 0), 3);
  assert.equal(secondsLeft(3000, 2001), 1);
  assert.equal(secondsLeft(3000, 9000), 0);
});

test('the most exact recent location wins, and an old one never does', () => {
  const at = (accuracyMeters: number | null, when: number) => ({ latitude: 34.7, longitude: -86.6, accuracyMeters, at: when });
  const exact = at(5, 100_000);
  assert.equal(betterPlace(null, exact), exact);
  assert.equal(betterPlace(exact, at(900, 105_000)), exact);
  const moved = at(40, 120_000);
  assert.equal(betterPlace(exact, moved), moved);
  assert.equal(betterPlace(moved, exact), moved);
  assert.equal(isExact(exact, 110_000), true);
  assert.equal(isExact(at(900, 100_000), 110_000), false);
  assert.equal(isExact(at(null, 100_000), 110_000), false);
  assert.equal(isExact(exact, 200_000), false);
  assert.ok(Math.abs(metersApart(exact, { ...exact, latitude: 34.701 }) - 111) < 1);
});

test('an old alert is noticed and says which day it started', () => {
  const start = new Date(2026, 11, 31, 19, 8).getTime();
  const alert = { startedAt: start, result: 'cancelled' as const };
  assert.equal(isOld(alert, start + 59 * 60_000), false);
  assert.equal(isOld(alert, start + 14 * 3600_000), true);
  assert.match(sinceWhen(start, start + 60_000), /^7:08/);
  assert.match(sinceWhen(start, start + 14 * 3600_000), /Dec 31.*7:08/);
});
