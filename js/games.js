/* ArrowMind – Spiele-Engine */
window.DT = window.DT || {};
(() => {
  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const val = d => d.n * d.m;
  const nm = d => !d || d.n === 0 ? 'Miss' : d.n === 25 ? (d.m === 2 ? 'Bull' : '25') : (['', '', 'D', 'T'][d.m] + d.n);
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const SK = { sc: 'Scoring', tr: 'Treffsicherheit', db: 'Doppel', co: 'Checkout' };

  /* Checkout-Wege */
  const ALL = []; for (let n = 20; n >= 1; n--) ALL.push({ n, m: 3 }); for (let n = 20; n >= 1; n--) ALL.push({ n, m: 1 }); ALL.push({ n: 25, m: 1 }, { n: 25, m: 2 });
  const DBL = [20, 16, 18, 10, 8, 12, 14, 6, 4, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1].map(n => ({ n, m: 2 })).concat({ n: 25, m: 2 });
  const memo = {};
  const find = (r, k) => {
    const key = r + '_' + k; if (key in memo) return memo[key];
    let res = null;
    if (k === 1) { const f = DBL.find(d => val(d) === r); res = f ? [f] : null }
    else for (const s of ALL) { const v = val(s); if (v < r - 1) { const x = find(r - v, k - 1); if (x) { res = [s, ...x]; break } } }
    return memo[key] = res;
  };
  const route = (r, left) => { if (r > 170 || r < 2) return null; for (let k = 1; k <= Math.max(1, Math.min(3, left)); k++) { const x = find(r, k); if (x) return x } return null };
  const BOGEY = [169, 168, 166, 165, 163, 162, 159];

  /* x01-Wurf mit Bust und Double-Out */
  const x01 = (s, d) => {
    if (s.k % 3 === 0) s.vs = s.rem; s.k++;
    const nr = s.rem - val(d);
    if (nr < 0 || nr === 1 || (nr === 0 && d.m !== 2)) { s.rem = s.vs; s.k = Math.ceil(s.k / 3) * 3; return 'bust' }
    s.rem = nr; return nr === 0 ? 'out' : 'ok';
  };
  const coHint = (rem, k) => { const r = route(rem, 3 - k % 3); return { r, hl: r ? { n: r[0].n, m: r[0].m } : { n: 20, m: 3 }, txt: r ? 'Weg: ' + r.map(nm).join(' – ') : '' } };

  const G = {};

  G.sco = {
    name: 'Scoring', cat: 'sc', sk: 'sc', desc: 'Aufnahmen auf die 20 werfen und den 3-Dart-Schnitt hochtreiben.',
    presets: [{ l: '10 Aufnahmen', c: { visits: 10 } }, { l: '99 Darts', c: { visits: 33 } }],
    goals: [35, 45, 58, 70, 85],
    init: c => ({ c, k: 0, tot: 0, cur: 0, vis: [], done: 0 }),
    apply(s, d) { const v = val(d); s.k++; s.tot += v; s.cur += v; if (s.k % 3 === 0) { s.vis.push(s.cur); s.cur = 0; if (s.vis.length >= s.c.visits) s.done = 1 } },
    view: s => ({ t: s.k % 3 === 0 && s.vis.length ? s.vis.at(-1) : s.cur, sub: s.c.visits + ' Aufnahmen auf T20', stats: [['Ø', s.k ? (s.tot / s.k * 3).toFixed(1) : '–'], ['100+', s.vis.filter(v => v >= 100).length], ['Aufnahme', Math.min(s.vis.length + 1, s.c.visits) + '/' + s.c.visits]], hl: { n: 20, m: 3 } }),
    res: s => ({ v: +(s.tot / s.k * 3).toFixed(1), txt: 'Ø ' + (s.tot / s.k * 3).toFixed(1) + ' · ' + s.vis.filter(v => v >= 100).length + '× 100+' })
  };

  G.x01 = {
    name: '501 Solo', cat: 'sc', sk: 'sc', desc: 'Ein Leg Double-Out so schnell wie möglich. Zählt die Darts.',
    presets: [{ l: '501', c: { start: 501 } }, { l: '301', c: { start: 301 } }],
    goals: [45, 33, 26, 21, 18], low: 1,
    init: c => ({ c, rem: c.start, vs: c.start, k: 0, last: 0, cur: 0, done: 0 }),
    apply(s, d) { const before = s.k % 3 === 0 ? s.rem : s.vs; const r = x01(s, d); if (s.k % 3 === 0 || r === 'out') s.last = before - s.rem; if (r === 'out') s.done = 1 },
    view(s) { const h = s.rem <= 170 ? coHint(s.rem, s.k) : { hl: { n: 20, m: 3 }, txt: '' }; return { t: s.rem, sub: s.c.start + ' Double-Out' + (h.txt ? ' · ' + h.txt : ''), stats: [['Darts', s.k], ['Ø', s.k ? ((s.c.start - s.rem) / s.k * 3).toFixed(1) : '–'], ['Letzte', s.last]], hl: h.hl } },
    res: s => ({ v: s.k, low: 1, txt: s.k + ' Darts · Ø ' + (s.c.start / s.k * 3).toFixed(1) })
  };

  G.tre = {
    name: 'Treble-Training', cat: 'tr', sk: 'tr', desc: 'Eine feste Zahl, nur das Triple zählt.',
    presets: [{ l: 'T20', c: { num: 20, darts: 30 } }, { l: 'T19', c: { num: 19, darts: 30 } }, { l: 'T18', c: { num: 18, darts: 30 } }],
    goals: [5, 10, 16, 23, 30],
    init: c => ({ c, k: 0, t3: 0, hit: 0, done: 0 }),
    apply(s, d) { s.k++; if (d.n === s.c.num) { s.hit++; if (d.m === 3) s.t3++ } if (s.k >= s.c.darts) s.done = 1 },
    view: s => ({ t: 'T' + s.c.num, sub: s.c.darts + ' Darts auf die ' + s.c.num, stats: [['Trebles', s.t3], ['Quote', pct(s.t3, s.k) + ' %'], ['Darts', s.k + '/' + s.c.darts]], hl: { n: s.c.num, m: 3 } }),
    res: s => ({ v: pct(s.t3, s.k), txt: s.t3 + ' Trebles · ' + pct(s.t3, s.k) + ' %', hits: s.t3 })
  };

  G.treRot = {
    name: 'Treble-Wechsel', cat: 'tr', sk: 'tr', desc: 'Jeder Dart auf ein anderes Triple: T20, T19, T18 im Wechsel.',
    presets: [{ l: '30 Darts', c: { darts: 30 } }, { l: '60 Darts', c: { darts: 60 } }],
    goals: [4, 8, 13, 19, 26],
    init: c => ({ c, k: 0, t3: 0, done: 0 }),
    apply(s, d) { const t = [20, 19, 18][s.k % 3]; s.k++; if (d.n === t && d.m === 3) s.t3++; if (s.k >= s.c.darts) s.done = 1 },
    view(s) { const t = [20, 19, 18][s.k % 3]; return { t: 'T' + t, sub: 'T20 → T19 → T18', stats: [['Trebles', s.t3], ['Quote', pct(s.t3, s.k) + ' %'], ['Darts', s.k + '/' + s.c.darts]], hl: { n: t, m: 3 } } },
    res: s => ({ v: pct(s.t3, s.k), txt: s.t3 + ' Trebles · ' + pct(s.t3, s.k) + ' %' })
  };

  G.atc = {
    name: 'Around the Clock', cat: 'tr', sk: 'tr', desc: '1 bis 20, dann Bull. So wenige Darts wie möglich.',
    presets: [{ l: 'Single', c: { mode: 'S' } }, { l: 'Doppel', c: { mode: 'D' } }, { l: 'Triple', c: { mode: 'T' } }],
    goalsBy: { S: [75, 60, 50, 42, 36], D: [150, 110, 85, 70, 55], T: [170, 130, 100, 80, 65] }, low: 1,
    init: c => ({ c, t: 1, k: 0, done: 0 }),
    apply(s, d) { s.k++; const ok = s.t === 25 ? d.n === 25 : d.n === s.t && (s.c.mode === 'S' || d.m === (s.c.mode === 'D' ? 2 : 3)); if (ok) { if (s.t === 25) s.done = 1; else s.t = s.t === 20 ? 25 : s.t + 1 } },
    view: s => ({ t: s.t === 25 ? 'Bull' : (s.c.mode === 'S' ? '' : s.c.mode) + s.t, sub: 'Modus: ' + { S: 'jedes Segment', D: 'nur Doppel', T: 'nur Triple' }[s.c.mode], stats: [['Darts', s.k], ['Feld', (s.t === 25 ? 21 : s.t) + '/21'], ['Ø pro Feld', (s.k / Math.max(1, (s.t === 25 ? 20 : s.t - 1) + s.done)).toFixed(1)]], hl: { n: s.t, m: s.t === 25 ? 0 : { S: 0, D: 2, T: 3 }[s.c.mode] } }),
    res: s => ({ v: s.k, low: 1, txt: s.k + ' Darts' })
  };

  G.bull = {
    name: 'Bull-Training', cat: 'tr', sk: 'tr', desc: 'Nur aufs Bull. 25 zählt 1 Punkt, Bullseye 2 Punkte.',
    presets: [{ l: '30 Darts', c: { darts: 30 } }],
    goals: [4, 7, 10, 14, 18],
    init: c => ({ c, k: 0, b25: 0, b50: 0, done: 0 }),
    apply(s, d) { s.k++; if (d.n === 25) d.m === 2 ? s.b50++ : s.b25++; if (s.k >= s.c.darts) s.done = 1 },
    view: s => ({ t: 'Bull', sub: s.c.darts + ' Darts', stats: [['Punkte', s.b25 + 2 * s.b50], ['25 / 50', s.b25 + ' / ' + s.b50], ['Darts', s.k + '/' + s.c.darts]], hl: { n: 25, m: 0 } }),
    res: s => ({ v: s.b25 + 2 * s.b50, txt: (s.b25 + 2 * s.b50) + ' Punkte · ' + s.b50 + '× Bullseye' })
  };

  G.shanghai = {
    name: 'Shanghai', cat: 'tr', sk: 'tr', desc: 'Jede Runde eine Zahl. Single, Double und Triple in einer Runde = Shanghai.',
    presets: [{ l: '1–7', c: { rounds: 7 } }, { l: '1–20', c: { rounds: 20 } }],
    goalsBy: { 7: [40, 70, 100, 130, 160], 20: [150, 250, 350, 450, 550] },
    init: c => ({ c, r: 1, k: 0, sc: 0, mk: 0, sh: 0, done: 0 }),
    apply(s, d) { s.k++; if (d.n === s.r) { s.sc += val(d); s.mk |= 1 << d.m } if (s.k === 3) { if ((s.mk & 14) === 14) { s.sh = 1; s.done = 1; return } s.r++; s.k = 0; s.mk = 0; if (s.r > s.c.rounds) s.done = 1 } },
    view: s => ({ t: Math.min(s.r, s.c.rounds), sub: 'Runde ' + Math.min(s.r, s.c.rounds) + ' von ' + s.c.rounds, stats: [['Punkte', s.sc], ['Runde', Math.min(s.r, s.c.rounds) + '/' + s.c.rounds], ['Dart', (s.k + 1) + '/3']], hl: { n: Math.min(s.r, s.c.rounds), m: 0 } }),
    res: s => ({ v: s.sc, txt: s.sh ? 'SHANGHAI! ' + s.sc + ' Punkte' : s.sc + ' Punkte' })
  };

  const HALVE = [15, 16, 'D', 17, 18, 'T', 19, 20, 'B'];
  G.halve = {
    name: 'Halve-It', cat: 'tr', sk: 'tr', desc: '9 Runden mit wechselnden Zielen. Eine Runde ohne Treffer halbiert deine Punkte.',
    presets: [{ l: 'Standard', c: {} }],
    goals: [40, 80, 130, 180, 250],
    init: c => ({ c, r: 0, k: 0, sc: 40, rp: 0, done: 0 }),
    apply(s, d) { const t = HALVE[s.r]; s.k++; const ok = t === 'D' ? d.m === 2 && d.n > 0 : t === 'T' ? d.m === 3 : t === 'B' ? d.n === 25 : d.n === t; if (ok) s.rp += val(d); if (s.k === 3) { s.sc = s.rp ? s.sc + s.rp : Math.floor(s.sc / 2); s.rp = 0; s.k = 0; s.r++; if (s.r >= HALVE.length) s.done = 1 } },
    view(s) { const t = HALVE[Math.min(s.r, 8)]; return { t: t === 'D' ? 'Doppel' : t === 'T' ? 'Triple' : t === 'B' ? 'Bull' : t, sub: 'Runde ' + (Math.min(s.r, 8) + 1) + '/9 · ' + (t === 'D' ? 'jedes Doppel' : t === 'T' ? 'jedes Triple' : 'Segment zählt'), stats: [['Punkte', s.sc], ['Diese Runde', s.rp], ['Dart', (s.k + 1) + '/3']], hl: typeof t === 'number' ? { n: t, m: 0 } : t === 'B' ? { n: 25, m: 0 } : null } },
    res: s => ({ v: s.sc, txt: s.sc + ' Punkte' })
  };

  G.bob = {
    name: "Bob's 27", cat: 'db', sk: 'db', desc: 'Je 3 Darts auf D1 bis D20 und Bull. Treffer bringen Punkte, Fehlrunden kosten.',
    presets: [{ l: 'Einfach', c: { easy: true } }, { l: 'Normal', c: { easy: false } }],
    goals: [0, 60, 150, 300, 500],
    init: c => ({ c, sc: 27, r: 1, k: 0, h: 0, rh: 0, done: 0 }),
    apply(s, d) { const t = s.r > 20 ? 25 : s.r, v = t === 25 ? 50 : 2 * t; s.k++; if (d.m === 2 && d.n === t) { s.sc += v; s.h++; s.rh++ } if (s.k === 3) { if (!s.rh) s.sc -= v; s.k = 0; s.rh = 0; s.r++; if (s.r > 21 || (s.sc <= 0 && !s.c.easy)) s.done = 1 } },
    view: s => ({ t: s.r > 20 ? 'Bull' : 'D' + s.r, sub: s.c.easy ? 'Einfache Variante – kein Ausscheiden' : 'Bei 0 Punkten ist Schluss', stats: [['Punkte', s.sc], ['Runde', Math.min(s.r, 21) + '/21'], ['Treffer', s.h]], hl: { n: s.r > 20 ? 25 : s.r, m: 2 } }),
    res: s => ({ v: s.sc, txt: s.sc + ' Punkte · ' + s.h + ' Treffer' })
  };

  G.dbl = {
    name: 'Doppel-Rundlauf', cat: 'db', sk: 'db', desc: 'Zufällige Doppel, bis zu 3 Darts pro Feld.',
    presets: [{ l: '10 Doppel', c: { count: 10, rand: 'dbl' } }, { l: '20 Doppel', c: { count: 20, rand: 'dbl' } }],
    goals: [8, 15, 25, 35, 45],
    init: c => ({ c, i: 0, k: 0, h: 0, n: 0, done: 0 }),
    apply(s, d) { const t = s.c.list[s.i]; s.k++; s.n++; const hit = d.m === 2 && d.n === t; if (hit) s.h++; if (hit || s.k === 3) { s.i++; s.k = 0; if (s.i >= s.c.list.length) s.done = 1 } },
    view(s) { const t = s.c.list[Math.min(s.i, s.c.list.length - 1)]; return { t: t === 25 ? 'Bull' : 'D' + t, sub: s.c.list.length + ' Doppel · max. 3 Darts pro Feld', stats: [['Treffer', s.h], ['Quote', pct(s.h, s.n) + ' %'], ['Feld', Math.min(s.i + 1, s.c.list.length) + '/' + s.c.list.length]], hl: { n: t, m: 2 } } },
    res: s => ({ v: pct(s.h, s.n), txt: s.h + ' Treffer · ' + pct(s.h, s.n) + ' % pro Dart' })
  };

  G.dblOne = {
    name: 'Lieblingsdoppel', cat: 'db', sk: 'db', desc: '30 Darts auf ein Doppel – baue dein Sicherheitsdoppel auf.',
    presets: [{ l: 'D20', c: { num: 20, darts: 30 } }, { l: 'D16', c: { num: 16, darts: 30 } }, { l: 'D8', c: { num: 8, darts: 30 } }],
    goals: [8, 14, 22, 30, 40],
    init: c => ({ c, k: 0, h: 0, done: 0 }),
    apply(s, d) { s.k++; if (d.n === s.c.num && d.m === 2) s.h++; if (s.k >= s.c.darts) s.done = 1 },
    view: s => ({ t: 'D' + s.c.num, sub: s.c.darts + ' Darts auf D' + s.c.num, stats: [['Treffer', s.h], ['Quote', pct(s.h, s.k) + ' %'], ['Darts', s.k + '/' + s.c.darts]], hl: { n: s.c.num, m: 2 } }),
    res: s => ({ v: pct(s.h, s.k), txt: s.h + ' Treffer · ' + pct(s.h, s.k) + ' %' })
  };

  G.co = {
    name: 'Checkout 121', cat: 'co', sk: 'co', desc: 'Restwert mit Double-Out checken. Geschafft = +1, nicht geschafft = −1.',
    presets: [{ l: 'ab 61', c: { start: 61, attempts: 10, darts: 9 } }, { l: 'ab 81', c: { start: 81, attempts: 10, darts: 9 } }, { l: 'ab 121', c: { start: 121, attempts: 10, darts: 9 } }],
    goals: [2, 3, 4, 5, 6],
    init(c) { const t = c.list ? c.list[0] : c.start; return { c, tgt: t, rem: t, vs: t, k: 0, a: 0, ok: 0, best: 0, done: 0 } },
    apply(s, d) {
      const r = x01(s, d), fin = r === 'out';
      if (fin || s.k >= s.c.darts) {
        s.a++; if (fin) { s.ok++; s.best = Math.max(s.best, s.tgt) }
        const c = s.c; s.tgt = c.list ? c.list[s.a] : fin ? s.tgt + 1 : Math.max(c.start, s.tgt - 1);
        s.rem = s.vs = s.tgt; s.k = 0; if (s.a >= c.attempts) s.done = 1;
      }
    },
    view(s) { const h = coHint(s.rem, s.k); return { t: s.rem, sub: 'Ziel ' + s.tgt + ' · ' + s.c.darts + ' Darts' + (h.txt ? ' · ' + h.txt : ''), stats: [['Versuch', Math.min(s.a + 1, s.c.attempts) + '/' + s.c.attempts], ['Darts übrig', s.c.darts - s.k], ['Gecheckt', s.ok]], hl: h.hl } },
    res: s => ({ v: s.ok, txt: s.ok + '/' + s.c.attempts + ' gecheckt' + (s.best ? ' · höchstes ' + s.best : '') })
  };

  G.coRnd = Object.assign({}, G.co, {
    name: 'Zufalls-Checkouts', desc: 'Zufällige Restwerte aus einem Bereich, Double-Out.',
    presets: [{ l: '41–80', c: { min: 41, max: 80, attempts: 10, darts: 9, rand: 'co' } }, { l: '61–100', c: { min: 61, max: 100, attempts: 10, darts: 9, rand: 'co' } }, { l: '101–170', c: { min: 101, max: 170, attempts: 10, darts: 9, rand: 'co' } }]
  });

  G.catch40 = {
    name: 'Catch 40', cat: 'co', sk: 'co', desc: 'Checkouts ab 61 aufwärts, je 6 Darts. 2 Darts = 3 Punkte, 3 Darts = 2, 4–6 Darts = 1.',
    presets: [{ l: '61–70', c: { count: 10 } }, { l: '61–100', c: { count: 40 } }],
    goals: [3, 6, 10, 14, 18],
    init: c => ({ c, i: 0, rem: 61, vs: 61, k: 0, pts: 0, outs: 0, done: 0 }),
    apply(s, d) {
      const r = x01(s, d), fin = r === 'out';
      if (fin || s.k >= 6) { if (fin) { s.outs++; s.pts += s.k <= 2 ? 3 : s.k === 3 ? 2 : 1 } s.i++; s.rem = s.vs = 61 + s.i; s.k = 0; if (s.i >= s.c.count) s.done = 1 }
    },
    view(s) { const h = coHint(s.rem, s.k); return { t: s.rem, sub: 'Ziel ' + (61 + s.i) + ' · 6 Darts' + (h.txt ? ' · ' + h.txt : ''), stats: [['Punkte', s.pts], ['Darts übrig', 6 - s.k], ['Feld', Math.min(s.i + 1, s.c.count) + '/' + s.c.count]], hl: h.hl } },
    res: s => ({ v: s.pts, txt: s.pts + ' Punkte · ' + s.outs + ' Checks' })
  };

  /* Bot-Gegner – gleiche Geometrie und Stufen wie DartPulse */
  const RB = { bull: 6.35, outer: 15.9, tIn: 99, tOut: 107, dIn: 162, dOut: 170 };
  const segmentAt = (x, y) => {
    const r = Math.hypot(x, y);
    if (r <= RB.bull) return { n: 25, m: 2 }; if (r <= RB.outer) return { n: 25, m: 1 }; if (r > RB.dOut) return { n: 0, m: 0 };
    const ang = Math.atan2(y, x) * 180 / Math.PI, k = ((Math.round((90 - ang) / 18) % 20) + 20) % 20, n = ORDER[k];
    if (r >= RB.tIn && r <= RB.tOut) return { n, m: 3 }; if (r >= RB.dIn) return { n, m: 2 };
    return { n, m: 1, b: r > RB.tOut ? 'o' : 'i' };
  };
  const aimPoint = d => { if (d.n === 25) return [0, 0]; const a = (90 - ORDER.indexOf(d.n) * 18) * Math.PI / 180, r = d.m === 3 ? 103 : d.m === 2 ? 166 : 135; return [r * Math.cos(a), r * Math.sin(a)] };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  const gauss = R => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) };
  const GOODD = [32, 40, 16, 24, 36, 20, 8, 12, 28, 4, 2];
  const chooseTarget = (rest, left) => {
    const r = rest <= 170 ? route(rest, left) : null; if (r) return r[0];
    if (rest > 70) return { n: 20, m: 3 };
    for (const g of GOODD) { const s = rest - g; if (s >= 1 && s <= 20) return { n: s, m: 1 } }
    return rest > 40 ? { n: 20, m: 1 } : { n: Math.max(1, Math.floor(rest / 2)), m: 2 };
  };
  const LEVELS = [[30, 27.4], [40, 20.7], [50, 16.5], [60, 13.2], [70, 11.1], [80, 9.1], [90, 7.8], [100, 6.3], [110, 5.2]];
  const botVisit = s => {
    const R = rng(s.c.seed + s.leg * 7919 + s.bv * 131), b = s.b; b.vs = b.rem; const darts = [];
    for (let i = 0; i < 3; i++) {
      const [x, y] = aimPoint(chooseTarget(b.rem, 3 - i)), d = segmentAt(x + gauss(R) * s.c.sigma, y + gauss(R) * s.c.sigma);
      darts.push(d); const nr = b.rem - val(d);
      if (nr < 0 || nr === 1 || (nr === 0 && d.m !== 2)) { b.rem = b.vs; break }
      b.rem = nr; if (nr === 0) break;
    }
    s.bv++; s.botLast = darts; s.bDarts += darts.length; s.bPts += b.vs - b.rem;
    if (b.rem === 0) legWon(s, 1);
  };
  const legWon = (s, w) => {
    s.legs[w]++; s.lastLeg = w;
    if (s.legs[w] >= s.c.legs) { s.done = 1; return }
    s.leg++; s.starter = 1 - s.starter; s.p = { rem: s.c.start, vs: s.c.start, k: 0 }; s.b = { rem: s.c.start, vs: s.c.start }; s.botLast = null;
    if (s.starter === 1) botVisit(s);
  };
  G.bot = {
    name: 'Gegen den Bot', cat: 'sc', sk: 'sc', desc: '501 Double-Out gegen einen Computer mit einstellbarem Schnitt. Gleiche Bot-Stärken wie in DartPulse.',
    presets: [[40, 2], [50, 2], [60, 2], [70, 2], [80, 2], [90, 2]].map(([a, l]) => ({ l: 'Ø ' + a, c: { avg: a, sigma: LEVELS.find(x => x[0] === a)[1], legs: l, start: 501, rand: 'seed' } }))
      .concat({ l: 'Liga-Einstufung', c: { avg: 65, sigma: 12.15, legs: 3, start: 501, placement: true, rand: 'seed' } }),
    goals: [35, 45, 58, 70, 85],
    init(c) { const s = { c, leg: 0, starter: 0, legs: [0, 0], p: { rem: c.start, vs: c.start, k: 0 }, b: { rem: c.start, vs: c.start }, bv: 0, pPts: 0, pDarts: 0, bPts: 0, bDarts: 0, coAtt: 0, coHit: 0, botLast: null, done: 0 }; return s },
    apply(s, d) {
      const p = s.p, before = p.k % 3 === 0 ? p.rem : p.vs;
      if (p.rem === 50 || (p.rem <= 40 && p.rem % 2 === 0)) s.coAtt++;
      const r = x01(p, d); s.pDarts++;
      if (r === 'out') { s.coHit++; s.pPts += before; legWon(s, 0); return }
      if (r === 'bust' || p.k % 3 === 0) { s.pPts += r === 'bust' ? 0 : before - p.rem; s.botLast = null; botVisit(s) }
    },
    view(s) {
      const h = coHint(s.p.rem, s.p.k), bl = s.botLast;
      return { t: s.p.rem, sub: `Leg ${s.leg + 1} · Best of ${s.c.legs * 2 - 1} · Bot Ø ${s.c.avg}` + (h.txt ? ' · ' + h.txt : ''),
        stats: [['Legs', s.legs[0] + ' : ' + s.legs[1]], ['Dein Ø', s.pDarts ? (s.pPts / s.pDarts * 3).toFixed(1) : '–'], ['Bot Rest', s.b.rem]], hl: h.hl,
        note: bl ? 'Bot: ' + bl.map(nm).join(' · ') + ' = ' + bl.reduce((a, d) => a + val(d), 0) + (s.b.rem === s.b.vs && bl.length && s.lastLeg !== 1 ? ' (überworfen)' : '') : '' };
    },
    res(s) { const won = s.legs[0] > s.legs[1], avg = s.pDarts ? +(s.pPts / s.pDarts * 3).toFixed(2) : 0; return { v: avg, won, txt: (won ? 'Sieg ' : 'Niederlage ') + s.legs[0] + ':' + s.legs[1] + ' · Ø ' + avg.toFixed(1) + ' · Bot Ø ' + s.c.avg } }
  };

  /* JDC-Challenge: Shanghai 10–15, alle Doppel (je 1 Dart), Shanghai 15–20 */
  const JDC = [10, 11, 12, 13, 14, 15].map(n => ['s', n]).concat(Array.from({ length: 20 }, (_, i) => ['d', i + 1]), [['d', 25]], [15, 16, 17, 18, 19, 20].map(n => ['s', n]));
  G.jdc = {
    name: 'JDC-Challenge', cat: 'tr', sk: 'tr', desc: 'Die Jugend-Trainingsrunde der JDC: Shanghai 10–15, jedes Doppel mit einem Dart, Shanghai 15–20.',
    presets: [{ l: 'Standard', c: {} }], goals: [150, 250, 350, 500, 650],
    init: c => ({ c, i: 0, k: 0, sc: 0, mk: 0, dh: 0, sh: 0, done: 0 }),
    apply(s, d) {
      const [t, n] = JDC[s.i];
      if (t === 'd') { if (d.n === n && d.m === 2) { s.sc += 50; s.dh++ } s.i++; s.k = 0 }
      else { s.k++; if (d.n === n) { s.sc += val(d); s.mk |= 1 << d.m } if (s.k === 3) { if ((s.mk & 14) === 14) { s.sc += 100; s.sh++ } s.mk = 0; s.k = 0; s.i++ } }
      if (s.i >= JDC.length) s.done = 1;
    },
    view(s) { const [t, n] = JDC[Math.min(s.i, JDC.length - 1)], part = s.i < 6 ? 1 : s.i < 27 ? 2 : 3; return { t: t === 'd' ? (n === 25 ? 'Bull' : 'D' + n) : n, sub: ['', 'Teil 1 · Shanghai 10–15', 'Teil 2 · ein Dart pro Doppel (50 Punkte)', 'Teil 3 · Shanghai 15–20'][part], stats: [['Punkte', s.sc], ['Doppel', s.dh + '/21'], ['Feld', (s.i + 1) + '/' + JDC.length]], hl: t === 'd' ? { n, m: 2 } : { n, m: 0 } } },
    res: s => ({ v: s.sc, txt: s.sc + ' Punkte · ' + s.dh + '/21 Doppel' + (s.sh ? ' · ' + s.sh + '× Shanghai' : '') })
  };

  /* Cricket-Training: 20–15 und Bull schließen, Marks pro Runde */
  const CR = [20, 19, 18, 17, 16, 15, 25];
  G.cricket = {
    name: 'Cricket-Training', cat: 'tr', sk: 'tr', desc: 'Schließe 20 bis 15 und Bull (je 3 Marks). Gemessen wird Marks pro Runde (MPR).',
    presets: [{ l: 'Solo', c: { max: 20 } }], goals: [0.8, 1.2, 1.6, 2.1, 2.7],
    init: c => ({ c, mk: Object.fromEntries(CR.map(n => [n, 0])), k: 0, marks: 0, done: 0 }),
    apply(s, d) { s.k++; if (CR.includes(d.n) && d.m) { const add = Math.min(d.m, 3 - s.mk[d.n]); s.mk[d.n] += add; s.marks += add } if (CR.every(n => s.mk[n] >= 3) || s.k >= s.c.max * 3) s.done = 1 },
    view(s) { const open = CR.find(n => s.mk[n] < 3) || 25; return { t: open === 25 ? 'Bull' : open, sub: 'Offen: ' + CR.filter(n => s.mk[n] < 3).map(n => (n === 25 ? 'B' : n) + '(' + (3 - s.mk[n]) + ')').join(' '), stats: [['MPR', s.k ? (s.marks / Math.ceil(s.k / 3)).toFixed(2) : '–'], ['Marks', s.marks + '/21'], ['Runde', Math.ceil((s.k + 1) / 3) + '/' + s.c.max]], hl: open === 25 ? { n: 25, m: 0 } : { n: open, m: 3 } } },
    res: s => { const r = Math.ceil(s.k / 3), mpr = +(s.marks / r).toFixed(2); return { v: mpr, txt: 'MPR ' + mpr.toFixed(2) + ' · ' + s.marks + '/21 Marks in ' + r + ' Runden' } }
  };

  /* 170-Leiter: Checkouts aufsteigend, 3 Leben */
  G.ladder = {
    name: '170-Leiter', cat: 'co', sk: 'co', desc: 'Checkouts der Reihe nach aufwärts bis 170. Jeder Fehlversuch kostet ein Leben – wie weit kommst du?',
    presets: [{ l: 'ab 2', c: { start: 2, darts: 6, lives: 3 } }, { l: 'ab 41', c: { start: 41, darts: 6, lives: 3 } }, { l: 'ab 81', c: { start: 81, darts: 9, lives: 3 } }],
    goalFn: (c, i) => c.start + [8, 18, 30, 45, 65][i],
    init: c => ({ c, tgt: c.start, rem: c.start, vs: c.start, k: 0, lives: c.lives, best: 0, done: 0 }),
    apply(s, d) {
      const r = x01(s, d), fin = r === 'out';
      if (fin || s.k >= s.c.darts) {
        if (fin) { s.best = s.tgt; do s.tgt++; while (BOGEY.includes(s.tgt)); } else s.lives--;
        if (s.lives <= 0 || s.tgt > 170) s.done = 1; s.rem = s.vs = s.tgt; s.k = 0;
      }
    },
    view(s) { const h = coHint(s.rem, s.k); return { t: s.rem, sub: 'Stufe ' + s.tgt + ' · ' + s.c.darts + ' Darts' + (h.txt ? ' · ' + h.txt : ''), stats: [['Leben', '♥'.repeat(Math.max(0, s.lives)) || '–'], ['Darts übrig', s.c.darts - s.k], ['Höchstes', s.best || '–']], hl: h.hl } },
    res: s => ({ v: s.best || s.c.start - 1, txt: s.best ? 'bis ' + s.best + ' gecheckt' : 'kein Checkout' })
  };

  /* Druck-Doppel: ein Dart pro Doppel, Fehler = zurück auf Anfang */
  G.press = {
    name: 'Druck-Doppel', cat: 'db', sk: 'db', desc: 'Eine Kette von Doppeln mit je einem Dart. Ein Fehler und du fängst von vorne an.',
    presets: [{ l: '5er-Kette', c: { count: 5, darts: 40, rand: 'dbl' } }, { l: '10er-Kette', c: { count: 10, darts: 60, rand: 'dbl' } }],
    goalFn: (c, i) => c.count === 5 ? [1, 2, 3, 4, 5][i] : [2, 3, 4, 6, 8][i],
    init: c => ({ c, i: 0, k: 0, best: 0, done: 0 }),
    apply(s, d) { const t = s.c.list[s.i]; s.k++; if (d.m === 2 && d.n === t) { s.i++; s.best = Math.max(s.best, s.i) } else s.i = 0; if (s.i >= s.c.list.length || s.k >= s.c.darts) s.done = 1 },
    view(s) { const t = s.c.list[Math.min(s.i, s.c.list.length - 1)]; return { t: t === 25 ? 'Bull' : 'D' + t, sub: 'Kette ' + s.i + '/' + s.c.list.length + ' · ein Dart pro Doppel', stats: [['Beste Kette', s.best], ['Darts übrig', s.c.darts - s.k], ['Ziel', s.c.list.length]], hl: { n: t, m: 2 } } },
    res: s => ({ v: s.best, txt: s.best >= s.c.list.length ? 'Kette komplett in ' + s.k + ' Darts!' : 'Beste Kette ' + s.best + '/' + s.c.list.length })
  };

  /* Setup-Training: mit einem Dart ein gutes Doppel stellen */
  const GOOD = v => v === 50 || (v >= 2 && v <= 40 && v % 2 === 0);
  G.setup = {
    name: 'Setup-Training', cat: 'co', sk: 'co', desc: 'Ein Restwert, ein Dart: Stell dir ein Doppel (gerader Rest bis 40 oder Bull).',
    presets: [{ l: '41–80', c: { min: 41, max: 80, count: 15, rand: 'setup' } }, { l: '61–110', c: { min: 61, max: 110, count: 15, rand: 'setup' } }],
    goals: [30, 45, 60, 75, 85],
    init: c => ({ c, i: 0, ok: 0, last: null, done: 0 }),
    apply(s, d) { const r = s.c.list[s.i] - val(d); const good = GOOD(r); if (good) s.ok++; s.last = { v: s.c.list[s.i], r, good }; s.i++; if (s.i >= s.c.list.length) s.done = 1 },
    view(s) { const v = s.c.list[Math.min(s.i, s.c.list.length - 1)], l = s.last; return { t: v, sub: 'Rest ' + v + ' · ein Dart', note: l ? (l.good ? '✓ ' + l.v + ' → Rest ' + l.r + ' – gut gestellt' : '✗ ' + l.v + ' → Rest ' + l.r + ' – kein Doppel') : '', stats: [['Gestellt', s.ok], ['Quote', pct(s.ok, s.i) + ' %'], ['Wurf', Math.min(s.i + 1, s.c.list.length) + '/' + s.c.list.length]], hl: null } },
    res: s => ({ v: pct(s.ok, s.i), txt: s.ok + '/' + s.i + ' gut gestellt · ' + pct(s.ok, s.i) + ' %' })
  };

  /* Zufalls-Ziele: ein Dart pro ausgerufenem Feld */
  G.rndT = {
    name: 'Zufalls-Ziele', cat: 'tr', sk: 'tr', desc: 'Die Seite ruft ein Feld aus, du hast einen Dart. Schnell umschalten, sauber treffen.',
    presets: [{ l: 'Singles', c: { count: 20, mix: 'S', rand: 'tgt' } }, { l: 'Gemischt', c: { count: 20, mix: 'M', rand: 'tgt' } }, { l: 'Triples', c: { count: 20, mix: 'T', rand: 'tgt' } }],
    goalsBy: { S: [30, 40, 50, 60, 70], M: [10, 18, 26, 35, 45], T: [4, 8, 12, 17, 22] },
    init: c => ({ c, i: 0, h: 0, done: 0 }),
    apply(s, d) { const t = s.c.list[s.i]; if (d.n === t.n && (t.m === 1 ? d.m >= 1 : d.m === t.m)) s.h++; s.i++; if (s.i >= s.c.list.length) s.done = 1 },
    view(s) { const t = s.c.list[Math.min(s.i, s.c.list.length - 1)]; return { t: nm(t), sub: 'Ein Dart · Singles zählen auch als Double/Triple', stats: [['Treffer', s.h], ['Quote', pct(s.h, s.i) + ' %'], ['Ziel', Math.min(s.i + 1, s.c.list.length) + '/' + s.c.list.length]], hl: { n: t.n, m: t.m === 1 ? 0 : t.m } } },
    res: s => ({ v: pct(s.h, s.i), txt: s.h + '/' + s.i + ' getroffen · ' + pct(s.h, s.i) + ' %' })
  };

  /* 9-Darter-Jagd: 501 mit Punkten für starke Aufnahmen und kurze Legs */
  const visitPts = v => v === 180 ? 10 : v >= 171 ? 8 : v >= 140 ? 4 : v >= 100 ? 2 : 0;
  const legPts = k => k <= 9 ? 50 : k <= 12 ? 20 : k <= 15 ? 10 : k <= 18 ? 5 : 0;
  G.nine = {
    name: '9-Darter-Jagd', cat: 'sc', sk: 'sc', desc: '501 auf Punkte: 180 = 10, 171+ = 8, 140+ = 4, 100+ = 2. Bonus für Legs in 9, 12, 15 oder 18 Darts.',
    presets: [{ l: '3 Legs', c: { legs: 3 } }, { l: '5 Legs', c: { legs: 5 } }], goals: [6, 14, 26, 42, 65],
    init: c => ({ c, leg: 0, rem: 501, vs: 501, k: 0, pts: 0, last: 0, best: 0, done: 0 }),
    apply(s, d) {
      const before = s.k % 3 === 0 ? s.rem : s.vs, r = x01(s, d);
      if (r === 'out' || s.k % 3 === 0) { const v = r === 'bust' ? 0 : before - s.rem; s.last = v; s.pts += visitPts(v) }
      if (r === 'out') { const lp = legPts(s.k); s.pts += lp; s.best = s.best ? Math.min(s.best, s.k) : s.k; s.leg++; s.rem = s.vs = 501; s.k = 0; if (s.leg >= s.c.legs) s.done = 1 }
    },
    view(s) { const h = s.rem <= 170 ? coHint(s.rem, s.k) : { hl: { n: 20, m: 3 }, txt: '' }; return { t: s.rem, sub: 'Leg ' + (s.leg + 1) + '/' + s.c.legs + ' · Dart ' + s.k + (h.txt ? ' · ' + h.txt : ''), stats: [['Punkte', s.pts], ['Letzte', s.last], ['Bestes Leg', s.best ? s.best + ' D' : '–']], hl: h.hl } },
    res: s => ({ v: s.pts, txt: s.pts + ' Punkte · bestes Leg ' + s.best + ' Darts' })
  };

  /* Platzhalter für Matches und Doppel-Trainings (Eingabe per Gesamtscore, eigene Seite) */
  G.match = { name: 'Match', cat: 'hidden', hidden: true, presets: [] };
  G.team = { name: 'Doppel-Training', cat: 'hidden', hidden: true, presets: [] };

  /* Einstufungstest */
  const TEST = [['sco', { visits: 5 }], ['tre', { num: 20, darts: 9 }], ['dbl', { list: [20, 16, 8, 10, 18, 12] }], ['co', { list: [40, 32, 36], attempts: 3, darts: 6 }]];
  const lvOf = (x, th) => 1 + th.filter(t => x >= t).length;
  G.test = {
    name: 'Einstufungstest', cat: 'test', desc: 'Vier kurze Teile, rund 50 Darts. Danach stellt der Coach alles auf dich ein.',
    presets: [{ l: 'Starten', c: {} }],
    init: c => ({ c, p: 0, s: G[TEST[0][0]].init(TEST[0][1]), r: [], done: 0 }),
    apply(s, d) { const g = G[TEST[s.p][0]]; g.apply(s.s, d); if (s.s.done) { s.r.push(g.res(s.s)); s.p++; if (s.p >= TEST.length) s.done = 1; else s.s = G[TEST[s.p][0]].init(TEST[s.p][1]) } },
    view(s) { const p = Math.min(s.p, 3), g = G[TEST[p][0]], v = g.view(s.s); v.sub = 'Teil ' + (p + 1) + '/4 · ' + g.name + ' – ' + v.sub; return v },
    res(s) {
      const r = s.r, lv = { sc: lvOf(r[0].v, [30, 42, 55, 70]), tr: lvOf(r[1].hits, [1, 2, 3, 5]), db: lvOf(r[2].v, [8, 15, 25, 35]), co: [1, 3, 4, 5][r[3].v] };
      return { v: r[0].v, txt: 'Ø ' + r[0].v + ' · ' + r[1].hits + '/9 T20 · ' + r[2].v + ' % Doppel · ' + r[3].v + '/3 Checks', lv };
    }
  };

  /* Zufallslisten erzeugen */
  const prep = c => {
    c = JSON.parse(JSON.stringify(c));
    if (c.rand === 'dbl' && !c.list) c.list = Array.from({ length: c.count }, () => { const r = 1 + Math.floor(Math.random() * 21); return r > 20 ? 25 : r });
    if (c.rand === 'setup' && !c.list) { const L = []; while (L.length < c.count) { const v = c.min + Math.floor(Math.random() * (c.max - c.min + 1)); if (!GOOD(v) && ALL.some(x => GOOD(v - val(x)))) L.push(v) } c.list = L }
    if (c.rand === 'tgt' && !c.list) c.list = Array.from({ length: c.count }, () => { const n = 1 + Math.floor(Math.random() * 20), m = c.mix === 'S' ? 1 : c.mix === 'T' ? 3 : [1, 1, 2, 3][Math.floor(Math.random() * 4)]; return { n, m } });
    if (c.rand === 'seed' && !c.seed) c.seed = 1 + Math.floor(Math.random() * 2e9);
    if (c.rand === 'co' && !c.list) { const L = []; while (L.length < c.attempts) { const v = c.min + Math.floor(Math.random() * (c.max - c.min + 1)); if (!BOGEY.includes(v)) L.push(v) } c.list = L }
    return c;
  };
  const goalFor = (g, c, lvl) => {
    const G0 = G[g]; if (!G0) return null; const i = Math.max(1, Math.min(5, lvl || 2)) - 1;
    if (G0.goalFn) return G0.goalFn(c, i);
    if (G0.goalsBy) { const key = g === 'atc' ? c.mode : g === 'rndT' ? c.mix : c.rounds; return G0.goalsBy[key] ? G0.goalsBy[key][i] : null }
    return G0.goals ? G0.goals[i] : null;
  };

  /* Bot-Aufnahme für Matches mit Gesamtscore (Double-Out) */
  const botScore = (rem, sigma, seed) => {
    const R = rng(seed), start = rem; let r = rem, n = 0;
    for (let i = 0; i < 3; i++) {
      const [x, y] = aimPoint(chooseTarget(r, 3 - i)), d = segmentAt(x + gauss(R) * sigma, y + gauss(R) * sigma); n++;
      const nr = r - val(d);
      if (nr < 0 || nr === 1 || (nr === 0 && d.m !== 2)) return { score: 0, darts: 3, bust: true, out: false };
      r = nr; if (nr === 0) return { score: start, darts: n, out: true };
    }
    return { score: start - r, darts: 3, out: false };
  };
  const BOTLV = LEVELS;
  Object.assign(DT, { botScore, BOTLV, segmentAt, aimPoint, G, ORDER, val, nm, pct, SK, route, prep, goalFor, CATS: { sc: 'Scoring', tr: 'Treffsicherheit', db: 'Doppel', co: 'Checkout', test: 'Test' } });
})();
