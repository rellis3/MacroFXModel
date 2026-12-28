/* The Analyst's Lab (lab.html): ten exercises on real, frozen data files. The learner does the work in Python or a spreadsheet;
 * this page only checks the number. Answers come from lab-key.js (built by education/tools/build_lab.py, re-derived by js/lab.test.mjs).
 * Each exercise: { id, level 1-3, title, lesson, files, story, task, fields, sheet, start, solution, after }.
 * A field's `near` lists the wrong answers people actually get, with what went wrong. Progress: localStorage theoryLabLab, this browser only.
 */
(function (root) {
  var K = root.TL_LAB_KEY; if (!K) return;
  var LEVELS = { 1: ['Beginner', 'green'], 2: ['Intermediate', 'blue'], 3: ['Advanced', 'amber'] };
  var EX = [
    { id: 1, level: 1, title: 'Look before you compute', lesson: 'python-first-analysis', files: ['eurusd'],
      story: 'The file holds one row for every weekday from 2005 to 2025: how many dollars one euro cost at noon in New York. On US holidays there is no price, and the cell is blank. A blank is not a zero.',
      task: 'In 2024 the file has 262 rows. How many of them have a price?',
      fields: [{ k: 'n', label: 'Days with a price', v: K[1].valid, tol: 0, near: [{ v: K[1].rows, tol: 0, m: 'That counts every row, blanks included. Count only the rows that hold a number.' }, { v: K[1].blank, tol: 0, m: 'That is the number of blank days. The question asks for the others.' }] }],
      sheet: 'Open the file, then use =COUNT() on the 2024 cells of column B. COUNT ignores blanks; ROWS does not.',
      start: "import pandas as pd\nfx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd']\nyear = fx.loc['2024']\nprint(len(year))        # every row\n# now count only the rows with a price",
      solution: "import pandas as pd\nfx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd']\nyear = fx.loc['2024']\nanswer = {'n': int(year.notna().sum())}",
      after: 'Eleven blank days in one year. If you fill them with zeros, the euro crashes to nothing and recovers eleven times. Checking for gaps takes one line, so do it on every new file.' },
    { id: 2, level: 1, title: 'Find the biggest day', lesson: 'primer-returns-compounding', files: ['eurusd'],
      story: 'A return is the change as a share of where you started: today divided by yesterday, minus one.',
      task: 'Drop the blank days, then work out the simple daily percentage change of EUR/USD. What was the largest move in either direction, 2005 to 2025, and on which date?',
      fields: [{ k: 'pct', label: 'Move, in %', v: K[2].pct, tol: 0.02, near: [{ v: K[2].log, tol: 0.02, m: 'That is the log return. It is a fair measure, but the question asks for the simple one: today ÷ yesterday − 1.' }, { v: K[2].pct / 100, tol: 0.0005, m: 'Right number, wrong unit: multiply by 100 to get percent.' }] }, { k: 'date', label: 'Date (YYYY-MM-DD)', d: K[2].date }],
      sheet: 'Delete the blank rows first (filter column B for blanks). In C3 put =B3/B2-1 and copy down. Then use =MAX() and =MIN() and see which is further from zero.',
      start: "px = fx.dropna()\nret = px.pct_change() * 100\n# largest move in either direction: look at the absolute size\nprint(ret.abs().nlargest(5))",
      solution: "import pandas as pd\nfx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd']\nret = fx.dropna().pct_change() * 100\nday = ret.abs().idxmax()\nanswer = {'pct': float(ret[day]), 'date': str(day.date())}",
      after: 'The day before, 18 March 2009, the Federal Reserve said it would buy up to $300 billion of longer-term Treasury bonds. The statement came out after the noon price was taken, so the move lands on the 19th. A timestamp is part of the data.' },
    { id: 3, level: 1, title: 'Put a number on "volatile"', lesson: 'stops-volatility-targeting', files: ['eurusd'],
      story: 'Volatility is the standard deviation of returns, scaled up to a year. There are about 252 trading days in a year, and spread grows with the square root of time.',
      task: 'Using log returns, ln(today ÷ yesterday), what was the annualised volatility of EUR/USD in 2022? Work out the returns on the whole file first, then keep 2022.',
      fields: [{ k: 'vol', label: 'Annualised volatility, in %', v: K[3].ann, tol: 0.03, near: [{ v: K[3].sd, tol: 0.01, m: 'That is the daily figure. Multiply by the square root of 252.' }, { v: K[3].x365, tol: 0.03, m: 'You scaled by the square root of 365. Markets do not move on days they are shut: use 252.' }, { v: K[3].zero, tol: 0.03, m: 'You carried prices over the holidays, which adds days of zero change and makes the market look calmer. Drop the blank days instead.' }, { v: K[3].ann / 100, tol: 0.0005, m: 'Right number, wrong unit: multiply by 100 to get percent.' }] }],
      sheet: 'Blank rows removed, =LN(B3/B2) down column C. Then =STDEV.S(the 2022 cells)*SQRT(252)*100.',
      start: "import numpy as np\npx = fx.dropna()\nr = np.log(px).diff()\ndaily = r.loc['2022'].std()\nprint(daily * 100)      # one day, in %\n# now scale it to a year",
      solution: "import pandas as pd, numpy as np\nfx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd']\nr = np.log(fx.dropna()).diff()\nanswer = {'vol': float(r.loc['2022'].std() * 252 ** 0.5 * 100)}",
      after: 'About 10% a year, or 0.62% a day. One standard deviation is a description of the past year, not a promise about the next one.' },
    { id: 4, level: 1, title: 'Yields move in basis points', lesson: 'bond-pricing-ytm', files: ['us10y'],
      story: 'A yield is already a percentage. When it goes from 1% to 2%, saying it "rose 100%" is true and useless. The market says it rose 100 basis points: one basis point is a hundredth of a percentage point.',
      task: 'How many basis points did the US 10-year yield rise in 2022? Use the last value of 2021 and the last value of 2022.',
      fields: [{ k: 'bp', label: 'Basis points', v: K[4].bp, tol: 0.5, near: [{ v: K[4].pct, tol: 0.6, m: 'That is the percentage change of a percentage. Subtract the two yields instead, then multiply by 100.' }, { v: K[4].bp / 100, tol: 0.006, m: 'That is the change in percentage points. One point is 100 basis points.' }] }],
      sheet: 'Find the last filled cell of each year and use =(new-old)*100.',
      start: "y = pd.read_csv('us10y.csv', parse_dates=['date'], index_col='date')['us10y'].dropna()\nprint(y.loc['2021'].iloc[-1], y.loc['2022'].iloc[-1])",
      solution: "import pandas as pd\ny = pd.read_csv('us10y.csv', parse_dates=['date'], index_col='date')['us10y'].dropna()\nanswer = {'bp': float((y.loc['2022'].iloc[-1] - y.loc['2021'].iloc[-1]) * 100)}",
      after: 'Prices get returns; yields and spreads get differences. Mix them up and every later step is wrong, with no error message to warn you.' },
    { id: 5, level: 2, title: 'When was it wildest?', lesson: 'garch-volatility', files: ['eurusd'],
      story: 'One number for a whole year hides the storm inside it. A rolling window measures volatility over the last 20 returns, then moves on a day and measures again.',
      task: 'Work out the 20-day rolling annualised volatility of EUR/USD (log returns, √252). What was its highest value, 2005 to 2025, and on which date?',
      fields: [{ k: 'peak', label: 'Highest value, in %', v: K[5].peak, tol: 0.05, near: [{ v: K[5].peak / Math.sqrt(252), tol: 0.02, m: 'That is the daily figure. Multiply by the square root of 252.' }] }, { k: 'date', label: 'Date (YYYY-MM-DD)', d: K[5].date }],
      sheet: 'With log returns in C, put =STDEV.S(C3:C22)*SQRT(252)*100 in D22 and copy down. Then =MAX(D:D) and look up its date.',
      start: "vol = r.rolling(20).std() * 252 ** 0.5 * 100\n# .max() gives the value, .idxmax() gives the date",
      solution: "import pandas as pd, numpy as np\nfx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd']\nr = np.log(fx.dropna()).diff()\nvol = r.rolling(20).std() * 252 ** 0.5 * 100\nanswer = {'peak': float(vol.max()), 'date': str(vol.idxmax().date())}",
      after: 'The middle value over the whole period is about 7.6%, so the peak was three and a half times normal. It also arrives late: a 20-day window reports on the four weeks behind it.' },
    { id: 6, level: 2, title: 'The correlation that shrinks', lesson: 'primer-correlation-regression', files: ['usdjpy', 'us10y'],
      story: 'From 2022 to 2023 the dollar rose against the yen and US yields rose too. Two lines that both climb will look related even when nothing links them. The honest question is whether they move together day by day.',
      task: 'Keep only the dates where both files have a value, 2022 to 2023. Correlate the two series as they are, then correlate their daily changes: log return for USD/JPY, plain difference for the yield.',
      fields: [{ k: 'lev', label: 'Correlation of levels', v: K[6].levels, tol: 0.006, near: [{ v: K[6].changes, tol: 0.006, m: 'That is the correlation of the changes. It belongs in the other box.' }] }, { k: 'chg', label: 'Correlation of daily changes', v: K[6].changes, tol: 0.008, near: [{ v: K[6].levels, tol: 0.006, m: 'That is the correlation of the levels. Take differences first.' }] }],
      sheet: 'Put both series side by side, delete any row where either is blank, then use =CORREL() on the levels and again on the change columns.',
      start: "jpy = pd.read_csv('usdjpy.csv', parse_dates=['date'], index_col='date')['usdjpy']\nboth = pd.concat([jpy, y], axis=1).dropna().loc['2022':'2023']\nprint(both.corr())\n# now the changes",
      solution: "import pandas as pd, numpy as np\njpy = pd.read_csv('usdjpy.csv', parse_dates=['date'], index_col='date')['usdjpy']\ny = pd.read_csv('us10y.csv', parse_dates=['date'], index_col='date')['us10y']\nboth = pd.concat([jpy, y], axis=1).dropna().loc['2022':'2023']\nchg = pd.DataFrame({'j': np.log(both.usdjpy).diff(), 'y': both.us10y.diff()}).dropna()\nanswer = {'lev': float(both.corr().iloc[0, 1]), 'chg': float(chg.corr().iloc[0, 1])}",
      after: '0.92 falls to 0.40. The two did move together in these years, but far more loosely than the chart suggests: square 0.40 and yield changes line up with about 16% of the daily variation in the yen. When someone shows you two trending lines, ask for the changes.' },
    { id: 7, level: 2, title: 'How crowded is crowded?', lesson: 'positioning-cot-report', files: ['yen_positions'],
      story: 'Each row is one weekly report on yen futures: contracts held long and short by large speculators. Net is long minus short. A z-score says how unusual a value is: subtract the average, divide by the standard deviation.',
      task: 'What is the z-score of the net position on 2 July 2024, measured against the 156 reports ending that day (that report included)?',
      fields: [{ k: 'z', label: 'z-score', v: K[7].z, tol: 0.03, near: [{ v: K[7].zall, tol: 0.03, m: 'You compared it with the whole file, including reports from after July 2024. Nobody had those at the time. Use the 156 reports ending on 2 July 2024.' }, { v: -K[7].z, tol: 0.03, m: 'Check the sign. Net is long minus short, and they were heavily short.' }] }],
      sheet: 'Net in column E is =B2-C2. Then =(E_now-AVERAGE(156 cells))/STDEV.S(the same 156 cells).',
      start: "cot = pd.read_csv('yen_positions.csv', parse_dates=['date'], index_col='date')\nnet = cot['long'] - cot['short']\nwindow = net.loc[:'2024-07-02'].iloc[-156:]\nprint(len(window), window.iloc[-1])",
      solution: "import pandas as pd\ncot = pd.read_csv('yen_positions.csv', parse_dates=['date'], index_col='date')\nnet = cot['long'] - cot['short']\nw = net.loc[:'2024-07-02'].iloc[-156:]\nanswer = {'z': float((w.iloc[-1] - w.mean()) / w.std())}",
      after: 'Three standard deviations short, and the yen jumped later that month. It is tempting to call that a signal. But the same measure had already read about −3.5 on 23 April, and the yen was weaker still ten weeks later. One hit is a story, not a test.' },
    { id: 8, level: 3, title: 'Do not trade on tomorrow\'s news', lesson: 'feature-engineering-leakage-reproducibility', files: ['eurusd'],
      story: 'A simple trend rule: if EUR/USD is higher than 20 trading days ago, be long; if lower, be short. You only know today\'s price once it has printed, so today\'s signal can only earn tomorrow\'s return.',
      task: 'Signal = sign of the 20-day log return. Position = yesterday\'s signal. Daily result = position × today\'s log return. What is the average daily result, in basis points (hundredths of a percent), before costs?',
      fields: [{ k: 'bp', label: 'Average per day, in basis points', v: K[8].mean_bp, tol: 0.02, near: [{ v: K[8].look_bp, tol: 0.1, m: 'You used today\'s signal on today\'s return. Today\'s price is inside that signal, so the rule is peeking at the answer. Shift the signal by one day.' }, { v: K[8].mean_bp / 100, tol: 0.0005, m: 'That looks like percent. One percent is 100 basis points.' }] }],
      sheet: 'With log returns in C, the signal in D22 is =SIGN(LN(B22/B2)). The result in E23 uses the signal from the row above: =D22*C23. That one-row step is the whole exercise.',
      start: "signal = np.sign(np.log(px).diff(20))\n# position must be yesterday's signal\nresult = signal * r            # what is wrong with this line?\nprint(result.mean() * 10000)",
      solution: "import pandas as pd, numpy as np\npx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd'].dropna()\nr = np.log(px).diff()\nsignal = np.sign(np.log(px).diff(20))\nresult = (signal.shift(1) * r).dropna()\nanswer = {'bp': float(result.mean() * 10000)}",
      after: 'Done properly: 0.68 basis points a day, about 1.7% a year before costs. With the one-line mistake: 9.1 basis points, about 23% a year. No warning appears and the code runs cleanly. If a first backtest looks wonderful, look for this before you look for a broker.' },
    { id: 9, level: 3, title: 'Costs, then luck', lesson: 'hypothesis-testing-p-values', files: ['eurusd'],
      story: 'Take the rule from exercise 8. Two questions decide whether it is worth another hour: what is left after costs, and could a rule with no skill have done this?',
      task: 'Charge half a basis point for each unit traded, so a flip from long to short (two units) costs one basis point, on the day the new position starts. Ignore the cost of the first entry. What is the average daily result after costs, and its t-statistic: average ÷ (standard deviation ÷ √number of days)?',
      fields: [{ k: 'net', label: 'After costs, basis points a day', v: K[9].net_bp, tol: 0.015, near: [{ v: K[8].mean_bp, tol: 0.015, m: 'That is the figure before costs.' }] }, { k: 't', label: 't-statistic after costs', v: K[9].tnet, tol: 0.03, near: [{ v: K[9].t, tol: 0.03, m: 'That is the t-statistic before costs. Use the after-cost results.' }] }],
      sheet: 'Units traded is =ABS(position today - position yesterday). Cost is units * 0.00005. Subtract it, then =AVERAGE(x)/(STDEV.S(x)/SQRT(COUNT(x))).',
      start: "pos = signal.shift(1)\ntraded = pos.diff().abs().fillna(0)\nnet = (pos * r - traded * 0.00005).dropna()\n# average in basis points, then the t-statistic",
      solution: "import pandas as pd, numpy as np\npx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd'].dropna()\nr = np.log(px).diff()\npos = np.sign(np.log(px).diff(20)).shift(1)\ntraded = pos.diff().abs().fillna(0)\nnet = (pos * r - traded * 0.00005).dropna()\nanswer = {'net': float(net.mean() * 10000), 't': float(net.mean() / (net.std() / len(net) ** 0.5))}",
      after: 'A rule with no skill at all would produce a t-statistic of 0.76 or more nearly a quarter of the time; the usual bar is about 2. That does not prove the rule is useless. It says 21 years of one currency pair cannot tell it apart from luck.' },
    { id: 10, level: 3, title: 'Pick the winner, then watch it', lesson: 'walk-forward-purged-cv', files: ['eurusd'],
      story: 'Why 20 days? Perhaps another number is better. So you try six: 5, 10, 20, 60, 120 and 250. One of them must come out on top, even if none of them works.',
      task: 'For each lookback, run the exercise 8 rule before costs and work out the Sharpe ratio (average ÷ standard deviation × √252) from 2005 to the end of 2014. Pick the best. Then give that same lookback\'s Sharpe ratio from 2015 to 2025.',
      fields: [{ k: 'best', label: 'Best lookback, 2005 to 2014', v: 20, tol: 0, near: [{ v: 120, tol: 0, m: 'That is the best of the second period. Choose using 2005 to 2014 only: in real life you had not seen the rest.' }] }, { k: 'later', label: 'Its Sharpe ratio, 2015 to 2025', v: K[10]['20'].second, tol: 0.02, near: [{ v: K[10]['20'].first, tol: 0.02, m: 'That is its Sharpe ratio in the years you used to choose it. The question is what happened next.' }] }],
      sheet: 'Copy the exercise 8 columns six times with a different lookback in each, then compute the ratio on the rows up to 2014 and again on the rows after.',
      start: "def sharpe(x): return x.mean() / x.std() * 252 ** 0.5\nfor n in (5, 10, 20, 60, 120, 250):\n    res = (np.sign(np.log(px).diff(n)).shift(1) * r).dropna()\n    print(n, round(sharpe(res.loc[:'2014']), 2))",
      solution: "import pandas as pd, numpy as np\npx = pd.read_csv('eurusd.csv', parse_dates=['date'], index_col='date')['eurusd'].dropna()\nr = np.log(px).diff()\ndef sharpe(x): return x.mean() / x.std() * 252 ** 0.5\nres = {n: (np.sign(np.log(px).diff(n)).shift(1) * r).dropna() for n in (5, 10, 20, 60, 120, 250)}\nbest = max(res, key=lambda n: sharpe(res[n].loc[:'2014']))\nanswer = {'best': best, 'later': float(sharpe(res[best].loc['2015':]))}",
      after: 'The winner scored +0.57 in the years it was picked on and −0.24 in the years after. Choosing the best of six is a small search, and it was enough to mislead. That is why the rule is fixed first, and the test is run once, on data it has never seen.' },
  ];
  root.TL_LAB = EX;
  if (typeof document === 'undefined') return;

  var KEY = 'theoryLabLab', st;
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { st = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private window: the page still works */ } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(s) { var v = parseFloat(String(s).replace(/[,%\s]/g, '').replace(/−/g, '-')); return isFinite(v) ? v : null; }
  function judge(f, raw) {
    var s = String(raw).trim();
    if (!s) return { ok: false, m: 'Nothing entered yet.' };
    if (f.d) return s === f.d ? { ok: true } : { ok: false, m: /^\d{4}-\d\d-\d\d$/.test(s) ? 'Not that date.' : 'Write the date as YYYY-MM-DD.' };
    var v = num(s); if (v == null) return { ok: false, m: 'That is not a number.' };
    if (Math.abs(v - f.v) <= f.tol + 1e-9) return { ok: true };
    for (var i = 0; i < (f.near || []).length; i++) if (Math.abs(v - f.near[i].v) <= f.near[i].tol + 1e-9) return { ok: false, m: f.near[i].m };
    return { ok: false, m: Math.abs(v + f.v) <= f.tol + 1e-9 ? 'Right size, wrong sign.' : 'Not yet. Check the gaps, the units and the dates.' };
  }
  var box = document.getElementById('lab-list'), bar = document.getElementById('lab-progress'), level = 'all';
  function card(x) {
    var s = st[x.id] || {}, L = LEVELS[x.level], open = s.done || (s.tries || 0) >= 3;
    return '<section class="tl-box lab-ex' + (s.done ? ' lab-done' : '') + '" id="ex-' + x.id + '">' +
      '<div class="lab-top"><span class="tl-box-label">Exercise ' + x.id + ' of ' + EX.length + '</span><span class="tl-pill ' + L[1] + '">' + L[0] + '</span>' + (s.done ? '<span class="tl-pill green">✓ Solved</span>' : '') + '</div>' +
      '<h3>' + esc(x.title) + '</h3><p>' + esc(x.story) + '</p><p><strong>Your task.</strong> ' + esc(x.task) + '</p>' +
      '<p class="lab-files">Data: ' + x.files.map(function (f) { return '<a href="lab/' + f + '.csv" download>⬇ ' + f + '.csv</a>'; }).join(' · ') + '</p>' +
      '<details><summary>Python: a start</summary><pre class="lab-code">' + esc(x.start) + '</pre></details>' +
      '<details><summary>Spreadsheet: how to do it</summary><p>' + esc(x.sheet) + '</p></details>' +
      '<form class="lab-form" data-ex="' + x.id + '">' + x.fields.map(function (f) {
        return '<div class="lab-field"><label for="a-' + x.id + f.k + '">' + esc(f.label) + '</label><input class="tl-scratch-input" id="a-' + x.id + f.k + '" name="' + f.k + '" autocomplete="off" value="' + esc((s.vals || {})[f.k] || '') + '"></div>';
      }).join('') + '<button class="tl-btn active" type="submit">Check my answer</button></form><div class="lab-out" role="status" aria-live="polite"></div>' +
      (open ? '<div class="tl-solid ' + (s.done ? 'green' : 'amber') + '"><strong>' + (s.done ? 'What it means.' : 'The answer: ' + x.fields.map(function (f) { return esc(f.label) + ' = ' + (f.d || (+f.v.toFixed(2))); }).join('; ') + '.') + '</strong> ' + esc(x.after) + '</div>' +
        '<details><summary>Full Python solution</summary><pre class="lab-code">' + esc(x.solution) + '</pre></details>' : '') +
      '<p class="lab-learn"><a href="lessons/' + x.lesson + '.html">Read the lesson behind this exercise</a></p></section>';
  }
  function draw() {
    box.innerHTML = EX.filter(function (x) { return level === 'all' || x.level === +level; }).map(card).join('');
    var n = EX.filter(function (x) { return (st[x.id] || {}).done; }).length;
    bar.textContent = n + ' of ' + EX.length + ' solved' + (n === EX.length ? '. You have done a full analysis: clean data, a measurement, a rule, costs and an honest test.' : '');
  }
  box.addEventListener('submit', function (e) {
    e.preventDefault();
    var id = +e.target.getAttribute('data-ex'), x = EX.filter(function (y) { return y.id === id; })[0], s = st[id] || (st[id] = {}), vals = {}, msgs = [], all = true, empty = false;
    x.fields.forEach(function (f) {
      var raw = e.target.elements[f.k].value, j = judge(f, raw);
      vals[f.k] = raw; if (!String(raw).trim()) empty = true; if (!j.ok) all = false;
      msgs.push('<li class="' + (j.ok ? 'ok' : 'no') + '"><b>' + esc(f.label) + ':</b> ' + (j.ok ? 'correct.' : esc(j.m)) + '</li>');
    });
    s.vals = vals; if (all) s.done = true; else if (!empty && !s.done) s.tries = (s.tries || 0) + 1;
    save(); draw();
    var out = document.querySelector('#ex-' + id + ' .lab-out');
    if (out) out.innerHTML = '<ul>' + msgs.join('') + '</ul>' + (!s.done && (s.tries || 0) < 3 ? '<p class="tl-hint">The answer opens after three tries. Tries so far: ' + (s.tries || 0) + '.</p>' : '');
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-lab-level]'), function (b) {
    b.addEventListener('click', function () {
      level = b.getAttribute('data-lab-level');
      Array.prototype.forEach.call(document.querySelectorAll('[data-lab-level]'), function (o) { o.classList.toggle('active', o === b); o.setAttribute('aria-pressed', String(o === b)); });
      draw();
    });
  });
  document.getElementById('lab-reset').addEventListener('click', function () { if (confirm('Clear your answers on this page?')) { st = {}; save(); draw(); } });
  draw();
})(typeof window !== 'undefined' ? window : globalThis);
