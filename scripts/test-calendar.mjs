// Run with: node --test scripts/test-calendar.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pickup, todayInJapan} from '../assets/collection-dates.mjs';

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
