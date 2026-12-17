/* ArrowMind – Mannschaftstraining: KI-Plan für ca. 90 Minuten, nach Schwächen des Teams, auf mehreren Boards, mit Abschluss-Match */
(() => {
  const S = DT.Store, G = DT.G;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SEL = 'width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter';

  /* Bereiche und ihre Übungen (Spiel, Variante) */
  const AREAS = {
    doppel: { lab: 'Doppel', why: 'Doppel entscheiden Legs – hier lässt das Team am meisten liegen.', pool: [['bob', 'Normal'], ['dbl', '20 Doppel'], ['dblOne', 'D16'], ['press', '5er-Kette'], ['atc', 'Doppel'], ['dblOne', 'D20']] },
    scoring: { lab: 'Scoring', why: 'Wer schneller unten ist, hat mehr Darts aufs Doppel.', pool: [['sco', '10 Aufnahmen'], ['tre', 'T20'], ['treRot', '30 Darts'], ['tre', 'T19'], ['nine', '3 Legs']] },
    checkout: { lab: 'Checkout', why: 'Ausmachen unter Druck bringt die Punkte am Spieltag.', pool: [['co', 'ab 61'], ['coRnd', '61–100'], ['catch40', '61–70'], ['ladder', 'ab 41'], ['setup', '41–80'], ['coRnd', '41–80']] },
    praezision: { lab: 'Präzision', why: 'Saubere Treffer auf kleine Felder machen alles leichter.', pool: [['shanghai', '1–7'], ['rndT', 'Gemischt'], ['halve', 'Standard'], ['bull', '30 Darts'], ['cricket', 'Solo'], ['jdc', 'Standard']] }
  };
  const WARM = [['atc', 'Single'], ['treRot', '30 Darts'], ['rndT', 'Singles'], ['shanghai', '1–7']];
  const PRESS = [['jdc', 'Standard'], ['catch40', '61–100'], ['halve', 'Standard'], ['press', '10er-Kette'], ['ladder', 'ab 2']];

  const presetIdx = (g, l) => { const i = (G[g] && G[g].presets || []).findIndex(p => p.l === l); return i < 0 ? 0 : i };
  const ex = ([g, l]) => ({ g, p: presetIdx(g, l), name: G[g] ? G[g].name : g, var: l });
  /* kleiner Zufallsgenerator mit Startwert, damit ein Plan stabil bleibt, bis man neu würfelt */
  const rng = seed => { let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296 } };
  const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };

  let st = { team: null, present: null, boards: 2, mins: 90, end: 'match', roll: 0, plan: null, msg: '' };

  /* Schwächen: Ergebnisse der Teamspieler im Vergleich zum ganzen Verein (Perzentil je Übung) */
  async function weakness(teamPids, ctx) {
    const res = {}; Object.keys(AREAS).forEach(k => res[k] = { sum: 0, n: 0 });
    let rows = [];
    try { const { data } = await S.sb.from('am_scores').select('game,variant,score,low,user_id,roster_id').eq('club_id', S.club.id).order('created_at', { ascending: false }).limit(2000); rows = data || [] } catch (e) {}
    const by = {}; rows.forEach(r => { (by[r.game + '|' + r.variant] = by[r.game + '|' + r.variant] || []).push(r) });
    const mine = r => teamPids.has(r.user_id) || teamPids.has(r.roster_id);
    Object.entries(AREAS).forEach(([k, A]) => {
      const games = new Set(A.pool.map(x => x[0]));
      Object.entries(by).forEach(([key, list]) => {
        if (!games.has(key.split('|')[0]) || list.length < 3) return;
        const sorted = list.map(r => +r.score).sort((a, b) => a - b), low = list[0].low;
        list.filter(mine).forEach(r => { const below = sorted.filter(v => low ? v > +r.score : v < +r.score).length; res[k].sum += below / Math.max(1, sorted.length - 1); res[k].n++ });
      });
    });
    /* Scoring zusätzlich aus den Vereinsspielen (Average) */
    const agg = ctx.agg || {}, avgs = Object.entries(agg).filter(([, x]) => x.darts > 30).map(([id, x]) => [id, x.pts / x.darts * 3]);
    if (avgs.length > 2) { const all = avgs.map(a => a[1]).sort((a, b) => a - b); avgs.filter(([id]) => teamPids.has(id)).forEach(([, v]) => { res.scoring.sum += all.filter(x => x < v).length / (all.length - 1); res.scoring.n++ }) }
    return Object.entries(res).map(([k, v]) => ({ k, pct: v.n ? v.sum / v.n : null, n: v.n }));
  }

  /* Plan bauen */
  function build(players, wk, opt) {
    const r = rng((opt.team || 'x') + new Date().toISOString().slice(0, 10) + '#' + opt.roll), mins = opt.mins;
    const last = (() => { try { return JSON.parse(localStorage.getItem('am-tt-' + opt.team) || '[]') } catch (e) { return [] } })();
    const fresh = pool => { const f = pool.filter(x => !last.includes(x[0] + '|' + x[1])); return shuffle(f.length >= 2 ? f : pool, r) };
    const known = wk.filter(w => w.pct != null).sort((a, b) => a.pct - b.pct);
    const order = known.length ? known.map(w => w.k).concat(shuffle(Object.keys(AREAS).filter(k => !known.some(w => w.k === k)), r)) : shuffle(Object.keys(AREAS), r);
    const f1 = order[0], f2 = order[1];
    const scale = m => Math.max(5, Math.round(m * mins / 90 / 5) * 5);
    /* Spieler auf Boards verteilen – in jeder Phase neu gemischt */
    const nb = Math.max(1, Math.min(opt.boards, Math.ceil(players.length / 2) || 1));
    const groups = () => { const sh = shuffle(players, r), g = Array.from({ length: nb }, () => []); sh.forEach((p, i) => g[i % nb].push(p)); return g.filter(x => x.length) };
    const phase = (title, min, kind, exs, why) => ({ title, min: scale(min), kind, why, boards: groups().map((ps, i) => ({ nr: i + 1, players: ps, ex: exs[i % exs.length] })) });
    const p1 = fresh(AREAS[f1].pool).slice(0, 2), p2 = fresh(AREAS[f2].pool).slice(0, 2);
    if (opt.end === 'focus') {
      /* Ohne Abschluss-Match: vier Schwerpunkte, die schwächsten Bereiche zuerst und am längsten */
      const f3 = order[2], f4 = order[3], p3 = fresh(AREAS[f3].pool).slice(0, 2), p4 = fresh(AREAS[f4].pool).slice(0, 1);
      const ph = [
        phase('Einwerfen', 10, 'warm', shuffle(WARM, r).slice(0, nb).map(ex), 'Locker einwerfen, Rhythmus finden.'),
        phase('Schwerpunkt ' + AREAS[f1].lab + ' (1)', 10, 'focus', [ex(p1[0])], AREAS[f1].why),
        phase('Schwerpunkt ' + AREAS[f1].lab + ' (2)', 10, 'focus', [ex(p1[1] || p1[0])], 'Gleiches Thema, neue Übung – Partner gewechselt.'),
        phase('Schwerpunkt ' + AREAS[f2].lab, 20, 'focus', p2.map(ex), AREAS[f2].why),
        phase('Schwerpunkt ' + AREAS[f3].lab, 20, 'focus', p3.map(ex), AREAS[f3].why),
        phase('Druck-Spiel', 10, 'press', [ex(shuffle(PRESS, r)[0])], 'Zum Schluss mit Druck: Wer verliert, räumt die Boards auf.'),
        phase('Schwerpunkt ' + AREAS[f4].lab + ' (locker)', 10, 'focus', p4.map(ex), AREAS[f4].why)
      ];
      return { focus: [f1, f2, f3], wk, phases: ph, final: null, total: ph.reduce((s2, p) => s2 + p.min, 0), made: Date.now() };
    }
    const phases = [
      phase('Einwerfen', 10, 'warm', shuffle(WARM, r).slice(0, nb).map(ex), 'Locker einwerfen, Rhythmus finden.'),
      phase('Schwerpunkt ' + AREAS[f1].lab + ' (1)', 10, 'focus', [ex(p1[0])], AREAS[f1].why),
      phase('Schwerpunkt ' + AREAS[f1].lab + ' (2)', 10, 'focus', [ex(p1[1] || p1[0])], 'Gleiches Thema, neue Übung – Partner gewechselt.'),
      phase('Schwerpunkt ' + AREAS[f2].lab, 20, 'focus', p2.map(ex), AREAS[f2].why),
      phase('Druck-Spiel', 15, 'press', [ex(shuffle(PRESS, r)[0])], 'Wer verliert, schreibt beim Abschluss-Match.'),
    ];
    /* Abschluss-Match: zwei Teams, nach Elo ausgeglichen */
    const byElo = [...players].sort((a, b) => (opt.elo.get(b.id) || 1000) - (opt.elo.get(a.id) || 1000)), A = [], B = [];
    byElo.forEach((p, i) => ((i % 4 === 0 || i % 4 === 3) ? A : B).push(p));
    const games = []; const n = Math.min(A.length, B.length);
    if (A.length >= 2 && B.length >= 2) games.push({ kind: 'double', a: [A[0], A[1]], b: [B[0], B[1]] });
    if (A.length >= 4 && B.length >= 4) games.push({ kind: 'double', a: [A[2], A[3]], b: [B[2], B[3]] });
    for (let i = 0; i < n; i++) games.push({ kind: 'single', a: [A[i]], b: [B[(i + 1) % n]] });
    const rest = mins - phases.reduce((s, p) => s + p.min, 0);
    return { focus: [f1, f2], wk, phases, final: { min: Math.max(15, rest), A, B, games }, total: phases.reduce((s, p) => s + p.min, 0) + Math.max(15, rest), made: Date.now() };
  }

  function view(el, ctx) {
    const tr = S.isTrainer(), teams = ctx.teams.filter(t => ctx.coaches(t));
    if (!tr || !teams.length) { el.innerHTML = `<div class="card"><h3>Mannschaftstraining</h3><p class="note" style="margin-top:6px">${tr ? 'Lege zuerst unter „Teams“ eine Mannschaft an und trage dich als Trainer ein.' : 'Das Mannschaftstraining stellt dein Trainer zusammen. Den Plan findest du dann unter „Übersicht“ bei den Trainingsplänen.'}</p></div>`; return }
    if (!st.team || !teams.some(t => t.id === st.team)) st.team = teams[0].id;
    const team = teams.find(t => t.id === st.team), roster = ctx.roster.filter(r => r.team_id === team.id);
    if (!st.present || st.present.team !== team.id) st.present = { team: team.id, ids: new Set(roster.map(r => r.id)) };
    const P = st.plan;
    el.innerHTML = `<div class="grid g2" style="align-items:start">
      <form class="card" id="ttF"><h3>Mannschaftstraining</h3><p class="note" style="margin-top:4px">Der KI-Coach stellt ein Training von etwa ${st.mins} Minuten zusammen – nach den Schwächen des Teams, mit Partnerwechsel auf mehreren Boards – wahlweise mit Match zum Abschluss oder nur mit Schwerpunkten. Jedes Mal etwas anders.</p>
        <div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:10px">
          <div><label>Team</label><select name="team" style="${SEL}">${teams.map(t => `<option value="${t.id}"${t.id === team.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
          <div><label>Boards</label><select name="boards" style="${SEL}">${[1, 2, 3, 4, 5, 6].map(v => `<option${v === st.boards ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
          <div><label>Dauer</label><select name="mins" style="${SEL}">${[60, 90, 120].map(v => `<option value="${v}"${v === st.mins ? ' selected' : ''}>${v} Minuten</option>`).join('')}</select></div></div>
        <label style="margin-top:10px">Ablauf</label><select name="end" style="${SEL}"><option value="match"${st.end === 'match' ? ' selected' : ''}>Schwerpunkte + Abschluss-Match (Team gegen Team)</option><option value="focus"${st.end === 'focus' ? ' selected' : ''}>Nur Schwerpunkte – die ganze Zeit verschiedene Themen trainieren</option></select>
        <label style="margin-top:10px">Wer ist heute da?</label>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:2px">${ctx.roster.filter(r => r.team_id === team.id || st.present.ids.has(r.id)).concat(ctx.roster.filter(r => r.team_id !== team.id && !st.present.ids.has(r.id))).map(r => `<label class="check" style="margin:4px 0${r.team_id !== team.id ? ';opacity:.7' : ''}"><input type="checkbox" data-pr="${r.id}"${st.present.ids.has(r.id) ? ' checked' : ''}>${esc(r.name)}</label>`).join('')}</div>
        <p class="note">Spieler aus anderen Teams kannst du dazunehmen.</p>
        <div class="row" style="margin-top:12px"><button class="btn" type="submit">${P ? 'Neu zusammenstellen' : 'Training zusammenstellen'}</button></div>${st.msg ? `<div class="msg" style="margin-top:10px">${esc(st.msg)}</div>` : ''}</form>
      <div class="grid">${P ? summary(P) : '<div class="card"><p class="note">Noch kein Plan – wähle die Spieler und tippe auf „Training zusammenstellen“.</p></div>'}</div></div>
      ${P ? phasesHtml(P) : ''}`;
    st.msg = '';
    const f = el.querySelector('#ttF');
    f.team.onchange = () => { st.team = f.team.value; st.plan = null; view(el, ctx) };
    f.boards.onchange = () => { st.boards = +f.boards.value }; f.mins.onchange = () => { st.mins = +f.mins.value }; f.end.onchange = () => { st.end = f.end.value };
    el.querySelectorAll('[data-pr]').forEach(c => c.onchange = () => { c.checked ? st.present.ids.add(c.dataset.pr) : st.present.ids.delete(c.dataset.pr) });
    f.onsubmit = async e => {
      e.preventDefault(); const players = ctx.roster.filter(r => st.present.ids.has(r.id)).map(r => ({ id: r.user_id || r.id, rid: r.id, name: r.name, account: !!r.user_id }));
      if (players.length < 2) { st.msg = 'Mindestens 2 Spieler auswählen.'; return view(el, ctx) }
      f.querySelector('button').disabled = true; f.querySelector('button').textContent = 'Der Coach plant …';
      const wk = await weakness(new Set(players.map(p => p.id).concat(players.map(p => p.rid))), ctx);
      st.roll++; st.plan = build(players, wk, { team: team.id, roll: st.roll, boards: st.boards, mins: st.mins, end: st.end, elo: ctx.elo || new Map() });
      try { localStorage.setItem('am-tt-' + team.id, JSON.stringify(st.plan.phases.flatMap(p => p.boards.map(b => b.ex.g + '|' + b.ex.var)))) } catch (x) {}
      view(el, ctx);
    };
    bindPlan(el, ctx, team);
  }

  function summary(P) {
    const wk = [...P.wk].sort((a, b) => (a.pct == null) - (b.pct == null) || a.pct - b.pct);
    return `<div class="card tipcard"><span class="tag">KI-Coach</span><h3 style="margin-top:10px">Heute: ${P.focus.map(k => esc(AREAS[k].lab)).join(', ').replace(/, ([^,]*)$/, ' und $1')}</h3>
      <p class="note" style="margin-top:6px">${wk.some(w => w.pct != null) ? 'So steht das Team im Vereinsvergleich:' : 'Noch zu wenig Ergebnisse für einen Vergleich – der Coach wechselt die Schwerpunkte, bis genug Daten da sind.'}</p>
      ${wk.some(w => w.pct != null) ? `<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">${wk.map(w => `<div style="display:grid;grid-template-columns:110px 1fr 46px;gap:8px;align-items:center;font-size:14px"><span>${esc(AREAS[w.k].lab)}</span><div style="height:10px;border-radius:99px;background:var(--bg2);overflow:hidden"><div style="height:100%;width:${w.pct == null ? 0 : Math.round(w.pct * 100)}%;background:${P.focus.includes(w.k) ? 'var(--red)' : 'var(--grn)'}"></div></div><b>${w.pct == null ? '–' : Math.round(w.pct * 100) + ' %'}</b></div>`).join('')}</div><p class="note" style="margin-top:6px">Prozent = besser als dieser Anteil der Vereinsergebnisse.</p>` : ''}
      <p style="margin-top:10px"><b>${P.total} Minuten</b> · ${P.phases.length + (P.final ? 1 : 0)} Abschnitte${P.final ? ' · mit Abschluss-Match' : ' · ohne Match'}</p>
      <div class="row" style="margin-top:10px"><button class="btn2 sm" id="ttSend">Als Plan ans Team senden</button></div></div>`;
  }

  function phasesHtml(P) {
    let t = 0; const clock = m => { const s = t; t += m; return `${s}–${t} min` };
    const names = ps => ps.map(p => esc(p.name)).join(' · ');
    return `<h3 style="margin:22px 0 6px">Ablauf</h3><p class="note" style="margin-bottom:12px">„Starten“ am besten auf dem Handy eines der beiden Spieler – dann zählt das Ergebnis für beide. Die Partner wechseln von Abschnitt zu Abschnitt.</p><div class="grid">${P.phases.map((ph, pi) => `<div class="card"><div class="row" style="justify-content:space-between"><div><span class="tag ${ph.kind === 'focus' ? '' : 'n'}">${clock(ph.min)}</span><h3 style="margin-top:8px">${esc(ph.title)}</h3><p class="note">${esc(ph.why)}</p></div></div>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));margin-top:10px">${ph.boards.map((b, bi) => { const pr = pairs(b.players); return `<div style="padding:14px;border-radius:16px;background:var(--bg2)"><b>Board ${b.nr}</b><p style="margin-top:4px">${esc(b.ex.name)} · ${esc(b.ex.var)}</p>
          ${pr.map((pp, k) => `<div class="row" style="justify-content:space-between;margin-top:8px;flex-wrap:nowrap;gap:8px"><span class="note" style="color:var(--ink)">${pr.length > 1 ? (k + 1) + '. ' : ''}${names(pp)}</span><button class="btn sm" data-tts="${pi}|${bi}|${k}">Starten</button></div>`).join('')}
          ${pr.length > 1 ? `<p class="note" style="margin-top:6px">Die Paare wechseln sich ab – nach ${Math.max(5, Math.round(ph.min / pr.length))} Minuten ist das nächste dran, die anderen schreiben mit.</p>` : ''}${pr.some(x => x.length > 2) ? '<p class="note">Zu dritt: zwei spielen im Duo, der Dritte steigt beim nächsten Durchgang ein.</p>' : ''}</div>` }).join('')}</div></div>`).join('')}
      ${P.final ? `<div class="card"><span class="tag">${clock(P.final.min)}</span><h3 style="margin-top:8px">Abschluss-Match</h3><p class="note">Zwei ausgeglichene Teams nach Elo · 501 Double Out, First to 2 Legs · zählt für die Vereinsrangliste.</p>
        <div class="grid g2" style="margin-top:10px"><div><b style="color:var(--red)">Team Rot</b><p class="note">${names(P.final.A)}</p></div><div><b style="color:var(--grn)">Team Grün</b><p class="note">${names(P.final.B)}</p></div></div>
        ${P.final.games.map((g, gi) => `<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding:9px 0;flex-wrap:nowrap"><span>${g.kind === 'double' ? '<span class="tag n">Doppel</span> ' : ''}${names(g.a)} <span class="mut">–</span> ${names(g.b)}</span><button class="btn2 sm" data-ttm="${gi}">Hier spielen</button></div>`).join('')}</div>` : ''}</div>`;
  }

  function pairs(ps) { const out = []; for (let i = 0; i < ps.length; i += 2) out.push(ps.slice(i, i + 2)); if (out.length > 1 && out[out.length - 1].length === 1) out[out.length - 2].push(out.pop()[0]); return out }
  function bindPlan(el, ctx, team) {
    const P = st.plan; if (!P) return;
    el.querySelectorAll('[data-tts]').forEach(b => b.onclick = () => {
      const [pi, bi, k] = b.dataset.tts.split('|').map(Number), bd = P.phases[pi].boards[bi], g = G[bd.ex.g], pr = g.presets[bd.ex.p] || g.presets[0], pp = pairs(bd.players)[k] || bd.players;
      const me = S.user && S.user.id, partner = pp.find(p => p.id !== me) || pp[1];
      DT.App.setDuo(pp.length >= 2 && partner ? { name: partner.name, id: partner.account ? partner.id : null, rid: partner.rid } : null);
      DT.App.start(bd.ex.g, pr.c);
    });
    el.querySelectorAll('[data-ttm]').forEach(b => b.onclick = () => {
      const g = P.final.games[+b.dataset.ttm], side = (ps, nmx) => ({ name: ps.length > 1 ? ps.map(p => p.name).join(' & ') : ps[0].name, players: ps.map(p => ({ id: p.id, name: p.name })) });
      DT.Match.startCfg({ mode: 'x01', kind: 'match', form: g.kind === 'double' ? 'double' : 'single', start: 501, in: 'straight', out: 'double', legs: 2, sets: 0, starter: Math.random() < .5 ? 0 : 1, sides: [side(g.a), side(g.b)] });
    });
    const sb = el.querySelector('#ttSend'); if (sb) sb.onclick = async () => {
      const blocks = P.phases.flatMap(ph => { const seen = new Set(); return ph.boards.filter(b => { const k = b.ex.g + b.ex.p; if (seen.has(k)) return false; seen.add(k); return true }).map(b => ({ g: b.ex.g, p: b.ex.p, goal: null })) });
      const { error } = await S.sb.from('am_club_plans').insert({ club_id: S.club.id, title: 'Mannschaftstraining ' + new Date().toLocaleDateString('de-DE'), note: `Schwerpunkte: ${P.focus.map(k => AREAS[k].lab).join(', ')} · ca. ${P.total} Minuten${P.final ? ' · Abschluss-Match 501' : ''}`, for_team: team.id, blocks, created_by: S.user.id });
      st.msg = error ? error.message : 'Plan an ' + team.name + ' gesendet – die Spieler sehen ihn unter „Übersicht“.'; view(el, ctx);
    };
  }

  DT.TeamTrain = { view, AREAS, build };
})();
