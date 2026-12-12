import { withNetwork } from './shared/site-network/network-directory.mjs';
import { todayInJapan } from './assets/collection-dates.mjs';

// Keep the final day visible through midnight JST, including on script-free visits.
export function filterHomeDates(response, today = todayInJapan()) {
  if (response.status !== 200 || !response.headers.get('content-type')?.includes('text/html') ||
      typeof HTMLRewriter === 'undefined') return response;
  const result = new HTMLRewriter().on('[data-home-until]', {
    element(el) {
      const lastDay = el.getAttribute('data-home-until');
      if (lastDay && lastDay < today) el.remove();
    }
  }).transform(response);
  const headers = new Headers(result.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.delete('last-modified');
  headers.set('cache-control', 'no-cache');
  return new Response(result.body, {status: result.status, headers});
}

const searchLink = '<a class="guide-search" href="/#site-search-input"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>サイト内検索</a>';
const nextSteps = 'ご回答ありがとうございます。<br><a href="/#site-search-input">別の言葉で探す</a><a href="/life/troubles-consult/">相談先を探す</a>';
const escape = s => s.replace(/&(?!(?:amp|lt|gt|quot|#39);)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Apply common navigation to static guides without editing every article.
function enhanceGuide(response) {
  const seen = new Set();
  let title = '', description = '', canonical = '';
  return new HTMLRewriter()
    .on('head title', {text(chunk) { title += chunk.text; }})
    .on('head meta[property]', {element(el) { seen.add(el.getAttribute('property')); }})
    .on('head meta[name="description"]', {element(el) { description = el.getAttribute('content'); }})
    .on('head link[rel="canonical"]', {element(el) { canonical = el.getAttribute('href'); }})
    .on('head', {element(el) {
      el.onEndTag(tag => {
        const meta = {
          'og:title': title.trim(), 'og:description': description, 'og:url': canonical,
          'og:site_name': '袋井ライフハック', 'og:type': 'website', 'og:locale': 'ja_JP',
          'og:image': 'https://fukuroi.enshu-lifehack.com/assets/hattasan-960.webp',
          'og:image:alt': '袋井市・法多山尊永寺のライトアップ'
        };
        const missing = Object.entries(meta).filter(([key, value]) => value && !seen.has(key))
          .map(([key, value]) => '<meta property="' + key + '" content="' + escape(value) + '">').join('');
        tag.before(missing + '<link rel="stylesheet" href="/assets/guide-nav.css?v=20261212">', {html:true});
      });
    }})
    .on('header.site .wrap', {element(el) { el.append(searchLink, {html:true}); }})
    .on('#feedback .fb-btn[data-feedback]', {element(el) {
      const answer = el.getAttribute('data-feedback');
      if (['solved', 'still_worried', 'could_not_find'].includes(answer)) {
        el.setAttribute('data-track-click', 'guide_feedback_' + answer);
      }
    }})
    .on('#feedback .fb-thanks', {element(el) {
      el.setAttribute('role', 'status');
      el.setInnerContent(nextSteps, {html:true});
    }})
    .transform(response);
}

export default {
  async fetch(request, env, ctx) {
    const response = await withNetwork(
      {request, waitUntil: promise => ctx.waitUntil(promise)},
      () => env.ASSETS.fetch(request)
    );
    if (request.method !== 'GET' || response.status !== 200 ||
        !response.headers.get('content-type')?.includes('text/html') ||
        typeof HTMLRewriter === 'undefined') return response;
    const path = new URL(request.url).pathname;
    if (path === '/') return filterHomeDates(response);
    if (path.startsWith('/life/') || path.startsWith('/tools/') || path === '/kurashi-calendar/' || path === '/terms/') {
      return enhanceGuide(response);
    }
    return response;
  }
};
