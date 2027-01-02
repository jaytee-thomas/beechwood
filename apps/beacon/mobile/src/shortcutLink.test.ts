import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHORTCUT_NAMES, STOPPED, missingFrom, readReason, readReturn, shortcutLink } from './shortcutLink.ts';

test('the words reach the shortcut unchanged, and the way back is set', () => {
  const words = 'I need help & fast.\nGPS 34.7, -86.6\nhttps://maps.google.com/?q=34.7,-86.6';
  const link = new URL(shortcutLink('Beacon Alert', words, '5').replace('shortcuts:', 'https:'));
  assert.equal(link.searchParams.get('name'), 'Beacon Alert');
  assert.equal(link.searchParams.get('input'), 'text');
  assert.equal(link.searchParams.get('text'), words);
  assert.equal(readReturn(link.searchParams.get('x-success')!, '5'), 'sent');
  assert.equal(readReturn(link.searchParams.get('x-error')!, '5'), 'failed');
  assert.equal(readReturn(link.searchParams.get('x-cancel')!, '5'), 'failed');
});

test('only the answer to this request counts', () => {
  assert.equal(readReturn('beacon://texts-sent?id=5&result=Hi', '5'), 'sent');
  for (const url of ['beacon://texts-sent?id=4', 'beacon://texts-sent', 'beacon://texts-sent?id=55', 'https://x.com/?beacon://texts-sent?id=5']) assert.equal(readReturn(url, '5'), null, url);
});

test('knows who the shortcut will not text, unless it uses the list in Beacon', () => {
  const people = [{ phone: '1' }, { phone: '2' }];
  assert.deepEqual(missingFrom({ name: 'x', phones: ['1'] }, people), [{ phone: '2' }]);
  assert.deepEqual(missingFrom({ name: 'x', phones: [], follows: true }, people), []);
});

test('capitals and either apostrophe work, and the reason for a failure can be read', () => {
  assert.equal(new Set(SHORTCUT_NAMES).size, 6);
  for (const n of SHORTCUT_NAMES) assert.equal(new URL(shortcutLink(n, 'x', '1').replace('shortcuts:', 'https:')).searchParams.get('name'), n);
  const back = 'beacon://texts-failed?id=5&errorCode=1&errorMessage=The%20file%20couldn%E2%80%99t%20be%20found.';
  assert.equal(readReturn(back, '5'), 'failed');
  assert.equal(readReason(back), 'The file couldn\u2019t be found.');
  assert.equal(readReason('beacon://texts-failed?id=5'), '');
  const stop = new URL(shortcutLink('x', 'x', '5').replace('shortcuts:', 'https:')).searchParams.get('x-cancel')!;
  assert.equal(readReturn(stop, '5'), 'failed');
  assert.equal(readReason(stop), STOPPED);
  assert.equal(readReason('beacon://x?errorMessage=%E0%A4%A'), '');
});
