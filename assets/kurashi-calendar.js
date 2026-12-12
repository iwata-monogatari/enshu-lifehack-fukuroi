import { pickup, todayInJapan } from './collection-dates.mjs';

const byId = id => document.getElementById(id);
const select = byId('kc-district');
const filter = byId('kc-filter');
const message = byId('kc-result');
const storageKey = 'kc-district-fukuroi';
let districts = [];
let today;

function refreshToday() {
  const date = todayInJapan();
  if (date === today) return;
  today = date;
  const day = new Date(today + 'T00:00:00Z');
  byId('kc-today').textContent = new Intl.DateTimeFormat('ja-JP', {
    timeZone:'UTC', year:'numeric', month:'long', day:'numeric', weekday:'short'
  }).format(day) + '（日本時間）';
  let first = true;
  for (const item of document.querySelectorAll('.kc-dl')) {
    const remaining = (Date.parse(item.dataset.date + 'T00:00:00Z') - day.getTime()) / 86400000;
    item.classList.toggle('kc-past', remaining < 0);
    item.classList.toggle('kc-next', first && remaining >= 0);
    item.querySelector('.kc-left').textContent = remaining < 0 ? '終了' : remaining === 0 ? '本日' : 'あと' + remaining + '日';
    if (remaining >= 0) first = false;
  }
  byId('kc-ended').hidden = !first;
  if (districts.length) showPickup();
}

function showPickup() {
  const selected = districts.find(([name]) => name === select.value);
  if (!selected) {
    message.textContent = select.options.length > 1
      ? '自治会を選ぶと、今日を含む直近の収集日を表示します。'
      : '一致する自治会がありません。地名を短くしてお試しください。';
    return;
  }
  const [name, weekdays] = selected;
  const heading = document.createElement('strong');
  heading.textContent = name + '　' + weekdays + '曜日';
  const schedule = document.createElement('span');
  schedule.textContent = pickup(weekdays, today);
  message.replaceChildren(heading, schedule);
}

function normalize(value) {
  return value.normalize('NFKC').replace(/\s/g, '').replace(/^袋井市/, '')
    .replace(/[ヶケ]/g, 'ケ').replace(/([一二三四五六七八九])丁目/g, (_, n) => ('一二三四五六七八九'.indexOf(n) + 1) + '丁目');
}

function updateOptions(preferred) {
  const term = normalize(filter.value);
  const matches = districts.filter(([name]) => normalize(name).includes(term));
  select.replaceChildren(new Option('自治会を選ぶ（' + matches.length + '件）', ''));
  for (const [name, days] of matches) {
    select.add(new Option(name + '　' + days, name));
  }
  if (matches.some(([name]) => name === preferred)) select.value = preferred;
  select.disabled = !matches.length;
  showPickup();
}

async function init() {
  try {
    const response = await fetch('/assets/tool-data/collection.json');
    if (!response.ok) throw new Error('collection');
    districts = await response.json();
    if (!Array.isArray(districts) || !districts.length) throw new Error('districts');
    let saved = '';
    try { saved = localStorage.getItem(storageKey) || ''; } catch {}
    filter.value = '';
    updateOptions(saved);
    byId('kc-picker').hidden = false;
    filter.addEventListener('input', () => updateOptions(''));
    select.addEventListener('change', () => {
      showPickup();
      try {
        if (select.value) localStorage.setItem(storageKey, select.value);
        else localStorage.removeItem(storageKey);
      } catch { byId('kc-storage').textContent = 'このブラウザでは選択を保存できません。'; }
    });
    byId('kc-reset').addEventListener('click', () => {
      try { localStorage.removeItem(storageKey); } catch {}
      filter.value = '';
      updateOptions('');
      filter.focus();
    });
  } catch {
    districts = [];
    message.textContent = '自治会の一覧を読み込めませんでした。下の市の収集日程表を開いてください。';
  }
}

refreshToday();
init();
window.addEventListener('pageshow', refreshToday);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshToday();
});
setInterval(refreshToday, 60000);
