/* ArrowMind – Vereinsturniere Gruppenphase, K.-o., Boards mit Leitstand und Board-Bildschirm */
(() => {
  const S = DT.Store;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const ok = () => !!(S.user && S.user.cloud && S.sb);
  const LET = 'ABCDEFGHIJKLMNOP';

  /* ---------- Regeln ---------- */
  const TIEBREAK = { diff: 'Leg-Differenz', h2h: 'Direkter Vergleich', lf: 'Gewonnene Legs', wins: 'Siege', avg: '3-Dart-Average' };
  const KO_KEYS = [['early', 'Frühe Runden'], ['r16', 'Achtelfinale'], ['qf', 'Viertelfinale'], ['sf', 'Halbfinale'], ['final', 'Finale'], ['third', 'Spiel um Platz 3']];
  const SEED_G = { random: 'Ausgelost', ranked: 'Nach Vereinsrangliste (Topf-System)' };
  const SEED_KO_G = { cross: 'Über Kreuz nach Gruppenplatz', ranked: 'Nach Leistung in der Gruppe', random: 'Ausgelost' };
  const SEED_KO = { random: 'Ausgelost', ranked: 'Nach Vereinsrangliste' };
  const MODE = { groups_ko: 'Gruppenphase, danach K.-o.', ko: 'Nur K.-o.', groups: 'Nur Gruppenphase (Jeder gegen Jeden)', league: 'Liga-Spieltag' };
  const KOT = { single: 'Einfaches K.-o.', double: 'Doppel-K.-o. (Gewinner- und Verliererrunde)' };
  const WRITER = { loser: 'Verlierer des letzten Spiels am Board', free: 'Wer gerade frei ist (gleichmäßig verteilt)', off: 'Keine Schreiber einteilen' };
  const GM = { start: 501, in: 'straight', out: 'double', legs: 2, sets: 0 };
  const rulesOf = d => {
    const r = (d && d.rules) || {}, g = r.groups || {}, k = r.ko || {};
    return { mode: (d && d.mode) || 'groups_ko',
      groups: { by: g.by || 'size', size: Math.max(3, +(g.size || 4)), count: Math.max(1, +(g.count || 2)), seeding: g.seeding || 'random', double: !!g.double,
        points: { win: +(g.points && g.points.win != null ? g.points.win : 2), loss: +(g.points && g.points.loss != null ? g.points.loss : 0) },
        tiebreak: g.tiebreak && g.tiebreak.length ? g.tiebreak : ['diff', 'lf', 'h2h'], advance: Math.max(1, +(g.advance || 2)), lucky: Math.max(0, +(g.lucky || 0)), game: Object.assign({}, GM, g.game) },
      ko: { type: k.type === 'double' ? 'double' : 'single', seeding: k.seeding || ((d && d.mode) === 'ko' ? 'random' : 'cross'), third: !!k.third, game: Object.assign({}, GM, { legs: 3 }, k.game), rounds: k.rounds || {} } };
  };
  const koKey = (round, total) => ['final', 'sf', 'qf', 'r16'][total - round] || 'early';
  const koGame = (R, round, total, third) => { const base = R.ko.game, o = R.ko.rounds[third ? 'third' : koKey(round, total)]; if (!o || !(+o.legs)) return Object.assign({}, base); return Object.assign({}, base, { legs: +o.legs, sets: +o.sets || 0 }) };
  const roundName = (round, total) => ['Finale', 'Halbfinale', 'Viertelfinale', 'Achtelfinale'][total - round] || 'Runde ' + round;
  const gameText = g => `${g.start}${g.in === 'double' ? ' · Double In' : ''} · ${{ double: 'Double', single: 'Single', master: 'Master' }[g.out] || 'Double'} Out · ${g.sets ? 'First to ' + g.sets + ' Sets (je ' + g.legs + ' Legs)' : 'First to ' + g.legs + (g.legs === 1 ? ' Leg' : ' Legs')}`;

  /* ---------- Spielplan ---------- */
  function roundRobin(ids) {
    const p = [...ids]; if (p.length % 2) p.push(null);
    const n = p.length, rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const ps = []; for (let i = 0; i < n / 2; i++) { const a = p[i], b = p[n - 1 - i]; if (a && b) ps.push(r % 2 ? [b, a] : [a, b]) }
      rounds.push(ps); p.splice(1, 0, p.pop());
    }
    return rounds;
  }
  const seedOrder = size => { let o = [1]; while (o.length < size) { const n = o.length * 2 + 1; o = o.flatMap(s => [s, n - s]) } return o };
  const nextPow2 = n => { let p = 1; while (p < n) p *= 2; return Math.max(2, p) };
  function standings(ms, ids, opts) {
    const PW = opts.points.win, PL = opts.points.loss, avg = id => +(opts.avg && opts.avg.get(id)) || 0;
    const t = new Map(ids.map(id => [id, { id, sp: 0, s: 0, n: 0, lf: 0, la: 0, pts: 0 }]));
    ms.forEach(m => { if (m.status !== 'done' || m.bye || !m.a || !m.b) return; const A = t.get(m.a), B = t.get(m.b); if (!A || !B) return;
      A.sp++; B.sp++; A.lf += m.legs_a; A.la += m.legs_b; B.lf += m.legs_b; B.la += m.legs_a;
      if (m.winner === m.a) { A.s++; B.n++; A.pts += PW; B.pts += PL } else { B.s++; A.n++; B.pts += PW; A.pts += PL } });
    const arr = [...t.values()].map(r => Object.assign(r, { diff: r.lf - r.la }));
    const h2h = (x, y) => { let px = 0, py = 0, lx = 0, ly = 0; ms.forEach(m => { if (m.status !== 'done' || !((m.a === x.id && m.b === y.id) || (m.a === y.id && m.b === x.id))) return; if (m.winner === x.id) px++; else if (m.winner === y.id) py++; lx += m.a === x.id ? m.legs_a : m.legs_b; ly += m.a === x.id ? m.legs_b : m.legs_a }); return (py - px) || (ly - lx) };
    const CR = { diff: (x, y) => y.diff - x.diff, lf: (x, y) => y.lf - x.lf, h2h, wins: (x, y) => y.s - x.s, avg: (x, y) => avg(y.id) - avg(x.id) };
    arr.sort((x, y) => { if (y.pts !== x.pts) return y.pts - x.pts; for (const k of opts.tiebreak) { const v = CR[k] ? CR[k](x, y) : 0; if (v) return v } return 0 });
    return arr;
  }
  const groupsOf = ms => { const g = new Map(); ms.filter(m => m.stage === 'group').forEach(m => { if (!g.has(m.group_no)) g.set(m.group_no, new Set()); g.get(m.group_no).add(m.a); g.get(m.group_no).add(m.b) }); return [...g.entries()].sort((a, b) => a[0] - b[0]).map(([no, s]) => ({ no, members: [...s].filter(Boolean) })) };
  function qualifiers(R, ms, avgMap) {
    const G = R.groups, opts = { points: G.points, tiebreak: G.tiebreak, avg: avgMap };
    const tables = groupsOf(ms).map(g => ({ no: g.no, rows: standings(ms.filter(m => m.stage === 'group' && m.group_no === g.no), g.members, opts) }));
    const list = []; for (let pl = 0; pl < G.advance; pl++) tables.forEach(tb => tb.rows[pl] && list.push(Object.assign({}, tb.rows[pl], { group: tb.no, place: pl })));
    const lucky = [];
    if (G.lucky) { const q = r => r.sp || 1, cand = tables.map(tb => tb.rows[G.advance] && Object.assign({}, tb.rows[G.advance], { group: tb.no, place: G.advance })).filter(Boolean);
      cand.sort((a, b) => b.pts / q(b) - a.pts / q(a) || b.diff / q(b) - a.diff / q(a) || b.lf / q(b) - a.lf / q(a)); lucky.push(...cand.slice(0, G.lucky)) }
    return { tables, list: list.concat(lucky), lucky: new Set(lucky.map(r => r.id)) };
  }
  function avoidSameGroup(seeds, size) {
    const order = seedOrder(size), pos = new Array(size); order.forEach((s, i) => { pos[s - 1] = i });
    const R = Math.log2(size), s = [...seeds], meet = (a, b) => Math.floor(Math.log2(pos[a] ^ pos[b])) + 1;
    const cost = () => { let c = 0; for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) if (s[a] && s[b] && s[a].group === s[b].group) c += 4 ** (R - meet(a, b)); return c };
    let best = cost(), imp = true;
    for (let g = 0; imp && g < 40; g++) { imp = false; for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) { if (!s[a] || !s[b] || s[a].place !== s[b].place || s[a].group === s[b].group) continue;[s[a], s[b]] = [s[b], s[a]]; const c = cost(); if (c < best) { best = c; imp = true } else[s[a], s[b]] = [s[b], s[a]] } }
    return s;
  }
  function koRows(tid, R, seeds) {
    const size = nextPow2(seeds.length), rounds = Math.log2(size), order = seedOrder(size), rows = [];
    for (let r = 1; r <= rounds; r++) { const cnt = size / 2 ** r; for (let s = 0; s < cnt; s++) { let a = null, b = null; if (r === 1) { a = seeds[order[2 * s] - 1] || null; b = seeds[order[2 * s + 1] - 1] || null } rows.push({ tournament_id: tid, stage: 'ko', round: r, slot: s, a, b, status: 'open', game: koGame(R, r, rounds) }) } }
    if (R.ko.third && rounds >= 2) rows.push({ tournament_id: tid, stage: 'ko3', round: rounds, slot: 0, a: null, b: null, status: 'open', game: koGame(R, rounds, rounds, true) });
    rows.filter(m => m.round === 1 && m.stage === 'ko' && (!m.a || !m.b) && (m.a || m.b)).forEach(m => { const w = m.a || m.b; Object.assign(m, { status: 'done', bye: true, winner: w }); const nx = rows.find(x => x.stage === 'ko' && x.round === 2 && x.slot === Math.floor(m.slot / 2)); if (nx) { if (m.slot % 2) nx.b = w; else nx.a = w } });
    return rows;
  }
  /* Doppel-K.-o.: Gewinnerrunde (wb), Verliererrunde (lb), großes Finale (gf). Jede Partie kennt ihr Ziel für Sieger und Verlierer. */
  function dkoRows(tid, R, seeds) {
    const size = Math.max(4, nextPow2(seeds.length)), k = Math.log2(size), LR = 2 * (k - 1), order = seedOrder(size);
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16) }));
    const mk = (stage, round, slot, game) => ({ id: uid(), tournament_id: tid, stage, round, slot, a: null, b: null, status: 'open', game });
    const W = [], L = [];
    for (let r = 1; r <= k; r++) W[r] = Array.from({ length: size / 2 ** r }, (_, i) => mk('wb', r, i, koGame(R, r, k)));
    for (let r = 1; r <= LR; r++) L[r] = Array.from({ length: size / 2 ** (Math.floor((r + 1) / 2) + 1) }, (_, i) => mk('lb', r, i, Object.assign({}, R.ko.game)));
    const gf = mk('gf', 1, 0, koGame(R, k, k));
    const link = (m, key, to, side) => { m[key] = to; m[key + 's'] = side };
    for (let r = 1; r <= k; r++) W[r].forEach((m, i) => {
      if (r < k) link(m, 'nw', W[r + 1][i >> 1], i % 2 ? 'b' : 'a'); else link(m, 'nw', gf, 'a');
      if (r === 1) link(m, 'nl', L[1][i >> 1], i % 2 ? 'b' : 'a');
      else { const T2 = L[2 * (r - 1)]; link(m, 'nl', T2[T2.length - 1 - i], 'b') }
    });
    for (let r = 1; r <= LR; r++) L[r].forEach((m, i) => {
      if (r === LR) link(m, 'nw', gf, 'b'); else if (r % 2) link(m, 'nw', L[r + 1][i], 'a'); else link(m, 'nw', L[r + 1][i >> 1], i % 2 ? 'b' : 'a');
    });
    const place = (m, side, v) => { m[side] = v; if (m.status === 'open' && m.a && m.b && (m.a === 'BYE' || m.b === 'BYE')) { const w = m.a === 'BYE' ? m.b : m.a; Object.assign(m, { status: 'done', bye: true, winner: w === 'BYE' ? null : w }); if (m.nw) place(m.nw, m.nws, w); if (m.nl) place(m.nl, m.nls, 'BYE') } };
    W[1].forEach((m, s2) => { place(m, 'a', seeds[order[2 * s2] - 1] || 'BYE'); place(m, 'b', seeds[order[2 * s2 + 1] - 1] || 'BYE') });
    return W.slice(1).flat().concat(L.slice(1).flat(), [gf]).map(m => { const o = Object.assign({}, m, { nw_id: m.nw ? m.nw.id : null, nw_side: m.nw ? m.nws : null, nl_id: m.nl ? m.nl.id : null, nl_side: m.nl ? m.nls : null }); delete o.nw; delete o.nws; delete o.nl; delete o.nls; return o });
  }
  const koBuild = (tid, R, seeds) => R.ko.type === 'double' && seeds.filter(Boolean).length >= 3 ? dkoRows(tid, R, seeds) : koRows(tid, R, seeds);

  async function rating(ids, entrants) {
    const elo = await DT.Match.eloMap().catch(() => new Map());
    const val = id => { const e = entrants.find(x => x.id === id); return e ? e.players.reduce((s, p) => s + (p.id && elo.get(p.id) ? elo.get(p.id) : 1000), 0) / e.players.length : 1000 };
    return [...ids].sort((a, b) => val(b) - val(a) || Math.random() - .5);
  }

  /* ---------- Laden ---------- */
  let T = null, MS = [], tid = null, msg = '', man = null, setupOpen = false, poll = null, lastSig = '';
  async function load(id) {
    const [{ data: t, error: e1 }, { data: ms, error: e2 }] = await Promise.all([S.sb.from('am_tournaments').select('*').eq('id', id).maybeSingle(), S.sb.from('am_tour_matches').select('*').eq('tournament_id', id)]);
    if (e1) throw e1; if (e2) throw e2; T = t; MS = (ms || []).sort((x, y) => (x.stage === 'group' ? 0 : 1) - (y.stage === 'group' ? 0 : 1) || (x.group_no || 0) - (y.group_no || 0) || x.round - y.round || (x.slot || 0) - (y.slot || 0));
    return t;
  }
  const ent = id => (T && T.data.entrants || []).find(e => e.id === id);
  const nm = id => id === 'BYE' ? 'Freilos' : id ? (ent(id) ? ent(id).name : '?') : 'offen';
  const pk = id => { const e = ent(id); return e ? e.players.map(p => p.id || (e.team || '') + '|' + p.name) : [] };
  const prio = m => ({ group: m.round, lg: m.slot, ko: 1000 + m.round * 2, ko3: 4000 + m.round, wb: 1000 + m.round * 2 - 1, lb: 1000 + m.round + 1, gf: 5000 }[m.stage] || 0);
  const busySet = () => new Set(MS.filter(m => m.board && m.status !== 'done').flatMap(m => pk(m.a).concat(pk(m.b), pk(m.writer))));
  function pickWriter(m, nr, busy) {
    const mode = T.data.writer || 'off'; if (mode === 'off') return null;
    const inM = new Set(pk(m.a).concat(pk(m.b))), free = id => id && id !== 'BYE' && !pk(id).some(k => busy.has(k) || inM.has(k));
    if (mode === 'loser') { const last = MS.filter(x => x.status === 'done' && !x.bye && x.played_on === nr).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))[0]; if (last) { const l = last.winner === last.a ? last.b : last.a; if (free(l) && (ent(l) || { players: [] }).players.length === 1) return l } }
    const cnt = {}; MS.forEach(x => { if (x.writer) cnt[x.writer] = (cnt[x.writer] || 0) + 1 });
    const singles = T.data.entrants.filter(e => e.players.length === 1), pool = (singles.length ? singles : T.data.entrants).map(e => e.id).filter(free);
    const soon = new Set(MS.filter(x => x.status !== 'done' && !x.board && x.id !== m.id && x.a && x.b).sort((x, y) => prio(x) - prio(y) || (x.slot || 0) - (y.slot || 0)).slice(0, Math.max(1, (T.boards || []).length)).flatMap(x => pk(x.a).concat(pk(x.b))));
    const later = id => pk(id).some(k => soon.has(k)) ? 1 : 0;
    return pool.sort((a, b) => later(a) - later(b) || (cnt[a] || 0) - (cnt[b] || 0) || Math.random() - .5)[0] || null;
  }
  async function callMatch(mid, nr, busy) {
    const m = MS.find(x => x.id === mid), w = pickWriter(m, nr, busy || busySet());
    const { error } = await S.sb.from('am_tour_matches').update({ board: nr, called_at: new Date().toISOString(), writer: w }).eq('id', mid).is('board', null);
    if (!error && busy) pk(m.a).concat(pk(m.b), pk(w)).forEach(k => busy.add(k));
    return error;
  }
  const isOrg = () => T && S.user && (T.created_by === S.user.id || S.isTrainer() || S.isAdmin);
  const maxR = st => Math.max(0, ...MS.filter(x => x.stage === st).map(x => x.round));
  const stageLabel = m => ({ ko3: () => 'Spiel um Platz 3', ko: () => roundName(m.round, maxR('ko')), wb: () => 'Gewinnerrunde · ' + roundName(m.round, maxR('wb')), lb: () => m.round === maxR('lb') ? 'Verliererrunde · Finale' : 'Verliererrunde ' + m.round, gf: () => 'Großes Finale', lg: () => 'Spiel ' + (m.slot + 1) + ' · ' + ((T.data.blocks || [])[m.round - 1] || '') }[m.stage] || (() => 'Gruppe ' + (LET[m.group_no - 1] || m.group_no)))();
  const avgMap = () => { const a = new Map(); MS.forEach(m => { if (!m.stats || !m.stats.players) return; m.stats.players.forEach(p => { const e = p.side === 0 ? m.a : m.b, x = a.get(e) || { p: 0, d: 0 }; x.p += (p.avg || 0) * (p.darts || 0) / 3; x.d += p.darts || 0; a.set(e, x) }) }); return new Map([...a].map(([k, v]) => [k, v.d ? v.p / v.d * 3 : 0])) };
  function queue() {
    const busy = busySet(), lgOpen = MS.filter(m => m.stage === 'lg' && m.status !== 'done').map(m => m.round), lgNow = lgOpen.length ? Math.min(...lgOpen) : 0;
    return MS.filter(m => !(m.stage === 'lg' && T && T.data.fmt === 'liga' && m.round > lgNow)).filter(m => m.a && m.b && m.a !== 'BYE' && m.b !== 'BYE' && m.status !== 'done' && !m.board && !m.bye).sort((a, b) => prio(a) - prio(b) || (a.group_no || 0) - (b.group_no || 0) || (a.slot || 0) - (b.slot || 0)).map(m => Object.assign({}, m, { blocked: pk(m.a).concat(pk(m.b)).some(k => busy.has(k)) }));
  }
  const onBoard = nr => MS.filter(m => m.board === nr && m.status !== 'done').sort((a, b) => new Date(b.called_at || 0) - new Date(a.called_at || 0))[0];
  const liveTxt = m => { const l = m.live; if (!l) return '<span class="tag b">aufgerufen – wartet auf Start</span>'; return `<span class="tag">LIVE</span> ${l.sets ? 'Sets ' + l.sets[0] + ':' + l.sets[1] + ' · ' : ''}Legs <b>${l.legs[0]} : ${l.legs[1]}</b> · Rest ${l.rem[0]} / ${l.rem[1]}` };

  /* ---------- Liste & Anlegen ---------- */
  async function render(el) {
    stopPoll();
    if (!ok()) { el.innerHTML = '<h2>Turniere</h2><div class="card"><p>Turniere gibt es mit Online-Konto und Verein.</p><p class="note" style="margin-top:8px">So können mehrere Boards gleichzeitig spielen und alle sehen den Stand.</p></div>'; return }
    if (tid) { try { await load(tid); if (T) return view(el) } catch (e) { msg = e.message } tid = null }
    el.innerHTML = '<p class="note">Lade Turniere …</p>';
    let q = S.sb.from('am_tournaments').select('id,name,status,data,created_at,winner,boards').order('created_at', { ascending: false }).limit(30);
    q = S.club ? q.eq('club_id', S.club.id) : q.eq('created_by', S.user.id);
    const { data } = await q; const list = (data || []).filter(t => t.data && t.data.v === 2);
    const run = list.filter(t => t.status !== 'done'), fin = list.filter(t => t.status === 'done');
    const card = t => { const lg = t.data.mode === 'league', info = lg ? 'Liga-Spieltag · ' + esc(t.data.teams.H) + ' – ' + esc(t.data.teams.G) : `${MODE[t.data.mode] || ''}${t.data.rules && t.data.rules.ko && t.data.rules.ko.type === 'double' && t.data.mode !== 'groups' ? ' · Doppel-K.-o.' : ''} · ${t.data.play === 'double' ? 'Doppel' : 'Einzel'} · ${t.data.entrants.length} ${t.data.play === 'double' ? 'Teams' : 'Spieler'}`;
      return `<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding:12px 0;margin-top:8px"><div><b>${esc(t.name)}</b><p class="note">${info}${(t.boards || []).length ? ' · ' + t.boards.length + ' Boards' : ''}${t.status === 'done' && t.winner && !lg ? ' · Sieger: ' + esc((t.data.entrants.find(e => e.id === t.winner) || {}).name || '') : ''}</p></div><button class="${t.status === 'done' ? 'btn2' : 'btn'} sm" data-open="${t.id}">${t.status === 'done' ? 'Ansehen' : 'Öffnen'}</button></div>` };
    el.innerHTML = `<div class="hello"><div><span class="tag b">${S.club ? esc(S.club.name) : 'Turniere'}</span><h2>Turniere</h2><p class="mut" style="margin-top:6px">Gruppenphase, K.-o. und Doppel-K.-o. – auf einem oder mehreren Boards, Eingabe per Gesamtscore.</p></div><div class="row"><a class="btn2 sm" href="#brett">Board-Bildschirm</a><button class="btn2 sm" id="newL">Liga-Spieltag</button><button class="btn sm" id="newT">Neues Turnier</button></div></div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      <div id="setup"></div>
      <div class="card"><h3>Laufende Turniere</h3>${run.map(card).join('') || '<p class="note" style="margin-top:8px">Keins.</p>'}</div>
      ${fin.length ? `<div class="card" style="margin-top:16px"><h3>Beendet</h3>${fin.map(card).join('')}</div>` : ''}`;
    msg = '';
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { tid = b.dataset.open; render(el) });
    const open = w => { setupOpen = setupOpen === w ? false : w; const b = el.querySelector('#setup'); b.innerHTML = ''; if (setupOpen === 'T') setup(b, el); if (setupOpen === 'L') leagueSetup(b, el) };
    el.querySelector('#newT').onclick = () => open('T'); el.querySelector('#newL').onclick = () => open('L');
    if (setupOpen === 'T') setup(el.querySelector('#setup'), el); if (setupOpen === 'L') leagueSetup(el.querySelector('#setup'), el);
  }

  const SEL = 'width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter';
  const sel = (name, pairs, v) => `<select name="${name}" style="${SEL}">${pairs.map(([k, l]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const gameFields = (g, p) => `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
    <div><label>Startpunkte</label>${sel(p + 'start', [[501, '501'], [301, '301'], [701, '701'], [170, '170']], g.start)}</div>
    <div><label>Einstieg</label>${sel(p + 'in', [['straight', 'Single In'], ['double', 'Double In']], g.in)}</div>
    <div><label>Check-out</label>${sel(p + 'out', [['double', 'Double Out'], ['single', 'Single Out'], ['master', 'Master Out']], g.out)}</div>
    <div><label>Format</label>${sel(p + 'sets', [[0, 'nur Legs']].concat([2, 3, 4, 5].map(v => [v, 'Sets: First to ' + v])), g.sets || 0)}</div>
    <div><label>Legs (bei Sets je Satz)</label>${sel(p + 'legs', [1, 2, 3, 4, 5, 6, 7].map(v => [v, 'First to ' + v]), g.legs)}</div></div>`;
  const readGame = (f, p) => ({ start: +f[p + 'start'].value, in: f[p + 'in'].value, out: f[p + 'out'].value, legs: +f[p + 'legs'].value, sets: +f[p + 'sets'].value });
  const fs = t => `<fieldset style="border:1px solid var(--line);border-radius:18px;padding:14px;margin-top:16px"><legend style="padding:0 8px;font-weight:600">${t}</legend>`;

  async function setup(box, root) {
    const R = rulesOf({}), G = R.groups, K = R.ko, members = await DT.Match.members(), tb = [...G.tiebreak, '', '', ''].slice(0, 4);
    box.innerHTML = `<form class="card" id="fT" style="margin-bottom:16px"><h3>Neues Turnier</h3>
      <div class="grid g2"><div><label>Name</label><input name="name" maxlength="60" value="Vereinsturnier ${new Date().toLocaleDateString('de-DE')}"></div>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><label>Ablauf</label>${sel('mode', Object.entries(MODE), 'groups_ko')}</div><div><label>Spielform</label>${sel('play', [['single', 'Einzel'], ['double', 'Doppel (2er-Teams)']], 'single')}</div></div></div>
      <div class="grp">${fs('Gruppenphase')}
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
          <div><label>Gruppen bilden nach</label>${sel('g_by', [['size', 'Spieler je Gruppe'], ['count', 'Anzahl Gruppen']], G.by)}</div>
          <div class="gsz"><label>Spieler je Gruppe (ca.)</label>${sel('g_size', [3, 4, 5, 6, 7, 8].map(v => [v, v]), G.size)}</div>
          <div class="gct" hidden><label>Anzahl Gruppen</label>${sel('g_count', [1, 2, 3, 4, 6, 8].map(v => [v, v]), G.count)}</div>
          <div><label>Einteilung</label>${sel('g_seeding', Object.entries(SEED_G), G.seeding)}</div>
          <div><label>Spiele in der Gruppe</label>${sel('g_double', [[0, 'jeder gegen jeden einmal'], [1, 'Hin- und Rückspiel']], 0)}</div></div>
        <p class="eyebrow" style="margin-top:14px">Spielmodus Gruppe</p>${gameFields(G.game, 'g_')}
        <p class="eyebrow" style="margin-top:14px">Wertung</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><div><label>Punkte Sieg</label><input type="number" name="g_pwin" min="1" max="5" value="${G.points.win}"></div><div><label>Punkte Niederlage</label><input type="number" name="g_ploss" min="0" max="2" value="${G.points.loss}"></div>
          ${tb.map((k, i) => `<div><label>Gleichstand ${i + 1}.</label>${sel('g_tb' + i, [['', '–']].concat(Object.entries(TIEBREAK)), k)}</div>`).join('')}</div>
        <div class="grid koOnly" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><div><label>Weiter je Gruppe</label>${sel('g_advance', [1, 2, 3, 4].map(v => [v, v]), G.advance)}</div><div><label>Lucky Loser</label>${sel('g_lucky', [0, 1, 2, 3, 4, 6, 8].map(v => [v, v ? v + ' Lucky Loser' : 'keine']), 0)}</div></div>
        <p class="note koOnly" style="margin-top:6px">Lucky Loser: Von den Nächstplatzierten kommen die besten weiter – verglichen nach Punkten und Legs je Spiel.</p></fieldset></div>
      <div class="kof">${fs('K.-o.-Phase')}
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><div><label>Setzung</label><span class="sg">${sel('k_seeding', Object.entries(SEED_KO_G), 'cross')}</span><span class="sk" hidden>${sel('k_seeding_ko', Object.entries(SEED_KO), 'random')}</span></div>
          <div><label>K.-o.-System</label>${sel('k_type', Object.entries(KOT), 'single')}</div>
          <div class="k3"><label>Spiel um Platz 3</label>${sel('k_third', [[0, 'nein – zwei 3. Plätze'], [1, 'ja']], 0)}</div></div>
        <p class="note kdbl" hidden style="margin-top:6px">Doppel-K.-o.: Wer verliert, rutscht in die Verliererrunde und ist erst nach der zweiten Niederlage raus. Im großen Finale trifft der Sieger der Gewinnerrunde auf den Sieger der Verliererrunde.</p>
        <p class="note" style="margin-top:6px">Fehlen Spieler zur vollen Baumgröße, bekommen die Bestgesetzten Freilose. Spieler derselben Gruppe treffen in Runde 1 nicht aufeinander, wenn es sich vermeiden lässt.</p>
        <p class="eyebrow" style="margin-top:14px">Spielmodus K.-o. (Grundeinstellung)</p>${gameFields(K.game, 'k_')}
        <p class="eyebrow" style="margin-top:14px">Je Runde anders</p>
        <div class="scroll"><table><tbody>${KO_KEYS.map(([k, l]) => `<tr><td>${l}</td><td>${sel('kr_' + k + '_legs', [[0, 'wie Grundeinstellung']].concat([1, 2, 3, 4, 5, 6, 7].map(v => [v, 'First to ' + v + ' Legs'])), 0)}</td><td>${sel('kr_' + k + '_sets', [[0, 'ohne Sets']].concat([2, 3, 4, 5].map(v => [v, 'First to ' + v + ' Sets'])), 0)}</td></tr>`).join('')}</tbody></table></div></fieldset></div>
      ${fs('Boards')}
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><div><label>Anzahl Boards</label>${sel('boards', [0, 1, 2, 3, 4, 5, 6, 7, 8].map(v => [v, v ? v + (v === 1 ? ' Board' : ' Boards') : 'ohne Board-Verwaltung']), 2)}</div>
          <div><label>Belegung</label>${sel('auto', [[1, 'Freie Boards automatisch belegen'], [0, 'Spiele von Hand aufrufen']], 1)}</div></div>
        <div style="margin-top:10px"><label>Schreiber</label>${sel('writer', Object.entries(WRITER), 'loser')}</div>
        <p class="note" style="margin-top:6px">An jedes Board kommt ein Handy oder Tablet mit „Board-Bildschirm“. Dort erscheint das aufgerufene Spiel – Eingabe per Gesamtscore, Autodarts optional.</p></fieldset>
      ${fs('Teilnehmer')}
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px">${members.map((m, i) => `<label class="check" style="margin:4px 0"><input type="checkbox" data-mem="${i}"${i === 0 ? ' checked' : ''}>${esc(m.name)}</label>`).join('')}</div>
        <label>Gäste (mit Komma getrennt)</label><input name="guests" placeholder="z. B. Tom, Lisa, Kevin">
        <div class="dbo" hidden><label>Doppel-Teams</label>${sel('pair', [['rnd', 'Zufällig auslosen'], ['ord', 'In Reihenfolge der Auswahl (1+2, 3+4 …)']], 'rnd')}</div></fieldset>
      <div id="tErr" style="margin-top:12px"></div><div class="row" style="margin-top:14px"><button class="btn" type="submit">Turnier anlegen & auslosen</button></div></form>`;
    const f = box.querySelector('#fT'), sync = () => { const md = f.mode.value; box.querySelector('.grp').hidden = md === 'ko'; box.querySelector('.kof').hidden = md === 'groups'; box.querySelectorAll('.koOnly').forEach(x => x.hidden = md !== 'groups_ko'); box.querySelector('.sg').hidden = md === 'ko'; box.querySelector('.sk').hidden = md !== 'ko'; box.querySelector('.gsz').hidden = f.g_by.value !== 'size'; box.querySelector('.gct').hidden = f.g_by.value !== 'count'; box.querySelector('.dbo').hidden = f.play.value !== 'double'; box.querySelector('.k3').hidden = f.k_type.value === 'double'; box.querySelector('.kdbl').hidden = f.k_type.value !== 'double' };
    ['mode', 'g_by', 'play', 'k_type'].forEach(n => f[n].onchange = sync); sync();
    f.onsubmit = async e => {
      e.preventDefault(); const err = t => { box.querySelector('#tErr').innerHTML = `<div class="msg e">${esc(t)}</div>` };
      const ps = [...box.querySelectorAll('[data-mem]')].filter(x => x.checked).map(x => members[+x.dataset.mem]).map(m => ({ id: m.id || null, name: m.name }))
        .concat(f.guests.value.split(',').map(s => s.trim()).filter(Boolean).map(n => ({ id: null, name: n.slice(0, 24) })));
      const play = f.play.value, mode = f.mode.value;
      if (play === 'double' && ps.length % 2) return err('Für Doppel bitte eine gerade Anzahl Spieler.');
      let entrants;
      if (play === 'double') { const o = f.pair.value === 'rnd' ? shuffle(ps) : ps; entrants = []; for (let i = 0; i < o.length; i += 2) entrants.push({ id: 'e' + i / 2, name: o[i].name + ' & ' + o[i + 1].name, players: [o[i], o[i + 1]] }) }
      else entrants = ps.map((p, i) => ({ id: 'e' + i, name: p.name, players: [p] }));
      if (entrants.length < (mode === 'ko' ? 2 : 3)) return err('Zu wenige Teilnehmer.');
      const tbk = [0, 1, 2, 3].map(i => f['g_tb' + i].value).filter((k, i, a) => k && a.indexOf(k) === i), rounds = {};
      KO_KEYS.forEach(([k]) => { const l = +f['kr_' + k + '_legs'].value, s = +f['kr_' + k + '_sets'].value; if (l) rounds[k] = { legs: l, sets: s } });
      const rules = { groups: { by: f.g_by.value, size: +f.g_size.value, count: +f.g_count.value, seeding: f.g_seeding.value, double: f.g_double.value === '1', points: { win: Math.max(1, +f.g_pwin.value || 2), loss: Math.max(0, +f.g_ploss.value || 0) }, tiebreak: tbk, advance: +f.g_advance.value, lucky: +f.g_lucky.value, game: readGame(f, 'g_') },
        ko: { type: f.k_type.value, seeding: mode === 'ko' ? f.k_seeding_ko.value : f.k_seeding.value, third: f.k_type.value !== 'double' && f.k_third.value === '1', game: readGame(f, 'k_'), rounds } };
      const data = { v: 2, mode, play, rules, entrants, writer: f.writer.value }, nb = +f.boards.value;
      try {
        const { data: t, error } = await S.sb.from('am_tournaments').insert({ club_id: S.club ? S.club.id : null, name: f.name.value.trim() || 'Turnier', format: mode === 'ko' ? 'ko' : 'rr', mode: play, data, boards: Array.from({ length: nb }, (_, i) => ({ nr: i + 1, name: 'Board ' + (i + 1) })), auto_boards: f.auto.value === '1' }).select('*').single();
        if (error) throw error;
        const R2 = rulesOf(data), ids = entrants.map(x => x.id);
        let rows;
        if (mode === 'ko') rows = koBuild(t.id, R2, R2.ko.seeding === 'ranked' ? await rating(ids, entrants) : shuffle(ids));
        else {
          const G2 = R2.groups, order = G2.seeding === 'ranked' ? await rating(ids, entrants) : shuffle(ids);
          const gc = mode === 'groups' && G2.by === 'size' && order.length <= G2.size + 2 ? 1 : Math.max(1, Math.min(Math.floor(order.length / 2), G2.by === 'count' ? G2.count : Math.round(order.length / G2.size)));
          const groups = Array.from({ length: gc }, () => []);
          order.forEach((id, i) => { const r = Math.floor(i / gc), c = i % gc; groups[r % 2 ? gc - 1 - c : c].push(id) });
          rows = [];
          groups.forEach((g, gi) => { const rr = roundRobin(g), all = G2.double ? rr.concat(rr.map(ps2 => ps2.map(([a, b]) => [b, a]))) : rr; all.forEach((ps2, ri) => ps2.forEach(([a, b]) => rows.push({ tournament_id: t.id, stage: 'group', group_no: gi + 1, round: ri + 1, a, b, status: 'open', game: G2.game }))) });
        }
        const { error: e2 } = await S.sb.from('am_tour_matches').insert(rows); if (e2) throw e2;
        setupOpen = false; tid = t.id; msg = 'Turnier angelegt und ausgelost.'; render(root);
      } catch (x) { err(x.message || String(x)) }
    };
  }

  /* ---------- Liga-Spieltag ---------- */
  async function leagueSetup(box, root) {
    const members = await DT.Match.members();
    box.innerHTML = `<form class="card" id="fL" style="margin-bottom:16px"><h3>Liga-Spieltag</h3><p class="note" style="margin-top:4px">Zwei Mannschaften mit fester Aufstellung, Einzel und Doppel wie am Ligaabend – zur Vorbereitung oder als vereinsinternes Duell.</p>
      <div class="grid g2" style="margin-top:12px"><div><label>Name</label><input name="name" maxlength="60" value="Spieltag ${new Date().toLocaleDateString('de-DE')}"></div>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><label>Heim</label><input name="home" maxlength="30" value="${esc(S.club ? S.club.name : 'Heim')}"></div><div><label>Gast</label><input name="guest" maxlength="30" value="Gast"></div></div></div>
      <div style="margin-top:4px"><label>Format</label>${sel('fmt', [['liga', 'Ligaformat: 4 Stammspieler + bis 4 Ersatz · Block 1 – 2 Doppel – Block 2'], ['frei', 'Freier Spieltag (Anzahl Spieler, Einzel und Doppel frei wählbar)']], 'liga')}</div>
      <p class="note lgLiga" style="margin-top:6px">Block 1: jeder Stammspieler spielt 2 Einzel (1–1, 2–2, 3–3, 4–4, dann 1–2, 2–1, 3–4, 4–3) · danach 2 Doppel · Block 2 wieder 8 Einzel. Ersatzspieler können ab dem Doppel eingewechselt werden – auch wieder raus und rein.</p>
      <div class="grid lgFree" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-top:4px">
        <div><label>Spieler je Team</label>${sel('n', [2, 3, 4, 5, 6, 8].map(v => [v, v]), 4)}</div>
        <div><label>Einzel je Spieler</label>${sel('rounds', [1, 2, 3, 4].map(v => [v, v + (v === 1 ? ' Einzel' : ' Einzel')]), 2)}</div>
        <div><label>Doppel</label>${sel('dbl', [0, 1, 2, 3, 4].map(v => [v, v ? v + ' Doppel' : 'keine']), 2)}</div>
        <div><label>Doppel spielen</label>${sel('dpos', [['mid', 'nach der 1. Einzelrunde'], ['end', 'am Ende']], 'mid')}</div></div>
      ${fs('Spielmodus')}${gameFields(Object.assign({}, GM, { legs: 3 }), 'l_')}</fieldset>
      ${fs('Aufstellung')}<div id="lineup"></div></fieldset>
      ${fs('Boards')}<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><div><label>Anzahl Boards</label>${sel('boards', [0, 1, 2, 3, 4, 5, 6, 7, 8].map(v => [v, v ? v + (v === 1 ? ' Board' : ' Boards') : 'ohne Board-Verwaltung']), 2)}</div>
        <div><label>Belegung</label>${sel('auto', [[1, 'Freie Boards automatisch belegen'], [0, 'Spiele von Hand aufrufen']], 1)}</div><div><label>Schreiber</label>${sel('writer', Object.entries(WRITER), 'free')}</div></div></fieldset>
      <datalist id="lgMem">${members.map(m => `<option value="${esc(m.name)}">`).join('')}</datalist>
      <div id="lErr" style="margin-top:12px"></div><div class="row" style="margin-top:14px"><button class="btn" type="submit">Spieltag anlegen</button></div></form>`;
    const f = box.querySelector('#fL'), lu = box.querySelector('#lineup');
    const val = (n, d) => f[n] ? f[n].value : d;
    const liga = () => f.fmt.value === 'liga';
    const draw = () => {
      box.querySelectorAll('.lgFree').forEach(x => x.hidden = liga()); box.querySelectorAll('.lgLiga').forEach(x => x.hidden = !liga());
      const n = liga() ? 8 : +f.n.value, d = liga() ? 2 : +f.dbl.value, keep = {}; lu.querySelectorAll('input,select').forEach(x => keep[x.name] = x.value);
      const lab = i => liga() ? (i < 4 ? 'Position ' + (i + 1) : 'Ersatz ' + (i - 3) + ' (optional)') : 'Spieler ' + (i + 1);
      const pos = (name, def) => `<select name="${name}" style="${SEL};padding:9px">${Array.from({ length: n }, (_, i) => `<option value="${i}"${+(keep[name] != null ? keep[name] : def) === i ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`;
      lu.innerHTML = `<div class="grid g2"><div><p class="eyebrow">Heim</p>${Array.from({ length: n }, (_, i) => `<input name="h${i}" list="lgMem" placeholder="${lab(i)}" style="margin-top:6px" value="${esc(keep['h' + i] != null ? keep['h' + i] : ((i < 4 || !liga()) && members[i] || {}).name || '')}">`).join('')}</div>
        <div><p class="eyebrow">Gast</p>${Array.from({ length: n }, (_, i) => `<input name="g${i}" list="lgMem" placeholder="${lab(i)}" style="margin-top:6px" value="${esc(keep['g' + i] || '')}">`).join('')}</div></div>
        ${d ? `<p class="eyebrow" style="margin-top:14px">Doppel (Positionen aus der Aufstellung)</p>${Array.from({ length: d }, (_, j) => `<div class="grid" style="grid-template-columns:auto repeat(2,1fr) auto repeat(2,1fr);gap:6px;align-items:center;margin-top:6px"><b style="font-size:14px">D${j + 1} Heim</b>${pos('ha' + j, (2 * j) % n)}${pos('hb' + j, (2 * j + 1) % n)}<b style="font-size:14px">Gast</b>${pos('ga' + j, (2 * j) % n)}${pos('gb' + j, (2 * j + 1) % n)}</div>`).join('')}` : ''}
        <p class="note" style="margin-top:8px">Vereinsmitglieder aus der Liste werden in der Rangliste gewertet, andere Namen zählen als Gäste.</p>`;
    };
    ['n', 'dbl', 'fmt'].forEach(k => f[k].onchange = draw); draw();
    f.onsubmit = async e => {
      e.preventDefault(); const err = t => { box.querySelector('#lErr').innerHTML = `<div class="msg e">${esc(t)}</div>` };
      const L = liga(), n = L ? 8 : +f.n.value, d = L ? 2 : +f.dbl.value, rounds = Math.min(+f.rounds.value, n), teams = { H: f.home.value.trim() || 'Heim', G: f.guest.value.trim() || 'Gast' };
      const person = (name, team) => { const m = team === 'H' ? members.find(x => x.name === name) : members.find(x => x.name === name && x.id); return { id: m && m.id ? m.id : null, name } };
      const entrants = [];
      ['H', 'G'].forEach(t => { for (let i = 0; i < n; i++) { const raw = (lu.querySelector(`[name="${t === 'H' ? 'h' : 'g'}${i}"]`).value || '').trim().slice(0, 24); if (L && i >= 4 && !raw) continue; const nmv = raw || (t === 'H' ? 'Heim ' : 'Gast ') + (i + 1); entrants.push({ id: (t === 'H' ? 'h' : 'g') + i, name: nmv, players: [person(nmv, t)], team: t }) } });
      const nmOf = id => entrants.find(x => x.id === id).name;
      for (const t of ['H', 'G']) { const names = entrants.filter(x => x.team === t).map(x => x.name); if (new Set(names).size !== names.length) return err('Ein Spieler steht zweimal in der Aufstellung von ' + teams[t] + '.') }
      for (let j = 0; j < d; j++) for (const t of ['h', 'g']) {
        const a = +lu.querySelector(`[name="${t}a${j}"]`).value, b = +lu.querySelector(`[name="${t}b${j}"]`).value;
        if (a === b) return err(`Doppel ${j + 1}: zweimal derselbe Spieler.`);
        const pa = entrants.find(x => x.id === t + a), pb = entrants.find(x => x.id === t + b);
        if (!pa || !pb) return err(`Doppel ${j + 1}: Diese Position ist nicht besetzt.`);
        entrants.push({ id: t + 'd' + j, name: pa.name + ' & ' + pb.name, players: [pa.players[0], pb.players[0]], team: t === 'h' ? 'H' : 'G', from: [pa.id, pb.id] });
      }
      const blocks = [], plan = [];
      const singles = r => { blocks.push('Einzel · Runde ' + (r + 1)); for (let i = 0; i < n; i++) plan.push([blocks.length, 'h' + i, 'g' + ((i + r) % n)]) };
      const doubles = () => { if (!d) return; blocks.push('Doppel'); for (let j = 0; j < d; j++) plan.push([blocks.length, 'hd' + j, 'gd' + j]) };
      const PAIRS = [[0, 0], [1, 1], [2, 2], [3, 3], [0, 1], [1, 0], [2, 3], [3, 2]];
      if (L) {
        blocks.push('Block 1 · Einzel'); PAIRS.forEach(([i, j]) => plan.push([1, 'h' + i, 'g' + j]));
        doubles();
        blocks.push('Block 2 · Einzel'); PAIRS.forEach(([i, j]) => plan.push([3, 'h' + i, 'g' + j]));
      } else {
        for (let r = 0; r < rounds; r++) { singles(r); if (r === 0 && f.dpos.value === 'mid') doubles() }
        if (f.dpos.value === 'end') doubles();
      }
      const game = readGame(f, 'l_'), nb = +f.boards.value;
      const data = { v: 2, mode: 'league', play: 'single', teams, blocks, entrants, game, lineupN: L ? 4 : n, writer: f.writer.value, rules: {} };
      if (L) { data.fmt = 'liga'; data.lineup = { H: ['h0', 'h1', 'h2', 'h3'], G: ['g0', 'g1', 'g2', 'g3'] }; data.subs = [] }
      try {
        const { data: t, error } = await S.sb.from('am_tournaments').insert({ club_id: S.club ? S.club.id : null, name: f.name.value.trim() || 'Spieltag', format: 'rr', mode: 'single', data, boards: Array.from({ length: nb }, (_, i) => ({ nr: i + 1, name: 'Board ' + (i + 1) })), auto_boards: f.auto.value === '1' }).select('*').single();
        if (error) throw error;
        const { error: e2 } = await S.sb.from('am_tour_matches').insert(plan.map(([round, a, b], k) => ({ tournament_id: t.id, stage: 'lg', round, slot: k, a, b, status: 'open', game }))); if (e2) throw e2;
        setupOpen = false; tid = t.id; msg = 'Spieltag angelegt: ' + plan.length + ' Spiele.'; render(root);
      } catch (x) { err(x.message || String(x)) }
    };
  }

  /* ---------- Ligaformat: Aufstellung, Wechsel, Doppel ---------- */
  const lgStarted = m => !m || m.status === 'done' || !!m.live;
  const pairMatch = id => MS.find(x => x.stage === 'lg' && (x.a === id || x.b === id));
  function lineupHtml(org) {
    const D = T.data, OPT = 'width:100%;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:15px Inter';
    const side = t => {
      const ln = D.lineup[t], singles = D.entrants.filter(e => e.team === t && e.players.length === 1), bench = singles.filter(e => !ln.includes(e.id)), pairs = D.entrants.filter(e => e.team === t && e.players.length > 1);
      const opts = (list, v) => list.map(e => `<option value="${e.id}"${e.id === v ? ' selected' : ''}>${esc(e.name)}</option>`).join('');
      return `<div class="card"><h3>${esc(D.teams[t])}</h3>
        <ol style="margin:10px 0 0;padding-left:22px;line-height:1.8">${ln.map(id => `<li>${esc(nm(id))}</li>`).join('')}</ol>
        <p class="note" style="margin-top:6px">Ersatzbank: ${bench.map(e => esc(e.name)).join(', ') || 'keine'}</p>
        <p class="note">Doppel: ${pairs.map(e => esc(e.name)).join(' · ')}</p>
        ${org && bench.length ? `<form class="grid" data-sub="${t}" style="grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;margin-top:12px">
          <div><label>Raus</label><select name="out" style="${OPT}">${ln.map((id, i) => `<option value="${i}">${i + 1}. ${esc(nm(id))}</option>`).join('')}</select></div>
          <div><label>Rein</label><select name="in" style="${OPT}">${opts(bench)}</select></div><button class="btn sm" type="submit">Wechseln</button></form>` : ''}
        ${org && pairs.some(e => !lgStarted(pairMatch(e.id))) ? `<form data-dbl="${t}" style="margin-top:12px"><label>Doppel aufstellen</label>${pairs.map((e, j) => `<div class="grid" style="grid-template-columns:auto 1fr 1fr;gap:8px;align-items:center;margin-top:6px"><b style="font-size:14px">D${j + 1}</b><select name="a${j}" style="${OPT}"${lgStarted(pairMatch(e.id)) ? ' disabled' : ''}>${opts(singles, (e.from || [])[0])}</select><select name="b${j}" style="${OPT}"${lgStarted(pairMatch(e.id)) ? ' disabled' : ''}>${opts(singles, (e.from || [])[1])}</select></div>`).join('')}<div class="row" style="margin-top:8px"><button class="btn2 sm" type="submit">Doppel speichern</button></div></form>` : ''}</div>`;
    };
    const subs = (D.subs || []).slice(-6).map(x => `${esc(D.teams[x.t])}: ${esc(nm(x.in))} für ${esc(nm(x.out))}`).join(' · ');
    return `<div class="grid g2" style="margin-bottom:14px">${side('H')}${side('G')}</div>${subs ? `<p class="note" style="margin:-4px 0 14px">Wechsel: ${subs}</p>` : ''}`;
  }
  async function lgSave(changes) {
    const { error } = await S.sb.from('am_tournaments').update({ data: T.data }).eq('id', T.id); if (error) throw error;
    for (const [id, upd] of changes) { const r = await S.sb.from('am_tour_matches').update(upd).eq('id', id); if (r.error) throw r.error }
  }
  function setPair(e, ids) { const ps = ids.map(ent); e.from = ids; e.players = ps.map(p => p.players[0]); e.name = ps.map(p => p.name).join(' & ') }
  function bindLineup(el) {
    el.querySelectorAll('[data-sub]').forEach(f => f.onsubmit = async ev => {
      ev.preventDefault(); const t = f.dataset.sub, D = T.data, pos = +f.out.value, out = D.lineup[t][pos], inn = f.in.value, changes = [];
      D.lineup[t][pos] = inn; D.subs = (D.subs || []).concat({ t, out, in: inn, at: Date.now() });
      D.entrants.filter(e => e.team === t && e.players.length > 1 && (e.from || []).includes(out) && !(e.from || []).includes(inn) && !lgStarted(pairMatch(e.id))).forEach(e => setPair(e, e.from.map(x => x === out ? inn : x)));
      MS.filter(m => m.stage === 'lg' && m.round >= 3 && !lgStarted(m)).forEach(m => { if (t === 'H' && m.a === out) changes.push([m.id, { a: inn }]); if (t === 'G' && m.b === out) changes.push([m.id, { b: inn }]) });
      try { await lgSave(changes); msg = `Wechsel: ${nm(inn)} kommt für ${nm(out)} – gilt für das Doppel und alle offenen Spiele in Block 2.` } catch (x) { msg = x.message }
      await refresh(el, true);
      /* Wer jetzt selbst spielt, kann nicht schreiben: Schreiber neu einteilen */
      let fix = false;
      for (const m of MS.filter(x => x.board && x.status !== 'done' && !x.live && x.writer)) {
        const plays = pk(m.a).concat(pk(m.b)), wk = pk(m.writer), others = MS.filter(x => x.id !== m.id && x.board && x.status !== 'done').flatMap(x => pk(x.a).concat(pk(x.b)));
        if (wk.some(k => plays.includes(k) || others.includes(k))) { const busy = busySet(); wk.forEach(k => busy.delete(k)); const w = pickWriter(m, m.board, busy); await S.sb.from('am_tour_matches').update({ writer: w }).eq('id', m.id); fix = true }
      }
      if (fix) refresh(el, true);
    });
    el.querySelectorAll('[data-dbl]').forEach(f => f.onsubmit = async ev => {
      ev.preventDefault(); const t = f.dataset.dbl, pairs = T.data.entrants.filter(e => e.team === t && e.players.length > 1), used = [];
      for (let j = 0; j < pairs.length; j++) { if (f['a' + j].disabled) continue; const a = f['a' + j].value, b = f['b' + j].value; if (a === b) { msg = `D${j + 1}: zweimal derselbe Spieler.`; return refresh(el, true) } used.push(a, b); setPair(pairs[j], [a, b]) }
      if (new Set(used).size !== used.length) { msg = 'Ein Spieler kann nur in einem Doppel spielen.'; return refresh(el, true) }
      try { await lgSave([]); msg = 'Doppel gespeichert.' } catch (x) { msg = x.message } refresh(el, true);
    });
  }

  /* ---------- Statistik & Urkunden ---------- */
  function tourStats() {
    const P = new Map();
    MS.forEach(m => { if (!m.stats || !m.stats.players) return; m.stats.players.forEach(p => {
      const key = (p.id || '') + '|' + p.name, x = P.get(key) || { name: p.name, ent: p.side === 0 ? m.a : m.b, sp: 0, pts: 0, darts: 0, n180: 0, n140: 0, n100: 0, hi: 0, best: 0, f9p: 0, f9n: 0 };
      x.sp++; x.pts += (p.avg || 0) * (p.darts || 0) / 3; x.darts += p.darts || 0; x.n180 += p.n180 || 0; x.n140 += p.n140 || 0; x.n100 += p.n100 || 0; x.hi = Math.max(x.hi, p.hi || 0);
      if (p.best) x.best = x.best ? Math.min(x.best, p.best) : p.best; if (p.f9) { x.f9p += p.f9; x.f9n++ } P.set(key, x) }) });
    return [...P.values()].map(x => Object.assign(x, { avg: x.darts ? x.pts / x.darts * 3 : 0 })).sort((a, b) => b.avg - a.avg);
  }
  function statsHtml(list) {
    if (!list.length) return '';
    const top = (f, lab, fmt) => { const b = list.filter(x => f(x) > 0).sort((a, c) => f(c) - f(a))[0]; return `<div class="stat"><small>${lab}</small><b>${b ? fmt(b) : '–'}</b><span class="note">${b ? esc(b.name) : ''}</span></div>` };
    const shortest = list.filter(x => x.best).sort((a, b) => a.best - b.best)[0];
    return `<h3 style="margin:22px 0 10px">Turnierstatistik</h3><div class="card"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
      ${top(x => x.darts >= 9 ? x.avg : 0, 'Bester Average', x => x.avg.toFixed(2).replace('.', ','))}${top(x => x.hi, 'Höchstes Finish', x => x.hi)}${top(x => x.n180, 'Meiste 180er', x => x.n180)}
      <div class="stat"><small>Kürzestes Leg</small><b>${shortest ? shortest.best + ' Darts' : '–'}</b><span class="note">${shortest ? esc(shortest.name) : ''}</span></div></div>
      <div class="scroll" style="margin-top:14px"><table><thead><tr><th>Spieler</th><th>Spiele</th><th>Ø</th><th>First 9</th><th>180</th><th>140+</th><th>100+</th><th>H. Finish</th><th>Bestes Leg</th></tr></thead><tbody>
      ${list.map(x => `<tr><td>${esc(x.name)}</td><td>${x.sp}</td><td><b>${x.darts ? x.avg.toFixed(2).replace('.', ',') : '–'}</b></td><td>${x.f9n ? (x.f9p / x.f9n).toFixed(1).replace('.', ',') : '–'}</td><td>${x.n180}</td><td>${x.n140}</td><td>${x.n100}</td><td>${x.hi || '–'}</td><td>${x.best ? x.best + ' D' : '–'}</td></tr>`).join('')}</tbody></table></div>
      <p class="note" style="margin-top:8px">Nur Spiele, die mit der Eingabe gespielt wurden – von Hand eingetragene Ergebnisse haben keine Statistik.</p></div>`;
  }
  function printCerts(places, list) {
    const date = new Date(T.created_at || Date.now()).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
    const club = S.club ? S.club.name : '';
    const box = document.getElementById('printArea');
    box.innerHTML = places.map(({ place, id, name }) => {
      const e = ent(id), names = e ? e.players.map(p => p.name) : [], mine = list.filter(x => names.includes(x.name) && (!id || x.ent === id || names.length));
      const darts = mine.reduce((a, x) => a + x.darts, 0), avg = darts ? mine.reduce((a, x) => a + x.pts, 0) / darts * 3 : 0, n180 = mine.reduce((a, x) => a + x.n180, 0), hi = Math.max(0, ...mine.map(x => x.hi));
      return `<div class="cert"><div style="font:700 16pt Unbounded,sans-serif;letter-spacing:.08em;color:#ff4d5e">ARROWMIND</div>${club ? `<p style="margin-top:4mm">${esc(club)}</p>` : ''}
        <h1>URKUNDE</h1><p>${esc(T.name)}</p><p>${date}</p><div class="pl">${place}. Platz</div><div class="nm">${esc(name || nm(id))}</div>
        ${darts ? `<div class="st"><div><b>${avg.toFixed(2).replace('.', ',')}</b>Average</div><div><b>${n180}</b>180er</div><div><b>${hi || '–'}</b>Höchstes Finish</div></div>` : ''}
        <div class="sig"><span>Turnierleitung</span><span>Ort, Datum</span></div></div>` }).join('');
    setTimeout(() => window.print(), 60);
  }

  /* ---------- Turnier / Leitstand ---------- */
  function view(el) {
    const R = rulesOf(T.data), org = isOrg(), boards = T.boards || [], q = queue(), done = T.status === 'done', league = T.data.mode === 'league';
    const groupM = MS.filter(m => m.stage === 'group'), koM = MS.filter(m => ['ko', 'ko3', 'wb', 'lb', 'gf'].includes(m.stage)), lgM = MS.filter(m => m.stage === 'lg'), groupsDone = groupM.length && groupM.every(m => m.status === 'done');
    const dbl = koM.some(m => m.stage === 'wb'), am = avgMap(), list = tourStats();
    const lgOpenR = lgM.filter(m => m.status !== 'done').map(m => m.round), lgNow = lgOpenR.length ? Math.min(...lgOpenR) : 0;
    const playable = m => m.a && m.b && m.a !== 'BYE' && m.b !== 'BYE' && m.status !== 'done' && !m.board && org && !(T.data.fmt === 'liga' && m.round > lgNow);
    const mForm = m => man === m.id ? `<form class="row" data-mf="${m.id}" style="padding:4px 0 12px"><input type="number" min="0" name="a" style="width:84px" placeholder="${esc(nm(m.a).split(' ')[0])}"><span>:</span><input type="number" min="0" name="b" style="width:84px" placeholder="${esc(nm(m.b).split(' ')[0])}"><button class="btn sm" type="submit">Speichern</button><span class="note">${(m.game || {}).sets ? 'Sätze' : 'Legs'}</span></form>` : '';
    const bName = nr => esc((boards.find(b => b.nr === nr) || {}).name || 'Board ' + nr);
    const mRow = (m, top) => `<div class="row" style="justify-content:space-between;${top === false ? '' : 'border-top:1px solid var(--line);'}padding:9px 0;flex-wrap:nowrap;gap:8px"><span style="flex:1;font-size:15px">${league ? `<span class="note">${m.slot + 1}.</span> ` : ''}<span${m.status === 'done' && m.winner === m.a ? ' style="font-weight:700"' : ''}>${esc(nm(m.a))}</span> <span class="mut">–</span> <span${m.status === 'done' && m.winner === m.b ? ' style="font-weight:700"' : ''}>${esc(nm(m.b))}</span>${m.board ? ` <span class="tag b">${bName(m.board)}</span>` : ''}${m.board && m.writer ? ` <span class="note">· Schreiber ${esc(nm(m.writer))}</span>` : ''}</span>
      ${m.status === 'done' ? (m.bye ? '<span class="tag n">Freilos</span>' : `<b>${m.legs_a} : ${m.legs_b}</b>`) : playable(m) ? `<span class="row" style="flex-wrap:nowrap"><button class="btn sm" data-here="${m.id}">Hier spielen</button><button class="btn2 sm" data-man="${m.id}">Ergebnis</button></span>` : m.board ? '<span class="tag">läuft</span>' : '<span class="tag n">wartet</span>'}</div>${mForm(m)}`;
    const box = m => `<div class="card" style="padding:4px 14px;margin-bottom:10px">${mRow(m, false)}</div>`;
    const cols = (n, inner) => `<div class="scroll"><div style="display:grid;grid-template-columns:repeat(${n},minmax(240px,1fr));gap:14px;min-width:${n * 250}px">${inner}</div></div>`;
    const range = n => [...Array(n).keys()].map(i => i + 1);

    let groupsHtml = '';
    if (groupM.length) {
      const qq = R.mode === 'groups_ko' ? qualifiers(R, groupM, am) : { list: [], lucky: new Set() }, adv = new Set(qq.list.map(r => r.id));
      groupsHtml = `<h3 style="margin:22px 0 10px">Gruppenphase ${groupsDone ? '<span class="tag g">abgeschlossen</span>' : ''}</h3><div class="grid g2">${groupsOf(groupM).map(g => { const rows = standings(groupM.filter(m => m.group_no === g.no), g.members, { points: R.groups.points, tiebreak: R.groups.tiebreak, avg: am }); const gm = groupM.filter(m => m.group_no === g.no);
        return `<div class="card"><h3>Gruppe ${LET[g.no - 1]}</h3><div class="scroll"><table style="margin-top:8px"><thead><tr><th>#</th><th>${T.data.play === 'double' ? 'Team' : 'Spieler'}</th><th>Sp</th><th>S</th><th>N</th><th>Legs</th><th>Pkt</th><th>Ø</th></tr></thead><tbody>${rows.map((r, i) => `<tr${groupsDone && adv.has(r.id) ? ' style="color:var(--grn);font-weight:600"' : ''}><td>${i + 1}.</td><td>${esc(nm(r.id))}${qq.lucky.has(r.id) ? ' <span class="tag n">LL</span>' : ''}</td><td>${r.sp}</td><td>${r.s}</td><td>${r.n}</td><td>${r.lf}:${r.la}</td><td><b>${r.pts}</b></td><td>${am.get(r.id) ? am.get(r.id).toFixed(1) : '–'}</td></tr>`).join('')}</tbody></table></div>
          <details style="margin-top:10px"${man && gm.some(m => m.id === man) ? ' open' : ''}><summary class="note" style="cursor:pointer">Spiele (${gm.filter(m => m.status === 'done').length}/${gm.length})</summary>${gm.map(m => mRow(m)).join('')}</details></div>` }).join('')}</div>`;
    }

    let koHtml = '';
    if (koM.length && !dbl) {
      const RR = maxR('ko'), third = koM.find(m => m.stage === 'ko3');
      koHtml = `<h3 style="margin:22px 0 10px">K.-o.-Phase</h3>${cols(RR, range(RR).map(r => `<div><p class="eyebrow" style="margin-bottom:8px">${roundName(r, RR)} · ${esc(gameText(koGame(R, r, RR)))}</p>${koM.filter(m => m.stage === 'ko' && m.round === r).map(box).join('')}${r === RR && third ? `<p class="eyebrow" style="margin:14px 0 8px">Spiel um Platz 3</p>${box(third)}` : ''}</div>`).join(''))}`;
    }
    if (dbl) {
      const WR = maxR('wb'), LR = maxR('lb'), gf = koM.find(m => m.stage === 'gf'), shown = m => !(m.bye && !m.winner);
      koHtml = `<h3 style="margin:22px 0 10px">Doppel-K.-o. · Gewinnerrunde</h3>${cols(WR, range(WR).map(r => `<div><p class="eyebrow" style="margin-bottom:8px">${roundName(r, WR)}</p>${koM.filter(m => m.stage === 'wb' && m.round === r).map(box).join('')}</div>`).join(''))}
        ${LR ? `<h3 style="margin:22px 0 10px">Verliererrunde <span class="note">– wer hier verliert, ist raus</span></h3>${cols(LR, range(LR).map(r => `<div><p class="eyebrow" style="margin-bottom:8px">${r === LR ? 'Verlierer-Finale' : 'Runde ' + r}</p>${koM.filter(m => m.stage === 'lb' && m.round === r && shown(m)).map(box).join('')}</div>`).join(''))}` : ''}
        ${gf ? `<h3 style="margin:22px 0 10px">Großes Finale</h3><div style="max-width:560px">${box(gf)}</div>` : ''}`;
    }

    let lgHtml = '', lgScore = null;
    if (league) {
      const team = id => (ent(id) || {}).team, H = lgM.filter(m => m.status === 'done' && team(m.winner) === 'H').length, G = lgM.filter(m => m.status === 'done' && team(m.winner) === 'G').length;
      const lH = lgM.reduce((a, m) => a + (m.legs_a || 0), 0), lG = lgM.reduce((a, m) => a + (m.legs_b || 0), 0);
      lgScore = { H, G, lH, lG };
      lgHtml = `<div class="band" style="margin:0 0 16px;padding:24px;text-align:center"><div style="display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px"><b style="font-size:clamp(16px,4vw,22px)">${esc(T.data.teams.H)}</b><div style="font:700 clamp(40px,11vw,72px)/1 Unbounded,sans-serif">${H} : ${G}</div><b style="font-size:clamp(16px,4vw,22px)">${esc(T.data.teams.G)}</b></div><p style="margin:10px 0 0;opacity:.85">Legs ${lH} : ${lG} · ${lgM.filter(m => m.status === 'done').length} von ${lgM.length} Spielen</p></div>
        ${T.data.fmt === 'liga' ? lineupHtml(org) : ''}
        ${(T.data.blocks || []).map((lab, i) => { const ms = lgM.filter(m => m.round === i + 1); return ms.length ? `<div class="card" style="margin-bottom:14px"><h3>${esc(lab)}</h3>${ms.map(m => mRow(m)).join('')}</div>` : '' }).join('')}`;
    }

    const boardsHtml = boards.length ? `<h3 style="margin:22px 0 10px">Boards ${T.auto_boards ? '<span class="tag g">automatisch</span>' : '<span class="tag n">von Hand</span>'}</h3><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">${boards.map(b => { const m = onBoard(b.nr);
        return `<div class="card" style="${m ? 'box-shadow:0 0 0 2px var(--red),var(--sh2)' : ''}"><div class="row" style="justify-content:space-between"><b>${esc(b.name)}</b>${m ? '' : '<span class="tag g">frei</span>'}</div>
          ${m ? `<p style="margin-top:8px"><b>${esc(nm(m.a))}</b> <span class="mut">–</span> <b>${esc(nm(m.b))}</b></p><p class="note">${esc(stageLabel(m))}</p>${m.writer ? `<p class="note">Schreiber: <b style="color:var(--ink)">${esc(nm(m.writer))}</b></p>` : ''}<div style="margin-top:6px;font-size:14px">${liveTxt(m)}</div>${org ? `<div class="row" style="margin-top:10px"><button class="btn2 sm" data-unc="${m.id}">Zurückziehen</button><button class="btn2 sm" data-man="${m.id}">Ergebnis</button></div>${mForm(m)}` : ''}`
            : org && q.length ? `<select data-call="${b.nr}" style="${SEL};margin-top:10px"><option value="">Spiel aufrufen …</option>${q.map(x => `<option value="${x.id}"${x.blocked ? ' disabled' : ''}>${esc(nm(x.a))} – ${esc(nm(x.b))} (${esc(stageLabel(x))})${x.blocked ? ' · spielt noch' : ''}</option>`).join('')}</select>` : '<p class="note" style="margin-top:8px">Kein Spiel in der Warteschlange.</p>'}
          <div class="row" style="margin-top:10px"><a class="btn2 sm" href="#brett" data-bs="${b.nr}">Board-Bildschirm auf diesem Gerät</a></div></div>` }).join('')}</div>
      ${org ? `<div class="row" style="margin-top:12px"><button class="btn2 sm" id="fill">Freie Boards jetzt belegen</button><button class="btn2 sm" id="autoT">${T.auto_boards ? 'Automatik aus' : 'Automatik an'}</button></div>` : ''}
      ${q.length ? `<p class="eyebrow" style="margin-top:16px">Als Nächstes</p>${q.slice(0, 6).map(x => `<p style="margin-top:4px;font-size:15px">${esc(nm(x.a))} – ${esc(nm(x.b))} <span class="note">· ${esc(stageLabel(x))}${x.blocked ? ' · wartet auf Spieler' : ''}</span></p>`).join('')}` : ''}` : '';

    let podium = [];
    const los = m => m.winner === m.a ? m.b : m.a;
    if (done && !league) {
      if (R.mode === 'groups') { const g = groupsOf(groupM)[0], rows = g ? standings(groupM, g.members, { points: R.groups.points, tiebreak: R.groups.tiebreak, avg: am }) : []; podium = rows.slice(0, 3).map(r => [r.id]) }
      else if (dbl) { const gf = koM.find(m => m.stage === 'gf'), lf = koM.find(m => m.stage === 'lb' && m.round === maxR('lb')); if (gf && gf.winner) podium = [[gf.winner], [los(gf)]].concat(lf && lf.winner ? [[los(lf)]] : []) }
      else { const RR = maxR('ko'), fin = koM.find(m => m.stage === 'ko' && m.round === RR), th = koM.find(m => m.stage === 'ko3'); if (fin) podium = [[fin.winner], [los(fin)], th ? [th.winner] : koM.filter(m => m.stage === 'ko' && m.round === RR - 1 && !m.bye).map(los)] }
    }
    let banner = '';
    if (done && podium.length) banner = `<div class="band" style="margin-bottom:16px;padding:28px"><p style="margin:0;opacity:.8">Turniersieger</p><h2 style="margin:6px 0 10px">${esc(nm(podium[0][0]))}</h2><p style="margin:0">${podium[1] ? '2. ' + podium[1].map(x => esc(nm(x))).join(', ') : ''}${podium[2] && podium[2].length ? ' · 3. ' + podium[2].map(x => esc(nm(x))).join(', ') : ''}</p><div class="row" style="margin-top:14px"><button class="btn2 sm" id="certs" style="background:rgba(255,255,255,.18);color:#fff;border-color:rgba(255,255,255,.3)">Urkunden drucken / als PDF</button></div></div>`;
    if (done && league && lgScore) banner = `<div class="msg" style="margin-bottom:16px">${lgScore.H === lgScore.G ? 'Unentschieden.' : 'Sieger: <b>' + esc(lgScore.H > lgScore.G ? T.data.teams.H : T.data.teams.G) + '</b> <button class="btn2 sm" id="certs" style="margin-left:8px">Urkunde drucken</button>'}</div>`;

    const how = league ? `<p><b>Spielplan:</b> ${T.data.fmt === 'liga' ? '4 Stammspieler + Ersatz je Team · Block 1 (8 Einzel) · 2 Doppel · Block 2 (8 Einzel) · Wechsel ab dem Doppel' : T.data.lineupN + ' Spieler je Team · ' + (T.data.blocks || []).join(' · ')}</p><p style="margin-top:6px"><b>Modus:</b> ${esc(gameText(Object.assign({}, GM, T.data.game)))}</p><p style="margin-top:6px">Jedes gewonnene Spiel zählt einen Punkt für die Mannschaft.</p>`
      : `${R.mode !== 'ko' ? `<p><b>Gruppen:</b> ${R.groups.by === 'count' ? R.groups.count + ' Gruppen' : 'etwa ' + R.groups.size + ' je Gruppe'}, ${SEED_G[R.groups.seeding]}, ${R.groups.double ? 'Hin- und Rückspiel' : 'jeder gegen jeden'} · ${esc(gameText(R.groups.game))}</p><p style="margin-top:6px"><b>Wertung:</b> Sieg ${R.groups.points.win}, Niederlage ${R.groups.points.loss} · bei Gleichstand ${R.groups.tiebreak.map(k => TIEBREAK[k]).join(', ')}</p>` : ''}
        ${R.mode === 'groups_ko' ? `<p style="margin-top:6px"><b>Weiter:</b> ${R.groups.advance} je Gruppe${R.groups.lucky ? ' + ' + R.groups.lucky + ' Lucky Loser' : ''}</p>` : ''}
        ${R.mode !== 'groups' ? `<p style="margin-top:6px"><b>K.-o.:</b> ${KOT[R.ko.type]} · ${(R.mode === 'ko' ? SEED_KO : SEED_KO_G)[R.ko.seeding]} · ${esc(gameText(R.ko.game))}${R.ko.third ? ' · Spiel um Platz 3' : ''}</p>` : ''}`;
    const sub = league ? `Liga-Spieltag · ${esc(T.data.teams.H)} gegen ${esc(T.data.teams.G)}` : `${MODE[R.mode]} · ${T.data.play === 'double' ? 'Doppel' : 'Einzel'} · ${T.data.entrants.length} ${T.data.play === 'double' ? 'Teams' : 'Spieler'}`;
    el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:14px"><button class="btn2 sm" id="tBack">← Alle Turniere</button><div class="row">${org && R.mode === 'groups_ko' && groupsDone && !koM.length ? `<button class="btn" id="startKo">${R.ko.type === 'double' ? 'Doppel-K.-o. auslosen' : 'K.-o.-Runde auslosen'}</button>` : ''}${org ? '<button class="btn2 sm" id="tDel">Löschen</button>' : ''}</div></div>
      <div class="hello"><div><span class="tag ${done ? 'g' : 'b'}">${done ? 'Beendet' : 'Läuft'}</span><h2>${esc(T.name)}</h2><p class="mut" style="margin-top:6px">${sub}${T.data.writer && T.data.writer !== 'off' ? ' · Schreiber: ' + (T.data.writer === 'loser' ? 'Verlierer' : 'wer frei ist') : ''}</p></div></div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      ${banner}${league ? lgHtml : ''}
      <details class="card"><summary style="cursor:pointer;font-weight:600">So wird gespielt</summary><div style="margin-top:10px;font-size:15px">${how}</div></details>
      ${boardsHtml}${groupsHtml}${koHtml}${statsHtml(list)}`;
    msg = '';
    const cb = el.querySelector('#certs');
    if (cb) cb.onclick = () => {
      if (league) { const w = lgScore.H > lgScore.G ? 'H' : 'G'; printCerts([{ place: 1, id: null, name: T.data.teams[w] }], list); return }
      printCerts(podium.flatMap((ids, i) => ids.filter(Boolean).map(id => ({ place: i + 1, id }))), list);
    };
    bindView(el, R, q); if (T.data.fmt === 'liga') bindLineup(el);
  }

  function bindView(el, R, q) {
    const qs = s => el.querySelector(s);
    qs('#tBack').onclick = () => { tid = null; man = null; render(el) };
    const del = qs('#tDel'); if (del) { let st = 0; del.onclick = async () => { if (!st) { st = 1; del.textContent = 'Wirklich löschen?'; return } await S.sb.from('am_tournaments').delete().eq('id', T.id); tid = null; msg = 'Turnier gelöscht.'; render(el) } }
    const sk = qs('#startKo'); if (sk) sk.onclick = async () => {
      sk.disabled = true; const am = avgMap(), { list } = qualifiers(R, MS.filter(m => m.stage === 'group'), am); let seeds;
      if (R.ko.seeding === 'random') seeds = shuffle(list).map(r => r.id);
      else { const qd = r => r.sp || 1, byPlace = [...list].sort((a, b) => a.place - b.place || (R.ko.seeding === 'ranked' ? (b.pts / qd(b) - a.pts / qd(a) || b.diff / qd(b) - a.diff / qd(a) || b.lf / qd(b) - a.lf / qd(a)) : a.group - b.group)); seeds = avoidSameGroup(byPlace, nextPow2(byPlace.length)).map(r => r && r.id) }
      const { error } = await S.sb.from('am_tour_matches').insert(koBuild(T.id, R, seeds)); msg = error ? error.message : 'K.-o.-Runde ausgelost.'; await refresh(el, true);
    };
    el.querySelectorAll('[data-here]').forEach(b => b.onclick = () => startHere(MS.find(m => m.id === b.dataset.here), null));
    el.querySelectorAll('[data-man]').forEach(b => b.onclick = () => { man = man === b.dataset.man ? null : b.dataset.man; view(el) });
    el.querySelectorAll('[data-mf]').forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const a = +f.a.value, b = +f.b.value, m = MS.find(x => x.id === f.dataset.mf), need = (m.game || {}).sets || (m.game || {}).legs;
      if (a === b || Math.max(a, b) !== need) { msg = 'Ungültig: Der Sieger braucht genau ' + need + ((m.game || {}).sets ? ' Sätze.' : ' Legs.'); return view(el) }
      const { error } = await S.sb.rpc('am_tour_result', { p_match: m.id, p_legs_a: a, p_legs_b: b, p_stats: { manual: true } }); man = null; msg = error ? error.message : 'Ergebnis gespeichert.'; await refresh(el, true);
    });
    el.querySelectorAll('[data-call]').forEach(s => s.onchange = async () => { if (!s.value) return; const error = await callMatch(s.value, +s.dataset.call); msg = error ? error.message : 'Spiel aufgerufen.'; await refresh(el, true) });
    el.querySelectorAll('[data-unc]').forEach(b => { let st = 0; b.onclick = async () => { if (!st) { st = 1; b.textContent = 'Sicher?'; return } await S.sb.from('am_tour_matches').update({ board: null, called_at: null, live: null, writer: null }).eq('id', b.dataset.unc); await refresh(el, true) } });
    el.querySelectorAll('[data-bs]').forEach(a => a.onclick = () => setBoard({ tid: T.id, nr: +a.dataset.bs }));
    const fl = qs('#fill'); if (fl) fl.onclick = async () => { const n = await fillBoards(); msg = n ? n + ' Spiel(e) aufgerufen.' : 'Kein freies Board oder kein passendes Spiel.'; await refresh(el, true) };
    const at = qs('#autoT'); if (at) at.onclick = async () => { await S.sb.from('am_tournaments').update({ auto_boards: !T.auto_boards }).eq('id', T.id); await refresh(el, true) };
    startPoll(el);
    if (isOrg() && T.auto_boards && T.status !== 'done' && (T.boards || []).some(b => !onBoard(b.nr)) && q.some(x => !x.blocked)) setTimeout(async () => { const n = await fillBoards(); if (n) refresh(el, true) }, 400);
  }
  async function fillBoards() {
    const q = queue(), busy = busySet(), used = new Set(); let n = 0;
    for (const b of T.boards || []) { if (onBoard(b.nr)) continue; const nx = q.find(x => !used.has(x.id) && !pk(x.a).concat(pk(x.b)).some(k => busy.has(k))); if (!nx) break; used.add(nx.id);
      const error = await callMatch(nx.id, b.nr, busy); if (!error) n++ }
    return n;
  }
  const sig = () => JSON.stringify([T && T.status, T && T.auto_boards, MS.map(m => [m.id, m.status, m.a, m.b, m.board, m.writer, m.live && m.live.at, m.legs_a, m.legs_b])]);
  async function refresh(el, force) { if (!tid) return; try { await load(tid) } catch (e) { return } const s = sig(); if (force || (s !== lastSig && !man)) { lastSig = s; view(el) } }
  function startPoll(el) { stopPoll(); lastSig = sig(); poll = setInterval(() => { if (!document.getElementById('v-turnier').classList.contains('on')) return stopPoll(); refresh(el) }, 4000) }
  function stopPoll() { if (poll) clearInterval(poll); poll = null }

  function startHere(m, board, starter) {
    const sides = [ent(m.a), ent(m.b)].map(e => ({ name: e.name, players: e.players.map(p => ({ id: p.id || null, name: p.name })) })), g = Object.assign({}, GM, m.game);
    DT.Match.startCfg({ mode: 'x01', kind: 'match', form: sides.some(x => x.players.length > 1) ? 'double' : 'single', start: g.start, in: g.in, out: g.out, legs: g.legs, sets: g.sets || 0, starter: starter != null ? starter : Math.random() < .5 ? 0 : 1, sides, tour: { tid: T.id, mid: m.id, board, title: T.name + ' · ' + stageLabel(m), writer: m.writer ? nm(m.writer) : null } });
  }
  async function result(tour, sm, st) {
    const useSets = st.sets && (st.sets[0] || st.sets[1]);
    const r = await S.queue({ t: 'rpc', fn: 'am_tour_result', args: { p_match: tour.mid, p_legs_a: useSets ? st.sets[0] : st.legs[0], p_legs_b: useSets ? st.sets[1] : st.legs[1], p_stats: { players: sm.players } } });
    return r && r.queued ? 'queued' : 'ok';
  }
  let liveT = 0;
  function live(tour, st) {
    if (!ok() || Date.now() - liveT < 1200) return; liveT = Date.now();
    S.sb.from('am_tour_matches').update({ live: { rem: st.rem, legs: st.legs, sets: st.sets && (st.sets[0] || st.sets[1]) ? st.sets : null, turn: st.turn, at: Date.now() } }).eq('id', tour.mid).then(() => {});
  }

  /* ---------- Board-Bildschirm ---------- */
  const getBoard = () => { try { return JSON.parse(localStorage.getItem('am-board')) } catch (e) { return null } };
  const setBoard = v => { try { v ? localStorage.setItem('am-board', JSON.stringify(v)) : localStorage.removeItem('am-board') } catch (e) {} };
  let bPoll = null, bSig = '';
  async function board(el) {
    if (bPoll) clearInterval(bPoll); bPoll = null;
    if (!ok()) { el.innerHTML = '<div class="card"><p>Der Board-Bildschirm braucht ein Online-Konto im Verein.</p></div>'; return }
    const sel0 = getBoard();
    if (!sel0) {
      let q = S.sb.from('am_tournaments').select('id,name,boards,status,data').neq('status', 'done').order('created_at', { ascending: false });
      q = S.club ? q.eq('club_id', S.club.id) : q.eq('created_by', S.user.id);
      const { data } = await q; const list = (data || []).filter(t => t.data && t.data.v === 2 && (t.boards || []).length);
      el.innerHTML = `<div class="hello"><div><span class="tag b">Board-Bildschirm</span><h2>Welches Board ist das?</h2><p class="mut" style="margin-top:6px">Dieses Gerät zeigt dann automatisch das aufgerufene Spiel.</p></div></div>
        ${list.length ? list.map(t => `<div class="card" style="margin-bottom:12px"><h3>${esc(t.name)}</h3><div class="row" style="margin-top:10px">${t.boards.map(b => `<button class="btn" data-pick="${t.id}|${b.nr}">${esc(b.name)}</button>`).join('')}</div></div>`).join('') : '<div class="card"><p class="note">Kein laufendes Turnier mit Boards.</p><div class="row" style="margin-top:12px"><a class="btn sm" href="#turnier">Zu den Turnieren</a></div></div>'}`;
      el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { const [t, n] = b.dataset.pick.split('|'); setBoard({ tid: t, nr: +n }); board(el) });
      return;
    }
    const tick = async () => {
      if (!document.getElementById('v-brett').classList.contains('on')) { clearInterval(bPoll); bPoll = null; return }
      try { await load(sel0.tid) } catch (e) { return }
      if (!T) { setBoard(null); return board(el) }
      const b = (T.boards || []).find(x => x.nr === sel0.nr) || { nr: sel0.nr, name: 'Board ' + sel0.nr }, m = onBoard(sel0.nr);
      const s = JSON.stringify([T.status, m && m.id, m && m.writer, queue().slice(0, 4).map(x => x.id), DT.AD.state, DT.Match.active()]); if (s === bSig) return; bSig = s;
      if (m) {
        const tr = DT.Match.tour(), running = DT.Match.active() && tr && tr.mid === m.id;
        el.innerHTML = `<div style="text-align:center;padding:30px 10px"><p class="mut">${esc(b.name)} · ${esc(T.name)} · ${esc(stageLabel(m))}</p>
          <h2 style="font-size:clamp(32px,7vw,64px);margin:14px 0">${esc(nm(m.a))} <span class="mut" style="font-size:.5em">gegen</span> ${esc(nm(m.b))}</h2><p class="mut">${esc(gameText(Object.assign({}, GM, m.game)))}</p>${m.writer ? `<p style="margin-top:10px;font-size:20px">Schreiber: <b>${esc(nm(m.writer))}</b></p>` : ''}
          ${running ? '<div class="row" style="justify-content:center;margin-top:20px"><a class="btn" href="#spiel" style="font-size:20px;padding:0 30px;min-height:58px">Spiel fortsetzen</a></div>'
          : `<p style="margin-top:18px">Bitte ans Board. Ausbullen – wer beginnt?</p><div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-st="0" style="min-height:58px">${esc(nm(m.a))}</button><button class="btn" data-st="1" style="min-height:58px">${esc(nm(m.b))}</button><button class="btn2" data-st="r" style="min-height:58px">Zufall</button></div>`}
          <p class="note" style="margin-top:20px">Autodarts: ${DT.AD.state === 'an' ? 'verbunden – Darts werden zusätzlich automatisch eingetragen' : 'aus – Eingabe per Gesamtscore'}</p></div>`;
        el.querySelectorAll('[data-st]').forEach(x => x.onclick = () => startHere(m, sel0.nr, x.dataset.st === 'r' ? null : +x.dataset.st));
      } else {
        const nx = queue().filter(x => !x.blocked).slice(0, 4);
        el.innerHTML = `<div style="text-align:center;padding:40px 10px"><p class="mut">${esc(T.name)}</p><h2 style="font-size:clamp(44px,10vw,90px);margin:8px 0">${esc(b.name)}</h2>
          <p style="font-size:20px"><span class="tag g" style="font-size:16px">frei</span> wartet auf das nächste Spiel</p>
          ${T.status === 'done' ? `<div class="card" style="margin-top:20px"><h3>Turnier beendet${T.winner ? ' – Sieger: ' + esc(nm(T.winner)) : ''}</h3></div>` : ''}</div>
          ${nx.length ? `<div class="card"><h3>Als Nächstes</h3>${nx.map(x => `<p style="margin-top:8px">${esc(nm(x.a))} – ${esc(nm(x.b))} <span class="note">· ${esc(stageLabel(x))}</span></p>`).join('')}</div>` : ''}
          <div class="row" style="justify-content:center;margin-top:16px"><button class="btn2 sm" id="chg">Anderes Board wählen</button>${document.documentElement.requestFullscreen ? '<button class="btn2 sm" id="fsb">Vollbild</button>' : ''}<a class="btn2 sm" href="#einstellungen">Autodarts (optional)</a></div>`;
        const c = el.querySelector('#chg'); if (c) c.onclick = () => { setBoard(null); bSig = ''; board(el) };
        const f = el.querySelector('#fsb'); if (f) f.onclick = () => document.documentElement.requestFullscreen().catch(() => {});
      }
    };
    bSig = ''; await tick(); bPoll = setInterval(tick, 4000);
  }

  async function clubCard() {
    if (!ok() || !S.club) return '';
    const { data } = await S.sb.from('am_tournaments').select('id,name,status,winner,data').eq('club_id', S.club.id).order('created_at', { ascending: false }).limit(6);
    const list = (data || []).filter(t => t.data && t.data.v === 2);
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>Turniere</h3><div class="row"><a class="btn2 sm" href="#brett">Board</a><a class="btn sm" href="#turnier">Turniere</a></div></div>
      ${list.length ? list.map(t => `<p style="margin-top:10px;font-size:15px"><b>${esc(t.name)}</b> · ${t.status === 'done' ? 'Sieger: ' + esc((t.data.entrants.find(e => e.id === t.winner) || {}).name || '–') : 'läuft'}</p>`).join('') : '<p class="note" style="margin-top:8px">Noch kein Turnier.</p>'}</div>`;
  }

  DT.Tour = { _t: { koRows, roundRobin, standings, qualifiers, avoidSameGroup, rulesOf, nextPow2 }, render, board, result, live, clubCard, back: tour => { if (tour && tour.board) return 'brett'; tid = tour ? tour.tid : null; return 'turnier' } };
})();
