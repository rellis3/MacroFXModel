// js/terminal/lineRecordView.js: HOW GOOD ARE THESE LINES, one sentence under every place the forecast lines are used (Today's table, Assets, Pair). The count and the words are the core's
// (js/core/lineRecord.js, /api/core/line-record), so no page can state another figure. A host may name a market: <p data-linerec="EURUSD"></p>; an empty one gets the whole set.
import { mountPicture } from './pictureHost.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const lineRecHtml = (d, market = '') => esc((market ? d?.data?.by?.[market] : d?.data?.text) ?? '');
mountPicture({ sel: '[data-linerec]', url: '/api/core/line-record', draw: (d, h) => lineRecHtml(d, h?.dataset?.linerec), css: '[data-linerec]{font-size:13px;color:var(--tx2);margin:10px 0 0;line-height:1.5}[data-linerec]:empty{display:none}', id: 'linerec' });
