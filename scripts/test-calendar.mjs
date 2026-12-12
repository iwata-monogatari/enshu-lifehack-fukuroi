// Run with: node --test scripts/test-calendar.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pickup, todayInJapan, japanClock, collectionSchedule} from '../assets/collection-dates.mjs';

test('the calendar switches at midnight in Japan', () => {
  assert.equal(todayInJapan(new Date('2026-12-13T14:59:59Z')), '2026-12-13');
  assert.equal(todayInJapan(new Date('2026-12-13T15:00:00Z')), '2026-12-14');
});

test('year-end break and first collections of 2027', () => {
  for (const [pattern, last, first] of [['月・木',28,4], ['火・金',29,5], ['水・土',30,6]]) {
    const result = pickup(pattern, '2026-12-28');
    assert.ok(result.includes('12月'+last+'日'));
    assert.ok(result.includes('1月'+first+'日'));
    assert.ok(pickup(pattern, '2026-12-31').startsWith('収集予定　1月'+first+'日'));
  }
});

test('only publish dates within the official fiscal year', () => {
  assert.match(pickup('月・木','2027-04-01'), /対象期間外/);
  assert.match(pickup('火・金','2026-03-31'), /対象期間外/);
  assert.match(pickup('水・土','2027-03-31'), /3月31日/);
  assert.doesNotMatch(pickup('水・土','2027-03-31'), /4月/);
  assert.doesNotMatch(pickup('月・木','2027-03-31'), /収集予定/);
});

test('district names are unique, including local exceptions', () => {
  const rows = JSON.parse(readFileSync(new URL('../assets/tool-data/collection.json',import.meta.url),'utf8'));
  const names = new Map(rows);
  assert.equal(names.size, rows.length);
  assert.deepEqual(new Set(names.values()), new Set(['月・木','火・金','水・土']));
  assert.equal(names.get('新屋'), '月・木');
  assert.equal(names.get('新屋（コパ動物病院付近）'), '水・土');
  assert.equal(names.get('久津部西・東'), '月・木');
  assert.equal(names.get('久津部西（袋井東幼稚園付近）'), '水・土');
});

test('live dates switch at 08:30 JST while the date picker keeps the selected day', () => {
  const before = japanClock(new Date('2026-12-11T23:29:59Z'));
  const after = japanClock(new Date('2026-12-11T23:30:00Z'));
  assert.deepEqual(before, {date:'2026-12-12', afterCutoff:false});
  assert.deepEqual(after, {date:'2026-12-12', afterCutoff:true});
  const live = clock => collectionSchedule('水・土', clock.date, clock.afterCutoff);
  assert.deepEqual(live(before).dates.map(d => d.iso), ['2026-12-12', '2026-12-16']);
  assert.equal(live(after).passed, true);
  assert.deepEqual(live(after).dates.map(d => d.iso), ['2026-12-16', '2026-12-19']);
  assert.match(pickup('水・土', after.date), /12月12日/);
  assert.equal(japanClock(new Date('2026-12-12T15:00:00Z')).afterCutoff, false);
});

test('skip closed days without a cutoff warning and never extrapolate after March', () => {
  assert.equal(collectionSchedule('月・木', '2026-12-12', true).passed, false);
  const yearEnd = collectionSchedule('水・土', '2026-12-30', true);
  assert.deepEqual(yearEnd.dates.map(d => d.iso), ['2027-01-06', '2027-01-09']);
  assert.equal(collectionSchedule('月・木', '2026-12-31', true).passed, false);
  assert.match(collectionSchedule('水・土', '2027-03-31', true).notice, /残りの収集日/);
  assert.match(pickup('水・土', '2027-02-30'), /もう一度/);
});
