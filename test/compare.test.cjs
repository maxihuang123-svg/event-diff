'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { compare, canonicalUrl } = require('../event-diff.js');
const samples = require('../example.js');
const base = {
  title: 'Print café',
  link: 'https://example.org/a',
  start: '2027-03-28T00:30:00Z',
  place: 'Studio 2',
};
const check = (changes) => compare([base], [{ ...base, ...changes }])[0].kind;
test('the example keeps both sources and original row numbers', () => {
  const results = compare(...samples);
  assert.deepEqual(
    results.map((x) => x.kind),
    ['new', 'review', 'duplicate', 'new', 'duplicate'],
  );
  assert.equal(results[1].match.event.start, '2027-03-28');
  assert.equal(results[4].match.source, 'incoming');
  assert.equal(results[4].match.row, 1);
});
test('strip marketing parameters, keep real IDs and hash routes', () => {
  assert.equal(
    canonicalUrl('https://lu.ma/x/?utm_medium=mail&z=2&ref=foo&a=1#event'),
    'https://luma.com/x?a=1&z=2#event',
  );
  assert.notEqual(canonicalUrl('https://a.org/#/foo'), canonicalUrl('https://a.org/#/bar'));
  for (const s of ['file:///a', 'https://user@a.org', 'about:blank', 'nonsense'])
    assert.equal(canonicalUrl(s), null);
});
test('offsets and accents do not create extra listings', () => {
  assert.equal(check({ start: '2027-03-28T01:30:00+01:00', title: 'Print Cafe' }), 'duplicate');
  assert.equal(check({ start: '2027-03-28T01:30:00+02:00' }), 'review');
});
test('check changed fields and cancelled listings', () => {
  for (const change of [
    { place: 'Room 4' },
    { title: 'Music' },
    { status: 'postponed' },
    { status: 'cancelled' },
    { start: null },
  ])
    assert.equal(check(change), 'review');
  assert.equal(compare([], [{ ...base, status: 'cancelled' }])[0].kind, 'review');
});
test('same-day lookalikes with a year suffix go to review', () => {
  assert.equal(
    check({ link: 'https://two.org', title: 'Print Café 2027', start: '2027-03-28' }),
    'review',
  );
  assert.equal(check({ link: 'https://two.org', title: 'Print Café 2025', start: '2027-03-28' }), 'new');
});
test('local days use the selected zone across midnight and daylight saving', () => {
  const incoming = [{ ...base, start: '2027-03-28T22:30:00Z', link: 'https://two.org' }];
  const known = [{ ...base, start: '2027-03-29' }];
  assert.equal(compare(known, incoming)[0].kind, 'review');
  assert.equal(compare(known, incoming, { zone: 'UTC' })[0].kind, 'new');
  assert.equal(compare(known, incoming, { from: '2027-03-29' }).length, 1);
  assert.equal(compare(known, incoming, { from: '2027-03-30' }).length, 0);
});
test('an alternate link counts, a missing date never counts as an exact match', () => {
  assert.equal(
    compare(
      [{ ...base, alternateLinks: ['https://two.org'] }],
      [{ ...base, link: 'https://two.org' }],
    )[0].kind,
    'duplicate',
  );
  assert.equal(compare([{ ...base, start: null }], [base])[0].kind, 'review');
});
test('series URLs pick the right occurrence', () => {
  const next = { ...base, start: '2027-04-04' };
  assert.equal(compare([base, next], [next])[0].match.row, 2);
  assert.equal(compare([base], [next])[0].kind, 'review');
});
test('validation points to invalid input rows', () => {
  for (const start of ['2027-02-29', '2027-11-31', '2027-03-28T09:00', '2027-03-28T24:15:00Z', 5])
    assert.throws(() => compare([], [base, { ...base, start }]), /incoming row 2/);
  assert.throws(() => compare([{ title: 'x', link: 'file:///x' }], []), /calendar row 1/);
  assert.throws(() => compare({}, []), /JSON arrays/);
  assert.throws(() => compare([], [], { from: '2027-02-30' }), /starting day/);
  assert.throws(() => compare([], [], { zone: 'not-a-zone' }), RangeError);
});
test('CLI output is reusable JSON and the calendar is unchanged', () => {
  const before = JSON.stringify(samples);
  const stdout = execFileSync(
    process.execPath,
    [path.join(__dirname, '../cli.cjs'), '--demo', '--json'],
    { encoding: 'utf8' },
  );
  assert.deepEqual(JSON.parse(stdout), compare(...samples));
  assert.equal(JSON.stringify(samples), before);
});
