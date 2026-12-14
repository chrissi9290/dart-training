/* ArrowMind – Coach: Analyse, Live-Tipps, Tagesplan, Wochenbericht, KI-Anbindung */
(() => {
  const { G, ORDER, SK, goalFor, pct } = DT;
  const DAY = 864e5;
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  const neigh = n => { const i = ORDER.indexOf(n); return i < 0 ? null : { l: ORDER[(i + 19) % 20], r: ORDER[(i + 1) % 20] } };

  /* Darts als Liste [zeit, zielZahl, zielMult, trefferZahl, trefferMult, bett] analysieren */
  function analyze(darts) {
    const a = { n: 0, left: 0, right: 0, high: 0, low: 0, onTarget: 0, tre: { n: 0, h: 0 }, dbl: { n: 0, h: 0 }, perDbl: {} };
    for (const x of darts) {
      const [, an, am, hn, hm, b] = x; if (an < 1) continue;
      a.n++;
      const hit = an === hn && (am === 0 || am === hm || (an === 25 && am === 0));
      if (hit) a.onTarget++;
      if (am === 3) { a.tre.n++; if (hit) a.tre.h++ }
      if (am === 2) { a.dbl.n++; if (hit) a.dbl.h++; const p = a.perDbl[an] = a.perDbl[an] || { n: 0, h: 0 }; p.n++; if (hit) p.h++ }
      if (an <= 20) {
        const nb = neigh(an); if (nb && hn === nb.l) a.left++; if (nb && hn === nb.r) a.right++;
        if (hn === an && hm === 1) { if (am === 3) { if (b === 1) a.high++; if (b === 2) a.low++ } if (am === 2) a.low++ }
        if (am === 2 && hn === 0) a.high++;
      }
    }
    return a;
  }

  const TIPS = {
    left: 'Viele Darts landen links vom Ziel. Achte darauf, dass dein Ellbogen beim Abwurf nicht nach außen wandert – der Arm schwingt gerade Richtung Ziel durch.',
    right: 'Tendenz nach rechts: oft ein Abknicken des Handgelenks oder ein seitlicher Follow-Through. Lass die Hand nach dem Wurf genau aufs Ziel zeigen.',
    high: 'Deine Darts gehen oft zu hoch. Etwas weniger Kraft oder einen Tick später loslassen – der Dart soll in einer weichen Kurve fliegen.',
    low: 'Viele Darts landen zu tief. Nicht zu früh loslassen und den Arm nach dem Wurf vollständig zum Ziel strecken.',
    good: 'Sehr saubere Gruppierung. Behalte genau diesen Rhythmus bei.',
    routine: ['Gleiche Routine bei jeder Aufnahme: Stand prüfen, einmal ausatmen, werfen.', 'Halte den Kopf still und schau bis zum Einschlag aufs Ziel.', 'Wirf locker – feste Griffhand erzeugt Streuung.', 'Nach einem Fehlwurf nicht nachkorrigieren wollen. Gleicher Ablauf, gleicher Punkt.', 'Achte auf deinen Stand: Gewicht vorne, hinterer Fuß ruhig.'],
    game: {
      sco: ['Bleib auf der T20, auch wenn die Darts blockiert sind – Rhythmus vor Umschwenken.', 'Ziel ist Konstanz: lieber viele 60er als einzelne 140er.'],
      x01: ['Plane ab 170 Rest deinen Weg. Lass dir möglichst ein gerades Doppel übrig.', 'Bei ungeradem Rest unter 40 erst eine ungerade Zahl wegwerfen.'],
      tre: ['Nimm dir einen festen Punkt im Triple, nicht das ganze Feld.', 'Bei Triple-Training zählt Ruhe: lieber langsamer und sauber.'],
      treRot: ['Beim Wechsel nur die Hand neu ausrichten, nicht den ganzen Stand.'],
      atc: ['Jedes Feld ist ein neues Ziel – kurz neu fokussieren.'],
      bull: ['Beim Bull leicht nach unten zielen, die meisten Darts fallen eher etwas.'],
      shanghai: ['Spiel zuerst auf das Triple, solange die Runde noch offen ist.'],
      halve: ['Sichere Runden zuerst: lieber Single treffen als halbieren.'],
      bob: ['Auf Doppeln die Mitte des Feldes anvisieren, nicht den Draht.', 'Bei den kleinen Doppeln links unten ruhig bleiben – gleiche Bewegung wie oben.'],
      dbl: ['Zwischen den Doppeln kurz neu ausrichten. Jedes Doppel ist ein Einzelwurf.'],
      dblOne: ['Wenn der Dart knapp außen landet, nicht den Arm verkrampfen – nur Fokuspunkt etwas nach innen setzen.'],
      co: ['Zähle den Weg vor dem ersten Dart durch. Bei Fehlwurf sofort den neuen Weg rechnen.', 'Schwierige Reste lieber auf ein sicheres Doppel stellen als auf Risiko.'],
      coRnd: ['Neue Zahl, neuer Plan: Erst den Weg sagen, dann werfen.'],
      catch40: ['Mit 6 Darts kannst du dir einen sicheren Setup-Dart gönnen.'],
      jdc: ['Bei den Doppeln zählt jeder einzelne Dart – nimm dir für jeden Zeit.'],
      cricket: ['Triple zuerst: Ein T20 schließt die 20 mit einem Dart.'],
      ladder: ['Rechne den Weg vor dem ersten Dart. Bei ungeraden Resten erst die Ungerade wegwerfen.'],
      press: ['Druck ist Kopfsache: gleiche Routine wie beim ersten Doppel, auch bei Kette 7.'],
      setup: ['Lieblings-Reste: 32, 40, 16 und 36. Stell dir lieber ein Doppel, das du oft triffst.'],
      rndT: ['Erst Ziel ansagen, dann ausrichten, dann werfen – nicht hetzen.'],
      nine: ['Rhythmus halten: 3 Darts, gleiches Tempo. Punkte gibt es für Konstanz.'],
      bot: ['Spiel dein eigenes Spiel – der Bot wirft, du konzentrierst dich nur auf deine Aufnahme.'],
      test: ['Wirf den Test ganz normal – er soll deinen echten Stand zeigen.']
    }
  };
  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];

  /* Live-Tipp nach jeder Aufnahme */
  function liveTip(cur, visitNo) {
    const a = analyze(cur.log);
    const miss = a.n - a.onTarget;
    if (a.n >= 9 && miss >= 4) {
      const pats = [['left', a.left], ['right', a.right], ['high', a.high], ['low', a.low]].sort((x, y) => y[1] - x[1]);
      if (pats[0][1] >= 3 && pats[0][1] / miss >= 0.35 && cur.lastTip !== pats[0][0]) { cur.lastTip = pats[0][0]; return { k: 'warn', t: TIPS[pats[0][0]] } }
    }
    if (a.n >= 9 && a.onTarget / a.n >= 0.5 && cur.lastTip !== 'good') { cur.lastTip = 'good'; return { k: 'good', t: TIPS.good } }
    if (visitNo % 2 === 1) { const list = (TIPS.game[cur.g] || []).concat(TIPS.routine); cur.lastTip = 'x'; return { k: 'info', t: pick(list, visitNo + cur.g.length) } }
    return null;
  }

  /* Ergebnis gegen Ziel */
  const ratio = (v, goal, low) => goal == null ? null : low ? (v > 0 ? goal / v : 0) : goal === 0 ? (v > 0 ? 1.2 : 0.8) : v / goal;

  /* Stufen: Basis aus dem Test, angepasst nach Ergebnissen */
  const levels = P => P.lv || { sc: 2, tr: 2, db: 2, co: 2 };

  /* Schwächste Bereiche aus Stufe und den letzten 7 Tagen */
  function skillRank(P) {
    const lv = levels(P), since = Date.now() - 7 * DAY, gr = {};
    for (const h of P.hist) if (h.d >= since && h.sk && h.gr != null) (gr[h.sk] = gr[h.sk] || []).push(h.gr);
    return Object.keys(SK).map(k => { const g = gr[k] ? gr[k].reduce((a, b) => a + b, 0) / gr[k].length : 1; return { k, lv: lv[k], gr: g, score: lv[k] + (g - 1) * 2 } }).sort((a, b) => a.score - b.score);
  }

  /* Vorgaben je Stufe */
  function cfgFor(g, lvl, seed) {
    switch (g) {
      case 'sco': return { visits: lvl >= 4 && seed % 3 === 0 ? 33 : 10 };
      case 'x01': return { start: 501 };
      case 'bot': { const a = [40, 50, 60, 70, 80][lvl - 1], pr = G.bot.presets.find(x => x.c.avg === a); return JSON.parse(JSON.stringify(pr.c)) }
      case 'tre': return { num: lvl >= 4 ? pick([20, 19, 20, 18], seed) : 20, darts: 30 };
      case 'treRot': return { darts: 30 };
      case 'atc': return { mode: lvl <= 2 ? 'S' : lvl <= 4 ? 'D' : 'T' };
      case 'bull': return { darts: 30 };
      case 'shanghai': return { rounds: lvl <= 2 ? 7 : 20 };
      case 'halve': return {};
      case 'bob': return { easy: lvl <= 2 };
      case 'dbl': return { count: lvl <= 2 ? 10 : 20, rand: 'dbl' };
      case 'dblOne': return { num: pick([20, 16, 8], seed), darts: 30 };
      case 'co': return { start: [41, 61, 81, 101, 121][lvl - 1], attempts: 10, darts: 9 };
      case 'coRnd': return lvl <= 2 ? { min: 41, max: 80, attempts: 10, darts: 9, rand: 'co' } : lvl <= 4 ? { min: 61, max: 100, attempts: 10, darts: 9, rand: 'co' } : { min: 101, max: 170, attempts: 10, darts: 9, rand: 'co' };
      case 'catch40': return { count: 10 };
      case 'nine': return { legs: 3 };
      case 'cricket': return { max: 20 };
      case 'jdc': return {};
      case 'rndT': return { count: 20, mix: lvl <= 2 ? 'S' : lvl <= 4 ? 'M' : 'T', rand: 'tgt' };
      case 'press': return lvl <= 2 ? { count: 5, darts: 40, rand: 'dbl' } : { count: 10, darts: 60, rand: 'dbl' };
      case 'setup': return lvl <= 3 ? { min: 41, max: 80, count: 15, rand: 'setup' } : { min: 61, max: 110, count: 15, rand: 'setup' };
      case 'ladder': return lvl <= 2 ? { start: 2, darts: 6, lives: 3 } : lvl <= 4 ? { start: 41, darts: 6, lives: 3 } : { start: 81, darts: 9, lives: 3 };
    }
    return {};
  }
  const POOL = { sc: ['sco', 'x01', 'bot', 'nine'], tr: ['tre', 'treRot', 'shanghai', 'halve', 'cricket', 'rndT', 'jdc'], db: ['bob', 'dbl', 'dblOne', 'press'], co: ['co', 'coRnd', 'catch40', 'setup', 'ladder'] };
  const WARM = ['atc', 'bull', 'treRot'];
  const MIN = { nine: 12, cricket: 8, rndT: 5, jdc: 10, press: 6, setup: 5, ladder: 10, bot: 12, sco: 8, x01: 6, tre: 6, treRot: 6, atc: 6, bull: 5, shanghai: 8, halve: 8, bob: 10, dbl: 8, dblOne: 6, co: 12, coRnd: 10, catch40: 10 };

  function block(g, lvl, seed, why, sk) {
    const c = cfgFor(g, lvl, seed), goal = goalFor(g, c, lvl);
    return { g, c, goal, low: !!G[g].low, sk: sk || G[g].sk, why, min: MIN[g] || 8 };
  }

  /* Tagesplan – stabil für den Tag, neu berechnet am nächsten Tag */
  function dailyPlan(P) {
    const key = dayKey(Date.now());
    if (P.plan && P.plan.date === key) return P.plan;
    const rank = skillRank(P), lv = levels(P);
    const seed = parseInt(key.replace(/-/g, ''), 10);
    const focus = P.weekFocus && SK[P.weekFocus] ? P.weekFocus : rank[0].k;
    const second = rank.find(r => r.k !== focus).k;
    const wd = new Date().getDay();
    const blocks = [];
    const w = WARM[seed % WARM.length];
    blocks.push(block(w, lv[G[w].sk], seed, 'Aufwärmen: Hand und Auge einstellen.'));
    const fp = POOL[focus], f1 = fp[seed % fp.length], f2 = fp[(seed + 1) % fp.length];
    const fr = rank.find(r => r.k === focus);
    const why = fr.gr < 0.9 ? `${SK[focus]} lag zuletzt unter deinen Zielen – heute Schwerpunkt.` : `${SK[focus]} ist dein aktueller Schwerpunkt.`;
    blocks.push(block(f1, lv[focus], seed, why, focus));
    blocks.push(block(f2, lv[focus], seed + 1, 'Zweite Übung für ' + SK[focus] + ' – andere Situation, gleiches Ziel.', focus));
    const sp = POOL[second], s1 = sp[(seed + 2) % sp.length];
    blocks.push(block(s1, lv[second], seed + 2, SK[second] + ' als zweiter Baustein.', second));
    const fin = wd === 0 || wd === 6 ? 'sco' : seed % 2 ? 'x01' : 'catch40';
    blocks.push(block(fin, lv[G[fin].sk], seed + 3, wd === 0 || wd === 6 ? 'Wochenende: längere Scoring-Einheit.' : 'Abschluss unter Spielbedingungen.'));
    if (fin === 'sco' && (wd === 0 || wd === 6)) { blocks[4].c = { visits: 33 }; blocks[4].min = 15 }
    P.plan = { date: key, focus, blocks };
    return P.plan;
  }

  /* Ergebnis speichern und Stufen anpassen */
  function record(P, cur, r) {
    const G0 = G[cur.g];
    const entry = { g: cur.g, d: Date.now(), v: r.v, txt: r.txt, sk: cur.g === 'test' ? null : (cur.sk || G0.sk), darts: cur.th.length };
    let msg = '';
    if (cur.g === 'test') { P.lv = r.lv; P.streak = {}; P.plan = null; msg = 'Test fertig – der Coach hat deinen Plan neu aufgebaut.' }
    else {
      const lv = levels(P), goal = cur.goal != null ? cur.goal : goalFor(cur.g, cur.c, lv[entry.sk]);
      entry.gr = ratio(r.v, goal, G0.low); entry.goal = goal;
      if (P.lv && entry.gr != null) {
        const k = cur.g, st = P.streak[k] = P.streak[k] || { up: 0, down: 0 };
        if (entry.gr >= 1) { st.up++; st.down = 0 } else if (entry.gr < 0.6) { st.down++; st.up = 0 } else { st.up = 0; st.down = 0 }
        if (st.up >= 2 && P.lv[entry.sk] < 5) { P.lv[entry.sk]++; st.up = 0; msg = `Zweimal Ziel erreicht – ${SK[entry.sk]} steigt auf Stufe ${P.lv[entry.sk]}. Der Plan wird morgen schwerer.` }
        else if (st.down >= 3 && P.lv[entry.sk] > 1) { P.lv[entry.sk]--; st.down = 0; msg = `Dreimal deutlich unter Ziel – ${SK[entry.sk]} geht auf Stufe ${P.lv[entry.sk]}. Erst Sicherheit, dann Tempo.` }
        else msg = entry.gr >= 1 ? 'Ziel erreicht!' + (st.up === 1 ? ' Noch einmal, dann steigt die Stufe.' : '') : entry.gr >= 0.8 ? 'Knapp am Ziel vorbei – dranbleiben.' : 'Unter dem Ziel. Der Coach behält das im Blick.';
      }
      if (cur.pb != null && P.plan && P.plan.date === dayKey(Date.now())) { P.planDone = P.planDone || {}; const d = P.planDone[P.plan.date] = P.planDone[P.plan.date] || []; if (!d.includes(cur.pb)) d.push(cur.pb) }
    }
    P.hist.push(entry); if (P.hist.length > 1500) P.hist = P.hist.slice(-1500);
    const a = analyze(cur.log); let tip = '';
    const miss = a.n - a.onTarget, pats = [['left', a.left], ['right', a.right], ['high', a.high], ['low', a.low]].sort((x, y) => y[1] - x[1]);
    if (a.n >= 9 && pats[0][1] >= 3 && pats[0][1] / Math.max(1, miss) >= 0.3) tip = TIPS[pats[0][0]];
    return { msg, tip, entry };
  }

  /* Wochenbericht */
  function weekStats(P, from, to) {
    const h = P.hist.filter(x => x.d >= from && x.d < to && x.g !== 'test'), sk = {};
    for (const x of h) if (x.sk && x.gr != null) (sk[x.sk] = sk[x.sk] || []).push(x.gr);
    const avg = a => a && a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
    const days = new Set(h.map(x => dayKey(x.d))).size, darts = h.reduce((s, x) => s + (x.darts || 0), 0);
    return { n: h.length, days, darts, sk: Object.fromEntries(Object.keys(SK).map(k => [k, avg(sk[k])])) };
  }
  function weeklyReport(P) {
    const now = Date.now(), cur = weekStats(P, now - 7 * DAY, now + 1), prev = weekStats(P, now - 14 * DAY, now - 7 * DAY);
    const dts = (P.darts || []).filter(x => x[0] >= now - 7 * DAY), a = analyze(dts);
    const rows = Object.keys(SK).map(k => ({ k, now: cur.sk[k], prev: prev.sk[k] }));
    const rated = rows.filter(r => r.now != null).sort((x, y) => y.now - x.now);
    const strong = rated[0], weak = rated.length ? rated[rated.length - 1] : null;
    const focus = weak ? weak.k : skillRank(P)[0].k;
    const points = [];
    if (weak) points.push(`${SK[weak.k]} war diese Woche dein schwächster Bereich (${Math.round(weak.now * 100)} % deiner Ziele). Nächste Woche bekommt er täglich zwei Übungen.`);
    const miss = a.n - a.onTarget, pats = [['left', a.left], ['right', a.right], ['high', a.high], ['low', a.low]].sort((x, y) => y[1] - x[1]);
    if (a.n >= 30 && pats[0][1] / Math.max(1, miss) >= 0.3) points.push(TIPS[pats[0][0]]);
    const dEntries = Object.entries(a.perDbl).filter(([, v]) => v.n >= 6).map(([k, v]) => ({ n: +k, q: v.h / v.n, c: v.n })).sort((x, y) => y.q - x.q);
    if (dEntries.length >= 2 && dEntries[0].q > 0 && dEntries[0].q > dEntries.at(-1).q) points.push(`Bestes Doppel: D${dEntries[0].n === 25 ? 'Bull' : dEntries[0].n} (${Math.round(dEntries[0].q * 100)} %). Schwächstes: D${dEntries.at(-1).n} (${Math.round(dEntries.at(-1).q * 100)} %). Stelle dir Checkouts bevorzugt auf dein bestes Doppel.`);
    if (cur.days < 3) points.push(`Du hast an ${cur.days} Tag${cur.days === 1 ? '' : 'en'} trainiert. Mehrere kurze Einheiten (20–30 Minuten) bringen mehr als eine lange.`);
    else points.push(`Gute Regelmäßigkeit: ${cur.days} Trainingstage. Halte das bei.`);
    return { cur, prev, rows, strong, weak, focus, points, a, dbl: dEntries };
  }

  /* Wöchentliche Stufenanpassung */
  function weeklyAdjust(P) {
    const now = Date.now();
    if (!P.lv) return null;
    if (!P.wkAt) { P.wkAt = now; return null }
    if (now - P.wkAt < 7 * DAY) return null;
    const w = weekStats(P, now - 7 * DAY, now + 1), changes = [];
    for (const k of Object.keys(SK)) {
      const g = w.sk[k], cnt = P.hist.filter(x => x.sk === k && x.d >= now - 7 * DAY).length;
      if (g == null || cnt < 3) continue;
      if (g >= 1.1 && P.lv[k] < 5) { P.lv[k]++; changes.push(SK[k] + ' ↑ ' + P.lv[k]) }
      else if (g <= 0.6 && P.lv[k] > 1) { P.lv[k]--; changes.push(SK[k] + ' ↓ ' + P.lv[k]) }
    }
    const rep = weeklyReport(P); P.weekFocus = rep.focus; P.wkAt = now; P.plan = null;
    P.reports = (P.reports || []).concat({ d: now, txt: rep.points, changes, focus: rep.focus }).slice(-12);
    return changes;
  }

  /* Zusammenfassung für die KI */
  function summary(P) {
    const rep = weeklyReport(P), last = P.hist.slice(-30).map(x => ({ spiel: G[x.g] ? G[x.g].name : x.g, datum: dayKey(x.d), ergebnis: x.txt, zielerreichung: x.gr != null ? Math.round(x.gr * 100) + '%' : null }));
    return { name: P.name, stufen: levels(P), wochenfokus: P.weekFocus ? SK[P.weekFocus] : null, diese_woche: rep.cur, letzte_woche: rep.prev, wurfbild: { analysierte_darts: rep.a.n, links: rep.a.left, rechts: rep.a.right, zu_hoch: rep.a.high, zu_tief: rep.a.low, triple_quote: pct(rep.a.tre.h, rep.a.tre.n), doppel_quote: pct(rep.a.dbl.h, rep.a.dbl.n), doppel: rep.dbl.map(d => ({ doppel: d.n, quote: Math.round(d.q * 100), darts: d.c })) }, letzte_einheiten: last, uebungen: Object.keys(G).filter(k => k !== 'test' && !DT.G[k].hidden).map(k => G[k].name) };
  }
  async function askAI(P, kind, question) {
    const sb = DT.Store && DT.Store.sb;
    if (!sb || !DT.Store.user || !DT.Store.user.cloud) throw new Error('KI-Coach braucht ein Online-Konto (Supabase) und die Edge Function „coach“.');
    const { data, error } = await sb.functions.invoke('coach', { body: { kind, question: question || '', summary: summary(P) } });
    if (error) throw error;
    if (data && data.error) throw new Error(data.error);
    return data.text;
  }

  DT.Coach = { analyze, liveTip, dailyPlan, record, weeklyReport, weeklyAdjust, skillRank, levels, dayKey, askAI, summary, TIPS, DAY };
})();
