import assert from 'node:assert/strict';
import { test } from 'node:test';
import { APPS, appLink, checkEmail, emailLink, postText } from './outlets.ts';

const place = { latitude: 34.7, longitude: -86.6, accuracyMeters: 10, at: 0 };

test('a post leaves the location out unless it is given one, and always says when', () => {
  const plain = postText(null, 0, 'Dec 30, 9:41 PM');
  assert.doesNotMatch(plain, /maps|34\.7/);
  assert.match(plain, /Posted Dec 30, 9:41 PM/);
  assert.match(postText(place, 0, 'now'), /q=34\.700000,-86\.600000/);
});

test('every post fits the shortest limit (X, 280)', () => {
  assert.ok(postText(place, 600 * 60000, 'Wed, Dec 30, 2026, 10:41 PM CST').length <= 280);
});

test('words survive the trip into each link', () => {
  const words = 'Help & call me #now\nq=1,2';
  for (const { id } of APPS.filter((a) => !a.copies && a.id !== 'telegram' && a.id !== 'nextdoor')) {
    assert.equal(new URL(appLink(id, words)).searchParams.get('text'), words, id);
  }
  assert.equal(new URL(appLink('nextdoor', words)).searchParams.get('body'), words);
  const telegram = new URL(appLink('telegram', postText(place, 0, 'now'))).searchParams;
  assert.match(telegram.get('url')!, /^https:\/\/maps/);
  assert.match(telegram.get('text')!, /GPS 34\.700000/);
  const many = new URL(emailLink(['a@b.com', 'c@d.com'], 'Help', words));
  assert.equal(many.searchParams.get('bcc'), 'a@b.com,c@d.com');
  const mail = new URL(emailLink(['desk@example.com'], 'I need help', words));
  assert.equal(mail.pathname, 'desk@example.com');
  assert.equal(mail.searchParams.get('body'), words);
});

test('email addresses are checked, and cannot add extra people or fields', () => {
  const ok = (address: string) => checkEmail({ name: 'Church', address }, []).ok;
  assert.ok(ok(' desk@example.com '));
  for (const bad of ['', 'desk', 'desk@example', 'a@b.com,c@d.com', 'a@b.com?bcc=c@d.com']) assert.equal(ok(bad), false, bad);
});
