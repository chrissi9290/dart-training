/* ArrowMind – Matches (Einzel/Doppel, X01) und Doppel-Trainings mit Gesamtscore-Eingabe */
(() => {
  const S = DT.Store;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BOGEY = [169, 168, 166, 165, 163, 162, 159], IMPOS = [163, 166, 169, 172, 173, 175, 176, 178, 179];
  const SEL = 'width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter';
  const canFinish = (r, out) => out === 'single' ? r >= 1 && r <= 180 && !IMPOS.includes(r) : out === 'master' ? r >= 2 && r <= 180 && !IMPOS.includes(r) : r >= 2 && r <= 170 && !BOGEY.includes(r);
  const minDarts = r => r <= 50 ? 1 : r <= 110 ? 2 : 3;
  const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }, del: k => { try { localStorage.removeItem(k) } catch (e) {} } };
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  const coWay = r => { const w = DT.route(r, 3); return w ? w.map(DT.nm).join(' – ') : '' };

  /* ---------- X01-Engine ---------- */
  function x01(cfg, inputs) {
    const st = { legs: [0, 0], sets: [0, 0], legNo: 0, legStarter: cfg.starter, setStarter: cfg.starter, turn: cfg.starter, pi: [0, 0], rem: [cfg.start, cfg.start], legDarts: [0, 0], lv: {}, log: [], done: false, winner: null, ps: {} };
    cfg.sides.forEach((sd, s) => sd.players.forEach((p, i) => st.ps[s + '-' + i] = { side: s, id: p.id || null, name: p.name, bot: !!sd.bot, pts: 0, darts: 0, visits: 0, n180: 0, n140: 0, n100: 0, n60: 0, hi: 0, co: 0, coCh: 0, legs: 0, f9p: 0, f9d: 0, best: 0 }));
    const step = (v, d) => {
      const s = st.turn, k = s + '-' + st.pi[s], P = st.ps[k], rest = st.rem[s];
      let score = v, darts = 3, bust = false, out = false;
      if (canFinish(rest, cfg.out)) P.coCh++;
      const nr = rest - v;
      if (nr === 0 && canFinish(rest, cfg.out)) { out = true; darts = Math.max(minDarts(rest), Math.min(3, d || 3)) }
      else if (nr < 0 || (cfg.out !== 'single' && nr === 1) || nr === 0) { bust = true; score = 0 }
      P.visits++; P.pts += score; P.darts += darts;
      if (score === 180) P.n180++; else if (score >= 140) P.n140++; else if (score >= 100) P.n100++; else if (score >= 60) P.n60++;
      st.lv[k] = (st.lv[k] || 0) + 1; if (st.lv[k] <= 3) { P.f9p += score; P.f9d += darts }
      st.legDarts[s] += darts;
      st.log.push({ s, k, score, rest, bust, out, darts, leg: st.legNo });
      if (!out) st.rem[s] = bust ? rest : nr;
      st.pi[s] = (st.pi[s] + 1) % cfg.sides[s].players.length;
      if (out) { P.co++; P.hi = Math.max(P.hi, rest); P.legs++; const ld = st.legDarts[s]; P.best = P.best ? Math.min(P.best, ld) : ld; legWon(s) }
      else st.turn = 1 - s;
    };
    const legWon = s => {
      st.legs[s]++;
      if (cfg.sets) { if (st.legs[s] >= cfg.legs) { st.sets[s]++; st.legs = [0, 0]; if (st.sets[s] >= cfg.sets) { st.done = true; st.winner = s; return } st.setStarter = 1 - st.setStarter; st.legStarter = st.setStarter } else st.legStarter = 1 - st.legStarter }
      else { if (st.legs[s] >= cfg.legs) { st.done = true; st.winner = s; return } st.legStarter = 1 - st.legStarter }
      st.legNo++; st.rem = [cfg.start, cfg.start]; st.legDarts = [0, 0]; st.lv = {}; st.turn = st.legStarter;
    };
    const bots = () => { let g = 0; while (!st.done && cfg.sides[st.turn].bot && g++ < 50) { const b = DT.botScore(st.rem[st.turn], cfg.sides[st.turn].bot.sigma, cfg.seed + st.log.length * 7919); step(b.out ? st.rem[st.turn] : b.score, b.darts) } };
    bots();
    for (const x of inputs) { if (st.done) break; step(x.v, x.d); bots() }
    return st;
  }

  /* ---------- Checkout-Staffel (Team) ---------- */
  function relay(cfg, inputs) {
    const R = rnd(cfg.seed), list = [];
    while (list.length < cfg.count) { const v = cfg.min + Math.floor(R() * (cfg.max - cfg.min + 1)); if (!BOGEY.includes(v)) list.push(v) }
    const st = { list, i: 0, att: 0, rem: list[0], pts: 0, ok: 0, done: false, log: [], ps: [0, 1].map(i => ({ name: cfg.sides[0].players[i].name, id: cfg.sides[0].players[i].id || null, co: 0, tries: 0 })) };
    const who = () => (st.i + st.att) % 2;
    for (const x of inputs) {
      if (st.done) break;
      const p = who(), nr = st.rem - x.v; st.ps[p].tries++;
      let ok = false;
      if (nr === 0 && canFinish(st.rem, 'double')) { ok = true; st.pts += st.att === 0 ? 2 : 1; st.ok++; st.ps[p].co++ }
      else if (nr > 1) st.rem = nr;
      st.log.push({ p, v: x.v, ok });
      st.att++;
      if (ok || st.att >= 2) { st.i++; st.att = 0; if (st.i >= list.length) st.done = true; else st.rem = list[st.i] }
    }
    st.cur = who();
    return st;
  }

  /* ---------- Team-Scoring ---------- */
  function tscore(cfg, inputs) {
    const n = cfg.sides[0].players.length, st = { k: 0, tot: 0, done: false, ps: cfg.sides[0].players.map(p => ({ name: p.name, id: p.id || null, pts: 0, visits: 0, n100: 0, n140: 0, n180: 0 })) };
    for (const x of inputs) { if (st.done) break; const P = st.ps[st.k % n]; P.pts += x.v; P.visits++; if (x.v === 180) P.n180++; else if (x.v >= 140) P.n140++; else if (x.v >= 100) P.n100++; st.tot += x.v; st.k++; if (st.k >= cfg.visits * n) st.done = true }
    st.cur = st.k % n; return st;
  }
  const ENG = { x01, relay, tscore };

  /* ---------- Zustand ---------- */
  let M = ls.get('am-match'), inp = '', ask = null, setup = { tab: 'match', form: null }, saved = false;
  const state = () => ENG[M.cfg.mode](M.cfg, M.inputs);
  const persist = () => M ? ls.set('am-match', M) : ls.del('am-match');

  /* Spielerauswahl: Vereinsmitglieder + Gäste */
  let clubMembers = [];
  async function loadMembers() {
    clubMembers = [];
    if (S.club && S.sb) {
      /* Kader des Vereins: Spieler mit Konto (Konto-ID) und vom Verein angelegte Spieler (Kader-ID) */
      let { data, error } = await S.sb.from('am_roster').select('id,name,user_id,team_id,position').eq('club_id', S.club.id).order('name');
      if (error || !data) { const r = await S.sb.from('am_club_members').select('user_id,name').eq('club_id', S.club.id).order('name'); data = (r.data || []).map(m => ({ user_id: m.user_id, name: m.name })) }
      clubMembers = data.map(m => ({ id: m.user_id || m.id, rid: m.id || null, name: m.name || 'Spieler', team: m.team_id || null, pos: m.position || '', account: !!m.user_id }));
      const me = S.user && S.user.id, i = clubMembers.findIndex(m => m.id === me); if (i > 0) clubMembers.unshift(clubMembers.splice(i, 1)[0]);
    }
    if (!clubMembers.some(m => m.id === (S.user && S.user.id))) clubMembers.unshift({ id: S.user ? S.user.id : null, name: (S.P && S.P.name) || 'Ich', account: true });
  }
  const pSel = (id, def) => { const g = def === undefined; return `<select data-ps="${id}" style="${SEL}">${clubMembers.map(m => `<option value="m:${esc(m.id || '')}"${!g && def === m.id ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}<option value="g:"${g ? ' selected' : ''}>Gast …</option></select><input data-pg="${id}" placeholder="Name des Gasts" maxlength="24"${g ? '' : ' hidden'} style="margin-top:6px">` };
  const readP = (root, id) => { const s = root.querySelector(`[data-ps="${id}"]`), v = s.value; if (v.startsWith('g:')) { const n = root.querySelector(`[data-pg="${id}"]`).value.trim(); return { name: n || 'Gast' } } const m = clubMembers.find(x => 'm:' + (x.id || '') === v); return { id: m.id, name: m.name } };

  /* ---------- Einrichtung ---------- */
  async function render(el) {
    if (M) return play(el);
    await loadMembers();
    const me = S.user ? S.user.id : null, other = (clubMembers.find(m => m.id !== me) || {}).id, third = (clubMembers.filter(m => m.id !== me)[1] || {}).id, fourth = (clubMembers.filter(m => m.id !== me)[2] || {}).id;
    const t = setup.tab;
    el.innerHTML = `<div class="hello"><div><span class="tag b">${S.club ? esc(S.club.name) : 'Spielen'}</span><h2>${t === 'match' ? 'Match starten' : 'Doppel-Training'}</h2><p class="mut" style="margin-top:6px">Eingabe pro Aufnahme als Gesamtpunktzahl – ein Gerät am Board reicht.</p></div></div>
      <div class="cats"><button aria-pressed="${t === 'match'}" data-tab="match">Match (Einzel & Doppel)</button><button aria-pressed="${t === 'team'}" data-tab="team">Doppel-Training (2er-Team)</button><a class="btn2" href="#turnier" style="min-height:40px">Turnier</a></div>
      ${t === 'match' ? matchForm(me, other, third, fourth) : teamForm(me, other)}`;
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { setup.tab = b.dataset.tab; render(el) });
    el.querySelectorAll('[data-ps]').forEach(s => s.onchange = () => { el.querySelector(`[data-pg="${s.dataset.ps}"]`).hidden = !s.value.startsWith('g:') });
    const q = s => el.querySelector(s);
    if (t === 'match') {
      const upd = () => { const f = q('#mf').value; q('#dblRow').hidden = f !== 'double'; q('[data-d2]').hidden = f !== 'double'; q('#botRow').hidden = f !== 'bot'; q('#p2Row').hidden = f === 'bot'; q('#cust').hidden = q('#ms').value !== 'x' };
      ['#mf', '#ms'].forEach(s => q(s).onchange = upd); upd();
      q('#fm').onsubmit = e => {
        e.preventDefault(); const f = q('#mf').value, start = q('#ms').value === 'x' ? Math.max(11, Math.min(1001, +q('#cust').value || 501)) : +q('#ms').value;
        const lv = DT.BOTLV.find(x => x[0] === +q('#bl').value) || [60, 13.2];
        const sides = f === 'double' ? [{ name: 'Team 1', players: [readP(el, 'a1'), readP(el, 'a2')] }, { name: 'Team 2', players: [readP(el, 'b1'), readP(el, 'b2')] }]
          : f === 'bot' ? [{ name: readP(el, 'a1').name, players: [readP(el, 'a1')] }, { name: 'Bot Ø ' + lv[0], bot: { avg: lv[0], sigma: lv[1] }, players: [{ name: 'Bot Ø ' + lv[0] }] }]
            : [{ name: readP(el, 'a1').name, players: [readP(el, 'a1')] }, { name: readP(el, 'b1').name, players: [readP(el, 'b1')] }];
        if (f === 'double') { sides[0].name = sides[0].players.map(p => p.name).join(' & '); sides[1].name = sides[1].players.map(p => p.name).join(' & ') }
        const sw = q('#mst').value, starter = sw === 'r' ? (Math.random() < .5 ? 0 : 1) : +sw;
        begin({ mode: 'x01', kind: 'match', form: f, start, in: q('#mi').value, out: q('#mo').value, legs: +q('#ml').value, sets: +q('#mset').value, starter, sides, seed: 1 + Math.floor(Math.random() * 2e9) }, el);
      };
    } else {
      const upd = () => { const g = q('#tg').value; q('#tBot').hidden = g !== 'bot'; q('#tT2').hidden = g !== 'team2'; q('#tRel').hidden = g !== 'relay'; q('#tSc').hidden = g !== 'tscore' };
      q('#tg').onchange = upd; upd();
      q('#ft').onsubmit = e => {
        e.preventDefault(); const g = q('#tg').value, team = { name: '', players: [readP(el, 't1'), readP(el, 't2')] }; team.name = team.players.map(p => p.name).join(' & ');
        const seed = 1 + Math.floor(Math.random() * 2e9);
        if (g === 'bot') { const lv = DT.BOTLV.find(x => x[0] === +q('#tbl').value) || [60, 13.2]; begin({ mode: 'x01', kind: 'training', form: 'teambot', start: +q('#tbs').value, in: 'straight', out: 'double', legs: +q('#tbleg').value, sets: 0, starter: 0, sides: [team, { name: 'Bot Ø ' + lv[0], bot: { avg: lv[0], sigma: lv[1] }, players: [{ name: 'Bot Ø ' + lv[0] }] }], seed }, el) }
        if (g === 'team2') { const t2 = { players: [readP(el, 'u1'), readP(el, 'u2')] }; t2.name = t2.players.map(p => p.name).join(' & '); begin({ mode: 'x01', kind: 'training', form: 'double', start: +q('#t2s').value, in: 'straight', out: 'double', legs: +q('#t2l').value, sets: 0, starter: Math.random() < .5 ? 0 : 1, sides: [team, t2], seed }, el) }
        if (g === 'relay') { const [mn, mx] = q('#trr').value.split('-').map(Number); begin({ mode: 'relay', kind: 'training', form: 'relay', min: mn, max: mx, count: +q('#trc').value, sides: [team], seed }, el) }
        if (g === 'tscore') begin({ mode: 'tscore', kind: 'training', form: 'tscore', visits: +q('#tsv').value, sides: [team], seed }, el);
      };
    }
  }
  const opt = (arr, sel) => arr.map(([v, l]) => `<option value="${v}"${String(v) === String(sel) ? ' selected' : ''}>${l}</option>`).join('');
  const matchForm = (me, other, third, fourth) => `<form class="grid g2" id="fm">
      <div class="card"><h3>Spieler</h3>
        <label for="mf">Spielform</label><select id="mf" style="${SEL}">${opt([['single', 'Einzel (1 gegen 1)'], ['double', 'Doppel (2 gegen 2)'], ['bot', 'Gegen den Bot']], 'single')}</select>
        <label>${'Seite 1'}</label>${pSel('a1', me)}
        <div id="dblRow" hidden><label>Seite 1 · Partner</label>${pSel('a2', third)}</div>
        <div id="p2Row"><label>Seite 2</label>${pSel('b1', other)}</div>
        <div id="botRow" hidden><label for="bl">Bot-Stärke</label><select id="bl" style="${SEL}">${opt(DT.BOTLV.map(x => [x[0], 'Ø ' + x[0]]), 60)}</select></div>
        <div data-d2 hidden><label>Seite 2 · Partner (nur Doppel)</label>${pSel('b2', fourth)}</div>
      </div>
      <div class="card"><h3>Einstellungen</h3>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div><label for="ms">Startpunkte</label><select id="ms" style="${SEL}">${opt([[501, '501'], [301, '301'], [170, '170'], [701, '701'], [1001, '1001'], ['x', 'Eigene …']], 501)}</select><input id="cust" type="number" min="11" max="1001" placeholder="z. B. 401" hidden style="margin-top:6px"></div>
          <div><label for="ml">Legs (First to)</label><select id="ml" style="${SEL}">${opt([1, 2, 3, 4, 5, 6, 7, 9, 11].map(n => [n, n + (n === 1 ? ' Leg' : ' Legs')]), 3)}</select></div>
          <div><label for="mi">In</label><select id="mi" style="${SEL}">${opt([['straight', 'Straight In'], ['double', 'Double In']], 'straight')}</select></div>
          <div><label for="mo">Out</label><select id="mo" style="${SEL}">${opt([['double', 'Double Out'], ['single', 'Single Out'], ['master', 'Master Out']], 'double')}</select></div>
          <div><label for="mset">Sets</label><select id="mset" style="${SEL}">${opt([[0, 'ohne Sets'], [2, 'First to 2 Sets'], [3, 'First to 3 Sets'], [4, 'First to 4 Sets'], [5, 'First to 5 Sets']], 0)}</select></div>
          <div><label for="mst">Anwurf</label><select id="mst" style="${SEL}">${opt([[0, 'Seite 1'], [1, 'Seite 2'], ['r', 'Zufall']], 0)}</select></div>
        </div>
        <p class="note" style="margin-top:12px">Bei Sets gilt „Legs“ pro Set. Double In wird nicht geprüft – zählt erst ab dem ersten Doppel.</p>
        <div class="row" style="margin-top:16px"><button class="btn" type="submit">Match starten</button></div></div></form>`;
  const teamForm = (me, other) => `<form class="grid g2" id="ft">
      <div class="card"><h3>Euer Team</h3><label>Spieler 1</label>${pSel('t1', me)}<label>Spieler 2</label>${pSel('t2', other)}
        <p class="note" style="margin-top:12px">Ihr werft abwechselnd – wie im Doppel. Eingabe pro Aufnahme als Gesamtpunktzahl.</p></div>
      <div class="card"><h3>Übung</h3><label for="tg">Doppel-Training</label><select id="tg" style="${SEL}">${opt([['bot', 'Team gegen Bot (X01)'], ['team2', 'Team gegen Team (X01)'], ['relay', 'Checkout-Staffel'], ['tscore', 'Team-Scoring']], 'bot')}</select>
        <div id="tT2" hidden><label>Gegner-Team · Spieler 1</label>${pSel('u1', undefined)}<label>Gegner-Team · Spieler 2</label>${pSel('u2', undefined)}
          <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><label for="t2s">Start</label><select id="t2s" style="${SEL}">${opt([[501, '501'], [301, '301'], [701, '701'], [170, '170']], 501)}</select></div><div><label for="t2l">Legs</label><select id="t2l" style="${SEL}">${opt([1, 2, 3, 4, 5].map(n => [n, 'First to ' + n]), 2)}</select></div></div>
          <p class="note" style="margin-top:8px">Doppel gegen Doppel: Beide Teams werfen abwechselnd, die Partner wechseln sich ab.</p></div>
        <div id="tBot"><div class="grid" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><label for="tbl">Bot</label><select id="tbl" style="${SEL}">${opt(DT.BOTLV.map(x => [x[0], 'Ø ' + x[0]]), 60)}</select></div><div><label for="tbs">Start</label><select id="tbs" style="${SEL}">${opt([[501, '501'], [301, '301'], [701, '701']], 501)}</select></div><div><label for="tbleg">Legs</label><select id="tbleg" style="${SEL}">${opt([1, 2, 3, 4, 5].map(n => [n, 'First to ' + n]), 2)}</select></div></div><p class="note" style="margin-top:8px">Ihr spielt als Doppel gegen einen Computer – ideal zum Einspielen fürs Ligadoppel.</p></div>
        <div id="tRel" hidden><div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><label for="trr">Bereich</label><select id="trr" style="${SEL}">${opt([['41-80', '41–80'], ['61-100', '61–100'], ['81-130', '81–130']], '61-100')}</select></div><div><label for="trc">Checkouts</label><select id="trc" style="${SEL}">${opt([[10, '10'], [15, '15'], [20, '20']], 10)}</select></div></div><p class="note" style="margin-top:8px">Pro Checkout zwei Aufnahmen: erst der eine, dann der andere. Check in der ersten Aufnahme = 2 Punkte, in der zweiten = 1 Punkt.</p></div>
        <div id="tSc" hidden><label for="tsv">Aufnahmen pro Spieler</label><select id="tsv" style="${SEL}">${opt([[10, '10'], [15, '15'], [20, '20']], 10)}</select><p class="note" style="margin-top:8px">Ihr scort abwechselnd – gemessen wird euer Team-Schnitt.</p></div>
        <div class="row" style="margin-top:16px"><button class="btn" type="submit">Training starten</button></div></div></form>`;

  function begin(cfg, el) {
    M = { cfg, inputs: [], at: Date.now() }; inp = ''; ask = null; saved = false; persist(); render(el);
    const st = state(); if (cfg.mode === 'x01') DT.Voice.say((cfg.sides[st.turn].players[st.pi[st.turn]] || {}).name + ', Game on');
  }

  /* ---------- Spielen ---------- */
  const keypad = () => `<div class="keys" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="del">⌫</button><button data-n="0">0</button><button data-n="ok" style="background:linear-gradient(135deg,#16b97a,#2fdc98);color:#fff">OK</button></div>
    <div class="row" style="margin-top:8px">${[26, 41, 45, 60, 81, 85, 100, 140, 180].map(v => `<button class="btn2 sm" data-q="${v}">${v}</button>`).join('')}</div>`;
  const pStat = P => ({ avg: P.darts ? (P.pts / P.darts * 3).toFixed(1) : '–', f9: P.f9d ? (P.f9p / P.f9d * 3).toFixed(1) : '–', co: P.coCh ? Math.round(P.co / P.coCh * 100) + ' %' : '–' });

  function play(el) {
    const cfg = M.cfg, st = state();
    if (cfg.mode === 'relay') return playRelay(el, st);
    if (cfg.mode === 'tscore') return playScore(el, st);
    const cur = st.turn, curP = cfg.sides[cur].players[st.pi[cur]] || {}, rest = st.rem[cur];
    const v = inp === '' ? null : +inp, bad = v != null && (v > 180 || IMPOS.includes(v)), isOut = v != null && v === rest && canFinish(rest, cfg.out), isBust = v != null && !bad && !isOut && (rest - v < 0 || rest - v === 0 || (cfg.out !== 'single' && rest - v === 1));
    const last = st.log.slice(-1)[0];
    if (st.done) return finish(el, st);
    const lg = st.log.filter(x => x.leg === st.legNo), vs = [0, 1].map(s => lg.filter(x => x.s === s));
    const sideAvg = s => { const P0 = cfg.sides[s].players.map((_, i) => st.ps[s + '-' + i]), pts = P0.reduce((a, p) => a + p.pts, 0), dr = P0.reduce((a, p) => a + p.darts, 0); return dr ? (pts / dr * 3).toFixed(2).replace('.', ',') : '–' };
    const legAvg = s => { const d = vs[s].reduce((a, x) => a + x.darts, 0), p = vs[s].reduce((a, x) => a + (x.bust ? 0 : x.score), 0); return d ? (p / d * 3).toFixed(2).replace('.', ',') : '–' };
    const best = s => { const b = cfg.sides[s].players.map((_, i) => st.ps[s + '-' + i].best).filter(Boolean); return b.length ? Math.min(...b) + ' D' : '–' };
    const rows = Math.max(vs[0].length, vs[1].length), cum = [0, 0], sheet = [`<div class="sr"><i></i><b>${cfg.start}</b><em>0</em><i></i><b>${cfg.start}</b></div>`];
    for (let i = 0; i < rows; i++) { const c = [0, 1].map(s => { const x = vs[s][i]; if (!x) return ['', '']; cum[s] += x.darts; return [x.bust ? '<s>' + x.score + '</s>' : x.out ? '<u>' + x.score + '</u>' : x.score, x.bust ? x.rest : x.rest - x.score] });
      sheet.push(`<div class="sr"><i>${c[0][0]}</i><b>${c[0][1]}</b><em>${Math.max(cum[0], cum[1])}</em><i>${c[1][0]}</i><b>${c[1][1]}</b></div>`) }
    const nmLine = s => { const sd = cfg.sides[s]; return sd.players.length > 1 ? `<small>${sd.players.map((p, i) => i === st.pi[s] ? '▸ ' + esc(p.name) : esc(p.name)).join(' · ')}</small>` : '' };
    const hint = bad ? 'Nicht mit 3 Darts möglich' : isOut ? 'Checkout! ✓ drücken' : isBust ? 'Überworfen – zählt 0' : canFinish(rest, cfg.out) && cfg.out === 'double' && coWay(rest) ? 'Weg: ' + coWay(rest) : '';
    el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="tag b">${cfg.tour ? esc(cfg.tour.title || 'Turnier') + ' · ' : ''}${cfg.kind === 'training' ? 'Doppel-Training' : cfg.form === 'double' ? 'Doppel' : cfg.form === 'bot' ? 'Gegen Bot' : 'Einzel'} · ${cfg.start} · ${{ double: 'Double', single: 'Single', master: 'Master' }[cfg.out]} Out · First to ${cfg.legs}${cfg.sets ? ' · Sets ' + cfg.sets : ''}</span><div class="row">${document.documentElement.requestFullscreen ? '<button class="btn2 sm" id="mFs">Vollbild</button>' : ''}<button class="btn2 sm" id="mQuit">Abbrechen</button></div></div>
      ${cfg.tour && cfg.tour.writer ? `<p class="note" style="margin:-4px 0 10px">Schreiber: <b style="color:var(--ink)">${esc(cfg.tour.writer)}</b></p>` : ''}
      <div class="sb"><div class="sbL">
        <div class="sbHead">${[0, 1].map(s => `<div class="${st.turn === s ? 'on' : ''}"><span>${st.turn === s ? '▶ ' : ''}${esc(cfg.sides[s].name)}</span>${nmLine(s)}</div>`).join('')}</div>
        <div class="sbTop"><div class="sbRem${st.turn === 0 ? ' on' : ''}">${st.rem[0]}</div><div class="sbLegs">${cfg.sets ? `<small>Sets</small><b>${st.sets[0]} - ${st.sets[1]}</b>` : ''}<small>Legs</small><b>${st.legs[0]} - ${st.legs[1]}</b></div><div class="sbRem${st.turn === 1 ? ' on' : ''}">${st.rem[1]}</div></div>
        <div class="sbStats">${[0, 1].map(s => `<div><small>Spiel</small>Ø ${sideAvg(s)}</div><div><small>Leg</small>Ø ${legAvg(s)}</div><div><small>Best</small>${best(s)}</div>`).join('')}</div>
        <div class="sbSheet" id="sbSheet">${sheet.join('')}</div></div><div class="sbR">
        ${DT.AD.state === 'an' ? `<div class="chips" style="padding:8px">${adBuf.map(d => `<span>${DT.nm(d)}</span>`).join('') || '<span class="note" style="background:none;font:14px Inter">Autodarts verbunden – Darts kommen automatisch</span>'}</div>` : ''}
        <div class="sbIn"><div class="sbVal${bad ? ' bad' : ''}">${inp === '' ? `<span>${esc(curP.name || '')}: Score eingeben …</span>` : esc(inp)}${hint ? `<small>${esc(hint)}</small>` : ''}</div><button id="mUndo"${M.inputs.length ? '' : ' disabled'}>Rückgängig</button><button id="mRest"${canFinish(rest, cfg.out) ? '' : ' disabled'}>Rest-Score</button></div>
        ${ask ? `<div class="sbAsk"><b>Mit wie vielen Darts gecheckt?</b><div class="row" style="margin-top:12px;justify-content:center">${[1, 2, 3].filter(n => n >= minDarts(rest)).map(n => `<button class="btn" data-dc="${n}">${n} Dart${n > 1 ? 's' : ''}</button>`).join('')}<button class="btn2" data-dc="x">Zurück</button></div></div>`
        : `<div class="sbPad"><div class="sbQ">${[26, 81, 83, 41, 85, 95, 45, 100, 121, 60, 140, 180].map(v => `<button data-q="${v}">${v}</button>`).join('')}</div><div class="sbN">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="del">‹</button><button data-n="0">0</button><button data-n="ok" class="ok">✓</button></div></div>`}
        <div class="sbFoot"><button id="mZero">0 / Bust</button></div>
      </div></div>
      <div style="margin-top:16px">${statTable(cfg, st)}</div>`;
    const sh = el.querySelector('#sbSheet'); if (sh) sh.scrollTop = sh.scrollHeight;
    bindPlay(el, rest, cfg);
  }
  const statTable = (cfg, st) => { const keys = Object.keys(st.ps).filter(k => !st.ps[k].bot || true);
    return `<div class="card scroll"><h3>Statistik</h3><table style="margin-top:8px"><thead><tr><th>Spieler</th><th>Ø</th><th>First 9</th><th>180</th><th>140+</th><th>100+</th><th>Höchstes Finish</th><th>Checkout</th></tr></thead><tbody>
      ${keys.map(k => { const P = st.ps[k], x = pStat(P); return `<tr><td>${esc(P.name)}</td><td>${x.avg}</td><td>${x.f9}</td><td>${P.n180}</td><td>${P.n140}</td><td>${P.n100}</td><td>${P.hi || '–'}</td><td>${x.co}</td></tr>` }).join('')}</tbody></table></div>` };

  function bindPlay(el, rest, cfg) {
    const q = s => el.querySelector(s);
    const submit = curSubmit = (v, d) => {
      if (v > 180 || IMPOS.includes(v)) return;
      const st0 = state(), isOut = v === rest && canFinish(rest, cfg.out);
      if (isOut && d == null && minDarts(rest) < 3) { ask = v; play(el); return }
      M.inputs.push({ v, d: isOut ? (d || 3) : undefined }); inp = ''; ask = null; adBuf = []; persist();
      const st = state(), V = DT.Voice;
      if (cfg.tour) DT.Tour.live(cfg.tour, st);
      if (isOut) V.say('Game shot' + (st.done ? ' and the match' : ''));
      else { const lastH = st0; V.say(v === 0 || (rest - v < 2 && cfg.out !== 'single') || rest - v < 0 ? 'No score' : v) }
      if (!st.done) { const r = st.rem[st.turn], nm = (cfg.sides[st.turn].players[st.pi[st.turn]] || {}).name; if (canFinish(r, cfg.out) && !cfg.sides[st.turn].bot) V.say(nm + ', du brauchst ' + r) }
      play(el);
    };
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const n = b.dataset.n; if (n === 'del') inp = inp.slice(0, -1); else if (n === 'ok') { if (inp !== '') return submit(+inp) } else if (inp.length < 3) inp = (inp + n).replace(/^0+(?=\d)/, ''); play(el) });
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => submit(+b.dataset.q));
    el.querySelectorAll('[data-dc]').forEach(b => b.onclick = () => { if (b.dataset.dc === 'x') { ask = null; play(el); return } submit(ask, +b.dataset.dc) });
    const r = q('#mRest'); if (r) r.onclick = () => submit(rest);
    q('#mZero').onclick = () => submit(0);
    const fs = q('#mFs'); if (fs) fs.onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().then(() => { try { screen.orientation.lock('landscape').catch(() => {}) } catch (e) {} }).catch(() => {}) };
    q('#mUndo').onclick = () => { M.inputs.pop(); inp = ''; ask = null; persist(); play(el) };
    let qs = 0; q('#mQuit').onclick = () => { if (!qs) { qs = 1; q('#mQuit').textContent = 'Wirklich abbrechen?'; return } M = null; persist(); render(el) };
  }

  /* Tastatur am PC */
  document.addEventListener('keydown', e => {
    if (!M || !document.getElementById('v-spiel').classList.contains('on') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const el = document.getElementById('matchRoot'), b = k => el.querySelector(`[data-n="${k}"]`);
    if (/^\d$/.test(e.key)) b(e.key) && b(e.key).click(); else if (e.key === 'Backspace') { e.preventDefault(); b('del') && b('del').click() } else if (e.key === 'Enter') { e.preventDefault(); b('ok') && b('ok').click() }
  });

  function playRelay(el, st) {
    const cfg = M.cfg, team = cfg.sides[0];
    if (st.done) return finish(el, st);
    const curP = team.players[st.cur], v = inp === '' ? null : +inp;
    el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:14px"><span class="tag b">Checkout-Staffel · ${esc(team.name)}</span><div class="row"><button class="btn2 sm" id="mUndo"${M.inputs.length ? '' : ' disabled'}>Rückgängig</button><button class="btn2 sm" id="mQuit">Abbrechen</button></div></div>
      <div class="grid g2"><div class="panel"><p class="eyebrow">Checkout ${st.i + 1} von ${cfg.count} · Aufnahme ${st.att + 1}/2 · <b style="color:var(--ink)">${esc(curP.name)}</b></p>
        <div class="big" style="margin:8px 0">${st.rem}</div>${coWay(st.rem) ? `<div class="botline" style="color:var(--grn);background:rgba(47,220,152,.1)">${esc(coWay(st.rem))}</div>` : ''}
        <div class="stats"><div><b>${st.pts}</b><span>Punkte</span></div><div><b>${st.ok}/${st.i}</b><span>gecheckt</span></div><div><b>${esc(team.players[1 - st.cur].name)}</b><span>danach</span></div></div>
        <p class="eyebrow">Eingabe</p><div class="big" style="font-size:44px;margin:4px 0 10px">${inp === '' ? '<span style="opacity:.25">0</span>' : esc(inp)}</div>${keypad()}
        <div class="row" style="margin-top:10px"><button class="btn sm" id="mRest">Gecheckt (${st.rem})</button><button class="btn2 sm" id="mZero">0 / Bust</button></div></div>
      <div class="card"><h3>So geht's</h3><p class="note" style="margin-top:8px">Pro Checkout habt ihr zwei Aufnahmen – erst der eine, dann der andere. Check in der ersten Aufnahme = 2 Punkte, in der zweiten = 1 Punkt. Wer anfängt, wechselt bei jedem neuen Checkout.</p>
        ${st.ps.map(p => `<p style="margin-top:12px"><b>${esc(p.name)}</b> · ${p.co} Checks bei ${p.tries} Aufnahmen</p>`).join('')}</div></div>`;
    bindSimple(el, () => st.rem);
  }
  function playScore(el, st) {
    const cfg = M.cfg, team = cfg.sides[0];
    if (st.done) return finish(el, st);
    const n = team.players.length, avg = st.k ? (st.tot / st.k).toFixed(1) : '–';
    el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:14px"><span class="tag b">Team-Scoring · ${esc(team.name)}</span><div class="row"><button class="btn2 sm" id="mUndo"${M.inputs.length ? '' : ' disabled'}>Rückgängig</button><button class="btn2 sm" id="mQuit">Abbrechen</button></div></div>
      <div class="grid g2"><div class="panel"><p class="eyebrow">Aufnahme ${Math.floor(st.k / n) + 1} von ${cfg.visits} · <b style="color:var(--ink)">${esc(team.players[st.cur].name)}</b></p>
        <div class="big" style="margin:8px 0">${inp === '' ? '<span style="opacity:.25">0</span>' : esc(inp)}</div>
        <div class="stats"><div><b>${avg}</b><span>Team-Ø</span></div><div><b>${st.tot}</b><span>Punkte</span></div><div><b>${st.k}/${cfg.visits * n}</b><span>Aufnahmen</span></div></div>${keypad()}</div>
      <div class="card"><h3>Spieler</h3>${st.ps.map(p => `<p style="margin-top:10px"><b>${esc(p.name)}</b> · Ø ${p.visits ? (p.pts / p.visits).toFixed(1) : '–'} · ${p.n180}× 180 · ${p.n140}× 140+ · ${p.n100}× 100+</p>`).join('')}</div></div>`;
    bindSimple(el, null);
  }
  function bindSimple(el, restFn) {
    const q = s => el.querySelector(s);
    const submit = v => { if (v > 180 || IMPOS.includes(v)) return; M.inputs.push({ v }); inp = ''; persist(); DT.Voice.say(v); play(el) };
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const n = b.dataset.n; if (n === 'del') inp = inp.slice(0, -1); else if (n === 'ok') { if (inp !== '') return submit(+inp) } else if (inp.length < 3) inp = (inp + n).replace(/^0+(?=\d)/, ''); play(el) });
    el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => submit(+b.dataset.q));
    const r = q('#mRest'); if (r && restFn) r.onclick = () => submit(restFn());
    const z = q('#mZero'); if (z) z.onclick = () => submit(0);
    q('#mUndo').onclick = () => { M.inputs.pop(); inp = ''; persist(); play(el) };
    let qs = 0; q('#mQuit').onclick = () => { if (!qs) { qs = 1; q('#mQuit').textContent = 'Wirklich abbrechen?'; return } M = null; persist(); render(el) };
  }

  /* ---------- Ende, Speichern ---------- */
  function summary(st) {
    const cfg = M.cfg;
    if (cfg.mode === 'relay') return { score: st.pts + ' Punkte', txt: st.ok + '/' + cfg.count + ' Checkouts · ' + st.pts + ' Punkte', players: st.ps.map(p => ({ id: p.id, name: p.name, co: p.co, tries: p.tries })), winner: null };
    if (cfg.mode === 'tscore') return { score: 'Ø ' + (st.tot / st.k).toFixed(1), txt: 'Team-Ø ' + (st.tot / st.k).toFixed(1) + ' · ' + st.tot + ' Punkte', players: st.ps.map(p => ({ id: p.id, name: p.name, avg: +(p.pts / Math.max(1, p.visits)).toFixed(1), n180: p.n180, n140: p.n140, n100: p.n100 })), winner: null };
    const sc = cfg.sets ? st.sets[0] + ':' + st.sets[1] + ' Sets' : st.legs[0] + ':' + st.legs[1];
    return { score: sc, txt: cfg.sides[st.winner].name + ' gewinnt ' + sc, winner: st.winner,
      players: Object.values(st.ps).filter(p => !p.bot).map(p => ({ id: p.id, name: p.name, side: p.side, avg: p.darts ? +(p.pts / p.darts * 3).toFixed(2) : 0, f9: p.f9d ? +(p.f9p / p.f9d * 3).toFixed(2) : 0, darts: p.darts, n180: p.n180, n140: p.n140, n100: p.n100, hi: p.hi, co: p.co, coCh: p.coCh, legs: p.legs, best: p.best, won: p.side === st.winner })) };
  }
  async function save(st) {
    if (saved) return; saved = true;
    const cfg = M.cfg, sm = summary(st), me = S.user && S.user.id, mine = sm.players.find(p => p.id && p.id === me);
    // eigene Statistik
    if (S.P && (mine || cfg.kind === 'training')) {
      const txt = cfg.mode === 'x01' ? (mine ? (mine.won ? 'Sieg ' : 'Niederlage ') : '') + sm.score + ' · Ø ' + (mine ? mine.avg.toFixed(1) : '–') + ' · ' + cfg.start : sm.txt;
      S.P.hist.push({ g: cfg.kind === 'training' ? 'team' : 'match', d: Date.now(), v: mine && mine.avg ? mine.avg : 0, txt, sk: 'sc', darts: mine ? mine.darts : 0 });
      S.P.xp = (S.P.xp || 0) + 15; DT.Tasks.check(S.P); S.save();
    }
    if (S.user && S.user.cloud && S.sb) {
      const r = await S.queue({ t: 'insert', table: 'am_matches', row: { club_id: S.club ? S.club.id : null, kind: cfg.kind, mode: (cfg.tour ? 'tour-' : '') + (cfg.mode === 'x01' ? cfg.form + '-' + cfg.start : cfg.form), settings: { start: cfg.start, in: cfg.in, out: cfg.out, legs: cfg.legs, sets: cfg.sets, count: cfg.count, visits: cfg.visits }, sides: cfg.sides.map(s => ({ name: s.name, bot: s.bot || null, players: s.players.map(p => ({ id: p.id || null, name: p.name })) })), winner: sm.winner, score: sm.score, stats: { players: sm.players, txt: sm.txt } } }).catch(e => { saved = false; throw e });
      if (r && r.queued) return 'queued';
    }
  }
  function finish(el, st) {
    const cfg = M.cfg, sm = summary(st);
    el.innerHTML = `<div class="hello"><div><span class="tag g">${cfg.kind === 'training' ? 'Doppel-Training beendet' : 'Match beendet'}</span><h2 style="margin-top:10px">${cfg.mode === 'x01' ? esc(cfg.sides[st.winner].name) + ' gewinnt' : esc(sm.score)}</h2><p class="mut" style="margin-top:6px">${cfg.mode === 'x01' ? esc(sm.score) + ' · ' + cfg.start : esc(sm.txt)}</p></div></div>
      <div id="tourMsg" style="margin-bottom:10px"></div><div id="saveMsg" style="margin-bottom:14px"></div>
      ${cfg.mode === 'x01' ? statTable(cfg, st) : ''}
      <div class="row" style="margin-top:16px">${cfg.tour ? '<button class="btn" id="toTour">' + (cfg.tour.board ? 'Zurück zum Board' : 'Zurück zum Turnier') + '</button>' : '<button class="btn" id="again">Revanche</button><button class="btn2" id="newM">Neues Spiel</button>'}${S.club && !cfg.tour ? '<a class="btn2" href="#verein">Zum Verein</a>' : ''}</div>`;
    if (cfg.tour && !M.reported) { M.reported = true; persist(); DT.Tour.result(cfg.tour, sm, st).then(r => { const m = el.querySelector('#tourMsg'); if (m) m.innerHTML = r === 'queued' ? '<div class="msg">Offline – das Ergebnis wird ins Turnier übertragen, sobald wieder Internet da ist.</div>' : '<div class="msg">Ergebnis ins Turnier übertragen.</div>' }).catch(e => { M.reported = false; persist(); const m = el.querySelector('#tourMsg'); if (m) m.innerHTML = `<div class="msg e">Turnier-Ergebnis nicht übertragen: ${esc(e.message || e)} – bitte im Leitstand von Hand eintragen.</div>` }) }
    DT.Voice.say(cfg.mode === 'x01' ? cfg.sides[st.winner].name + ' gewinnt ' + sm.score : sm.score);
    save(st).then(q => { const m = el.querySelector('#saveMsg'); if (m) m.innerHTML = q === 'queued' ? '<div class="msg">Offline gespeichert – wird übertragen, sobald wieder Internet da ist.</div>' : `<div class="msg">${S.user && S.user.cloud ? 'Gespeichert' + (S.club ? ' – sichtbar für ' + esc(S.club.name) : '') + '.' : 'In deiner Statistik gespeichert.'}</div>` })
      .catch(e => { const m = el.querySelector('#saveMsg'); if (m) m.innerHTML = `<div class="msg e">Speichern fehlgeschlagen: ${esc(e.message || e)}</div>` });
    if (cfg.tour) { el.querySelector('#toTour').onclick = () => { const t = cfg.tour; M = null; persist(); location.hash = DT.Tour.back(t) }; if (cfg.tour.board) setTimeout(() => { if (M && M.cfg.tour && M.reported && document.getElementById('v-spiel').classList.contains('on')) { const t = M.cfg.tour; M = null; persist(); location.hash = DT.Tour.back(t) } }, 12000); return }
    el.querySelector('#again').onclick = () => { const c = Object.assign({}, cfg, { seed: 1 + Math.floor(Math.random() * 2e9) }); if (c.mode === 'x01') c.starter = 1 - (c.starter || 0); M = { cfg: c, inputs: [], at: Date.now() }; saved = false; persist(); play(el) };
    el.querySelector('#newM').onclick = () => { M = null; persist(); render(el) };
  }

  /* ---------- Vereinsübersicht: letzte Matches & Tabelle ---------- */
  async function clubCard() {
    if (!S.club || !S.sb) return '';
    const { data } = await S.sb.from('am_matches').select('*').eq('club_id', S.club.id).eq('kind', 'match').order('created_at', { ascending: false }).limit(100);
    const ms = data || [], tab = {};
    ms.forEach(m => (m.stats.players || []).forEach(p => { if (!p.id) return; const t = tab[p.id] = tab[p.id] || { name: p.name, n: 0, w: 0, pts: 0, d: 0, n180: 0, hi: 0 }; t.n++; if (p.won) t.w++; t.pts += (p.avg || 0) * (p.darts || 0) / 3; t.d += p.darts || 0; t.n180 += p.n180 || 0; t.hi = Math.max(t.hi, p.hi || 0) }));
    const rows = Object.values(tab).sort((a, b) => b.w - a.w || (b.pts / Math.max(1, b.d)) - (a.pts / Math.max(1, a.d)));
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>Matches im Verein</h3><a class="btn sm" href="#spiel">Match starten</a></div>
      ${rows.length ? `<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Spieler</th><th>Spiele</th><th>Siege</th><th>Ø</th><th>180</th><th>Höchstes</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td><td>${r.n}</td><td>${r.w}</td><td>${r.d ? (r.pts / r.d * 3).toFixed(1) : '–'}</td><td>${r.n180}</td><td>${r.hi || '–'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note" style="margin-top:8px">Noch keine Matches gespielt.</p>'}
      ${ms.length ? `<p class="eyebrow" style="margin-top:14px">Letzte Spiele</p>${ms.slice(0, 6).map(m => `<p style="margin-top:6px;font-size:15px">${new Date(m.created_at).toLocaleDateString('de-DE')} · ${esc(m.sides.map(s => s.name).join(' gegen '))} · <b>${esc(m.score)}</b></p>`).join('')}` : ''}</div>`;
  }

  /* Elo-Rangliste aus allen Vereinsmatches */
  async function eloData() {
    if (!S.club || !S.sb) return {};
    const { data } = await S.sb.from('am_matches').select('sides,winner,stats,created_at,mode').eq('club_id', S.club.id).not('winner', 'is', null).order('created_at', { ascending: true }).limit(1000);
    const R = {}, N = {};
    const get = p => { if (!R[p.id]) { R[p.id] = { name: p.name, elo: 1000, n: 0, w: 0, last: 0 } } return R[p.id] };
    (data || []).forEach(m => {
      if (!m.sides || m.sides.length !== 2 || m.sides.some(s => s.bot)) return;
      const ids = m.sides.map(s => s.players.filter(p => p.id)); if (ids.some(a => !a.length)) return;
      const avg = a => a.reduce((s, p) => s + get(p).elo, 0) / a.length, ra = avg(ids[0]), rb = avg(ids[1]);
      const ea = 1 / (1 + 10 ** ((rb - ra) / 400)), sa = m.winner === 0 ? 1 : 0, k = 32 / Math.max(1, ids[0].length);
      ids[0].forEach(p => { const r = get(p); r.elo += k * (sa - ea); r.n++; if (sa) r.w++; r.last = k * (sa - ea) });
      ids[1].forEach(p => { const r = get(p); r.elo += k * ((1 - sa) - (1 - ea)); r.n++; if (!sa) r.w++; r.last = k * ((1 - sa) - (1 - ea)) });
    });
    return R;
  }
  const eloMap = async () => new Map(Object.entries(await eloData()).map(([k, v]) => [k, v.elo]));
  async function eloCard() {
    if (!S.club || !S.sb) return '';
    const R = await eloData(), rows = Object.entries(R).sort((a, b) => b[1].elo - a[1].elo);
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>Vereinsrangliste</h3><span class="tag n">Elo · Start 1000</span></div>
      ${rows.length ? `<div class="scroll" style="margin-top:10px"><table><thead><tr><th>#</th><th>Spieler</th><th>Punkte</th><th>Spiele</th><th>Siege</th><th>Zuletzt</th></tr></thead><tbody>${rows.map(([id, r], i) => `<tr${S.user && id === S.user.id ? ' style="color:var(--red);font-weight:600"' : ''}><td>${i + 1}.</td><td>${esc(r.name)}</td><td><b>${Math.round(r.elo)}</b></td><td>${r.n}</td><td>${r.w}</td><td><span class="chg ${r.last >= 0 ? 'up' : 'dn'}">${r.last >= 0 ? '+' : '−'}${Math.abs(Math.round(r.last))}</span></td></tr>`).join('')}</tbody></table></div>
        <p class="note" style="margin-top:8px">Zählt alle Einzel-, Doppel- und Turnierspiele zwischen Vereinsmitgliedern (ohne Gäste und Bot). Siege gegen Stärkere bringen mehr Punkte.</p>` : '<p class="note" style="margin-top:8px">Noch keine gewerteten Spiele. Gewertet werden Matches zwischen angemeldeten Vereinsmitgliedern.</p>'}</div>`;
  }
  const startCfg = cfg => { M = { cfg: Object.assign({ seed: 1 + Math.floor(Math.random() * 2e9) }, cfg), inputs: [], at: Date.now() }; inp = ''; ask = null; saved = false; persist(); location.hash = 'spiel'; if (document.getElementById('v-spiel').classList.contains('on')) render(document.getElementById('matchRoot')) };
  /* Autodarts als Zusatz: Darts sammeln und Aufnahme automatisch eintragen */
  let adBuf = [], curSubmit = null;
  function dart(d) {
    if (!M || M.cfg.mode !== 'x01' || !curSubmit || ask) return;
    const st = state(); if (st.done || M.cfg.sides[st.turn].bot) return;
    adBuf.push(d); const rest = st.rem[st.turn], sum = adBuf.reduce((a, x) => a + DT.val(x), 0), left = rest - sum, out = M.cfg.out;
    const fin = left === 0 && (out === 'single' || d.m === 2 || (out === 'master' && d.m === 3));
    const bust = left < 0 || (out !== 'single' && left === 1) || (left === 0 && !fin);
    if (fin) curSubmit(rest, adBuf.length); else if (bust) curSubmit(0); else if (adBuf.length >= 3) curSubmit(sum);
    else { const el = document.getElementById('matchRoot'); if (el && document.getElementById('v-spiel').classList.contains('on')) play(el) }
  }
  DT.Match = { dart, eloMap, tour: () => M && M.cfg.tour, render: el => render(el), clubCard, eloCard, startCfg, active: () => !!M, members: async () => { await loadMembers(); return clubMembers }, SEL, opt };
})();
