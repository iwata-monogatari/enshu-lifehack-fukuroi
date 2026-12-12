// 袋井ライフハック 検索スコアリング（構造化キーワード方式）
// title/synonyms/category/lead のみを対象にし、本文全文は評価しない。
// ブラウザ（search-app.js）と Node（scripts/test-search.mjs）の双方から同一ロジックを import する。

const WEIGHTS = { title: 3.0, synonyms: 2.5, category: 1.5, lead: 0.5 };
const SHORT_QUERY_MAX = 4;

export function normalizeQuery(text) {
  return (text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/\s+/g, '')
    .replace(/[・、，,／/。!?]/g, '')
    .replace(/空家/g, '空き家')
    .replace(/引越/g, '引っ越')
    .replace(/燃えるごみ/g, '燃やせるごみ');
}

function fieldMatchScore(fieldText, compactQuery, weight, allowNgram) {
  const norm = normalizeQuery(fieldText);
  if (!norm || !compactQuery) return 0;
  if (norm === compactQuery) return weight * 4;
  if (norm.includes(compactQuery)) return weight * 2;
  if (!allowNgram) return 0;

  // 部分一致（N-gram）は誤爆を避けるため大幅に減衰させたフォールバック
  const maxSize = Math.min(4, compactQuery.length);
  let best = 0;
  for (let size = maxSize; size >= 2; size--) {
    for (let i = 0; i <= compactQuery.length - size; i++) {
      const part = compactQuery.slice(i, i + size);
      if (size === 2 && /^(たい|いる|える|する|した|ない|から|して|でき|った|です|ます|どこ|いつ|あり|まで|ょう)$/.test(part)) continue;
      if (norm.includes(part)) {
        best = Math.max(best, size);
      }
    }
    if (best) break;
  }
  return best ? weight * 0.3 * best : 0;
}

/**
 * @param {{title:string, category:string, synonyms:string[], lead:string}} item
 * @param {string} rawQuery
 */
export function scoreItem(item, rawQuery) {
  // 袋井市内の検索では市名を除き、具体的な用件を優先する。
  const compact = normalizeQuery(rawQuery).replace(/^袋井市(?:の)?(?=.{2})/, '');
  if (!compact) return 0;
  const isShort = compact.length <= SHORT_QUERY_MAX;

  let synonymScore = 0;
  for (const syn of item.synonyms || []) {
    synonymScore = Math.max(synonymScore, fieldMatchScore(syn, compact, WEIGHTS.synonyms, true));
    if (synonymScore === WEIGHTS.synonyms * 4) break;
  }
  const titleScore = fieldMatchScore(item.title, compact, WEIGHTS.title, true);
  const categoryScore = fieldMatchScore(item.category, compact, WEIGHTS.category, isShort ? false : true);
  // 短語入力時は synonyms/title の完全一致・前方一致を最優先し、lead 由来の弱いN-gram一致は使わない
  const leadScore = fieldMatchScore(item.lead, compact, WEIGHTS.lead, !isShort);

  // 相談内容そのものに一致する別名を、部分一致の合計より優先する。
  const hasKeyword = synonymScore === WEIGHTS.synonyms * 4;
  return (hasKeyword ? 12 : 0) + synonymScore + titleScore + categoryScore + leadScore;
}

/**
 * @param {Array} items search-index.json の配列
 * @param {string} rawQuery
 * @param {{limit?: number, threshold?: number}} opts
 */
export function searchTopics(items, rawQuery, opts = {}) {
  const limit = opts.limit ?? 8;
  const threshold = opts.threshold ?? 1.0;
  const query = String(rawQuery || '').slice(0, 80);
  const ranked = items
    .map(item => ({ item, score: scoreItem(item, query) }))
    .filter(r => r.score >= threshold)
    .sort((a, b) => b.score - a.score);
  // 強い候補があるときは、数文字だけ一致した無関係な結果を除外する。
  const minScore = Math.min(5, (ranked[0]?.score || 0) * 0.18);
  return ranked.filter(r => r.score >= minScore)
    .slice(0, limit)
    .map((r) => ({ ...r.item, score: r.score }));
}
