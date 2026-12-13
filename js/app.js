/* dart-Training – Oberfläche */
(() => {
  const { G, ORDER, nm, SK, CATS, prep, goalFor, pct } = DT;
  const C = DT.Coach, S = DT.Store, AD = DT.AD;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = () => S.P;
  const save = () => S.save();
  const dDE = t => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });

  /* ---------- Board ---------- */
  const pt = (r, a) => [(r * Math.cos(a * Math.PI / 180)).toFixed(2), (r * Math.sin(a * Math.PI / 180)).toFixed(2)];
  const arc = (r1, r2, a1, a2) => { const [x1, y1] = pt(r2, a1), [x2, y2] = pt(r2, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1); return `M${x1} ${y1}A${r2} ${r2} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 0 ${x4} ${y4}Z` };
  const RINGS = [[162, 170, 2, 'd'], [107, 162, 1, 'o'], [99, 107, 3, 't'], [16, 99, 1, 'i']];
  const boardSVG = p => '<circle r="200" fill="#0b0b0b" data-n="0" data-m="0"/>' + ORDER.map((n, i) => {
    const c = -90 + i * 18, ev = i % 2 === 0;
    return RINGS.map(([a, b, m, k]) => `<path id="${p}${n}${k}" d="${arc(a, b, c - 9, c + 9)}" fill="${m === 1 ? (ev ? '#1b1b1b' : '#efe3c4') : (ev ? '#d3232f' : '#12854a')}" data-n="${n}" data-m="${m}" data-b="${k}"/>`).join('') + (() => { const [x, y] = pt(185, c); return `<text x="${x}" y="${y}">${n}</text>` })();
  }).join('') + `<circle id="${p}b25" r="16" fill="#12854a" data-n="25" data-m="1"/><circle id="${p}b50" r="6.35" fill="#d3232f" data-n="25" data-m="2"/>`;
  $('#heroBoard').innerHTML = boardSVG('h'); $('#loginBoard').innerHTML = boardSVG('l'); $('#board').innerHTML = boardSVG('s');
  const ids = (h, p) => !h ? [] : h.n === 25 ? (h.m === 2 ? [p + 'b50'] : h.m === 1 ? [p + 'b25'] : [p + 'b25', p + 'b50']) : ({ 0: 'doti', 1: 'oi', 2: 'd', 3: 't' }[h.m] || '').split('').map(k => p + h.n + k);
  const hl = h => { document.querySelectorAll('#board .hl').forEach(e => e.classList.remove('hl')); ids(h, 's').forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hl') }) };
  const flash = d => { if (!d || !d.n) return; const id = d.n === 25 ? (d.m === 2 ? 'sb50' : 'sb25') : 's' + d.n + (d.m === 2 ? 'd' : d.m === 3 ? 't' : d.b === 'i' ? 'i' : 'o'); const e = document.getElementById(id); if (!e) return; e.classList.add('hit'); setTimeout(() => e.classList.remove('hit'), 650) };
  // Deko-Animation auf der Startseite
  let heroI = 0; setInterval(() => { if (!$('#v-start').classList.contains('on')) return; document.querySelectorAll('#heroBoard .hl').forEach(e => e.classList.remove('hl')); const seq = [{ n: 20, m: 3 }, { n: 19, m: 3 }, { n: 16, m: 2 }, { n: 25, m: 2 }, { n: 20, m: 2 }]; ids(seq[heroI++ % seq.length], 'h').forEach(i => { const e = document.getElementById(i); if (e) e.classList.add('hl') }) }, 1400);

  /* ---------- Startseite ---------- */
  const ICO = {
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    coach: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
  };
  const FEAT = [['target', '15+ Trainings', 'Scoring, Treble, Doppel, Checkout, Shanghai, Halve-It, Catch 40, 501 und mehr – mit Varianten für jede Stufe.'],
    ['coach', 'Coach mit Live-Tipps', 'Erkennt, ob deine Darts links, rechts, zu hoch oder zu tief landen, und sagt dir während des Trainings, woran du arbeiten kannst.'],
    ['cal', 'Tages- & Wochenplan', 'Jeden Tag fünf Übungen passend zu deinem Stand. Jede Woche ein Bericht mit neuem Schwerpunkt.'],
    ['chart', 'Statistik', 'Verlauf jeder Übung, Bestwerte, Stufen und dein Wurfbild auf einen Blick.'],
    ['plug', 'Autodarts direkt', 'Verbindung über die IP deines Board-Managers – ohne Erweiterung, ohne Umweg.'],
    ['user', 'Eigenes Konto', 'Anmelden und Fortschritt behalten. Online-Konten mit Supabase, auf Wunsch geräteübergreifend.']];
  $('#featGrid').innerHTML = FEAT.map(([i, t, d]) => `<div class="card"><div class="ico"><svg viewBox="0 0 24 24">${ICO[i]}</svg></div><h3>${t}</h3><p>${d}</p></div>`).join('');
  $('#gameList').innerHTML = Object.keys(G).filter(k => k !== 'test').map(k => `<span>${esc(G[k].name)}</span>`).join('');

  /* ---------- Navigation ---------- */
  const PRIV = ['dashboard', 'training', 'coach', 'statistik', 'einstellungen'];
  const navRender = v => {
    const items = S.user ? [['dashboard', 'Dashboard'], ['training', 'Training'], ['coach', 'Coach'], ['statistik', 'Statistik'], ['einstellungen', 'Einstellungen'], ['abmelden', 'Abmelden']] : [['start', 'Start'], ['login', 'Anmelden']];
    $('#nav').innerHTML = items.map(([h, l]) => `<a href="#${h}"${h === v ? ' aria-current="page"' : ''}>${l}</a>`).join('');
    const cta = S.user ? '#dashboard' : '#login';['#heroCta', '#bandCta'].forEach(s => $(s).setAttribute('href', cta));
    $('#heroCta').textContent = S.user ? 'Zum Dashboard' : 'Kostenlos starten';
  };
  let view = 'start';
  const route = async () => {
    let h = (location.hash || '').slice(1) || (S.user ? 'dashboard' : 'start');
    if (h === 'abmelden') { AD.disconnect(true); cur = null; await S.logout(); location.hash = 'start'; return }
    if (PRIV.includes(h) && !S.user) h = 'login';
    if (h === 'login' && S.user) h = 'dashboard';
    if (!document.getElementById('v-' + h)) h = S.user ? 'dashboard' : 'start';
    view = h;
    document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + h));
    navRender(h);
    ({ login: renderLogin, dashboard: renderDash, training: renderTraining, coach: renderCoach, statistik: renderStats, einstellungen: renderSettings }[h] || (() => {}))();
  };
  window.addEventListener('hashchange', route);

  /* ---------- Anmeldung ---------- */
  let authTab = 'in';
  const renderLogin = () => {
    const cloud = S.cloud(), locals = S.locals();
    const localForm = `<form id="fLocal"><label for="lname">Spielername</label><input id="lname" autocomplete="nickname" placeholder="z. B. Dark Angel" required>
      <div class="row" style="margin-top:14px"><button class="${cloud ? 'btn2' : 'btn'}" type="submit">${cloud ? 'Lokal ohne Konto weiter' : 'Profil öffnen'}</button></div></form>
      ${locals.length ? `<p class="note" style="margin-top:14px">Vorhandene Profile auf diesem Gerät:</p><div class="profiles">${locals.map(u => `<button class="btn2 sm" data-prof="${esc(u.name)}">${esc(u.name)}</button>`).join('')}</div>` : ''}`;
    $('#authBox').innerHTML = cloud ? `<div class="tabs"><button aria-pressed="${authTab === 'in'}" data-tab="in">Anmelden</button><button aria-pressed="${authTab === 'up'}" data-tab="up">Registrieren</button></div>
      <form id="fCloud">${authTab === 'up' ? '<label for="cname">Spielername</label><input id="cname" autocomplete="nickname" required>' : ''}
      <label for="cmail">E-Mail</label><input id="cmail" type="email" autocomplete="email" required>
      <label for="cpw">Passwort</label><input id="cpw" type="password" autocomplete="${authTab === 'up' ? 'new-password' : 'current-password'}" minlength="6" required>
      <div id="aerr" style="margin-top:12px"></div>
      <div class="row" style="margin-top:14px"><button class="btn" type="submit">${authTab === 'up' ? 'Konto erstellen' : 'Anmelden'}</button></div></form>
      <hr style="border:0;border-top:1px solid var(--line);margin:22px 0 6px">${localForm}`
      : `<h3>Profil öffnen</h3><p class="note" style="margin-top:6px">Dein Fortschritt wird in diesem Browser gespeichert. Online-Konten mit Passwort lassen sich über Supabase einschalten (siehe Anleitung im Repo).</p>${localForm}`;
    $('#authBox').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { authTab = b.dataset.tab; renderLogin() });
    $('#fLocal').onsubmit = e => { e.preventDefault(); try { S.localLogin($('#lname').value); afterLogin() } catch (x) { alertBox(x.message) } };
    $('#authBox').querySelectorAll('[data-prof]').forEach(b => b.onclick = () => { S.localLogin(b.dataset.prof); afterLogin() });
    const f = $('#fCloud'); if (f) f.onsubmit = async e => {
      e.preventDefault(); const er = $('#aerr'); er.innerHTML = '';
      try {
        if (authTab === 'up') { const r = await S.register($('#cmail').value.trim(), $('#cpw').value, $('#cname').value.trim()); if (r === 'bestaetigen') { er.innerHTML = '<div class="msg">Fast geschafft: Bitte bestätige die E-Mail und melde dich dann an.</div>'; authTab = 'in'; return } }
        else await S.login($('#cmail').value.trim(), $('#cpw').value);
        afterLogin();
      } catch (x) { er.innerHTML = `<div class="msg e">${esc(x.message || x)}</div>` }
    };
  };
  const alertBox = m => { const b = $('#authBox'); const d = document.createElement('div'); d.className = 'msg e'; d.style.marginTop = '12px'; d.textContent = m; b.appendChild(d) };
  const afterLogin = () => { C.weeklyAdjust(P()); save(); const ip = AD.savedIp(); if (ip && AD.state === 'aus') AD.connect(ip); location.hash = 'dashboard'; route() };

  /* ---------- Dashboard ---------- */
  const startBtn = (g, c, extra) => `data-start='${esc(JSON.stringify(Object.assign({ g, c }, extra || {})))}'`;
  const bindStarts = root => root.querySelectorAll('[data-start]').forEach(b => b.onclick = () => { const x = JSON.parse(b.dataset.start); start(x.g, x.c, x) });
  const dayStreak = p => { const days = new Set(p.hist.map(h => C.dayKey(h.d))); let n = 0, t = Date.now(); if (!days.has(C.dayKey(t))) t -= C.DAY; while (days.has(C.dayKey(t))) { n++; t -= C.DAY } return n };
  const renderDash = () => {
    const p = P(), plan = C.dailyPlan(p); save();
    const done = (p.planDone || {})[plan.date] || [], lv = C.levels(p), rep = C.weeklyReport(p);
    const next = plan.blocks.findIndex((b, i) => !done.includes(i));
    const wd = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const days = Array.from({ length: 7 }, (_, i) => { const t = Date.now() - (6 - i) * C.DAY, k = C.dayKey(t); return { l: new Date(t).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2), v: p.hist.filter(h => C.dayKey(h.d) === k).reduce((s, h) => s + (h.darts || 0), 0) } });
    const mx = Math.max(30, ...days.map(d => d.v));
    const tip = rep.points[1] || rep.points[0] || C.TIPS.routine[new Date().getDate() % C.TIPS.routine.length];
    const lastRep = (p.reports || []).at(-1);
    $('#dash').innerHTML = `<div class="hello"><div><p class="mut">${esc(wd)}</p><h2>Hallo, ${esc(p.name)}</h2></div>
      ${next >= 0 ? `<button class="btn" id="goNext">${done.length ? 'Weiter mit Übung ' + (next + 1) : 'Tagesplan starten'}</button>` : '<span class="tag g">Tagesplan erledigt</span>'}</div>
      ${!p.lv ? `<div class="band" style="margin-bottom:18px"><h2 style="margin:0">Mach zuerst den Einstufungstest</h2><p>Rund 50 Darts in vier Teilen. Danach kennt der Coach deinen Stand und setzt passende Ziele.</p><button class="btn" ${startBtn('test', {})}>Einstufungstest starten</button></div>` : ''}
      <div class="grid g4" style="margin-bottom:14px">
        <div class="card kpi"><span class="num">${rep.cur.darts}</span><span>Darts diese Woche</span></div>
        <div class="card kpi"><span class="num">${rep.cur.n}</span><span>Einheiten diese Woche</span></div>
        <div class="card kpi"><span class="num">${dayStreak(p)}</span><span>Trainingstage in Folge</span></div>
        <div class="card kpi"><span class="num">${esc(SK[plan.focus])}</span><span>Heutiger Schwerpunkt</span></div>
      </div>
      <div class="grid g2">
        <div class="card plan"><div class="row" style="justify-content:space-between"><h3>Dein Plan für heute</h3><span class="tag n">ca. ${plan.blocks.reduce((s, b) => s + b.min, 0)} Min.</span></div>
          ${plan.blocks.map((b, i) => `<div class="blk${done.includes(i) ? ' done' : ''}"><span class="chk">${done.includes(i) ? '✓' : i + 1}</span><div><b>${esc(G[b.g].name)}${presetLabel(b.g, b.c)}</b><small>${esc(b.why)}${b.goal != null ? ' Ziel: ' + goalText(b.g, b.goal) + '.' : ''}</small></div><button class="${done.includes(i) ? 'btn2' : 'btn'} sm" ${startBtn(b.g, b.c, { goal: b.goal, low: b.low, sk: b.sk, pb: i })}>${done.includes(i) ? 'Nochmal' : 'Start'}</button></div>`).join('')}
        </div>
        <div class="grid">
          <div class="card tipcard"><span class="tag">Coach-Tipp</span><p style="margin-top:10px">${esc(tip)}</p>${lastRep && lastRep.changes && lastRep.changes.length ? `<p class="note" style="margin-top:10px">Letzte Wochenanpassung: ${esc(lastRep.changes.join(', '))}</p>` : ''}<div class="row" style="margin-top:12px"><a class="btn2 sm" href="#coach">Zum Coach</a></div></div>
          <div class="card"><h3>Deine Stufen</h3>${Object.keys(SK).map(k => `<div class="lvl"><span>${SK[k]}</span><div class="bar"><i style="width:${lv[k] * 20}%"></i></div><span>${lv[k]}/5</span></div>`).join('')}${!p.lv ? '<p class="note">Vorläufig – nach dem Test genau.</p>' : ''}</div>
          <div class="card"><h3>Letzte 7 Tage</h3><div class="days">${days.map(d => `<div><i style="height:${Math.max(3, d.v / mx * 100)}%"></i>${d.l}</div>`).join('')}</div></div>
        </div>
      </div>`;
    bindStarts($('#dash'));
    const gn = $('#goNext'); if (gn) gn.onclick = () => { const b = plan.blocks[next]; start(b.g, b.c, { goal: b.goal, low: b.low, sk: b.sk, pb: next }) };
  };
  const presetLabel = (g, c) => { const pr = (G[g].presets || []).find(x => JSON.stringify(Object.assign({}, x.c, { list: undefined })) === JSON.stringify(Object.assign({}, c, { list: undefined }))); return pr ? ' · ' + pr.l : g === 'co' ? ' · ab ' + c.start : g === 'tre' ? ' · T' + c.num : g === 'dblOne' ? ' · D' + c.num : '' };
  const goalText = (g, v) => ({ sco: 'Ø ' + v, x01: 'max. ' + v + ' Darts', tre: v + ' % Trebles', treRot: v + ' % Trebles', atc: 'max. ' + v + ' Darts', bull: v + ' Punkte', shanghai: v + ' Punkte', halve: v + ' Punkte', bob: v + ' Punkte', dbl: v + ' % pro Dart', dblOne: v + ' %', co: v + ' von 10', coRnd: v + ' von 10', catch40: v + ' Punkte' })[g] || v;

  /* ---------- Training ---------- */
  let cur = null, mult = 1, cat = 'alle';
  const start = (g, c, x) => {
    x = x || {}; c = prep(c || {});
    const lv = C.levels(P()), sk = x.sk || G[g].sk;
    const goal = x.goal != null ? x.goal : g === 'test' ? null : goalFor(g, c, lv[sk]);
    cur = { g, c, goal, low: !!G[g].low, sk, pb: x.pb, th: [], log: [], s: G[g].init(c), tip: { k: 'info', t: (C.TIPS.game[g] || C.TIPS.routine)[0] } };
    mult = 1; if (location.hash !== '#training') location.hash = 'training'; else renderTraining();
  };
  const replay = () => { cur.s = G[cur.g].init(cur.c); for (const d of cur.th) G[cur.g].apply(cur.s, d) };
  const throwD = d => {
    if (!cur || cur.s.done) return;
    if (d.n === 25 && d.m === 3) d.m = 2;
    const aim = G[cur.g].view(cur.s).hl;
    cur.th.push(d); cur.log.push([Date.now(), aim ? aim.n : -1, aim ? aim.m : 0, d.n, d.m, d.b === 'o' ? 1 : d.b === 'i' ? 2 : 0]);
    G[cur.g].apply(cur.s, d); mult = 1; flash(d);
    if (cur.th.length % 3 === 0) { const t = C.liveTip(cur, cur.th.length / 3); if (t) cur.tip = t }
    if (cur.s.done) finish();
    if (view === 'training') renderGame();
  };
  const undo = () => { if (!cur || cur.s.done || !cur.th.length) return; cur.th.pop(); cur.log.pop(); replay(); renderGame() };
  const finish = () => {
    const p = P(), r = G[cur.g].res(cur.s), out = C.record(p, cur, r);
    p.darts = (p.darts || []).concat(cur.log).slice(-4000);
    cur.r = r; cur.out = out; save();
  };
  $('#board').addEventListener('click', e => { const t = e.target.closest('[data-n]'); if (t && cur && !cur.s.done) { const m = +t.dataset.m; throwD({ n: +t.dataset.n, m, b: m === 1 && t.dataset.b !== 'd' ? t.dataset.b : undefined }) } });
  document.addEventListener('keydown', e => { if (e.key === 'Backspace' && view === 'training' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); undo() } });

  const renderTraining = () => {
    const lib = $('#lib'), gm = $('#game');
    if (cur) { lib.hidden = true; gm.hidden = false; renderGame(); return }
    lib.hidden = false; gm.hidden = true;
    const lv = C.levels(P());
    const keys = Object.keys(G).filter(k => cat === 'alle' || G[k].cat === cat);
    lib.innerHTML = `<h2>Trainings</h2><p class="mut" style="margin:-6px 0 18px">Wähle eine Übung und Variante. Ziele richten sich nach deiner Stufe.</p>
      <div class="cats">${[['alle', 'Alle']].concat(Object.entries(CATS)).map(([k, l]) => `<button aria-pressed="${cat === k}" data-cat="${k}">${l}</button>`).join('')}</div>
      <div class="grid g3">${keys.map(k => { const g = G[k]; return `<div class="card gcard"><span class="tag n" style="align-self:flex-start">${CATS[g.cat]}</span><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p>
        <div class="row">${g.presets.map(pr => { const gl = k === 'test' ? null : goalFor(k, pr.c, lv[g.sk]); return `<button class="btn2 sm" ${startBtn(k, pr.c)} title="${gl != null ? 'Ziel: ' + esc(goalText(k, gl)) : ''}">${esc(pr.l)}</button>` }).join('')}</div></div>` }).join('')}</div>`;
    lib.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; renderTraining() });
    bindStarts(lib);
  };
  const keypad = () => `<div class="mult">${[1, 2, 3].map(m => `<button data-mult="${m}" aria-pressed="${mult === m}">${['', 'Single', 'Double', 'Triple'][m]}</button>`).join('')}</div>
    <div class="keys">${Array.from({ length: 20 }, (_, i) => `<button data-k="${i + 1}">${i + 1}</button>`).join('')}<button data-k="25" class="w2">Bull</button><button data-k="0" class="miss">Miss</button><button id="undo" class="w2">Zurück</button></div>`;
  const renderGame = () => {
    const p = $('#panel'), g = G[cur.g];
    if (cur.s.done) {
      hl(null); setTimeout(() => document.querySelectorAll('#board .hit').forEach(e => e.classList.remove('hit')), 700); const r = cur.r, o = cur.out || {};
      p.innerHTML = `<span class="gname">${esc(g.name)} – fertig</span><div class="big">${esc(r.txt.split(' · ')[0])}</div><p class="sub">${esc(r.txt)}${cur.goal != null ? ' · Ziel: ' + esc(goalText(cur.g, cur.goal)) : ''}</p>
        ${r.lv ? `<div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))">${Object.keys(SK).map(k => `<div><b>${r.lv[k]}/5</b><span>${SK[k]}</span></div>`).join('')}</div>` : ''}
        ${o.msg ? `<div class="msg" style="margin-top:14px">${esc(o.msg)}</div>` : ''}
        ${o.tip ? `<div class="live warn" style="margin-top:12px"><b>Coach</b><span>${esc(o.tip)}</span></div>` : ''}
        <div class="row" style="margin-top:16px">${cur.g !== 'test' ? '<button class="btn" id="again">Nochmal</button>' : ''}<button class="${cur.g === 'test' ? 'btn' : 'btn2'}" id="toDash">Zum Dashboard</button><button class="btn2" id="toLib">Andere Übung</button></div>`;
      const a = $('#again'); if (a) a.onclick = () => { const c = Object.assign({}, cur.c); if (c.rand) delete c.list; start(cur.g, c, { goal: cur.goal, low: cur.low, sk: cur.sk, pb: cur.pb }) };
      $('#toDash').onclick = () => { cur = null; location.hash = 'dashboard' };
      $('#toLib').onclick = () => { cur = null; renderTraining() };
      return;
    }
    const v = g.view(cur.s); hl(v.hl);
    const vis = cur.th.slice(-(cur.th.length % 3 || 3));
    const t = cur.tip;
    p.innerHTML = `<div class="row" style="justify-content:space-between"><span class="gname">${esc(g.name)}${cur.goal != null ? ' · Ziel ' + esc(goalText(cur.g, cur.goal)) : ''}</span>${AD.state === 'an' ? '<span class="tag g">Autodarts aktiv</span>' : ''}</div>
      <div class="big">${esc(v.t)}</div><p class="sub">${esc(v.sub)}</p>
      <div class="stats">${v.stats.map(([k, x]) => `<div><b>${esc(x)}</b><span>${k}</span></div>`).join('')}</div>
      ${t ? `<div class="live ${t.k}"><b>Coach</b><span>${esc(t.t)}</span></div>` : ''}
      <div class="chips">${vis.map(d => `<span>${nm(d)}</span>`).join('')}</div>${keypad()}
      <div class="row" style="margin-top:14px"><button class="btn2 sm" id="quit">Abbrechen</button></div>`;
    p.querySelectorAll('[data-mult]').forEach(b => b.onclick = () => { mult = +b.dataset.mult; p.querySelectorAll('[data-mult]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.mult === mult)) });
    p.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const n = +b.dataset.k; throwD({ n, m: n === 0 ? 0 : n === 25 ? (mult > 1 ? 2 : 1) : mult }) });
    $('#undo').onclick = undo;
    let q = 0; $('#quit').onclick = () => { if (!q && cur.th.length) { q = 1; $('#quit').textContent = 'Wirklich abbrechen?'; return } cur = null; renderTraining() };
  };

  /* ---------- Coach ---------- */
  const renderCoach = () => {
    const p = P(), rep = C.weeklyReport(p), a = rep.a, ai = S.user && S.user.cloud;
    const total = Math.max(1, a.n - a.onTarget);
    const cell = (l, v) => `<div><span class="num">${Math.round(v / total * 100)}%</span><small>${l}</small></div>`;
    $('#coach').innerHTML = `<h2>Dein Coach</h2><p class="mut" style="margin:-6px 0 20px">Wertet jeden Dart aus, passt Stufen nach jeder Einheit und jede Woche an und plant deinen Trainingstag.</p>
      <div class="grid g2">
        <div class="card"><div class="row" style="justify-content:space-between"><h3>Wochenbericht</h3><span class="tag n">letzte 7 Tage</span></div>
          <div class="grid g4" style="margin:14px 0;grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><span class="num">${rep.cur.n}</span><span>Einheiten${diff(rep.cur.n, rep.prev.n)}</span></div><div class="kpi"><span class="num">${rep.cur.darts}</span><span>Darts${diff(rep.cur.darts, rep.prev.darts)}</span></div><div class="kpi"><span class="num">${rep.cur.days}</span><span>Tage</span></div></div>
          <p class="note">Zielerreichung pro Bereich</p>
          ${rep.rows.map(r => `<div class="lvl"><span>${SK[r.k]}</span><div class="bar${r.now != null && r.now < .8 ? ' r' : ''}"><i style="width:${r.now == null ? 0 : Math.min(100, r.now * 100 / 1.5)}%"></i></div><span>${r.now == null ? '–' : Math.round(r.now * 100) + '%'}${r.now != null && r.prev != null ? ` <span class="chg ${r.now >= r.prev ? 'up' : 'dn'}">${r.now >= r.prev ? '↑' : '↓'}</span>` : ''}</span></div>`).join('')}
          <h3 style="margin-top:18px;font-size:18px">Was du verbessern kannst</h3>
          <ul style="padding-left:20px;margin:8px 0">${rep.points.map(x => `<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ul>
          <div class="row"><span class="mut">Vorschlag für den Wochenfokus: <b style="color:var(--ink)">${SK[rep.focus]}</b></span>${p.weekFocus === rep.focus ? '<span class="tag g">aktiv</span>' : `<button class="btn sm" id="setFocus">Übernehmen</button>`}</div>
        </div>
        <div class="grid">
          <div class="card"><h3>Dein Wurfbild</h3><p class="note" style="margin-top:4px">${a.n} Darts mit klarem Ziel ausgewertet · Zielfeld getroffen: ${pct(a.onTarget, a.n)} %</p>
            <div class="compass"><div></div>${cell('zu hoch', a.high)}<div></div>${cell('links', a.left)}<div class="c"></div>${cell('rechts', a.right)}<div></div>${cell('zu tief', a.low)}<div></div></div>
            <p class="note" style="margin-top:12px">Anteil der Fehlwürfe je Richtung. Für „zu hoch/zu tief“ bei Singles liefert Autodarts das genaue Feld; beim Tippen aufs Board zählt der getippte Ring.</p>
            <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px"><div class="kpi"><span class="num">${pct(a.tre.h, a.tre.n)} %</span><span>Triple-Quote</span></div><div class="kpi"><span class="num">${pct(a.dbl.h, a.dbl.n)} %</span><span>Doppel-Quote</span></div></div>
            ${rep.dbl.length ? `<p class="note" style="margin-top:14px">Doppel mit mindestens 6 Darts</p>${rep.dbl.slice(0, 6).map(d => `<div class="hrow"><span>${d.n === 25 ? 'Bull' : 'D' + d.n}</span><div class="bar"><i style="width:${Math.max(2, d.q * 100)}%"></i></div><span>${Math.round(d.q * 100)} %</span></div>`).join('')}` : ''}
          </div>
          <div class="card"><h3>KI-Coach</h3>
            ${ai ? `<p class="note" style="margin-top:4px">Fragt Claude mit deinen Trainingsdaten. Antworten basieren auf deiner Statistik.</p>
              <div class="row" style="margin-top:12px"><button class="btn sm" data-ai="tag">Tagesanalyse</button><button class="btn2 sm" data-ai="woche">Wochenplan</button></div>
              <label for="aiq">Eigene Frage</label><textarea id="aiq" placeholder="z. B. Warum treffe ich D16 so schlecht?"></textarea>
              <div class="row" style="margin-top:10px"><button class="btn2 sm" data-ai="frage">Fragen</button></div><div id="aiOut" class="ai" style="margin-top:14px"></div>`
            : `<p style="margin-top:8px">Der eingebaute Coach läuft bereits: Er wertet jeden Dart aus, gibt Live-Tipps, baut den Tagesplan und passt Stufen jede Woche an.</p>
              <p class="note" style="margin-top:10px">Für frei formulierte Analysen und Antworten auf eigene Fragen durch eine echte KI (Claude) braucht die Seite ein Online-Konto über Supabase und die mitgelieferte Funktion „coach“ mit deinem Anthropic-API-Schlüssel. Die Anleitung steht in der README im Repo.</p>`}
          </div>
        </div>
      </div>
      ${(p.reports || []).length ? `<div class="card" style="margin-top:14px"><h3>Frühere Wochen</h3><table><thead><tr><th>Woche bis</th><th>Fokus</th><th>Anpassung</th></tr></thead><tbody>${p.reports.slice().reverse().map(r => `<tr><td>${dDE(r.d)}</td><td>${esc(SK[r.focus] || '')}</td><td>${esc((r.changes || []).join(', ') || 'keine')}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    const sf = $('#setFocus'); if (sf) sf.onclick = () => { p.weekFocus = rep.focus; p.plan = null; save(); renderCoach() };
    $('#coach').querySelectorAll('[data-ai]').forEach(b => b.onclick = async () => {
      const out = $('#aiOut'); out.textContent = 'Der Coach denkt nach …';
      try { out.textContent = await C.askAI(p, b.dataset.ai, ($('#aiq') || {}).value) } catch (e) { out.innerHTML = `<div class="msg e">${esc(e.message || e)}</div>` }
    });
  };
  const diff = (a, b) => b ? ` <span class="chg ${a >= b ? 'up' : 'dn'}">${a >= b ? '+' : ''}${a - b}</span>` : '';

  /* ---------- Statistik ---------- */
  const renderStats = () => {
    const p = P(), h = p.hist;
    if (!h.length) { $('#stats').innerHTML = '<h2>Statistik</h2><div class="card"><p class="mut">Noch keine Einheiten gespeichert. Starte mit dem Einstufungstest oder dem Tagesplan.</p><div class="row" style="margin-top:12px"><a class="btn" href="#dashboard">Zum Dashboard</a></div></div>'; return }
    const by = {}; h.forEach(x => (by[x.g] = by[x.g] || []).push(x));
    const lv = C.levels(p);
    $('#stats').innerHTML = `<h2>Statistik</h2>
      <div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><span class="num">${h.length}</span><span>Einheiten gesamt</span></div><div class="card kpi"><span class="num">${h.reduce((s, x) => s + (x.darts || 0), 0)}</span><span>Darts gesamt</span></div>${Object.keys(SK).slice(0, 2).map(k => `<div class="card kpi"><span class="num">${lv[k]}/5</span><span>${SK[k]}</span></div>`).join('')}</div>
      <div class="grid g2">${Object.keys(by).map(g => { const a = by[g].slice(-10), low = !!(G[g] && G[g].low), mx = Math.max(...a.map(x => x.v), 1), best = low ? Math.min(...by[g].map(x => x.v)) : Math.max(...by[g].map(x => x.v));
        return `<div class="card gstat"><h3>${esc(G[g] ? G[g].name : g)}<small>${by[g].length}× · Bestwert ${esc(best)}</small></h3>${a.map(x => `<div class="hrow"><span>${dDE(x.d)}</span><div class="bar${low ? ' r' : ''}"><i style="width:${Math.max(2, x.v / mx * 100)}%"></i></div><span>${esc(x.v)}</span></div>`).join('')}</div>` }).join('')}</div>
      <div class="card scroll" style="margin-top:14px"><h3>Letzte Einheiten</h3><table><thead><tr><th>Datum</th><th>Übung</th><th>Ergebnis</th><th>Ziel</th></tr></thead><tbody>${h.slice(-20).reverse().map(x => `<tr><td>${new Date(x.d).toLocaleDateString('de-DE')}</td><td>${esc(G[x.g] ? G[x.g].name : x.g)}</td><td>${esc(x.txt)}</td><td>${x.gr == null ? '–' : x.gr >= 1 ? '<span class="tag g">erreicht</span>' : Math.round(x.gr * 100) + ' %'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  /* ---------- Einstellungen ---------- */
  let resetStep = 0;
  const renderSettings = () => {
    const p = P();
    $('#settings').innerHTML = `<h2>Einstellungen</h2><div class="grid g2">
      <div class="card"><h3>Autodarts Board-Manager</h3><p class="note" style="margin-top:4px">Die Würfe kommen direkt von deinem Board-Manager im Heimnetz – ohne Erweiterung.</p>
        <label for="ip">IP-Adresse des Board-Managers</label><input id="ip" inputmode="url" placeholder="z. B. 192.168.178.50" value="${esc(AD.savedIp())}">
        <div class="row" style="margin-top:12px"><button class="btn" id="adGo">Verbinden</button><button class="btn2" id="adStop">Trennen</button></div>
        <div id="adInfo" style="margin-top:12px"></div>
        <div class="adlog" id="adLog"></div>
        <details style="margin-top:16px"><summary style="cursor:pointer;font-weight:600">Hilfe zur Verbindung</summary>
          <ol style="padding-left:20px;font-size:15px">
            <li>Der Board-Manager läuft auf dem Rechner/Pi an deinem Board. Seine Adresse siehst du dort oder in deinem Router, z. B. <code>192.168.178.50</code>. Test: im Browser <code>http://IP:3180</code> öffnen – dort erscheint der Board-Manager.</li>
            <li>IP hier eintragen (Port 3180 wird automatisch ergänzt) und „Verbinden“ drücken.</li>
            <li>Diese Seite läuft über <b>https</b>, der Board-Manager über <b>http</b>. Chrome fragt deshalb nach dem Zugriff aufs lokale Netzwerk – bitte <b>Zulassen</b>. Kommt keine Frage und es klappt nicht: Schloss-Symbol in der Adressleiste → Website-Einstellungen → „Unsicherer Inhalt“ und „Lokales Netzwerk“ auf <b>Zulassen</b>, Seite neu laden.</li>
            <li>Gerät und Board-Manager müssen im selben WLAN sein.</li>
          </ol></details>
      </div>
      <div class="grid">
        <div class="card"><h3>Konto</h3><p class="note" style="margin-top:4px">${S.user.cloud ? 'Online-Konto: ' + esc(S.user.email) : 'Lokales Profil in diesem Browser'}</p>
          <label for="pname">Spielername</label><input id="pname" value="${esc(p.name)}">
          <div class="row" style="margin-top:12px"><button class="btn2" id="saveName">Speichern</button><a class="btn2" href="#abmelden">Abmelden</a></div></div>
        <div class="card"><h3>Daten</h3><p class="note" style="margin-top:4px">Sichern oder auf ein anderes Gerät übertragen.</p>
          <div class="row" style="margin-top:12px"><button class="btn2" id="exp">Daten kopieren</button><button class="btn2" id="rst">Alle Daten löschen</button></div>
          <label for="imp">Daten einfügen</label><textarea id="imp" placeholder="Kopierte Daten hier einfügen"></textarea>
          <div class="row" style="margin-top:10px"><button class="btn2" id="impGo">Übernehmen</button></div><div id="dMsg" style="margin-top:10px"></div></div>
      </div></div>`;
    adUI();
    $('#adGo').onclick = () => AD.connect($('#ip').value);
    $('#adStop').onclick = () => AD.disconnect();
    $('#saveName').onclick = () => { p.name = $('#pname').value.trim() || p.name; save(); $('#dMsg').innerHTML = '<div class="msg">Gespeichert.</div>' };
    $('#exp').onclick = () => navigator.clipboard.writeText(JSON.stringify(p)).then(() => $('#dMsg').innerHTML = '<div class="msg">Daten kopiert.</div>', () => $('#dMsg').innerHTML = '<div class="msg e">Kopieren nicht erlaubt.</div>');
    $('#impGo').onclick = () => { try { S.importData($('#imp').value); $('#dMsg').innerHTML = '<div class="msg">Daten übernommen.</div>' } catch (e) { $('#dMsg').innerHTML = '<div class="msg e">Das sind keine gültigen Daten.</div>' } };
    $('#rst').onclick = () => { if (!resetStep) { resetStep = 1; $('#rst').textContent = 'Wirklich alles löschen?'; return } resetStep = 0; S.resetData(); renderSettings(); $('#dMsg').innerHTML = '<div class="msg">Alle Trainingsdaten gelöscht.</div>' };
  };

  /* ---------- Autodarts-Status ---------- */
  const ST = { an: 'verbunden', warte: 'verbinde …', fehler: 'Fehler', aus: 'aus' };
  const adUI = () => {
    $('#adPill').className = 'pill ' + AD.state; $('#adTxt').textContent = ST[AD.state] || AD.state;
    const i = $('#adInfo'); if (i) i.innerHTML = AD.info ? `<div class="msg${AD.state === 'fehler' ? ' e' : AD.state === 'an' ? '' : ' w'}">${esc(AD.info)}</div>` : '';
    const l = $('#adLog'); if (l) l.innerHTML = AD.log.length ? '<span class="note" style="background:none;font:14px Inter">Zuletzt erkannt:</span>' + AD.log.map(x => `<span>${esc(x)}</span>`).join('') : '';
  };
  AD.onStatus = () => { adUI(); if (view === 'training' && cur && !cur.s.done) renderGame() };
  AD.onThrow = d => { adUI(); if (cur && !cur.s.done) throwD(d) };

  /* ---------- Start ---------- */
  (async () => {
    const ok = await S.init();
    if (ok) { C.weeklyAdjust(P()); save(); const ip = AD.savedIp(); if (ip) AD.connect(ip) }
    adUI(); route();
  })();
})();
