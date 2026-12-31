// js/siteApiMap.js — shared 🗺 Site Map + 🔌 API Map pop-ups (index.html, today.html).
//
// Since 2026-12-31 (owner: "yes make the site map pop-up read the page map") nothing here is hand-kept. Both pop-ups draw
// js/siteMapData.json, which scripts/build_site_maps.mjs writes from the code with PAGE_MAP.md and API_MAP.md (refreshed nightly):
// every page with its standing and menu, every /api route with its core layer, what it serves and which pages read it.
// A new page needs no line here: give it a <meta name="description"> and a menu entry in js/commandHub.js.
// The old hand-written lists are in plans/archive/SITE_API_MAP_POPUP_2026-12-31.js.txt.
//
// Usage — a page just needs its own pill buttons calling openSiteMap()/openApiMap() plus:
//   <script src="js/siteApiMap.js"></script>
// This injects its own CSS and both overlay pop-ups into <body>; the data loads on first open.

(function () {
  if (!document.getElementById('samStyles')) {
    var style = document.createElement('style');
    style.id = 'samStyles';
    style.textContent = `
/* ── Site Map Modal ─────────────────────────────────────────────────────── */
#smOverlay{display:none;position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);backdrop-filter:blur(3px);align-items:center;justify-content:center}
#smOverlay.open{display:flex}
#smModal{background:#0d1117;border:1px solid #1e2a3a;border-radius:14px;width:min(860px,96vw);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.7)}
#smHeader{display:flex;align-items:center;gap:10px;padding:16px 20px 12px;border-bottom:1px solid #1e2a3a;flex-shrink:0}
#smHeader h2{margin:0;font-size:15px;font-weight:700;color:#e2e8f0;flex:1}
#smSearch{background:#111827;border:1px solid #1e2a3a;border-radius:7px;color:#e2e8f0;font-size:12px;padding:6px 11px;width:200px;outline:none;font-family:'DM Sans',sans-serif}
#smSearch:focus{border-color:#4f7df0}
#smClose{background:none;border:none;color:#64748b;font-size:18px;cursor:pointer;line-height:1;padding:2px 6px}
#smClose:hover{color:#e2e8f0}
#smBody{overflow-y:auto;padding:16px 20px 20px;display:flex;flex-direction:column;gap:18px}
.sm-group{display:flex;flex-direction:column;gap:2px}
.sm-group-hd{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:4px 0 6px;border-bottom:1px solid #1e2a3a;margin-bottom:4px}
.sm-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:4px;font-size:9px;font-weight:700;letter-spacing:.06em;background:rgba(107,114,128,.15);border:1px solid rgba(107,114,128,.4);color:#9ca3af;vertical-align:1px}
.sm-item{display:flex;align-items:baseline;gap:8px;text-decoration:none;padding:5px 6px;border-radius:6px;transition:background .1s}
.sm-item:hover{background:#161b27}
.sm-item-name{font-size:12px;font-weight:600;color:#e2e8f0;white-space:nowrap;min-width:160px}
.sm-item-desc{font-size:11px;color:#64748b;line-height:1.4}
.sm-item.sm-hidden{display:none}

/* ── API Map Modal ──────────────────────────────────────────────────────── */
#amOverlay{display:none;position:fixed;inset:0;z-index:2000;background:rgba(0,0,0,.72);backdrop-filter:blur(3px);align-items:center;justify-content:center}
#amOverlay.open{display:flex}
#amModal{background:#0d1117;border:1px solid #1e2a3a;border-radius:14px;width:min(1180px,97vw);max-height:90vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.7)}
#amHeader{display:flex;align-items:center;gap:10px;padding:16px 20px 12px;border-bottom:1px solid #1e2a3a;flex-shrink:0}
#amHeader h2{margin:0;font-size:15px;font-weight:700;color:#e2e8f0;flex:1}
#amHeader .am-count{font-size:11px;color:#64748b;font-weight:600;white-space:nowrap}
#amSearch{background:#111827;border:1px solid #1e2a3a;border-radius:7px;color:#e2e8f0;font-size:12px;padding:6px 11px;width:220px;outline:none;font-family:'DM Sans',sans-serif}
#amSearch:focus{border-color:#34d399}
#amClose{background:none;border:none;color:#64748b;font-size:18px;cursor:pointer;line-height:1;padding:2px 6px}
#amClose:hover{color:#e2e8f0}
#amBody{overflow-y:auto;padding:16px 20px 20px;display:flex;flex-direction:column;gap:22px}
.am-cat{display:flex;flex-direction:column;gap:12px}
.am-cat-hd{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:5px 0 7px;border-bottom:1px solid #1e2a3a}
.am-feat{display:flex;flex-direction:column;gap:1px;margin-bottom:6px}
.am-feat-hd{font-size:10.5px;font-weight:600;color:#8896ab;padding:3px 6px}
.am-row{display:grid;grid-template-columns:54px 260px 1fr 240px;gap:10px;align-items:baseline;padding:3px 6px;border-radius:6px;font-size:11.5px}
.am-row:hover{background:#161b27}
.am-method{font-size:9.5px;font-weight:700;padding:1px 6px;border-radius:4px;text-align:center;letter-spacing:.03em;white-space:nowrap}
.am-get{background:#0d3b2e;color:#34d399}
.am-post{background:#3b2a0d;color:#fbbf24}
.am-put{background:#0d2b3b;color:#38bdf8}
.am-delete{background:#3b0d16;color:#f87171}
.am-path{font-family:'JetBrains Mono',Consolas,monospace;color:#c9d4e3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.am-desc{color:#94a3b8;line-height:1.4}
.am-consumers{color:#5b7085;font-size:10.5px;line-height:1.4}
.am-row.am-hidden{display:none}
@media (max-width:900px){.am-row{grid-template-columns:1fr;gap:2px}#amSearch{width:140px}}
`;
    document.head.appendChild(style);
  }

  if (!document.getElementById('smOverlay')) {
    document.body.insertAdjacentHTML('beforeend', `
<div id="smOverlay" onclick="if(event.target===this)closeSiteMap()">
  <div id="smModal">
    <div id="smHeader">
      <h2>🗺 Site Map</h2>
      <input id="smSearch" type="search" placeholder="Filter pages…" oninput="smFilter(this.value)" autocomplete="off">
      <button id="smClose" onclick="closeSiteMap()">✕</button>
    </div>
    <div id="smBody"><div class="sm-item-desc">Loading the page map…</div></div>
  </div>
</div>
<div id="amOverlay" onclick="if(event.target===this)closeApiMap()">
  <div id="amModal">
    <div id="amHeader">
      <h2>🔌 API Map</h2>
      <span class="am-count" id="amCount"></span>
      <input id="amSearch" type="search" placeholder="Filter endpoints…" oninput="amFilter(this.value)" autocomplete="off">
      <button id="amClose" onclick="closeApiMap()">✕</button>
    </div>
    <div id="amBody"><div class="sm-item-desc">Loading the API map…</div></div>
  </div>
</div>
`);
  }

  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var cap = function (t) { t = String(t || ''); return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; };
  var loading = null;
  function load() {
    if (!loading) loading = fetch('js/siteMapData.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    return loading;
  }
  var STATE_COLOUR = { live: '#10b981', 'live (front door)': '#10b981', 'not in a menu': '#f59e0b', 'no edge': '#94a3b8', retired: '#64748b' };
  function renderSite(d) {
    var groups = [], byKey = {};
    function group(key, label, colour) { if (!byKey[key]) { byKey[key] = { label: label, colour: colour, items: [] }; groups.push(byKey[key]); } return byKey[key]; }
    var order = { 'live (front door)': 0, live: 1, 'not in a menu': 2, 'no edge': 3, retired: 4 };
    var pages = d.pages.slice().sort(function (a, b) { return (order[a.state] - order[b.state]) || String(a.menu).localeCompare(String(b.menu)) || a.name.localeCompare(b.name); });
    pages.forEach(function (p) {
      var g = p.state.indexOf('live') === 0 ? group('m:' + p.menu, (p.menu ? cap(p.menu) + ' menu' : 'Front door'), STATE_COLOUR.live)
        : group('s:' + p.state, p.state === 'no edge' ? 'No edge found (tested, kept as a record)' : p.state === 'retired' ? 'Retired' : 'In no menu', STATE_COLOUR[p.state] || '#64748b');
      var extra = (p.note ? ' (' + p.note + ')' : '') + (p.now ? ' Now: ' + p.now : '');
      g.items.push('<a class="sm-item" href="' + esc(p.f) + '" target="_blank"><span class="sm-item-name">' + esc(p.name) + '</span><span class="sm-item-desc">' + esc(p.desc + extra) + '</span></a>');
    });
    document.getElementById('smBody').innerHTML = '<div class="sm-item-desc">' + d.pages.length + ' pages, generated ' + esc(d.generated) + ' from the code (PAGE_MAP.md has what each reads).</div>'
      + groups.map(function (g) { return '<div class="sm-group"><div class="sm-group-hd" style="color:' + g.colour + '">' + esc(g.label) + ' (' + g.items.length + ')</div>' + g.items.join('') + '</div>'; }).join('');
  }
  function renderApi(d) {
    var cats = {}, keys = [];
    d.routes.forEach(function (r) {
      var k = r.l == null ? 'x' : String(r.l);
      if (!cats[k]) { cats[k] = {}; keys.push(k); }
      var seg = (r.p.split('/')[2] || '').replace(/^:.*/, '*');
      (cats[k][seg] = cats[k][seg] || []).push(r);
    });
    var rank = function (k) { return k === 'x' ? 7 : k === '0' ? 8 : Number(k); };
    keys.sort(function (a, b) { return rank(a) - rank(b); });
    var html = keys.map(function (k) {
      var name = k === 'x' ? 'No layer: actions and routes not yet on the core' : 'Layer ' + k + ': ' + (d.layers[k] || '');
      var feats = Object.keys(cats[k]).sort().map(function (seg) {
        return '<div class="am-feat"><div class="am-feat-hd">/api/' + esc(seg) + '</div>' + cats[k][seg].map(function (r) {
          var by = r.by.join(', ') + (r.n > r.by.length ? (r.by.length ? ' +' : '') + (r.n - r.by.length) + ' modules' : '');
          return '<div class="am-row"><span class="am-method am-' + (r.m === 'GET' ? 'get' : 'post') + '">' + esc(r.m) + '</span><span class="am-path">' + esc(r.p) + '</span><span class="am-desc">' + esc(r.w) + '</span><span class="am-consumers">' + esc(by) + '</span></div>';
        }).join('') + '</div>';
      }).join('');
      return '<div class="am-cat"><div class="am-cat-hd" style="color:' + (k === '0' || k === 'x' ? '#64748b' : '#10b981') + '">' + esc(name) + '</div>' + feats + '</div>';
    }).join('');
    document.getElementById('amBody').innerHTML = '<div class="sm-item-desc">Generated ' + esc(d.generated) + ' from the code. The data shapes of the core datasets are in API_MAP.md and docs/openapi.yaml.</div>' + html;
    document.getElementById('amCount').textContent = d.routes.length + ' endpoints';
  }
  function fail(id, e) { document.getElementById(id).innerHTML = '<div class="sm-item-desc">Could not load js/siteMapData.json (' + esc(e && e.message) + '). PAGE_MAP.md and API_MAP.md in the repo hold the same lists.</div>'; }

  window.openSiteMap=function(){
    document.getElementById('smOverlay').classList.add('open');
    document.getElementById('smSearch').value='';
    load().then(function (d) { if (!document.querySelector('#smBody .sm-group')) renderSite(d); smFilter(''); }, function (e) { fail('smBody', e); });
    setTimeout(function(){document.getElementById('smSearch').focus();},80);
  };
  window.closeSiteMap=function(){document.getElementById('smOverlay').classList.remove('open');};
  window.openApiMap=function(){
    document.getElementById('amOverlay').classList.add('open');
    document.getElementById('amSearch').value='';
    load().then(function (d) { if (!document.querySelector('#amBody .am-cat')) renderApi(d); amFilter(''); }, function (e) { fail('amBody', e); });
    setTimeout(function(){document.getElementById('amSearch').focus();},80);
  };
  window.closeApiMap=function(){document.getElementById('amOverlay').classList.remove('open');};
  window.amFilter=function(q){
    var s=q.trim().toLowerCase();
    document.querySelectorAll('#amBody .am-row').forEach(function(el){
      var txt=(el.textContent||'').toLowerCase();
      el.classList.toggle('am-hidden',s.length>0&&txt.indexOf(s)<0);
    });
    document.querySelectorAll('#amBody .am-feat').forEach(function(g){
      var visible=Array.from(g.querySelectorAll('.am-row')).some(function(i){return!i.classList.contains('am-hidden');});
      g.style.display=visible?'':'none';
    });
    document.querySelectorAll('#amBody .am-cat').forEach(function(g){
      var visible=Array.from(g.querySelectorAll('.am-row')).some(function(i){return!i.classList.contains('am-hidden');});
      g.style.display=visible?'':'none';
    });
  };
  window.smFilter=function(q){
    var s=q.trim().toLowerCase();
    document.querySelectorAll('#smBody .sm-item').forEach(function(el){
      var txt=(el.textContent||'').toLowerCase();
      el.classList.toggle('sm-hidden',s.length>0&&txt.indexOf(s)<0);
    });
    document.querySelectorAll('#smBody .sm-group').forEach(function(g){
      var visible=Array.from(g.querySelectorAll('.sm-item')).some(function(i){return!i.classList.contains('sm-hidden');});
      g.style.display=visible?'':'none';
    });
  };
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){closeSiteMap();closeApiMap();}
  });
})();
