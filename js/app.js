/* ArrowMind – Oberfläche */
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
  ICO.heat = '<circle cx="12" cy="12" r="9"/><circle cx="10" cy="13" r="1.6"/><circle cx="13.5" cy="10" r="1.6"/><circle cx="12" cy="15.5" r="1.2"/><circle cx="15" cy="13.5" r="1.1"/>';
  ICO.bot = '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M8.5 13h.01M15.5 13h.01M9 17h6"/>';
  ICO.link = '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>';
  const FEAT = [['coach', 'KI-Coach mit Live-Tipps', 'Erkennt, ob deine Darts links, rechts, zu hoch oder zu tief landen, und sagt dir während der Aufnahme, woran du arbeiten kannst. Täglicher Plan, wöchentlicher Bericht, Antworten von Gemini.', 'w3'],
    ['heat', 'Heatmap deiner Darts', 'Jeder Dart mit genauer Position: ArrowMind zeigt dir deine Gruppe auf T20, D16 oder Bull und wie viele Millimeter sie danebenliegt.', 'w3'],
    ['bot', 'Bot-Gegner', '501 gegen einen Computer von Ø 40 bis Ø 90 – ideal zum Einspielen.'],
    ['chart', 'Fortschrittskurven', 'Schnitt, Triple-, Doppel- und Checkout-Quote über Wochen und Monate.'],
    ['plug', 'Autodarts direkt', 'Verbindung über die IP deines Board-Managers – ohne Erweiterung.'],
    ['target', '23 Trainings', 'JDC-Challenge, Cricket, 170-Leiter, Druck-Doppel, Setup-Training, 9-Darter-Jagd, Bob\'s 27 und mehr.'],
    ['cal', 'Aufgaben & Ranglisten', 'Tages- und Wochen-Aufgaben mit Erfahrungspunkten, Level und eine Wochen-Challenge gegen alle.'],
    ['link', 'Für Vereine gemacht', 'Vereinsranglisten, Trainerbereich, Vereinsspiele, Turniere auf mehreren Boards und Liga-Spieltage.']];
  $('#featGrid').innerHTML = FEAT.map(([i, t, d, w]) => `<div class="card${w ? ' ' + w : ''}"><div class="ico"><svg viewBox="0 0 24 24">${ICO[i]}</svg></div><h3>${t}</h3><p>${d}</p></div>`).join('');
  $('#gameList').innerHTML = Object.keys(G).filter(k => k !== 'test' && !DT.G[k].hidden).map(k => `<span>${esc(G[k].name)}</span>`).join('');

  /* ---------- Navigation ---------- */
  const PRIV = ['dashboard', 'training', 'spiel', 'turnier', 'brett', 'verein', 'coach', 'statistik', 'einstellungen', 'admin', 'mitgliedschaft'];
  const navRender = v => {
    const items = S.user ? [['dashboard', 'Start', 'home'], ['training', 'Training', 'target'], ['verein', 'Verein', 'club'], ['coach', 'Coach', 'coach'], ['statistik', 'Statistik', 'chart'], ['einstellungen', 'Mehr', 'gear']].concat(S.isAdmin ? [['admin', 'Admin', 'user']] : [], [['abmelden', 'Abmelden', 'out']]) : [['start', 'Start', 'home'], ['login', 'Anmelden', 'user']];
    const NI = { club: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>', home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 19.4 9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 2z"/>', out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>' };
    $('#nav').innerHTML = items.map(([h, l, ic]) => `<a href="#${h}"${h === v ? ' aria-current="page"' : ''}${h === 'abmelden' || h === 'admin' ? ' class="x"' : ''}><svg viewBox="0 0 24 24">${NI[ic] || ICO[ic] || ''}</svg>${l}</a>`).join('');
    document.body.classList.toggle('auth', !!S.user);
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
    ({ login: renderLogin, dashboard: () => { renderDash(); appBanner() }, training: renderTraining, coach: renderCoach, statistik: renderStats, einstellungen: renderSettings, spiel: () => DT.Match.render($('#matchRoot')), turnier: () => DT.Tour.render($('#tourRoot')), brett: () => DT.Tour.board($('#boardRoot')), verein: () => { DT.Club.reset(); DT.Club.render($('#clubRoot')) }, admin: () => DT.Admin.renderAdmin($('#admRoot')), mitgliedschaft: () => DT.Admin.renderMember($('#memRoot')) }[h] || (() => {}))();
  };
  window.addEventListener('hashchange', route);
  /* Offline-Modus */
  window.addEventListener('online', () => { S.offlineUI(); S.flush() });
  window.addEventListener('offline', () => S.offlineUI());
  setInterval(() => { if (S.outbox.length || S.dirty) S.flush() }, 30000);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) { try { navigator.serviceWorker.register('sw.js').catch(() => {}) } catch (e) {} }

  /* ---------- Anmeldung ---------- */
  let authTab = 'in';
  const renderLogin = () => {
    const cloud = S.cloud(), locals = S.locals();
    const localForm = `<form id="fLocal"><label for="lname">Spielername</label><input id="lname" autocomplete="nickname" placeholder="z. B. Dark Angel" required>
      <div class="row" style="margin-top:14px"><button class="${cloud ? 'btn2' : 'btn'}" type="submit">${cloud ? 'Lokal ohne Konto weiter' : 'Profil öffnen'}</button></div></form>
      ${locals.length ? `<p class="note" style="margin-top:14px">Vorhandene Profile auf diesem Gerät:</p><div class="profiles">${locals.map(u => `<button class="btn2 sm" data-prof="${esc(u.name)}">${esc(u.name)}</button>`).join('')}</div>` : ''}`;
    if (!S.site.registration) authTab = 'in';
    $('#authBox').innerHTML = cloud ? `${!S.site.registration ? '<p class="note" style="margin-bottom:8px">Neue Registrierungen sind gerade geschlossen.</p>' : ''}<div class="tabs"${!S.site.registration ? ' hidden' : ''}><button aria-pressed="${authTab === 'in'}" data-tab="in">Anmelden</button><button aria-pressed="${authTab === 'up'}" data-tab="up">Registrieren</button></div>
      <form id="fCloud">${authTab === 'up' ? '<label for="cname">Spielername</label><input id="cname" autocomplete="nickname" required>' : ''}
      ${authTab === 'up' ? '<label for="ccode">Vereinscode <span class="mut" style="font-weight:400">(optional)</span></label><input id="ccode" maxlength="8" autocomplete="off" style="text-transform:uppercase" value="' + esc(pendingCode()) + '">' : ''}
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
        if (authTab === 'up') { const cc = ($('#ccode') || {}).value; if (cc) try { localStorage.setItem('am-code', cc.trim().toUpperCase()) } catch (e) {} const r = await S.register($('#cmail').value.trim(), $('#cpw').value, $('#cname').value.trim()); if (r === 'bestaetigen') { er.innerHTML = '<div class="msg">Fast geschafft: Bitte bestätige die E-Mail und melde dich dann an.</div>'; authTab = 'in'; return } }
        else await S.login($('#cmail').value.trim(), $('#cpw').value);
        afterLogin();
      } catch (x) { er.innerHTML = `<div class="msg e">${esc(x.message || x)}</div>` }
    };
  };
  const alertBox = m => { const b = $('#authBox'); const d = document.createElement('div'); d.className = 'msg e'; d.style.marginTop = '12px'; d.textContent = m; b.appendChild(d) };
  const pendingCode = () => { try { return localStorage.getItem('am-code') || '' } catch (e) { return '' } };
  const afterLogin = async () => { await S.meta(); if (blockedOut()) return;
    const pc = pendingCode(); if (pc && S.user.cloud && !S.club) { try { await DT.Club.join(pc) } catch (e) { console.warn(e) } } C.weeklyAdjust(P()); save(); const ip = AD.savedIp(); if (ip && AD.state === 'aus') AD.connect(ip); location.hash = 'dashboard'; route() };

  /* ---------- Dashboard ---------- */
  const startBtn = (g, c, extra) => `data-start='${esc(JSON.stringify(Object.assign({ g, c }, extra || {})))}'`;
  const bindStarts = root => root.querySelectorAll('[data-start]').forEach(b => b.onclick = () => { const x = JSON.parse(b.dataset.start); start(x.g, x.c, x) });
  const dayStreak = p => { const days = new Set(p.hist.map(h => C.dayKey(h.d))); let n = 0, t = Date.now(); if (!days.has(C.dayKey(t))) t -= C.DAY; while (days.has(C.dayKey(t))) { n++; t -= C.DAY } return n };
  const renderDash = () => {
    const p = P(), plan = C.dailyPlan(p); DT.Tasks.check(p); save();
    const lvI = DT.Tasks.level(p), TL = DT.Tasks.list(p), ch = challenge();
    const done = (p.planDone || {})[plan.date] || [], lv = C.levels(p), rep = C.weeklyReport(p);
    const next = plan.blocks.findIndex((b, i) => !done.includes(i));
    const wd = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const days = Array.from({ length: 7 }, (_, i) => { const t = Date.now() - (6 - i) * C.DAY, k = C.dayKey(t); return { l: new Date(t).toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2), v: p.hist.filter(h => C.dayKey(h.d) === k).reduce((s, h) => s + (h.darts || 0), 0) } });
    const mx = Math.max(30, ...days.map(d => d.v));
    const tip = rep.points[1] || rep.points[0] || C.TIPS.routine[new Date().getDate() % C.TIPS.routine.length];
    const lastRep = (p.reports || []).at(-1);
    $('#dash').innerHTML = `<div class="hello"><div><p class="mut">${esc(wd)}</p><h2>Hallo, ${esc(p.name)}</h2><div class="row" style="margin-top:10px"><span class="tag b">Level ${lvI.lvl} · ${esc(lvI.title)}</span><span class="note">${lvI.xp} XP · noch ${lvI.next} bis Level ${lvI.lvl + 1}</span></div></div>
      ${next >= 0 ? `<button class="btn" id="goNext">${done.length ? 'Weiter mit Übung ' + (next + 1) : 'Tagesplan starten'}</button>` : '<span class="tag g">Tagesplan erledigt</span>'}</div>
      ${!p.lv ? `<div class="band" style="margin-bottom:18px"><h2 style="margin:0">Mach zuerst den Einstufungstest</h2><p>Rund 50 Darts in vier Teilen. Danach kennt der Coach deinen Stand und setzt passende Ziele.</p><button class="btn" ${startBtn('test', {})}>Einstufungstest starten</button></div>` : ''}
      <div class="grid g4" style="margin-bottom:14px">
        <div class="card kpi"><span class="num">${rep.cur.darts}</span><span>Darts diese Woche</span></div>
        <div class="card kpi"><span class="num">${rep.cur.n}</span><span>Einheiten diese Woche</span></div>
        <div class="card kpi"><span class="num">${dayStreak(p)}</span><span>Trainingstage in Folge</span></div>
        <div class="card kpi"><span class="num">${esc(SK[plan.focus])}</span><span>Heutiger Schwerpunkt</span></div>
      </div>
      <div class="grid g2">
        <div class="card plan"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><h3>Dein Plan für heute</h3><p class="note" style="margin-top:4px">ca. ${plan.blocks.reduce((s, b) => s + b.min, 0)} Minuten · Schwerpunkt ${esc(SK[plan.focus])}</p></div><div class="ring" style="--p:${Math.round(done.length / plan.blocks.length * 100)}"><b>${done.length}/${plan.blocks.length}</b></div></div>
          ${plan.blocks.map((b, i) => `<div class="blk${done.includes(i) ? ' done' : ''}"><span class="chk">${done.includes(i) ? '✓' : i + 1}</span><div><b>${esc(G[b.g].name)}${presetLabel(b.g, b.c)}</b><small>${esc(b.why)}${b.goal != null ? ' Ziel: ' + goalText(b.g, b.goal) + '.' : ''}</small></div><button class="${done.includes(i) ? 'btn2' : 'btn'} sm" ${startBtn(b.g, b.c, { goal: b.goal, low: b.low, sk: b.sk, pb: i })}>${done.includes(i) ? 'Nochmal' : 'Start'}</button></div>`).join('')}
        </div>
        <div class="grid">
          <div class="card tipcard"><span class="tag">Coach-Tipp</span><p style="margin-top:10px">${esc(tip)}</p>${lastRep && lastRep.changes && lastRep.changes.length ? `<p class="note" style="margin-top:10px">Letzte Wochenanpassung: ${esc(lastRep.changes.join(', '))}</p>` : ''}<div class="row" style="margin-top:12px"><a class="btn2 sm" href="#coach">Zum Coach</a></div></div>
          <div class="card"><div class="row" style="justify-content:space-between"><h3>Aufgaben</h3><span class="tag b">+XP</span></div>
            ${[['Heute', TL.daily], ['Diese Woche', TL.weekly]].map(([h, arr]) => `<p class="eyebrow" style="margin:14px 0 4px">${h}</p>${arr.map(t => `<div class="lvl" style="grid-template-columns:minmax(0,1fr) 5.5em"><span>${t.done ? '✓ ' : ''}${esc(t.txt)} <small class="mut">+${t.xp} XP</small><div class="bar" style="margin-top:6px"><i style="width:${Math.round(t.have / t.goal * 100)}%"></i></div></span><span>${t.have}/${t.goal}</span></div>`).join('')}`).join('')}</div>
          ${S.user.cloud && !S.club ? `<div class="card tipcard"><span class="tag">Verein</span><h3 style="margin-top:10px">Trainierst du in einem Verein?</h3><p class="note" style="margin-top:6px">Mit dem Code deines Vereins bekommst du interne Ranglisten, Challenges und Pläne vom Trainer.</p><div class="row" style="margin-top:12px"><a class="btn sm" href="#verein">Verein beitreten oder anlegen</a></div></div>` : ''}
          <div id="dashPlans"></div>
          ${S.club ? `<div class="card tipcard"><span class="tag">Wochen-Challenge · ${esc(S.club.name)}</span><h3 style="margin-top:10px">${esc(G[ch.g].name)} · ${esc(ch.v)}</h3><p class="note" style="margin-top:6px">Dein ganzer Verein, eine Übung, eine Woche. Dein bestes Ergebnis zählt.</p>
            <div class="row" style="margin-top:12px"><button class="btn sm" ${startBtn(ch.g, ch.c)}>Mitspielen</button><a class="btn2 sm" href="#verein">Rangliste</a></div></div>` : ''}
          <div class="card"><h3>Deine Stufen</h3>${Object.keys(SK).map(k => `<div class="lvl"><span>${SK[k]}</span><div class="bar"><i style="width:${lv[k] * 20}%"></i></div><span>${lv[k]}/5</span></div>`).join('')}${!p.lv ? '<p class="note">Vorläufig – nach dem Test genau.</p>' : ''}</div>
          <div class="card"><h3>Letzte 7 Tage</h3><div class="days">${days.map(d => `<div><i style="height:${Math.max(3, d.v / mx * 100)}%"></i>${d.l}</div>`).join('')}</div></div>
        </div>
      </div>`;
    bindStarts($('#dash'));
    if (S.club) DT.Club.myPlans().then(ps => { const box = $('#dashPlans'); if (!box || !ps.length) return; box.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h3>Vom Trainer</h3><span class="tag b">${esc(S.club.name)}</span></div>${ps.slice(0, 2).map(p => DT.Club.planBlock(p, false)).join('')}</div>`; box.querySelectorAll('[data-pstart]').forEach(b => b.onclick = () => { const x = JSON.parse(b.dataset.pstart); start(x.g, x.c, x) }) });
    const gn = $('#goNext'); if (gn) gn.onclick = () => { const b = plan.blocks[next]; start(b.g, b.c, { goal: b.goal, low: b.low, sk: b.sk, pb: next }) };
  };
  const presetLabel = (g, c) => { const pr = (G[g].presets || []).find(x => JSON.stringify(Object.assign({}, x.c, { list: undefined })) === JSON.stringify(Object.assign({}, c, { list: undefined }))); return pr ? ' · ' + pr.l : g === 'co' ? ' · ab ' + c.start : g === 'tre' ? ' · T' + c.num : g === 'dblOne' ? ' · D' + c.num : '' };
  const goalText = (g, v) => ({ sco: 'Ø ' + v, x01: 'max. ' + v + ' Darts', tre: v + ' % Trebles', treRot: v + ' % Trebles', atc: 'max. ' + v + ' Darts', bull: v + ' Punkte', shanghai: v + ' Punkte', halve: v + ' Punkte', bob: v + ' Punkte', dbl: v + ' % pro Dart', dblOne: v + ' %', co: v + ' von 10', coRnd: v + ' von 10', catch40: v + ' Punkte' })[g] || v;

  /* ---------- Training ---------- */
  let cur = null, mult = 1, cat = 'alle', duo = null;
  const NODUO = ['test', 'bot'];
  /* Training zu zweit: zwei Spielstände, abwechselnd je eine Aufnahme (3 Darts) */
  const duoSave = () => { const D = cur.duo; D.slots[D.i] = { s: cur.s, th: cur.th, log: cur.log, tip: cur.tip } };
  const duoSwap = (i, quiet) => { const D = cur.duo; duoSave(); const o = D.slots[i]; cur.s = o.s; cur.th = o.th; cur.log = o.log; cur.tip = o.tip; D.i = i; if (!quiet) DT.Voice.say(D.names[i] + ', du bist dran') };
  const start = (g, c, x) => {
    x = x || {};
    if (g === 'bot' && !S.can('bot')) { location.hash = 'mitgliedschaft'; return }
    c = prep(c || {});
    const lv = C.levels(P()), sk = x.sk || G[g].sk;
    const goal = x.goal != null ? x.goal : g === 'test' ? null : goalFor(g, c, lv[sk]);
    cur = { g, c, goal, low: !!G[g].low, sk, pb: x.pb, cp: x.cp, th: [], log: [], s: G[g].init(c), tip: { k: 'info', t: (C.TIPS.game[g] || C.TIPS.routine)[0] } };
    if (duo && !NODUO.includes(g)) { cur.duo = { names: [(P().name || 'Ich').slice(0, 24), duo.name], who: [null, duo], i: 0, order: [], slots: [null, { s: G[g].init(c), th: [], log: [], tip: cur.tip }] }; duoSave() }
    mult = 1; if (location.hash !== '#training') location.hash = 'training'; else renderTraining();
  };
  const replay = () => { cur.s = G[cur.g].init(cur.c); for (const d of cur.th) G[cur.g].apply(cur.s, d) };
  const throwD = d => {
    if (!cur || cur.s.done) return;
    if (d.n === 25 && d.m === 3) d.m = 2;
    const v0 = G[cur.g].view(cur.s), aim = v0.hl, V = DT.Voice;
    if (cur.duo) cur.duo.order.push(cur.duo.i);
    cur.th.push(d); const xy = toMM(d); cur.log.push([Date.now(), aim ? aim.n : -1, aim ? aim.m : 0, d.n, d.m, d.b === 'o' ? 1 : d.b === 'i' ? 2 : 0].concat(xy || []));
    G[cur.g].apply(cur.s, d); mult = 1; flash(d);
    V.say(V.word(d));
    if (cur.th.length % 3 === 0) { const t = C.liveTip(cur, cur.th.length / 3); if (t) { if (t.k === 'warn' && t.t !== (cur.tip || {}).t && V.tips()) V.say(t.t); cur.tip = t } }
    const D = cur.duo, oth = D ? D.slots[1 - D.i] : null;
    if (D && cur.s.done && oth.s.done) finishDuo();
    else if (!D && cur.s.done) finish();
    else if (D && cur.s.done) duoSwap(1 - D.i);
    else {
      const v1 = G[cur.g].view(cur.s), X01 = ['x01', 'bot', 'nine', 'co', 'coRnd', 'catch40', 'ladder'].includes(cur.g);
      const vEnd = cur.th.length % 3 === 0;
      if (cur.g === 'sco' && vEnd) V.say(cur.th.slice(-3).reduce((a, x) => a + DT.val(x), 0));
      if (cur.g === 'bot' && v1.note && v1.note !== v0.note) V.say('Bot ' + v1.note.replace(/^Bot: .* = /, '').replace(' (überworfen)', ', überworfen') + '. Du brauchst ' + v1.t);
      else if (X01 && (vEnd || v1.t > v0.t)) V.say('Rest ' + v1.t);
      else if (!X01 && cur.g !== 'sco' && String(v1.t) !== String(v0.t)) V.say(V.target(v1.t));
      if (D && vEnd && !oth.s.done) duoSwap(1 - D.i);
    }
    if (view === 'training') renderGame();
  };
  const undo = () => {
    if (!cur) return;
    if (cur.duo) { const D = cur.duo; if (D.done || !D.order.length) return; const w = D.order.pop(); if (w !== D.i) duoSwap(w, true); cur.th.pop(); cur.log.pop(); replay(); renderGame(); return }
    if (cur.s.done || !cur.th.length) return; cur.th.pop(); cur.log.pop(); replay(); renderGame() };
  const finishDuo = () => {
    const D = cur.duo; duoSave();
    const r1 = G[cur.g].res(D.slots[1].s);
    duoSwap(0, true); D.done = true; finish(); cur.r2 = r1;
    const pt = D.who[1];
    if (S.user && S.user.cloud && S.sb && S.club) S.queue({ t: 'insert', table: 'am_scores', row: { name: D.names[1].slice(0, 30), game: cur.g, variant: variantOf(cur.g, cur.c), score: r1.v, low: !!G[cur.g].low, week: DT.Tasks.weekKey(Date.now()), club_id: S.club.id, roster_id: pt.rid || null } }).catch(e => console.warn(e));
  };
  const finish = () => {
    const p = P(), r = G[cur.g].res(cur.s), out = C.record(p, cur, r);
    p.darts = (p.darts || []).concat(cur.log).slice(-4000);
    if (cur.g !== 'test') p.xp = (p.xp || 0) + 10;
    if (cur.cp) { p.cplan = p.cplan || {}; const d = p.cplan[cur.cp.id] = p.cplan[cur.cp.id] || []; if (!d.includes(cur.cp.i)) d.push(cur.cp.i) }
    const fresh = DT.Tasks.check(p); if (fresh.length) out.tasks = fresh;
    cur.r = r; cur.out = out; save();
    DT.Voice.say(r.txt.split(' · ')[0]);
    if (S.user && S.user.cloud && S.sb && cur.g !== 'test') S.queue({ t: 'insert', table: 'am_scores', row: { name: (p.name || 'Spieler').slice(0, 30), game: cur.g, variant: variantOf(cur.g, cur.c), score: r.v, low: !!G[cur.g].low, week: DT.Tasks.weekKey(Date.now()), club_id: S.club ? S.club.id : null } }).catch(e => console.warn(e));
  };
  $('#board').addEventListener('click', e => {
    const t = e.target.closest('[data-n]'); if (!t || !cur || cur.s.done) return;
    const svg = $('#board'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse()), m = +t.dataset.m;
    throwD({ n: +t.dataset.n, m, b: m === 1 && t.dataset.b !== 'd' ? t.dataset.b : undefined, xy: [+q.x.toFixed(1), +(-q.y).toFixed(1)] });
  });
  /* Autodarts-Koordinaten in mm (y nach oben) umrechnen – Ausrichtung wird am gemeldeten Feld erkannt */
  let orient = null;
  const toMM = d => {
    if (d.xy) return d.xy; if (!d.raw) return null;
    const [rx, ry] = d.raw, C = [[170, 1], [170, -1], [1, 1], [1, -1]];
    const tryC = ([sc, fy]) => [rx * sc, ry * sc * fy];
    if (orient) return tryC(orient).map(v => +v.toFixed(1));
    for (const c of C) { const [x, y] = tryC(c), sg = DT.segmentAt(x, y); if (d.n !== 0 && sg.n === d.n && sg.m === d.m) { orient = c; return [+x.toFixed(1), +y.toFixed(1)] } }
    return null;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Backspace' && view === 'training' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); undo() } });

  const renderTraining = () => {
    const lib = $('#lib'), gm = $('#game');
    if (cur) { lib.hidden = true; gm.hidden = false; renderGame(); return }
    lib.hidden = false; gm.hidden = true;
    const lv = C.levels(P());
    const keys = Object.keys(G).filter(k => !G[k].hidden && (cat === 'alle' || G[k].cat === cat));
    lib.innerHTML = `<h2>Trainings</h2><p class="mut" style="margin:-6px 0 18px">Wähle eine Übung und Variante. Ziele richten sich nach deiner Stufe.</p>
      <div class="card tipcard" style="margin-bottom:18px"><div class="row" style="justify-content:space-between"><div><span class="tag">Gegeneinander & im Team</span><h3 style="margin-top:10px">Match & Doppel-Training</h3><p class="note" style="margin-top:4px">501, 301, 170 und mehr – Einzel, Doppel oder gegen den Bot. Eingabe per Gesamtscore.</p></div><div class="row"><a class="btn" href="#spiel">${DT.Match.active() ? 'Laufendes Spiel fortsetzen' : 'Spiel starten'}</a><a class="btn2" href="#turnier">Turnier</a></div></div></div>
      <div class="card" id="duoBox" style="margin-bottom:18px"></div>
      <div class="cats">${[['alle', 'Alle']].concat(Object.entries(CATS)).map(([k, l]) => `<button aria-pressed="${cat === k}" data-cat="${k}">${l}</button>`).join('')}</div>
      <div class="grid g3">${keys.map(k => { const g = G[k]; return `<div class="card gcard"><span class="tag n" style="align-self:flex-start">${CATS[g.cat]}</span><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p>
        <div class="row">${g.presets.map(pr => { const gl = k === 'test' ? null : goalFor(k, pr.c, lv[g.sk]); return `<button class="btn2 sm" ${startBtn(k, pr.c)} title="${gl != null ? 'Ziel: ' + esc(goalText(k, gl)) : ''}">${esc(pr.l)}</button>` }).join('')}</div></div>` }).join('')}</div>`;
    lib.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; renderTraining() });
    bindStarts(lib); duoBox();
  };
  let duoPick = false;
  const duoBox = async () => {
    const b = $('#duoBox'); if (!b) return;
    if (duo && !duoPick) {
      b.innerHTML = `<div class="row" style="justify-content:space-between"><div><span class="tag g">Zu zweit</span><h3 style="margin-top:8px">Du trainierst mit ${esc(duo.name)}</h3><p class="note" style="margin-top:4px">Jede Übung wird abwechselnd gespielt – immer eine Aufnahme (3 Darts), dann ist der andere dran. Am Ende seht ihr beide Ergebnisse.</p></div><div class="row"><button class="btn2 sm" id="duoChg">Partner ändern</button><button class="btn2 sm" id="duoOff">Allein trainieren</button></div></div>`;
      $('#duoChg').onclick = () => { duoPick = true; duoBox() }; $('#duoOff').onclick = () => { duo = null; duoBox() }; return;
    }
    if (!duoPick) {
      b.innerHTML = `<div class="row" style="justify-content:space-between"><div><span class="tag n">Allein</span><h3 style="margin-top:8px">Training zu zweit</h3><p class="note" style="margin-top:4px">Jede Übung geht auch zu zweit an einem Board – abwechselnd, mit getrennter Wertung.</p></div><button class="btn sm" id="duoOn">Partner wählen</button></div>`;
      $('#duoOn').onclick = () => { duoPick = true; duoBox() }; return;
    }
    b.innerHTML = '<p class="note">Lade Vereinsspieler …</p>';
    let ms = []; try { ms = (await DT.Match.members()).filter(m => m.id !== (S.user && S.user.id)) } catch (e) {}
    b.innerHTML = `<h3>Mit wem trainierst du?</h3><div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:10px;align-items:end;margin-top:8px">
      <div><label for="duoSel">Aus dem Verein</label><select id="duoSel" style="width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter"><option value="">– Gast –</option>${ms.map((m, i) => `<option value="${i}">${esc(m.name)}${m.account ? '' : ' (ohne Konto)'}</option>`).join('')}</select></div>
      <div><label for="duoName">oder Name des Gasts</label><input id="duoName" maxlength="24" placeholder="z. B. Tom"></div>
      <div class="row"><button class="btn sm" id="duoOk">Übernehmen</button><button class="btn2 sm" id="duoX">Abbrechen</button></div></div>
      <p class="note" style="margin-top:8px">Die Ergebnisse deines Partners landen in den Vereinsranglisten – bei Spielern ohne Konto auch in ihrer Statistik im Kader.</p>`;
    $('#duoX').onclick = () => { duoPick = false; duoBox() };
    $('#duoOk').onclick = () => { const v = $('#duoSel').value, m = v !== '' ? ms[+v] : null, n = m ? m.name : ($('#duoName').value.trim() || 'Gast');
      duo = { name: n.slice(0, 24), id: m && m.account ? m.id : null, rid: m ? m.rid : null }; duoPick = false; duoBox() };
  };
  const keypad = () => `<div class="mult">${[1, 2, 3].map(m => `<button data-mult="${m}" aria-pressed="${mult === m}">${['', 'Single', 'Double', 'Triple'][m]}</button>`).join('')}</div>
    <div class="keys">${Array.from({ length: 20 }, (_, i) => `<button data-k="${i + 1}">${i + 1}</button>`).join('')}<button data-k="25" class="w2">Bull</button><button data-k="0" class="miss">Miss</button><button id="undo" class="w2">Zurück</button></div>`;
  const renderGame = () => {
    const p = $('#panel'), g = G[cur.g];
    if (cur.s.done) {
      hl(null); setTimeout(() => document.querySelectorAll('#board .hit').forEach(e => e.classList.remove('hit')), 700); const r = cur.r, o = cur.out || {};
      const duoRes = cur.duo && cur.r2 ? (() => { const a = cur.r.v, b = cur.r2.v, w = a === b ? -1 : (g.low ? a < b : a > b) ? 0 : 1;
        return `<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0">${[cur.r, cur.r2].map((r, i) => `<div class="card" style="padding:14px;${w === i ? 'box-shadow:0 0 0 2px var(--grn)' : ''}"><b>${esc(cur.duo.names[i])}</b>${w === i ? ' <span class="tag g">vorn</span>' : ''}<div style="font:700 26px Unbounded,sans-serif;margin-top:6px">${esc(r.txt.split(' · ')[0])}</div><p class="note">${esc(r.txt.split(' · ').slice(1).join(' · '))}</p></div>`).join('')}</div>${w === -1 ? '<p class="note">Unentschieden.</p>' : ''}` })() : '';
      p.innerHTML = `${duoRes ? `<span class="gname">${esc(g.name)} – zu zweit</span>${duoRes}<p class="note">Deine Auswertung:</p>` : ''}<span class="gname">${esc(g.name)} – fertig</span><div class="big"${r.txt.split(' · ')[0].length > 9 ? ' style="font-size:clamp(34px,5.4vw,60px)"' : ''}>${esc(r.txt.split(' · ')[0])}</div><p class="sub">${esc(r.txt)}${cur.goal != null ? ' · Ziel: ' + esc(goalText(cur.g, cur.goal)) : ''}</p>
        ${r.lv ? `<div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))">${Object.keys(SK).map(k => `<div><b>${r.lv[k]}/5</b><span>${SK[k]}</span></div>`).join('')}</div>` : ''}
        ${o.msg ? `<div class="msg" style="margin-top:14px">${esc(o.msg)}</div>` : ''}
        ${o.tasks ? `<div class="msg" style="margin-top:10px">Aufgabe geschafft: ${o.tasks.map(t => esc(t.txt) + ' (+' + t.xp + ' XP)').join(', ')}</div>` : ''}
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
    const D = cur.duo, duoBar = D ? `<div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px">${[0, 1].map(i => { const st = i === D.i ? cur.s : D.slots[i].s, vv = g.view(st); return `<div style="padding:10px 12px;border-radius:14px;background:var(--bg2);${i === D.i ? 'box-shadow:0 0 0 2px var(--red)' : 'opacity:.75'}"><b style="font-size:14px">${i === D.i ? '▶ ' : ''}${esc(D.names[i])}</b><div style="font:700 20px Unbounded,sans-serif;margin-top:2px">${st.done ? 'fertig' : esc(vv.t)}</div></div>` }).join('')}</div>` : '';
    p.innerHTML = `${duoBar}<div class="row" style="justify-content:space-between"><span class="gname">${esc(g.name)}${cur.goal != null ? ' · Ziel ' + esc(goalText(cur.g, cur.goal)) : ''}</span>${AD.state === 'an' ? '<span class="tag g">Autodarts aktiv</span>' : ''}</div>
      <div class="big">${esc(v.t)}</div><p class="sub">${esc(v.sub)}</p>${v.note ? `<div class="botline">${esc(v.note)}</div>` : ''}
      <div class="stats">${v.stats.map(([k, x]) => `<div><b>${esc(x)}</b><span>${k}</span></div>`).join('')}</div>
      ${t ? `<div class="live ${t.k}"><b>Coach</b><span>${esc(t.t)}</span></div>` : ''}
      <div class="chips">${vis.map(d => `<span>${nm(d)}</span>`).join('')}</div>${keypad()}
      <div class="row" style="margin-top:14px"><button class="btn2 sm" id="quit">Abbrechen</button>${DT.Voice.ok() ? `<button class="btn2 sm" id="voice" aria-pressed="${DT.Voice.on()}">Ansage ${DT.Voice.on() ? 'an' : 'aus'}</button>` : ''}</div>`;
    const vb = $('#voice'); if (vb) vb.onclick = () => { DT.Voice.set(!DT.Voice.on()); renderGame() };
    p.querySelectorAll('[data-mult]').forEach(b => b.onclick = () => { mult = +b.dataset.mult; p.querySelectorAll('[data-mult]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.mult === mult)) });
    p.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const n = +b.dataset.k; throwD({ n, m: n === 0 ? 0 : n === 25 ? (mult > 1 ? 2 : 1) : mult }) });
    $('#undo').onclick = undo;
    let q = 0; $('#quit').onclick = () => { if (!q && cur.th.length) { q = 1; $('#quit').textContent = 'Wirklich abbrechen?'; return } cur = null; renderTraining() };
  };

  /* ---------- Zugang ---------- */
  const lockCard = (title, what) => `<div class="card"><h3>${esc(title)}</h3><p class="note" style="margin-top:8px">${esc(what)} gehört zu Premium.</p><div class="row" style="margin-top:12px"><a class="btn sm" href="#mitgliedschaft">Mitgliedschaft ansehen</a></div></div>`;
  const notice = () => { const n = (S.site.notice || '').trim(); $('#notice').hidden = !n; $('#noticeTxt').textContent = n };
  const blockedOut = () => { if (S.member && S.member.blocked) { S.logout().then(() => { location.hash = 'login'; route(); setTimeout(() => alertBox('Dein Konto ist gesperrt. Bitte wende dich an den Admin.'), 50) }); return true } return false };
  DT.App = { notice, setDuo: p => { duo = p }, lbCard: () => lbCard(), bindLb: r => bindLb(r), start: (g, c, x) => start(g, c, x), nav: () => navRender(view) };

  /* ---------- Ranglisten ---------- */
  const variantOf = (g, c) => presetLabel(g, c).replace(/^ · /, '');
  const CHAL = [['bob', 1], ['jdc', 0], ['cricket', 0], ['tre', 0], ['catch40', 0], ['shanghai', 0], ['halve', 0], ['atc', 1], ['nine', 0], ['x01', 0]];
  const challenge = () => { const ov = ((S.club && S.club.settings && S.club.settings.challenge) || S.site.challenge || '').split('|'); if (ov[0] && G[ov[0]]) { const pr = G[ov[0]].presets.find(x => x.l === ov[1]) || G[ov[0]].presets[0]; return { g: ov[0], c: pr.c, v: pr.l, wk: DT.Tasks.weekKey(Date.now()) } } const wk = DT.Tasks.weekKey(Date.now()), n = [...wk].reduce((a, c) => a + c.charCodeAt(0) * 7, 0), [g, i] = CHAL[n % CHAL.length], pr = G[g].presets[i]; return { g, c: pr.c, v: pr.l, wk } };
  let lbTab = 'woche', lbGame = 'bob', lbVar = null;
  const lbCard = () => {
    if (!S.can('leaderboard')) return lockCard('Ranglisten', 'Ranglisten und die Wochen-Challenge');
    if (S.user && S.user.cloud && !S.club) return `<div class="card"><h3>Ranglisten</h3><p class="note" style="margin-top:8px">Ranglisten und die Wochen-Challenge gibt es innerhalb deines Vereins.</p><div class="row" style="margin-top:12px"><a class="btn sm" href="#verein">Verein beitreten</a></div></div>`;
    if (!(S.user && S.user.cloud && S.sb)) return `<div class="card"><h3>Ranglisten</h3><p class="note" style="margin-top:8px">Ranglisten und die Wochen-Challenge gibt es mit einem Online-Konto. Melde dich ab und registriere dich mit E-Mail und Passwort – deine Daten kannst du vorher unter „Mehr“ kopieren und danach wieder einfügen.</p></div>`;
    const ch = challenge();
    if (lbTab === 'woche') { lbGame = ch.g; lbVar = ch.v }
    const g = G[lbGame] ? lbGame : 'bob', vars = G[g].presets.map(x => x.l); if (!vars.includes(lbVar)) lbVar = vars[0];
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>Ranglisten · ${esc(S.club.name)}</h3><div class="tabs" style="margin:0;min-width:260px"><button aria-pressed="${lbTab === 'woche'}" data-lbt="woche">Wochen-Challenge</button><button aria-pressed="${lbTab === 'best'}" data-lbt="best">Bestenliste</button></div></div>
      ${lbTab === 'woche' ? `<p style="margin-top:12px"><b>${esc(G[g].name)} · ${esc(lbVar)}</b> <span class="note">– diese Woche, bestes Ergebnis zählt</span></p><div class="row" style="margin-top:10px"><button class="btn sm" ${startBtn(ch.g, ch.c)}>Mitspielen</button></div>`
        : `<div class="cats" style="margin:14px 0 6px">${Object.keys(G).filter(k => k !== 'test' && !DT.G[k].hidden).map(k => `<button class="sm" aria-pressed="${k === g}" data-lbg="${k}">${esc(G[k].name)}</button>`).join('')}</div>
           ${vars.length > 1 ? `<div class="cats" style="margin:0 0 6px">${vars.map(v => `<button class="sm" aria-pressed="${v === lbVar}" data-lbv="${esc(v)}">${esc(v)}</button>`).join('')}</div>` : ''}`}
      <div id="lbList" style="margin-top:12px"><p class="note">Lade Rangliste …</p></div></div>`;
  };
  const lbLoad = async () => {
    const box = $('#lbList'); if (!box) return;
    const g = lbTab === 'woche' ? challenge().g : lbGame, low = !!G[g].low;
    let q = S.sb.from('am_scores').select('user_id,name,score,created_at').eq('game', g).eq('variant', lbVar || '').eq('club_id', S.club.id);
    if (lbTab === 'woche') q = q.eq('week', challenge().wk);
    const { data, error } = await q.order('score', { ascending: low }).limit(400);
    if (error) { box.innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return }
    const seen = new Set(), rows = (data || []).filter(r => !seen.has(r.user_id) && seen.add(r.user_id)).slice(0, 10);
    box.innerHTML = rows.length ? `<table><thead><tr><th>Platz</th><th>Spieler</th><th>Ergebnis</th><th>Datum</th></tr></thead><tbody>${rows.map((r, i) => `<tr${r.user_id === S.user.id ? ' style="color:var(--red);font-weight:600"' : ''}><td>${i + 1}.</td><td>${esc(r.name)}</td><td>${esc(fmtN(+r.score))}</td><td>${dDE(r.created_at)}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Noch keine Einträge – sei der Erste!</p>';
  };
  const bindLb = root => {
    if (!S.can('leaderboard') || !S.club) return;
    root.querySelectorAll('[data-lbt]').forEach(b => b.onclick = () => { lbTab = b.dataset.lbt; if (lbTab === 'best') { lbGame = 'bob'; lbVar = null } renderStats() });
    root.querySelectorAll('[data-lbg]').forEach(b => b.onclick = () => { lbGame = b.dataset.lbg; lbVar = null; renderStats() });
    root.querySelectorAll('[data-lbv]').forEach(b => b.onclick = () => { lbVar = b.dataset.lbv; renderStats() });
    bindStarts(root); lbLoad();
  };

  /* ---------- Heatmap ---------- */
  let heatSel = null;
  const aimLabel = (n, m) => n === 25 ? 'Bull' : (m === 3 ? 'T' : m === 2 ? 'D' : m === 1 ? 'S' : '') + n;
  const heatCard = p => {
    if (!S.can('heat')) return lockCard('Heatmap deiner Darts', 'Die Heatmap');
    const ds = (p.darts || []).filter(x => x.length >= 8 && x[1] >= 1), groups = {};
    ds.forEach(x => { const k = x[1] + '|' + (x[1] === 25 ? 0 : x[2]); (groups[k] = groups[k] || []).push(x) });
    const keys = Object.keys(groups).filter(k => groups[k].length >= 3).sort((a, b) => groups[b].length - groups[a].length).slice(0, 6);
    if (!keys.length) return `<div class="card"><h3>Heatmap deiner Darts</h3><p class="note" style="margin-top:8px">Noch keine Positionsdaten. Die Heatmap füllt sich, sobald du aufs Board tippst oder mit Autodarts wirfst – Autodarts liefert die genaue Position jedes Darts.</p></div>`;
    if (!keys.includes(heatSel)) heatSel = keys[0];
    const [n, m] = heatSel.split('|').map(Number), g = groups[heatSel].slice(-250);
    const [ax, ay] = n === 25 ? [0, 0] : DT.aimPoint({ n, m: m || 1 });
    const cx = g.reduce((s, x) => s + x[6], 0) / g.length, cy = g.reduce((s, x) => s + x[7], 0) / g.length;
    const sd = Math.sqrt(g.reduce((s, x) => s + (x[6] - cx) ** 2 + (x[7] - cy) ** 2, 0) / g.length);
    const dx = cx - ax, dy = cy - ay, hit = g.filter(x => x[3] === n && (m === 0 || x[4] === m)).length;
    const hz = Math.abs(dx) < 2 ? 'mittig' : Math.round(Math.abs(dx)) + ' mm ' + (dx > 0 ? 'rechts' : 'links'), vt = Math.abs(dy) < 2 ? 'auf Höhe' : Math.round(Math.abs(dy)) + ' mm ' + (dy > 0 ? 'zu hoch' : 'zu tief');
    const tip = Math.abs(dy) >= Math.abs(dx) && Math.abs(dy) >= 5 ? (dy > 0 ? C.TIPS.high : C.TIPS.low) : Math.abs(dx) >= 5 ? (dx > 0 ? C.TIPS.right : C.TIPS.left) : sd > 30 ? 'Deine Mitte stimmt – arbeite an der Streuung: gleicher Stand, gleicher Ablauf, lockerer Griff.' : 'Saubere Gruppe genau auf dem Ziel. Weiter so!';
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3>Heatmap deiner Darts</h3><span class="tag n">${g.length} Darts</span></div>
      <div class="cats" style="margin:14px 0 6px">${keys.map(k => { const [a, b] = k.split('|').map(Number); return `<button class="sm" aria-pressed="${k === heatSel}" data-heat="${k}">${aimLabel(a, b)}</button>` }).join('')}</div>
      <div class="heat"><svg class="board dim" viewBox="-200 -200 400 400" aria-label="Trefferbild auf ${aimLabel(n, m)}"><defs><radialGradient id="hg"><stop offset="0" stop-color="#ff4d5e" stop-opacity=".95"/><stop offset=".55" stop-color="#ff8a5b" stop-opacity=".45"/><stop offset="1" stop-color="#ff8a5b" stop-opacity="0"/></radialGradient></defs>${boardSVG('m')}
        <g>${g.map(x => `<circle class="dot" cx="${x[6]}" cy="${-x[7]}" r="9" fill="url(#hg)"/>`).join('')}</g>
        <path class="aim" d="M${ax - 9} ${-ay}h18M${ax} ${-ay - 9}v18"/><circle class="cen" cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${Math.max(5, Math.min(60, sd)).toFixed(1)}"/></svg>
        <div><p class="eyebrow">Deine Gruppe auf ${aimLabel(n, m)}</p><p class="off" style="margin-top:6px">${esc(vt)}</p><p class="off" style="font-size:18px;margin-top:2px">${esc(hz)}</p>
          <div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><b>±${Math.round(sd)} mm</b><span>Streuung</span></div><div><b>${pct(hit, g.length)} %</b><span>im Zielfeld</span></div></div>
          <p style="font-size:15px">${esc(tip)}</p><p class="note" style="margin-top:8px">Blaues Kreuz = Zielpunkt, weißer Kreis = Mitte und Streuung deiner Darts.</p></div></div></div>`;
  };

  /* ---------- Fortschrittskurven ---------- */
  let curveSel = 'sc';
  const MET = {
    sc: { l: 'Scoring-Schnitt', u: '', games: ['sco', 'x01', 'bot', 'test', 'match'], f: h => { const m = /Ø ([\d.]+)/.exec(h.txt || ''); return m ? +m[1] : null } },
    tr: { l: 'Triple-Quote', u: ' %', games: ['tre', 'treRot'], f: h => h.v },
    db: { l: 'Doppel-Quote', u: ' %', games: ['dbl', 'dblOne'], f: h => h.v },
    co: { l: 'Checkout-Quote', u: ' %', games: ['co', 'coRnd'], f: h => h.v * 10 }
  };
  const weekNo = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(d.getFullYear(), 0, 4); return d.getFullYear() * 100 + 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7) };
  const curveCard = p => {
    if (!S.can('heat')) return lockCard('Fortschritt', 'Die Fortschrittskurven');
    const M = MET[curveSel], pts = p.hist.filter(h => M.games.includes(h.g)).map(h => ({ d: h.d, v: M.f(h) })).filter(x => x.v != null && isFinite(x.v));
    const weeks = {}; pts.forEach(x => (weeks[weekNo(x.d)] = weeks[weekNo(x.d)] || []).push(x.v));
    const wk = Object.keys(weeks).sort();
    const series = wk.length >= 3 ? wk.slice(-12).map(k => ({ l: 'KW ' + String(k).slice(-2), v: weeks[k].reduce((a, b) => a + b, 0) / weeks[k].length }))
      : pts.slice(-20).map(x => ({ l: dDE(x.d), v: x.v }));
    const head = `<div class="row" style="justify-content:space-between"><h3>Fortschritt</h3><span class="tag n">${wk.length >= 3 ? 'pro Woche' : 'pro Einheit'}</span></div>
      <div class="cats" style="margin:14px 0 4px">${Object.entries(MET).map(([k, x]) => `<button class="sm" aria-pressed="${k === curveSel}" data-curve="${k}">${x.l}</button>`).join('')}</div>`;
    if (series.length < 2) return `<div class="card">${head}<p class="note" style="margin-top:10px">Noch zu wenige Werte für eine Kurve. Spiele dafür ${M.games.map(g => G[g].name).join(', ')}.</p></div>`;
    const W = Math.max(300, Math.round(($('#stats').clientWidth || 680) - 46)), H = W < 500 ? 200 : 240, L = 40, R = 14, T = 16, B = 30, vs = series.map(x => x.v);
    let lo = Math.min(...vs), hi = Math.max(...vs); const pad = Math.max(2, (hi - lo) * .15); lo = Math.max(0, lo - pad); hi += pad;
    const X = i => L + i * (W - L - R) / (series.length - 1), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const line = series.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x.v).toFixed(1)).join('');
    const ticks = [0, 1, 2, 3].map(k => lo + (hi - lo) * k / 3);
    const n3 = Math.min(3, Math.floor(series.length / 2)), a0 = vs.slice(0, n3).reduce((a, b) => a + b, 0) / n3, a1 = vs.slice(-n3).reduce((a, b) => a + b, 0) / n3, dlt = a1 - a0;
    const step = Math.ceil(series.length / 7);
    return `<div class="card">${head}
      <div class="row" style="margin-top:10px;gap:14px"><span class="trend" style="color:${dlt >= 0 ? 'var(--grn)' : 'var(--red)'}">${dlt >= 0 ? '+' : '−'}${Math.abs(dlt).toFixed(1)}${M.u}</span><span class="note">${M.l}: Ø der letzten ${n3} gegenüber den ersten ${n3} Werten · aktuell ${vs.at(-1).toFixed(1)}${M.u}</span></div>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${M.l} im Verlauf"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4d5e" stop-opacity=".35"/><stop offset="1" stop-color="#ff4d5e" stop-opacity="0"/></linearGradient></defs>
        ${ticks.map(t => `<line class="gl" x1="${L}" x2="${W - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text x="${L - 8}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end">${Math.round(t)}</text>`).join('')}
        <path d="${line}L${X(series.length - 1).toFixed(1)} ${H - B}L${L} ${H - B}Z" fill="url(#cg)"/>
        <path d="${line}" fill="none" stroke="#ff4d5e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
        ${series.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${i === series.length - 1 ? 6 : 3.5}" fill="${i === series.length - 1 ? '#ff4d5e' : 'var(--card)'}" stroke="#ff4d5e" stroke-width="2"/>`).join('')}
        ${series.map((x, i) => i % step === 0 || i === series.length - 1 ? `<text x="${X(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(x.l)}</text>` : '').join('')}
      </svg></div>`;
  };

  /* ---------- Coach ---------- */
  const renderCoach = () => {
    const p = P(), rep = C.weeklyReport(p), a = rep.a, aiOff = !S.site.aiCoach, aiLock = !S.can('ai'), ai = S.user && S.user.cloud && !aiOff && !aiLock;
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
            ${ai ? `<p class="note" style="margin-top:4px">Fragt die KI (Gemini) mit deinen Trainingsdaten. Antworten basieren auf deiner Statistik.</p>
              <div class="row" style="margin-top:12px"><button class="btn sm" data-ai="tag">Tagesanalyse</button><button class="btn2 sm" data-ai="woche">Wochenplan</button></div>
              <label for="aiq">Eigene Frage</label><textarea id="aiq" placeholder="z. B. Warum treffe ich D16 so schlecht?"></textarea>
              <div class="row" style="margin-top:10px"><button class="btn2 sm" data-ai="frage">Fragen</button></div><div id="aiOut" class="ai" style="margin-top:14px"></div>`
            : aiOff ? `<p class="note" style="margin-top:8px">Der KI-Coach ist gerade ausgeschaltet. Der eingebaute Coach läuft weiter.</p>`
            : aiLock ? `<p class="note" style="margin-top:8px">Der KI-Coach gehört zu Premium.</p><div class="row" style="margin-top:12px"><a class="btn sm" href="#mitgliedschaft">Mitgliedschaft ansehen</a></div>`
            : `<p style="margin-top:8px">Der eingebaute Coach läuft bereits: Er wertet jeden Dart aus, gibt Live-Tipps, baut den Tagesplan und passt Stufen jede Woche an.</p>
              <p class="note" style="margin-top:10px">Für frei formulierte Analysen und Antworten auf eigene Fragen durch die KI melde dich mit einem Online-Konto an (Registrieren mit E-Mail und Passwort).</p>`}
          </div>
        </div>
      </div>
      <div style="margin-top:16px">${heatCard(p)}</div>
      ${(p.reports || []).length ? `<div class="card" style="margin-top:16px"><h3>Frühere Wochen</h3><table><thead><tr><th>Woche bis</th><th>Fokus</th><th>Anpassung</th></tr></thead><tbody>${p.reports.slice().reverse().map(r => `<tr><td>${dDE(r.d)}</td><td>${esc(SK[r.focus] || '')}</td><td>${esc((r.changes || []).join(', ') || 'keine')}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    $('#coach').querySelectorAll('[data-heat]').forEach(b => b.onclick = () => { heatSel = b.dataset.heat; renderCoach() });
    const sf = $('#setFocus'); if (sf) sf.onclick = () => { p.weekFocus = rep.focus; p.plan = null; save(); renderCoach() };
    $('#coach').querySelectorAll('[data-ai]').forEach(b => b.onclick = async () => {
      const out = $('#aiOut'); out.textContent = 'Der Coach denkt nach …';
      try { out.textContent = await C.askAI(p, b.dataset.ai, ($('#aiq') || {}).value) } catch (e) { out.innerHTML = `<div class="msg e">${esc(e.message || e)}</div>` }
    });
  };
  const diff = (a, b) => b ? ` <span class="chg ${a >= b ? 'up' : 'dn'}">${a >= b ? '+' : ''}${a - b}</span>` : '';

  /* ---------- Statistik ---------- */
  const fmtN = v => Number.isInteger(+v) ? v : (+v).toFixed(1);
  const renderStats = () => {
    const p = P(), h = p.hist;
    if (!h.length) { $('#stats').innerHTML = '<h2>Statistik</h2><div style="margin-bottom:16px">' + lbCard() + '</div><div class="card"><p class="mut">Noch keine Einheiten gespeichert. Starte mit dem Einstufungstest oder dem Tagesplan.</p><div class="row" style="margin-top:12px"><a class="btn" href="#dashboard">Zum Dashboard</a></div></div>'; bindLb($('#stats')); return }
    const by = {}; h.forEach(x => (by[x.g] = by[x.g] || []).push(x));
    const lv = C.levels(p);
    $('#stats').innerHTML = `<h2>Statistik</h2>
      <div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><span class="num">${h.length}</span><span>Einheiten gesamt</span></div><div class="card kpi"><span class="num">${h.reduce((s, x) => s + (x.darts || 0), 0)}</span><span>Darts gesamt</span></div>${Object.keys(SK).slice(0, 2).map(k => `<div class="card kpi"><span class="num">${lv[k]}/5</span><span>${SK[k]}</span></div>`).join('')}</div>
      <div style="margin-bottom:16px">${lbCard()}</div>
      <div style="margin-bottom:16px">${curveCard(p)}</div>
      <div class="grid g2">${Object.keys(by).map(g => { const a = by[g].slice(-10), low = !!(G[g] && G[g].low), mx = Math.max(...a.map(x => x.v), 1), best = fmtN(low ? Math.min(...by[g].map(x => x.v)) : Math.max(...by[g].map(x => x.v)));
        return `<div class="card gstat"><h3>${esc(G[g] ? G[g].name : g)}<small>${by[g].length}× · Bestwert ${esc(best)}</small></h3>${a.map(x => `<div class="hrow"><span>${dDE(x.d)}</span><div class="bar${low ? ' r' : ''}"><i style="width:${Math.max(2, x.v / mx * 100)}%"></i></div><span>${esc(fmtN(x.v))}</span></div>`).join('')}</div>` }).join('')}</div>
      <div class="card scroll" style="margin-top:14px"><h3>Letzte Einheiten</h3><table><thead><tr><th>Datum</th><th>Übung</th><th>Ergebnis</th><th>Ziel</th></tr></thead><tbody>${h.slice(-20).reverse().map(x => `<tr><td>${new Date(x.d).toLocaleDateString('de-DE')}</td><td>${esc(G[x.g] ? G[x.g].name : x.g)}</td><td>${esc(x.txt)}</td><td>${x.gr == null ? '–' : x.gr >= 1 ? '<span class="tag g">erreicht</span>' : Math.round(x.gr * 100) + ' %'}</td></tr>`).join('')}</tbody></table></div>`;
    $('#stats').querySelectorAll('[data-curve]').forEach(b => b.onclick = () => { curveSel = b.dataset.curve; renderStats() });
    bindLb($('#stats'));
  };

  /* ---------- Einstellungen ---------- */
  let resetStep = 0;
  /* ---------- App installieren (Android & iOS) ---------- */
  let installEvt = null;
  const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true } catch (e) { return false } };
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = () => /android/i.test(navigator.userAgent);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; appUI() });
  window.addEventListener('appinstalled', () => { installEvt = null; appUI() });
  const PHONE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>';
  const SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Teilen-Symbol" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/></svg>';
  function appHow() {
    if (standalone()) return '<p class="note" style="margin-top:6px">Du nutzt ArrowMind bereits als App.</p>';
    if (installEvt) return '<p class="note" style="margin-top:6px">Mit einem Tipp landet ArrowMind als App auf deinem Startbildschirm – mit eigenem Symbol, im Vollbild und auch offline.</p><div class="row" style="margin-top:12px"><button class="btn" data-install>App installieren</button></div>';
    if (isIOS()) return `<ol style="margin:10px 0 0;padding-left:22px;line-height:1.7;font-size:15px"><li>Seite in <b>Safari</b> öffnen</li><li>Unten auf <b>Teilen</b> ${SHARE} tippen</li><li><b>„Zum Home-Bildschirm“</b> wählen und <b>Hinzufügen</b></li></ol><p class="note" style="margin-top:8px">Danach startet ArrowMind wie eine App – im Vollbild und auch offline.</p>`;
    if (isAndroid()) return '<ol style="margin:10px 0 0;padding-left:22px;line-height:1.7;font-size:15px"><li>Seite in <b>Chrome</b> öffnen</li><li>Oben rechts auf <b>⋮</b> tippen</li><li><b>„App installieren“</b> oder <b>„Zum Startbildschirm hinzufügen“</b> wählen</li></ol>';
    return '<p class="note" style="margin-top:6px">Auf dem Handy: in Chrome (Android) über das Menü „App installieren“, auf dem iPhone in Safari über Teilen → „Zum Home-Bildschirm“. Am PC in Chrome oder Edge über das Installieren-Symbol in der Adressleiste.</p>';
  }
  const doInstall = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice } catch (e) {} installEvt = null; appUI() };
  function appUI() {
    const c = document.getElementById('appCard');
    if (c) { c.innerHTML = `<div class="row" style="gap:10px">${PHONE}<h3 style="margin:0">ArrowMind als App</h3></div>${appHow()}`; const b = c.querySelector('[data-install]'); if (b) b.onclick = doInstall }
    const bn = document.getElementById('appBanner'); if (bn && (standalone() || (!installEvt && !isIOS() && !isAndroid()))) bn.remove();
  }
  function appBanner() {
    const d = document.getElementById('dash'); if (!d || standalone() || document.getElementById('appBanner')) return;
    let off = false; try { off = localStorage.getItem('am-app-hide') === '1' } catch (e) {}
    if (off || !(installEvt || isIOS() || isAndroid())) return;
    const el = document.createElement('div'); el.id = 'appBanner'; el.className = 'card'; el.style.cssText = 'margin-bottom:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap';
    el.innerHTML = `<img src="icons/icon-192.png" alt="" width="48" height="48" style="border-radius:12px;flex:none"><div style="flex:1;min-width:200px"><b>ArrowMind als App</b><p class="note">Auf den Startbildschirm legen – Vollbild, schneller Start, auch offline.</p></div><div class="row"><button class="btn sm" data-appgo>${installEvt ? 'Installieren' : 'So geht’s'}</button><button class="btn2 sm" data-apphide>Später</button></div>`;
    d.prepend(el);
    el.querySelector('[data-apphide]').onclick = () => { try { localStorage.setItem('am-app-hide', '1') } catch (e) {} el.remove() };
    el.querySelector('[data-appgo]').onclick = () => { if (installEvt) doInstall(); else location.hash = 'einstellungen' };
  }

  const renderSettings = () => {
    const p = P();
    $('#settings').innerHTML = `<h2>Einstellungen</h2><div class="grid g2">
      <div class="card" id="appCard"></div>
      <div class="card"><h3>Autodarts (optional)</h3><p class="note" style="margin-top:4px">Nur ein Zusatz: Normal gibst du die Aufnahme per Gesamtscore ein. Ist Autodarts verbunden, trägt die Seite die Darts im Training und im Match automatisch ein – korrigieren kannst du immer.</p>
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
        <div class="card"><h3>Mitgliedschaft</h3><p class="note" style="margin-top:4px">${esc(S.status().label)}${S.club ? ' · Verein: ' + esc(S.club.name) : ''}</p><div class="row" style="margin-top:12px"><a class="btn2 sm" href="#mitgliedschaft">Details</a>${S.isAdmin ? '<a class="btn sm" href="#admin">Adminbereich</a>' : ''}</div></div>
        <div class="card"><h3>Sprachansage</h3><p class="note" style="margin-top:4px">${DT.Voice.ok() ? 'Sagt Treffer, Restwerte, Ziele und den Bot an.' : 'Dein Browser unterstützt keine Sprachausgabe.'}</p>
          <label class="check"><input type="checkbox" id="vOn" ${DT.Voice.on() ? 'checked' : ''}>Ansage im Training</label>
          <label class="check"><input type="checkbox" id="vTips" ${DT.Voice.tips() ? 'checked' : ''}>Coach-Tipps vorlesen</label></div>
        <div class="card"><h3>Daten</h3><p class="note" style="margin-top:4px">Sichern oder auf ein anderes Gerät übertragen.</p>
          <div class="row" style="margin-top:12px"><button class="btn2" id="exp">Daten kopieren</button><button class="btn2" id="rst">Alle Daten löschen</button></div>
          <label for="imp">Daten einfügen</label><textarea id="imp" placeholder="Kopierte Daten hier einfügen"></textarea>
          <div class="row" style="margin-top:10px"><button class="btn2" id="impGo">Übernehmen</button></div><div id="dMsg" style="margin-top:10px"></div></div>
      </div></div>`;
    adUI(); appUI();
    $('#vOn').onchange = e => DT.Voice.set(e.target.checked); $('#vTips').onchange = e => DT.Voice.setTips(e.target.checked);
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
  AD.onThrow = d => { adUI(); if (DT.Match.active() && view === 'spiel') DT.Match.dart(d); else if (cur && !cur.s.done) throwD(d) };

  /* ---------- Start ---------- */
  (async () => {
    try { const qp = new URLSearchParams(location.search).get('verein'); if (qp) { localStorage.setItem('am-code', qp.toUpperCase()); authTab = 'up'; history.replaceState(null, '', location.pathname + (location.hash || '#login')) } } catch (e) {}
    const ok = await S.init();
    await S.meta(); notice();
    if (ok && blockedOut()) return;
    if (ok && pendingCode() && S.user.cloud && !S.club) { try { await DT.Club.join(pendingCode()) } catch (e) {} }
    if (ok) { C.weeklyAdjust(P()); save(); const ip = AD.savedIp(); if (ip) AD.connect(ip) }
    adUI(); route(); S.offlineUI(); S.flush();
  })();
})();
