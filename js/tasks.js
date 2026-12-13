/* ArrowMind – Tages- und Wochen-Aufgaben, Erfahrungspunkte, Level, Sprachansage */
(() => {
  const DAY = 864e5;
  const dayKey = t => DT.Coach.dayKey(t);
  const weekStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime() };
  const weekKey = t => { const w = new Date(weekStart(t)); return w.getFullYear() + '-W' + dayKey(w).slice(5) };
  const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 };

  /* Zähler über einen Zeitraum */
  const hist = (P, from) => P.hist.filter(h => h.d >= from && h.g !== 'test');
  const darts = (P, from) => (P.darts || []).filter(x => x[0] >= from);
  const F = {
    darts: (P, f) => hist(P, f).reduce((s, h) => s + (h.darts || 0), 0),
    sess: (P, f) => hist(P, f).length,
    goal: (P, f) => hist(P, f).filter(h => h.gr != null && h.gr >= 1).length,
    dbl: (P, f) => darts(P, f).filter(x => x[2] === 2 && x[1] === x[3] && x[4] === 2).length,
    tre: (P, f) => darts(P, f).filter(x => x[2] === 3 && x[1] === x[3] && x[4] === 3).length,
    bull: (P, f) => darts(P, f).filter(x => x[3] === 25).length,
    bot: (P, f) => hist(P, f).filter(h => h.g === 'bot' && /^Sieg/.test(h.txt || '')).length,
    games: (P, f) => new Set(hist(P, f).map(h => h.g)).size,
    days: (P, f) => new Set(hist(P, f).map(h => dayKey(h.d))).size,
    plan: P => { const k = dayKey(Date.now()); return P.plan && P.plan.date === k && ((P.planDone || {})[k] || []).length >= P.plan.blocks.length ? 1 : 0 }
  };
  const DAILY = [
    ['darts', 150, n => `Wirf ${n} Darts`], ['sess', 3, n => `Schließe ${n} Übungen ab`], ['goal', 2, n => `Erreiche ${n}× dein Ziel`],
    ['dbl', 10, n => `Triff ${n} Doppel`], ['tre', 12, n => `Triff ${n} Triples`], ['bull', 4, n => `Triff ${n}× das Bull`],
    ['plan', 1, () => 'Schließe den Tagesplan komplett ab'], ['bot', 1, () => 'Gewinne ein Match gegen den Bot'], ['games', 4, n => `Spiele ${n} verschiedene Übungen`]
  ];
  const WEEKLY = [
    ['darts', 1200, n => `Wirf ${n} Darts`], ['sess', 15, n => `Schließe ${n} Übungen ab`], ['goal', 8, n => `Erreiche ${n}× dein Ziel`],
    ['dbl', 60, n => `Triff ${n} Doppel`], ['tre', 70, n => `Triff ${n} Triples`], ['days', 5, n => `Trainiere an ${n} Tagen`],
    ['bot', 3, n => `Gewinne ${n} Matches gegen den Bot`], ['games', 8, n => `Spiele ${n} verschiedene Übungen`]
  ];
  const pick = (pool, seed, k) => { const a = pool.slice(), out = []; let s = seed; while (out.length < k && a.length) { s = Math.imul(s ^ s >>> 15, 2246822507) >>> 0; out.push(a.splice(s % a.length, 1)[0]) } return out };

  function list(P) {
    const now = Date.now(), d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const dk = dayKey(now), wk = weekKey(now), lv = DT.Coach.levels(P), sc = (lv.sc + lv.tr + lv.db + lv.co) / 4, mul = 0.7 + sc * 0.15;
    const mk = (arr, period, from, xp, key) => arr.map(([id, n, t]) => { const goal = id === 'plan' || id === 'days' || id === 'bot' && n <= 3 || id === 'games' ? n : Math.round(n * mul); const have = F[id](P, from); return { key: key + ':' + id, id, txt: t(goal), goal, have: Math.min(have, goal), done: have >= goal, xp, period } });
    return { daily: mk(pick(DAILY, hash(dk), 3), 'Tag', d0.getTime(), 50, dk), weekly: mk(pick(WEEKLY, hash(wk), 3), 'Woche', weekStart(now), 150, wk), wk };
  }
  /* Erledigte Aufgaben einmalig belohnen */
  function check(P) {
    P.taskDone = P.taskDone || {}; P.xp = P.xp || 0;
    const L = list(P), fresh = [];
    for (const t of L.daily.concat(L.weekly)) if (t.done && !P.taskDone[t.key]) { P.taskDone[t.key] = 1; P.xp += t.xp; fresh.push(t) }
    const keep = Object.keys(P.taskDone).filter(k => k >= dayKey(Date.now() - 20 * DAY)); if (keep.length < Object.keys(P.taskDone).length) P.taskDone = Object.fromEntries(keep.map(k => [k, 1]));
    return fresh;
  }
  const TITLES = ['Einsteiger', 'Kneipenspieler', 'Vereinsspieler', 'Ligaspieler', 'Turnierspieler', 'Halbprofi', 'Profi', 'Weltklasse'];
  function level(P) {
    const xp = P.xp || 0, lvl = Math.floor(Math.sqrt(xp / 120)) + 1, a = (lvl - 1) ** 2 * 120, b = lvl ** 2 * 120;
    return { lvl, xp, title: TITLES[Math.min(TITLES.length - 1, Math.floor((lvl - 1) / 3))], pct: Math.round((xp - a) / (b - a) * 100), next: b - xp };
  }

  /* Sprachansage */
  const V = {
    on: () => { try { return localStorage.getItem('am-voice') === '1' } catch (e) { return false } },
    tips: () => { try { return localStorage.getItem('am-voice-tips') !== '0' } catch (e) { return true } },
    set(on) { try { localStorage.setItem('am-voice', on ? '1' : '0') } catch (e) {} if (on) V.say('Ansage an') },
    setTips(on) { try { localStorage.setItem('am-voice-tips', on ? '1' : '0') } catch (e) {} },
    ok: () => 'speechSynthesis' in window,
    say(t, force) {
      if ((!V.on() && !force) || !V.ok() || !t) return;
      try {
        const u = new SpeechSynthesisUtterance(String(t)); u.lang = 'de-DE'; u.rate = 1.05;
        const v = speechSynthesis.getVoices().find(x => /^de/i.test(x.lang)); if (v) u.voice = v;
        speechSynthesis.speak(u);
      } catch (e) {}
    },
    word: d => !d || d.n === 0 ? 'daneben' : d.n === 25 ? (d.m === 2 ? 'Bull' : 'fünfundzwanzig') : (d.m === 3 ? 'Triple ' : d.m === 2 ? 'Doppel ' : '') + d.n,
    target: t => String(t).replace(/^T(\d+)/, 'Triple $1').replace(/^D(\d+)/, 'Doppel $1').replace(/^S(\d+)/, '$1')
  };

  DT.Tasks = { list, check, level, weekKey, weekStart };
  DT.Voice = V;
})();
