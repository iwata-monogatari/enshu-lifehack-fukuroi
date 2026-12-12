function dayLabel(day) {
  return new Intl.DateTimeFormat('ja-JP', {timeZone:'UTC', month:'long', day:'numeric', weekday:'short'}).format(day);
}
export function pickup(pattern, date) {
  if (!date || date < '2026-04-01' || date > '2027-03-31') {
    return '令和8年度の表の対象期間外です。市の最新の収集日程表をご確認ください。';
  }
  const start = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(start.valueOf())) return '日付をもう一度選んでください。';
  const found = [];
  for (let n = 0; n < 14 && found.length < 2; n++) {
    const day = new Date(start.getTime() + n * 86400000);
    const iso = day.toISOString().slice(0, 10);
    if (iso > '2027-03-31') break;
    if (iso >= '2026-12-31' && iso <= '2027-01-03') continue;
    if (pattern.includes('日月火水木金土'[day.getUTCDay()])) found.push(dayLabel(day));
  }
  return found.length ? '収集予定　' + found.join('、') : 'この年度の表に残りの収集日はありません。';
}
export function todayInJapan(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Tokyo'}).formatToParts(now);
  const piece = (type) => parts.find(p => p.type === type).value;
  return [piece('year'),piece('month'),piece('day')].join('-');
}
