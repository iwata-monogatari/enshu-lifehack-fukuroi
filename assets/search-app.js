import { searchTopics } from '/assets/search-core.mjs?v=20261212';

const input = document.getElementById('site-search-input');
const results = document.getElementById('search-results');
const status = document.getElementById('search-status');
const form = input.form;
const clear = document.getElementById('search-clear');
let pending;
let sequence = 0;
let timer;

function loadIndex() {
  if (!pending) {
    pending = fetch('/search-index.json?v=20261212')
      .then(response => {
        if (!response.ok) throw new Error('search index');
        return response.json();
      })
      .then(items => {
        if (!Array.isArray(items)) throw new Error('search data');
        return items;
      })
      .catch(error => {
        pending = null;
        throw error;
      });
  }
  return pending;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderHits(hits) {
  const list = document.createElement('ul');
  for (const page of hits) {
    const li = document.createElement('li');
    const a = element('a', '', 'search-hit');
    a.href = page.href;
    const icon = element('span', page.icon, 'result-ic');
    icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.append(element('strong', page.title), element('span', page.category));
    const arrow = element('span', '›');
    arrow.setAttribute('aria-hidden', 'true');
    a.append(icon, label, arrow);
    li.append(a);
    list.append(li);
  }
  return list;
}

async function search(submit = false) {
  clearTimeout(timer);
  const id = ++sequence;
  const query = input.value.trim();
  results.replaceChildren();
  status.textContent = '';
  clear.hidden = !input.value;
  if (!query) {
    if (submit) {
      status.textContent = '調べたい言葉を入力してください。';
      input.focus();
    }
    return;
  }
  status.textContent = '検索中…';
  try {
    const items = await loadIndex();
    if (id !== sequence) return;
    const hits = searchTopics(items, query, {limit: 6});
    status.textContent = hits.length
      ? '「' + query + '」の候補を' + hits.length + '件表示'
      : '一致する項目がありません。短い言葉で試すか、分野から探せます。';
    if (hits.length) results.append(renderHits(hits));
  } catch {
    if (id !== sequence) return;
    status.textContent = '検索データを読み込めません。もう一度「探す」を押すか、分野から探してください。';
  }
  if (!results.childElementCount) {
    const fallback = element('a', '暮らしの13分野から探す');
    fallback.href = '#category-links';
    results.append(fallback);
  }
  if (submit) status.scrollIntoView({block: 'nearest'});
}

form.addEventListener('submit', event => {
  event.preventDefault();
  search(true);
});
function onInput(event) {
  sequence++;
  clearTimeout(timer);
  if (!input.value) return search();
  if (!event.isComposing) timer = setTimeout(() => search(), 140);
}
input.addEventListener('input', onInput);
input.addEventListener('compositionend', onInput);
clear.addEventListener('click', () => {
  input.value = '';
  search();
  input.focus();
});
const initial = new URLSearchParams(location.search).get('q');
if (initial) input.value = initial.slice(0, 80);
if (input.value) search();
window.addEventListener('pageshow', event => {
  if (event.persisted || (input.value && !status.textContent)) search();
});
