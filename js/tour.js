/* ArrowMind – vereinsinterne Turniere (Jeder gegen Jeden oder K.-o., Einzel oder Doppel) */
(() => {
  const S = DT.Store;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} } };
  const cloud = () => !!(S.user && S.user.cloud && S.sb);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const RNAME = (r, R) => { const left = R - r; return left === 1 ? 'Finale' : left === 2 ? 'Halbfinale' : left === 3 ? 'Viertelfinale' : left === 4 ? 'Achtelfinale' : 'Runde ' + (r + 1) };

  let open = null, msg = '', list = [];

  /* ---------- Speichern / Laden ---------- */
  const localAll = () => ls.get('am-tours') || [];
  const localPut = T => { const a = localAll().filter(x => x.id !== T.id); a.unshift(T); ls.set('am-tours', a.slice(0, 20)) };
  async function save(T) {
    T.updated = Date.now(); localPut(T);
    if (!cloud()) return;
    const row = { name: T.name, format: T.format === 'ko' ? 'ko' : 'rr', mode: T.mode, data: T, status: T.done ? 'done' : 'running', winner: T.winner != null ? T.entrants[T.winner].name : null, updated_at: new Date().toISOString() };
    if (T.dbId) { const { error } = await S.sb.from('am_tournaments').update(row).eq('id', T.dbId); if (error) throw error }
    else { const { data, error } = await S.sb.from('am_tournaments').insert(Object.assign({ club_id: S.club ? S.club.id : null }, row)).select('id').single(); if (error) throw error; T.dbId = data.id; localPut(T); await S.sb.from('am_tournaments').update({ data: T }).eq('id', T.dbId) }
  }
  async function loadList() {
    if (!cloud()) { list = localAll(); return }
    let q = S.sb.from('am_tournaments').select('id,data,created_by,created_at').order('created_at', { ascending: false }).limit(30);
    q = S.club ? q.eq('club_id', S.club.id) : q.eq('created_by', S.user.id);
    const { data, error } = await q; if (error) throw error;
    list = (data || []).map(r => Object.assign(r.data, { dbId: r.id, mine: r.created_by === S.user.id }));
  }
  const canEdit = T => !cloud() || T.mine !== false || S.isTrainer();

  /* ---------- Spielplan ---------- */
  function roundRobin(n, twice) {
    const ids = [...Array(n).keys()]; if (n % 2) ids.push(null);
    const m = ids.length, rounds = [];
    let arr = ids.slice();
    for (let r = 0; r < m - 1; r++) {
      const ps = []; for (let i = 0; i < m / 2; i++) { const a = arr[i], b = arr[m - 1 - i]; if (a !== null && b !== null) ps.push(r % 2 ? [b, a] : [a, b]) }
      rounds.push(ps); arr = [arr[0], arr[m - 1], ...arr.slice(1, m - 1)];
    }
    const all = twice ? rounds.concat(rounds.map(ps => ps.map(([a, b]) => [b, a]))) : rounds;
    const out = []; all.forEach((ps, r) => ps.forEach(([a, b]) => out.push({ id: 'm' + out.length, r, a, b, res: null }))); return out;
  }
  function knockout(n) {
    let size = 2; while (size < n) size *= 2;
    const R = Math.log2(size), seeds = [...Array(size).keys()].map(i => i < n ? i : null), order = shuffle(seeds.slice(0, n)).concat(seeds.slice(n));
    const slots = []; for (let i = 0; i < size / 2; i++) slots.push([order[i], order[size - 1 - i]]);
    const ms = []; let id = 0;
    for (let r = 0; r < R; r++) { const cnt = size / 2 ** (r + 1); for (let s = 0; s < cnt; s++) ms.push({ id: 'm' + id++, r, slot: s, a: r ? -1 : slots[s][0], b: r ? -1 : slots[s][1], res: null }) }
    return { ms, R };
  }
  function propagate(T) {
    if (T.format !== 'ko') { T.done = T.matches.every(m => m.res); if (T.done) T.winner = standings(T)[0].i; return }
    for (let r = 0; r < T.R; r++) for (const m of T.matches.filter(x => x.r === r)) {
      if (!m.res && m.a !== -1 && m.b !== -1 && (m.a === null || m.b === null)) m.res = { w: m.a === null ? 1 : 0, bye: true };
      if (m.res && r < T.R - 1) { const nx = T.matches.find(x => x.r === r + 1 && x.slot === Math.floor(m.slot / 2)), win = m.res.w === 0 ? m.a : m.b; if (m.slot % 2) nx.b = win; else nx.a = win }
    }
    const fin = T.matches.find(x => x.r === T.R - 1);
    T.done = !!(fin && fin.res); if (T.done) T.winner = fin.res.w === 0 ? fin.a : fin.b;
  }
  function standings(T) {
    const t = T.entrants.map((e, i) => ({ i, name: e.name, sp: 0, s: 0, n: 0, lf: 0, la: 0, pts: 0, avgS: 0, avgN: 0 }));
    T.matches.forEach(m => { if (!m.res || m.res.bye) return; const A = t[m.a], B = t[m.b], [la, lb] = m.res.legs || [0, 0];
      A.sp++; B.sp++; A.lf += la; A.la += lb; B.lf += lb; B.la += la; if (m.res.w === 0) { A.s++; B.n++; A.pts += 2 } else { B.s++; A.n++; B.pts += 2 }
      if (m.res.avg) { if (m.res.avg[0]) { A.avgS += m.res.avg[0]; A.avgN++ } if (m.res.avg[1]) { B.avgS += m.res.avg[1]; B.avgN++ } } });
    return t.sort((x, y) => y.pts - x.pts || (y.lf - y.la) - (x.lf - x.la) || y.lf - x.lf || (y.avgN ? y.avgS / y.avgN : 0) - (x.avgN ? x.avgS / x.avgN : 0));
  }

  /* Ergebnis aus einem gespielten Match übernehmen */
  async function result(tour, sm, st) {
    const T = (localAll().find(x => x.id === tour.tid)); if (!T) return;
    const m = T.matches.find(x => x.id === tour.mi); if (!m || m.res) return;
    const avgOf = side => { const ps = sm.players.filter(p => p.side === side), d = ps.reduce((a, p) => a + (p.darts || 0), 0); return d ? +(ps.reduce((a, p) => a + p.avg * p.darts, 0) / d).toFixed(2) : 0 };
    m.res = { w: st.winner, legs: [st.legs[0], st.legs[1]], avg: [avgOf(0), avgOf(1)] };
    propagate(T); open = T.id; msg = T.done ? 'Turnier beendet – Sieger: ' + T.entrants[T.winner].name : 'Ergebnis eingetragen.';
    try { await save(T) } catch (e) { msg = 'Ergebnis lokal gespeichert, online fehlgeschlagen: ' + e.message }
  }

  /* ---------- Oberfläche ---------- */
  async function render(el) {
    el.innerHTML = '<p class="note">Lade Turniere …</p>';
    try { await loadList() } catch (e) { list = localAll(); msg = 'Online-Turniere konnten nicht geladen werden: ' + e.message }
    if (open) { const A = list.find(x => x.id === open || x.dbId === open), B = localAll().find(x => x.id === open || x.dbId === open), T = A && B ? ((B.updated || 0) > (A.updated || 0) ? Object.assign(B, { dbId: B.dbId || A.dbId, mine: A.mine }) : A) : A || B; if (T) return view(el, T); open = null }
    const members = await DT.Match.members(), SEL = DT.Match.SEL, opt = DT.Match.opt;
    const run = list.filter(t => !t.done), fin = list.filter(t => t.done);
    el.innerHTML = `<div class="hello"><div><span class="tag b">${S.club ? esc(S.club.name) : 'Turniere'}</span><h2>Turniere</h2><p class="mut" style="margin-top:6px">Kleine Vereinsturniere als Training – gespielt wird mit derselben Eingabe wie im Match.</p></div><a class="btn2 sm" href="#spiel">Einzelnes Match</a></div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      ${run.length ? `<div class="card" style="margin-bottom:16px"><h3>Laufende Turniere</h3>${run.map(t => `<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding:12px 0;margin-top:10px"><div><b>${esc(t.name)}</b><p class="note">${t.format === 'ko' ? 'K.-o.' : 'Jeder gegen Jeden'} · ${t.mode === 'double' ? 'Doppel' : 'Einzel'} · ${t.entrants.length} ${t.mode === 'double' ? 'Teams' : 'Spieler'} · ${t.matches.filter(m => m.res && !m.res.bye).length}/${t.matches.filter(m => !(m.res && m.res.bye)).length} Spiele</p></div><button class="btn sm" data-open="${t.id}">Öffnen</button></div>`).join('')}</div>` : ''}
      <form class="grid g2" id="fT">
        <div class="card"><h3>Neues Turnier</h3>
          <label for="tn">Name</label><input id="tn" maxlength="60" value="Vereinsturnier ${new Date().toLocaleDateString('de-DE')}">
          <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
            <div><label for="tf">Modus</label><select id="tf" style="${SEL}">${opt([['rr', 'Jeder gegen Jeden'], ['rr2', 'Jeder gegen Jeden (Hin & Rück)'], ['ko', 'K.-o.-System']], 'rr')}</select></div>
            <div><label for="tm">Spielform</label><select id="tm" style="${SEL}">${opt([['single', 'Einzel'], ['double', 'Doppel (2er-Teams)']], 'single')}</select></div>
            <div><label for="ts">Startpunkte</label><select id="ts" style="${SEL}">${opt([[501, '501'], [301, '301'], [170, '170'], [701, '701']], 501)}</select></div>
            <div><label for="tl">Legs (First to)</label><select id="tl" style="${SEL}">${opt([1, 2, 3, 4, 5].map(n => [n, n + (n === 1 ? ' Leg' : ' Legs')]), 2)}</select></div>
            <div><label for="ti">In</label><select id="ti" style="${SEL}">${opt([['straight', 'Straight In'], ['double', 'Double In']], 'straight')}</select></div>
            <div><label for="to">Out</label><select id="to" style="${SEL}">${opt([['double', 'Double Out'], ['single', 'Single Out'], ['master', 'Master Out']], 'double')}</select></div>
          </div>
          <div id="dblOpt" hidden><label for="tp">Teams</label><select id="tp" style="${SEL}">${opt([['rnd', 'Zufällig auslosen'], ['ord', 'In der Reihenfolge der Auswahl (1+2, 3+4 …)']], 'rnd')}</select></div></div>
        <div class="card"><h3>Teilnehmer</h3><p class="note" style="margin-top:4px">Mindestens 3 Spieler (Doppel: 4). Gäste ohne Konto unten ergänzen.</p>
          <div style="margin-top:8px">${members.map((m, i) => `<label class="check" style="margin-top:6px"><input type="checkbox" data-mem="${i}"${i === 0 ? ' checked' : ''}>${esc(m.name)}</label>`).join('')}</div>
          <label for="tg">Gäste (mit Komma getrennt)</label><input id="tg" placeholder="z. B. Tom, Lisa, Kevin">
          <div id="tErr" style="margin-top:10px"></div><div class="row" style="margin-top:14px"><button class="btn" type="submit">Turnier starten</button></div></div></form>
      ${fin.length ? `<div class="card" style="margin-top:16px"><h3>Beendete Turniere</h3>${fin.slice(0, 10).map(t => `<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding:10px 0;margin-top:8px"><span><b>${esc(t.name)}</b> <span class="note">· Sieger: ${esc(t.entrants[t.winner] ? t.entrants[t.winner].name : '–')}</span></span><button class="btn2 sm" data-open="${t.id}">Ansehen</button></div>`).join('')}</div>` : ''}`;
    msg = '';
    const q = s => el.querySelector(s);
    q('#tm').onchange = () => { q('#dblOpt').hidden = q('#tm').value !== 'double' };
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { open = b.dataset.open; render(el) });
    q('#fT').onsubmit = async e => {
      e.preventDefault();
      const ps = [...el.querySelectorAll('[data-mem]')].filter(x => x.checked).map(x => members[+x.dataset.mem]).map(m => ({ id: m.id || null, name: m.name }))
        .concat(q('#tg').value.split(',').map(s => s.trim()).filter(Boolean).map(n => ({ name: n.slice(0, 24) })));
      const mode = q('#tm').value, err = t => { q('#tErr').innerHTML = `<div class="msg e">${esc(t)}</div>` };
      if (mode === 'single' && ps.length < 3) return err('Bitte mindestens 3 Spieler auswählen.');
      if (mode === 'double' && (ps.length < 4 || ps.length % 2)) return err('Für Doppel bitte eine gerade Zahl von mindestens 4 Spielern.');
      let entrants;
      if (mode === 'double') { const order = q('#tp').value === 'rnd' ? shuffle(ps) : ps; entrants = []; for (let i = 0; i < order.length; i += 2) entrants.push({ name: order[i].name + ' & ' + order[i + 1].name, players: [order[i], order[i + 1]] }) }
      else entrants = ps.map(p => ({ name: p.name, players: [p] }));
      const f = q('#tf').value, T = { id: 't' + Date.now().toString(36), name: q('#tn').value.trim() || 'Turnier', format: f === 'ko' ? 'ko' : 'rr', twice: f === 'rr2', mode, entrants,
        game: { start: +q('#ts').value, legs: +q('#tl').value, in: q('#ti').value, out: q('#to').value }, created: Date.now(), done: false, winner: null, mine: true };
      if (T.format === 'ko') { const k = knockout(entrants.length); T.matches = k.ms; T.R = k.R } else T.matches = roundRobin(entrants.length, T.twice);
      propagate(T);
      try { await save(T); msg = 'Turnier angelegt.' } catch (x) { msg = 'Lokal angelegt – online speichern fehlgeschlagen: ' + x.message }
      open = T.id; render(el);
    };
  }

  function view(el, T) {
    const ed = canEdit(T), g = T.game;
    const mLabel = m => `${m.a == null || m.a === -1 ? (m.a === -1 ? 'offen' : 'Freilos') : esc(T.entrants[m.a].name)} <span class="mut">gegen</span> ${m.b == null || m.b === -1 ? (m.b === -1 ? 'offen' : 'Freilos') : esc(T.entrants[m.b].name)}`;
    const mRow = m => {
      const play = !m.res && m.a != null && m.b != null && m.a !== -1 && m.b !== -1 && !T.done && ed;
      return `<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding:10px 0;flex-wrap:nowrap;gap:10px"><span style="flex:1">${mLabel(m)}</span>
        ${m.res ? (m.res.bye ? '<span class="tag n">Freilos</span>' : `<b>${m.res.legs[0]} : ${m.res.legs[1]}</b>`) : play ? `<span class="row" style="flex-wrap:nowrap"><button class="btn sm" data-play="${m.id}">Spielen</button><button class="btn2 sm" data-man="${m.id}">Ergebnis</button></span>` : '<span class="tag n">wartet</span>'}</div>
        ${man === m.id ? `<form class="row" data-mf="${m.id}" style="padding:4px 0 12px"><input type="number" min="0" max="${g.legs}" name="a" style="width:80px" placeholder="${esc(T.entrants[m.a].name.split(' ')[0])}"><span>:</span><input type="number" min="0" max="${g.legs}" name="b" style="width:80px" placeholder="${esc(T.entrants[m.b].name.split(' ')[0])}"><button class="btn sm" type="submit">Speichern</button></form>` : ''}`;
    };
    let body = '';
    if (T.format === 'ko') {
      body = `<div class="scroll"><div style="display:grid;grid-template-columns:repeat(${T.R},minmax(220px,1fr));gap:14px;min-width:${T.R * 230}px">${[...Array(T.R).keys()].map(r => `<div><p class="eyebrow" style="margin-bottom:8px">${RNAME(r, T.R)}</p>${T.matches.filter(m => m.r === r).map(m => `<div class="card" style="padding:4px 14px;margin-bottom:10px">${mRow(m).replace('border-top:1px solid var(--line);', '')}</div>`).join('')}</div>`).join('')}</div></div>`;
    } else {
      const tb = standings(T);
      const rounds = [...new Set(T.matches.map(m => m.r))];
      body = `<div class="grid g2"><div class="card scroll"><h3>Tabelle</h3><table style="margin-top:8px"><thead><tr><th>#</th><th>${T.mode === 'double' ? 'Team' : 'Spieler'}</th><th>Sp</th><th>S</th><th>N</th><th>Legs</th><th>Pkt</th><th>Ø</th></tr></thead><tbody>
          ${tb.map((x, i) => `<tr${i === 0 && T.done ? ' style="color:var(--grn);font-weight:600"' : ''}><td>${i + 1}.</td><td>${esc(x.name)}</td><td>${x.sp}</td><td>${x.s}</td><td>${x.n}</td><td>${x.lf}:${x.la}</td><td><b>${x.pts}</b></td><td>${x.avgN ? (x.avgS / x.avgN).toFixed(1) : '–'}</td></tr>`).join('')}</tbody></table>
          <p class="note" style="margin-top:8px">Sieg = 2 Punkte. Bei Gleichstand zählt die Leg-Differenz, dann gewonnene Legs, dann der Schnitt.</p></div>
        <div class="card"><h3>Spielplan</h3>${rounds.map(r => `<p class="eyebrow" style="margin-top:14px">Runde ${r + 1}</p>${T.matches.filter(m => m.r === r).map(mRow).join('')}`).join('')}</div></div>`;
    }
    el.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:14px"><button class="btn2 sm" id="tBack">← Alle Turniere</button>${ed ? '<button class="btn2 sm" id="tDel">Turnier löschen</button>' : ''}</div>
      <div class="hello"><div><span class="tag ${T.done ? 'g' : 'b'}">${T.done ? 'Beendet' : 'Läuft'}</span><h2>${esc(T.name)}</h2><p class="mut" style="margin-top:6px">${T.format === 'ko' ? 'K.-o.-System' : 'Jeder gegen Jeden' + (T.twice ? ' (Hin & Rück)' : '')} · ${T.mode === 'double' ? 'Doppel' : 'Einzel'} · ${g.start} · ${{ double: 'Double', single: 'Single', master: 'Master' }[g.out]} Out · First to ${g.legs}</p></div></div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      ${T.done ? `<div class="band" style="margin-bottom:16px;padding:28px"><p style="margin:0;opacity:.8">Turniersieger</p><h2 style="margin:6px 0 0">${esc(T.entrants[T.winner].name)}</h2></div>` : ''}
      ${body}`;
    msg = '';
    const q = s => el.querySelector(s);
    q('#tBack').onclick = () => { open = null; man = null; render(el) };
    const del = q('#tDel'); if (del) { let st = 0; del.onclick = async () => { if (!st) { st = 1; del.textContent = 'Wirklich löschen?'; return } ls.set('am-tours', localAll().filter(x => x.id !== T.id)); if (cloud() && T.dbId) await S.sb.from('am_tournaments').delete().eq('id', T.dbId); open = null; msg = 'Turnier gelöscht.'; render(el) } }
    el.querySelectorAll('[data-play]').forEach(b => b.onclick = () => {
      const m = T.matches.find(x => x.id === b.dataset.play); localPut(T);
      DT.Match.startCfg({ mode: 'x01', kind: 'match', form: T.mode === 'double' ? 'double' : 'single', start: g.start, in: g.in, out: g.out, legs: g.legs, sets: 0, starter: Math.random() < .5 ? 0 : 1,
        sides: [T.entrants[m.a], T.entrants[m.b]].map(e => ({ name: e.name, players: e.players.map(p => ({ id: p.id || null, name: p.name })) })), tour: { tid: T.id, mi: m.id } });
    });
    el.querySelectorAll('[data-man]').forEach(b => b.onclick = () => { man = man === b.dataset.man ? null : b.dataset.man; view(el, T) });
    el.querySelectorAll('[data-mf]').forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const a = +f.a.value, bb = +f.b.value, m = T.matches.find(x => x.id === f.dataset.mf);
      if (a === bb || Math.max(a, bb) !== g.legs) { msg = 'Ungültig: Der Sieger braucht genau ' + g.legs + ' Legs.'; return view(el, T) }
      m.res = { w: a > bb ? 0 : 1, legs: [a, bb], manual: true }; propagate(T); man = null;
      try { await save(T); msg = T.done ? 'Turnier beendet – Sieger: ' + T.entrants[T.winner].name : 'Ergebnis gespeichert.' } catch (x) { msg = 'Lokal gespeichert, online fehlgeschlagen: ' + x.message }
      view(el, T);
    });
  }
  let man = null;

  /* Kurzübersicht für die Vereinsseite */
  async function clubCard() {
    try { await loadList() } catch (e) { return '' }
    const run = list.filter(t => !t.done).slice(0, 3), fin = list.filter(t => t.done).slice(0, 3);
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>Turniere</h3><a class="btn sm" href="#turnier">Turnier starten</a></div>
      ${run.concat(fin).length ? run.concat(fin).map(t => `<p style="margin-top:10px;font-size:15px"><b>${esc(t.name)}</b> · ${t.done ? 'Sieger: ' + esc(t.entrants[t.winner] ? t.entrants[t.winner].name : '–') : 'läuft (' + t.matches.filter(m => m.res && !m.res.bye).length + '/' + t.matches.filter(m => !(m.res && m.res.bye)).length + ' Spiele)'}</p>`).join('') : '<p class="note" style="margin-top:8px">Noch kein Turnier. Jeder gegen Jeden oder K.-o., Einzel oder Doppel.</p>'}</div>`;
  }

  DT.Tour = { render, result, clubCard, open: id => { open = id } };
})();
