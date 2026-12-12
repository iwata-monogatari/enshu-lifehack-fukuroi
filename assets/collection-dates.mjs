function dayLabel(day) {
  return new Intl.DateTimeFormat('ja-JP', {timeZone:'UTC', month:'long', day:'numeric', weekday:'short'}).format(day);
}

// A specified date in the date picker always includes that entire day.
// Only the live calendar skips today's collection after the city deadline.
export function collectionSchedule(pattern, date, afterCutoff = false) {
  const result = {dates: [], passed: false, notice: ''};
  if (!date || date < '2026-04-01' || date > '2027-03-31') {
    result.notice = '令和8年度の表の対象期間外です。市の最新の収集日程表をご確認ください。';
    return result;
  }
  const start = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(start.valueOf()) || start.toISOString().slice(0,10) !== date) {
    result.notice = '日付をもう一度選んでください。';
    return result;
  }
  for (let n = 0; n < 14 && result.dates.length < 2; n++) {
    const day = new Date(start.getTime() + n * 86400000);
    const iso = day.toISOString().slice(0, 10);
    if (iso > '2027-03-31') break;
    if (iso >= '2026-12-31' && iso <= '2027-01-03') continue;
    if (!pattern.includes('日月火水木金土'[day.getUTCDay()])) continue;
    if (n === 0 && afterCutoff) {
      result.passed = true;
      continue;
    }
    result.dates.push({iso, label: dayLabel(day)});
  }
  if (!result.dates.length) result.notice = 'この年度の表に残りの収集日はありません。市の最新の収集日程表をご確認ください。';
  return result;
}

export function pickup(pattern, date) {
  const {dates, notice} = collectionSchedule(pattern, date);
  return notice || '収集予定　' + dates.map(item => item.label).join('、');
}

export function japanClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Tokyo',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  }).formatToParts(now);
  const piece = type => parts.find(p => p.type === type).value;
  return {
    date: [piece('year'), piece('month'), piece('day')].join('-'),
    afterCutoff: piece('hour') + ':' + piece('minute') >= '08:30'
  };
}

export function todayInJapan(now = new Date()) {
  return japanClock(now).date;
}
