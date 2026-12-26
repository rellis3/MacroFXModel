/* Theory Lab · Practice Lab, "First steps": plain-English situations for someone who has never traded. Five at a time, tap an answer, read why.
 * Each: id (never change it, progress is saved under it), q the situation, a the choices (the FIRST one is right; they are shuffled on screen), why, idea (the one line to
 * keep), l an optional lesson slug. Ordered easy to harder. Every number is worked out in the text and checked by js/firstSteps.test.mjs.
 * Progress: localStorage theoryLabFirstSteps { id: { ok, at } }.
 */
(function (root) {
  'use strict';
  var DECK = [
    { id: 'spread', q: 'A currency app shows two prices for EUR/USD: buy at 1.1002, sell at 1.1000. You buy. The market does not move at all. Where do you stand?', a: ['Slightly down', 'Exactly level', 'Slightly up'], why: 'You bought at 1.1002, but you could only sell at 1.1000. That small gap is called the spread, and you pay it on every trade.', idea: 'Every trade starts a little behind.' },
    { id: 'pair', q: 'EUR/USD goes from 1.10 to 1.12. What happened?', a: ['One euro now buys more dollars', 'One dollar now buys more euros', 'Both currencies got stronger'], why: 'The number is how many dollars one euro costs. It went up, so the euro is stronger against the dollar.', idea: 'In EUR/USD, the price is one euro measured in dollars.' },
    { id: 'short', q: 'You think gold will fall, so you "go short". When do you make money?', a: ['When the price falls', 'When the price rises', 'Only if you hold it for a year'], why: 'Going short means selling first and buying back later. You gain if you buy it back for less, and lose if it rises.', idea: 'Long gains when it rises. Short gains when it falls.' },
    { id: 'one-percent', q: 'You have £2,000 and a rule: never lose more than 1% of it on one trade. What is the most you can lose?', a: ['£20', '£200', '£2'], why: '1% of £2,000 is £20. At that size, ten losing trades in a row cost you a bit under £200, and you are still in the game.', idea: 'Decide what you can lose before you decide what to buy.', l: 'kelly-criterion' },
    { id: 'half', q: 'Your account falls 50%, from £1,000 to £500. What gain gets you back to £1,000?', a: ['100%', '50%', '75%'], why: '50% of £500 is only £250. You have to double what is left, and doubling is a 100% gain.', idea: 'Big losses need much bigger gains to repair.', l: 'primer-returns-compounding' },
    { id: 'coin', q: 'A fair coin lands heads five times in a row. What is the chance of heads on the next flip?', a: ['Still 50%', 'Less than 50%, tails is due', 'More than 50%, heads is on a run'], why: 'The coin has no memory. Runs like this turn up all the time by chance, and they tell you nothing about the next flip.', idea: 'A run is not a signal.', l: 'primer-probability' },
    { id: 'win-rate', q: 'Trader A wins 4 trades in 10, making £30 each time and losing £10 when wrong. Trader B wins 8 in 10, making £10 and losing £50. Who makes money?', a: ['Trader A', 'Trader B', 'Both of them'], why: 'Over 10 trades, A makes 4 × £30 and loses 6 × £10: £60 up. B makes 8 × £10 and loses 2 × £50: £20 down.', idea: 'How often you win means nothing without how much.' },
    { id: 'leverage', q: 'You put down £1,000 and your broker lets you trade £30,000 of currency. The price moves 1% against you. What have you lost?', a: ['£300', '£10', '£30'], why: 'You lose 1% of the £30,000, not 1% of your £1,000. That is £300, or 30% of your money, from a 1% move.', idea: 'Borrowed size makes small moves big.' },
    { id: 'screenshot', q: 'Someone online shows you a screenshot of a trade that made £4,000. What does it prove?', a: ['Almost nothing', 'They know what they are doing', 'Their method works'], why: 'You see the trade they picked to show you. You do not see the losing ones, or the people whose losses never got posted.', idea: 'Ask to see all of it, not the best of it.' },
    { id: 'expected', q: 'A company reports record profits, and its share price drops. What is the most likely reason?', a: ['People had expected even more', 'The market made a mistake', 'Record profits are bad for shares'], why: 'Prices already include what people expect. What moves them is the surprise, meaning the gap between what came out and what was expected.', idea: 'Prices move on surprises, not on good or bad.', l: 'event-trading-playbook' },
    { id: 'move-stop', q: 'You planned to get out if you lost £50. You are now down £48 and feel sure it will turn. What is the best thing to do?', a: ['Leave the exit where it is', 'Move the exit further away', 'Buy more while it is cheap'], why: 'You set that exit while you were calm. Moving it now turns a loss you had planned for into one you have not.', idea: 'Choose your exit before you are under pressure.', l: 'loss-aversion-prospect-theory' },
    { id: 'process', q: 'You followed your plan exactly and lost £20. Your friend ignored theirs, bet big and won £500. Who made the better decision?', a: ['You did', 'Your friend did', 'Whoever made more money'], why: 'One result is mostly luck. Someone who keeps betting big without a plan will, sooner or later, meet the loss that ends it.', idea: 'Judge the decision, not the result.', l: 'process-vs-outcome-decision-journals' },
    { id: 'gap', q: 'You own a share at £55 with an order to sell if it falls to £50. Bad news lands overnight and it opens at £47. What price do you get?', a: ['About £47', '£50, that was the order', '£55, the order is cancelled'], why: 'That order, called a stop, says "sell once it gets to £50". If the first price on offer is £47, that is what you get.', idea: 'A stop limits your loss most of the time. It is not a guarantee.', l: 'extreme-value-theory' },
    { id: 'same-bet', q: 'You buy EUR/USD and you buy GBP/USD. Have you spread your risk?', a: ['Not much, both bet on a weaker dollar', 'Yes, they are two different trades', 'Yes, one of them always wins'], why: 'Both gain if the dollar falls and both lose if it rises. Often that makes them one bigger bet with two names.', idea: 'Two trades can be the same bet.', l: 'correlation-networks-mst' },
    { id: 'up-down', q: 'Your account goes up 10%, then down 10%. Where are you?', a: ['Down 1%', 'Back where you started', 'Up 1%'], why: '£100 becomes £110. Then 10% of £110 is £11, which leaves £99.', idea: 'Percentages up and down do not cancel out.', l: 'primer-returns-compounding' },
    { id: 'costs', q: 'A method makes £1.00 a trade before costs. Each trade costs £1.50. You trade it 100 times. What happens?', a: ['You lose about £50', 'You make about £100', 'You break even'], why: 'Each trade really makes £1.00 − £1.50 = −£0.50. Trading more just loses it faster.', idea: 'Check costs first. They sink many good-looking ideas.' },
    { id: 'eight-of-ten', q: 'A new method wins 8 of its first 10 trades. What should you make of it?', a: ['Too soon to say', 'It works', 'It works 80% of the time'], why: 'Flip a coin ten times and you get 8 or more heads about 1 time in 18. With plenty of people trying plenty of methods, that happens a lot.', idea: 'Ten trades cannot tell skill from luck.', l: 'primer-stats-normal' },
    { id: 'fifty-versions', q: 'You try 50 versions of a method on past prices. The best one made 30%. What should you expect from it next year?', a: ['Much less than 30%', 'About 30%', 'More than 30%, it can only improve'], why: 'Try 50 of anything and one will look great by luck. You picked it because it looked great, so some of that 30% was probably luck.', idea: 'The best of many tries looks better than it is.', l: 'multiple-testing' },
    { id: 'support', q: 'A price touched the same level three times and bounced each time. Someone says that proves the level works. What would you want to know?', a: ['How often price bounces off any old level', 'What the level is called', 'Whether a famous trader uses it'], why: 'Price turns round somewhere all the time. The level is only special if price bounces there more often than at a level drawn at random.', idea: 'Always ask: compared with what?' },
    { id: 'quiet-day', q: 'A market usually moves about 1% in a day. It has already moved 1% and it is lunchtime. Your target is another 1% away, today. How likely is that?', a: ['It needs an unusually big day', 'Very likely, it is on a roll', 'Certain, there is half a day left'], why: 'You would need a 2% day in a market that normally does 1%. It happens, but not often.', idea: 'Measure your target against a normal day.' },
    { id: 'rates', q: 'A central bank raises interest rates when nobody expected it. What does its currency usually do in the first few minutes?', a: ['Rise', 'Fall', 'Nothing, it is old news by then'], why: 'Higher rates pay people more to hold that currency, and here the news is a surprise. It is a tendency, not a rule. What the bank says next can turn it round.', idea: 'A surprise rise in rates tends to lift a currency.', l: 'central-bank-policy' },
    { id: 'call', q: 'You pay £3 for an option to buy a share at £100, any time in the next month. The share crashes to £60. How much do you lose?', a: ['£3', '£40', '£43'], why: 'It gives you the right to buy, not the duty to. You simply do not use it, so all you lose is the £3 you paid.', idea: 'Buying an option, you can only lose what you paid.', l: 'options-four-positions' },
    { id: 'vix', q: 'The VIX, a number built from option prices, jumps. What is it telling you?', a: ['People expect bigger swings', 'Shares will fall tomorrow', 'Shares are cheap'], why: 'It measures how big a move people are paying to protect against, not which way it goes. It often jumps while shares are falling, which is why people mix the two up.', idea: 'The VIX is about how far, not which way.', l: 'vix-uncertainty-not-fear' },
    { id: 'after-loss', q: 'You lose three trades in a row, risking £20 on each. You want to win it back. What size should the next trade be?', a: ['£20, the same as before', '£60, to get it all back at once', '£120, because a win is due'], why: 'The market does not know you lost. Raising the size now means your biggest bet comes when you are most upset.', idea: 'Losing is not a reason to bet more.', l: 'loss-aversion-prospect-theory' }
  ];
  root.TL_FIRST_STEPS = DECK;
  if (typeof document === 'undefined') return;

  var K = 'theoryLabFirstSteps', ROUND = 5;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function all() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(id, ok) { var a = all(); a[id] = { ok: ok, at: Date.now() }; try { localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* private window: the round still works */ } }
  function shuffle(n) { var o = []; for (var i = 0; i < n; i++) o.push(i); for (var j = n - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)), t = o[j]; o[j] = o[k]; o[k] = t; } return o; }
  // New ones first in order, then the ones you got wrong, then the ones you saw longest ago.
  function deal() {
    var r = all(), rank = function (d) { return !r[d.id] ? 0 : r[d.id].ok ? 2 : 1; };
    return DECK.map(function (d, i) { return { d: d, i: i }; }).sort(function (a, b) { return rank(a.d) - rank(b.d) || (rank(a.d) === 0 ? a.i - b.i : (r[a.d.id].at || 0) - (r[b.d.id].at || 0)); }).slice(0, ROUND).map(function (x) { return x.d; });
  }

  root.TLFirstSteps = { mount: function (box, onRight) {
    var L = root.TL_LESSONS || {}, round = deal(), at = 0, marks = [];
    function dots() { var h = ''; for (var i = 0; i < round.length; i++) h += '<i class="' + (marks[i] == null ? (i === at ? 'now' : '') : marks[i] ? 'ok' : 'no') + '"></i>'; return '<div class="fs-top"><span>Question ' + (at + 1) + ' of ' + round.length + '</span><span class="fs-dots" aria-hidden="true">' + h + '</span></div>'; }
    function ask() {
      var d = round[at], o = shuffle(d.a.length);
      box.innerHTML = '<div class="fs-card">' + dots() + '<p class="fs-q" id="fs-q" tabindex="-1">' + esc(d.q) + '</p><div class="fs-opts">' + o.map(function (j) { return '<button type="button" data-j="' + j + '">' + esc(d.a[j]) + '</button>'; }).join('') + '</div><div class="fs-why" aria-live="polite"></div></div>';
      box.querySelector('.fs-opts').onclick = function (e) {
        var b = e.target.closest('button'); if (!b || marks[at] != null) return;
        var ok = b.dataset.j === '0'; marks[at] = ok; put(d.id, ok);
        [].forEach.call(box.querySelectorAll('.fs-opts button'), function (x) { x.disabled = true; if (x.dataset.j === '0') x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
        box.querySelector('.fs-top').outerHTML = dots();
        box.querySelector('.fs-why').innerHTML = '<p><b class="' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Right.' : 'Not quite.') + '</b> ' + esc(d.why) + '</p><p class="fs-idea">' + esc(d.idea) + '</p>' +
          (d.l && L[d.l] ? '<p class="fs-more">Want more? <a href="lessons/' + d.l + '.html">' + L[d.l].t + '</a></p>' : '') + '<button type="button" class="fs-next">' + (at + 1 < round.length ? 'Next question' : 'See how you did') + '</button>';
        var nx = box.querySelector('.fs-next'); nx.onclick = function () { at++; if (at < round.length) { ask(); box.querySelector('#fs-q').focus({ preventScroll: true }); } else finish(); };
        nx.focus({ preventScroll: true }); if (onRight) onRight();
      };
    }
    function finish() {
      var right = marks.filter(Boolean).length, r = all(), seen = DECK.filter(function (d) { return r[d.id]; }).length, good = DECK.filter(function (d) { return r[d.id] && r[d.id].ok; }).length, miss = round.filter(function (d, i) { return !marks[i]; });
      box.innerHTML = '<div class="fs-card"><p class="fs-q">' + right + ' out of ' + round.length + '</p>' +
        (miss.length ? '<p>Worth remembering:</p><ul class="fs-list">' + miss.map(function (d) { return '<li>' + esc(d.idea) + '</li>'; }).join('') + '</ul>' : '<p>All five. Nicely done.</p>') +
        '<p class="fs-more">' + (good === DECK.length ? 'You have now got all ' + DECK.length + ' right. Try "Some background" next.' : 'You have seen ' + seen + ' of ' + DECK.length + ' and have ' + good + ' right so far. The ones you missed will come back.') + '</p><button type="button" class="fs-next">Five more</button></div>';
      box.querySelector('.fs-next').onclick = function () { round = deal(); at = 0; marks = []; ask(); };
    }
    ask();
  } };
})(typeof window === 'undefined' ? globalThis : window);
