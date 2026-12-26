// js/learn/guide.js: a "How this works" button for the dashboard pages the Education Terminal links to. Opens itself once per page and browser, then only when asked.
// Loaded by <script src="/js/learn/guide.js" data-guide="<page>"> so the learner gate serves it with the page (assetsOf in js/learnHub.js). Classic script, no imports.
// A new page: add its entry to G (what it is, three steps, words worth knowing) and the script tag. Checked by js/learn/guide.test.mjs.
(function (root) {
  'use strict';
  var W = {
    validated: ['Validated', 'it passed a test whose pass mark was written down first. That is not a promise it will work next year.'],
    nul: ['Null', 'a fair test found nothing there.'],
    under: ['Underpowered', 'there was not enough data to tell either way.'],
    context: ['Context', 'it describes how a market behaves. It does not predict anything.'],
    prereg: ['Pre-registered', 'the question and the pass mark were fixed before anyone saw the answer.'],
    edge: ['Edge', 'an advantage that repeats and is bigger than what it costs to trade.'],
    book: ['Evidence Book', 'the desk\'s list of every idea it has tested, including the ones that failed.'],
    pip: ['Pip', 'the small step prices are counted in. In EUR/USD it is 0.0001.'],
    stop: ['Stop', 'the price where you get out if you are wrong.'],
    spread: ['Spread', 'the gap between the buying and selling price. You pay it on every trade.'],
    release: ['Release', 'a scheduled number, such as inflation or jobs, published at a set minute.'],
    yields: ['Yield', 'the yearly return on a government bond. When yields move, currencies and shares often react.'],
    riskon: ['Risk-on, risk-off', 'whether people are buying the riskier things, such as shares, or running from them.']
  };
  var G = {
    'evidence-game': { what: 'A guessing game about real tests. Each card is a trading idea somebody thought would work.',
      steps: ['Read the idea on the card.', 'Pick how you think the test came out, and say how sure you are.', 'Lock it in and see what really happened.'],
      tip: 'Most trading ideas do not pass. If one sounds convincing, that is no reason to believe it.', words: ['validated', 'nul', 'under', 'context', 'prereg'] },
    courtroom: { what: 'A real test goes on trial. One side argues for the idea, the other against it.',
      steps: ['Pick a case, or press Random case.', 'Listen to both sides. You can vote before the end.', 'The judge reads out how the test really turned out.'],
      tip: 'Try a few with your own vote before the verdict. That is where you learn.', words: ['book', 'validated', 'nul', 'under', 'context'] },
    'morning-sim': { what: 'A real morning at the desk, played back as if you were in the room. The clock waits until you close this.',
      steps: ['It plays by itself. The box at the bottom says who is talking and what they are looking at.', 'Pause whenever you like, or use the arrows to go back a step.', 'Pick another day or another part of the morning at the top.'],
      tip: 'You do not need to follow all of it. Watch what they look at first, and what they leave until last. If it is too fast, "Read it instead" has the same morning at your own pace.', words: ['release', 'yields', 'riskon', 'nul'] },
    'morning-replay': { what: 'The desk\'s real morning, one scene at a time, at your own pace.',
      steps: ['Pick a morning and press Walk it.', 'Press Play, or use the arrows to step through.', 'Watch the argument: one side for, one against, then somebody makes the decision.'],
      tip: 'Nothing here was written for the page. These are the words saved that morning, so expect some jargon.', words: ['release', 'yields', 'riskon', 'edge'] },
    'desk-day': { what: 'One past day, replayed in the order it happened, with the news arriving at the minute it came out.',
      steps: ['Pick a day from "Days worth replaying", or choose a market and a date at the top.', 'When a number comes out, compare what people expected with what they got.', 'Watch how the market behaved afterwards.'],
      tip: 'Before each piece of news lands, guess what it will do. Then see.', words: ['release', 'yields', 'riskon'] },
    'market-radio': { what: 'Today\'s markets, turned into sound.',
      steps: ['Press Play. It starts quietly.', 'A higher note means a market is above where it started today. A lower one means below.', 'Louder and faster means more is going on.'],
      tip: 'If the markets are shut, press Demo at the top for a made-up day.', words: ['riskon'] },
    'challenge-run': { what: 'A practice account with strict rules. Reach the target before you break a limit. The money is not real, the past days are.',
      steps: ['Press Start the run and pick a door. You see the market, not the date.', 'Set how much to risk and where you get out, then press Buy or Sell.', 'Stay inside the daily limit and the total limit. Break either one and the run ends.'],
      tip: 'Start by risking very little. Most runs end because of size, not because of a bad guess.', words: ['stop', 'pip', 'spread', 'edge'] },
    'evidence-galaxy': { what: 'Every idea the desk has tested, drawn as a star. The colour shows how the test came out.',
      steps: ['Press Take me somewhere to fly to a random star.', 'Read what was tested and what was found.', 'Drag to turn, pinch or scroll to zoom, or use Filters to search for a subject.'],
      tip: 'Look at how few stars are "validated". That is normal for trading ideas.', words: ['validated', 'nul', 'under', 'context', 'book'] }
  };
  root.LEARN_GUIDE = { G: G, W: W };
  if (typeof document === 'undefined') return;

  var id = document.currentScript && document.currentScript.dataset.guide, g = G[id], bar = document.querySelector('.hdr'); if (!g || !bar) return;
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  var css = document.createElement('style');
  css.textContent = '.gd-b{font:600 13px "DM Sans",system-ui,sans-serif;padding:7px 12px;border-radius:8px;border:1px solid #6b7fe8;background:rgba(107,127,232,.16);color:#e6edf3;cursor:pointer;white-space:nowrap;pointer-events:auto}.gd-b:hover{background:rgba(107,127,232,.3)}' +
    'dialog.gd{width:min(560px,calc(100vw - 28px));max-height:calc(100dvh - 40px);overflow:auto;margin:auto;padding:24px 26px;border:1px solid #3d4654;border-radius:14px;background:#161b22;color:#e6edf3;font:400 16px/1.55 "DM Sans",system-ui,sans-serif}dialog.gd::backdrop{background:rgba(3,6,12,.72)}' +
    '.gd h2{font-size:22px;line-height:1.25;font-weight:600;margin:0 0 8px;letter-spacing:-.01em}.gd p{margin:0 0 14px;color:#c9d3de;font-size:16px}.gd ol{margin:0 0 16px;padding:0 0 0 24px}.gd li{margin:0 0 7px;padding-left:4px}.gd summary{cursor:pointer;font-weight:600;padding:6px 0}' +
    '.gd dl{margin:6px 0 0;font-size:15px}.gd dt{font-weight:600;margin-top:8px}.gd dd{margin:0;color:#c9d3de}.gd .go{font:600 16px "DM Sans",system-ui,sans-serif;margin-top:16px;padding:12px 24px;min-height:46px;border:0;border-radius:10px;background:#5b6fe0;color:#fff;cursor:pointer}' +
    '@media(max-width:700px){.hdr .sub{display:none}}.gd :focus-visible,.gd-b:focus-visible{outline:2px solid #a9b6ff;outline-offset:2px}';
  document.head.appendChild(css);
  var d = document.createElement('dialog'); d.className = 'gd'; d.setAttribute('aria-labelledby', 'gd-h');
  d.innerHTML = '<h2 id="gd-h">' + esc(bar.querySelector('h1').textContent) + '</h2><p>' + esc(g.what) + '</p><ol>' + g.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol><p>' + esc(g.tip) + '</p>' +
    '<details><summary>Words you will see</summary><dl>' + g.words.map(function (k) { return '<dt>' + esc(W[k][0]) + '</dt><dd>' + esc(W[k][1].charAt(0).toUpperCase() + W[k][1].slice(1)) + '</dd>'; }).join('') + '</dl></details><button type="button" class="go" autofocus>Got it</button>';
  document.body.appendChild(d);
  var K = 'mfx_guide_' + id, seen = false; try { seen = !!localStorage.getItem(K); } catch (e) { /* private window */ }
  function open() { if (!d.open) { d.showModal(); d.scrollTop = 0; } try { localStorage.setItem(K, '1'); } catch (e) { /* private window */ } }
  d.querySelector('.go').onclick = function () { d.close(); };
  d.addEventListener('click', function (e) { if (e.target === d) { var r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });
  d.addEventListener('keydown', function (e) { e.stopPropagation(); });   // the pages have their own keys (space, 1 to 4)
  var b = document.createElement('button'); b.type = 'button'; b.className = 'gd-b'; b.textContent = 'How this works'; b.onclick = open;
  bar.insertBefore(b, bar.querySelector('.spacer') || null);
  if (!seen) open();
})(typeof window === 'undefined' ? globalThis : window);
