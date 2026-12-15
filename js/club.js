/* ArrowMind – Vereine: beitreten, gründen, Mitglieder, Trainer-Funktionen, Trainingspläne */
(() => {
  const S = DT.Store, G = DT.G, C = DT.Coach, SK = DT.SK;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = t => { if (!t) return '–'; const d = Math.floor((Date.now() - new Date(t)) / 864e5); return d <= 0 ? 'heute' : d === 1 ? 'gestern' : 'vor ' + d + ' Tagen' };
  const ROLE = { owner: 'Gründer', trainer: 'Trainer', player: 'Spieler' };
  const SEL = 'width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter';
  const gameOpts = sel => Object.keys(G).filter(k => k !== 'test' && !DT.G[k].hidden).flatMap(g => G[g].presets.map((p, i) => `<option value="${g}|${i}"${sel === g + '|' + i ? ' selected' : ''}>${esc(G[g].name)} · ${esc(p.l)}</option>`)).join('');
  const joinLink = code => location.origin + location.pathname + '?verein=' + encodeURIComponent(code);

  let members = [], stats = {}, plans = [], viewUser = null, msg = '', draft = [];

  async function loadAll() {
    const c = S.club; if (!c) return;
    const r1 = await S.sb.from('am_club_members').select('user_id,role,name,joined_at').eq('club_id', c.id).order('joined_at');
    members = r1.data || [];
    stats = {};
    if (S.isTrainer()) {
      const ids = members.map(m => m.user_id);
      const r2 = await S.sb.from('dt_state').select('user_id,updated_at,xp:data->xp,lv:data->lv,pname:data->name').in('user_id', ids);
      (r2.data || []).forEach(x => stats[x.user_id] = x);
    }
    const r3 = await S.sb.from('am_club_plans').select('*').eq('club_id', c.id).order('created_at', { ascending: false });
    plans = r3.data || [];
  }
  /* Pläne für den eingeloggten Spieler (Dashboard) */
  async function myPlans() {
    if (!S.club) return [];
    const { data } = await S.sb.from('am_club_plans').select('*').eq('club_id', S.club.id).eq('active', true).order('created_at', { ascending: false });
    return (data || []).filter(p => !p.for_user || p.for_user === S.user.id);
  }

  async function render(el) {
    if (!(S.user && S.user.cloud && S.sb)) { el.innerHTML = `<h2>Verein</h2><div class="card"><p>Vereine gibt es mit einem Online-Konto.</p><p class="note" style="margin-top:8px">Melde dich ab und registriere dich mit E-Mail und Passwort. Deine bisherigen Daten kannst du vorher unter „Mehr“ kopieren und danach wieder einfügen.</p></div>`; return }
    if (!S.club) return renderNoClub(el);
    el.innerHTML = '<p class="note">Lade Verein …</p>';
    try { await loadAll() } catch (e) { el.innerHTML = `<div class="msg e">${esc(e.message)}</div>`; return }
    if (viewUser) return renderPlayer(el, viewUser);
    const c = S.club, tr = S.isTrainer();
    el.innerHTML = `<div class="hello"><div><span class="tag b">${esc(ROLE[S.clubRole])}</span><h2>${esc(c.name)}</h2><p class="mut" style="margin-top:6px">${esc(c.city || '')}${c.city ? ' · ' : ''}${members.length} Mitglieder</p></div>${tr ? (S.clubRole === 'owner' ? '<button class="btn2 sm" id="delClub">Verein löschen</button>' : '') : '<button class="btn2 sm" id="leave">Verein verlassen</button>'}</div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      <div class="grid g2">
        <div class="grid">
          ${tr ? inviteCard(c) : ''}
          ${DT.App.lbCard()}
          ${tr ? planEditor() : ''}
        </div>
        <div class="grid">
          <div id="clubElo"></div>
          <div id="clubTours"></div>
          <div id="clubMatches"></div>
          ${memberCard(tr)}
          ${planList(tr)}
          ${tr ? clubSettings(c) : ''}
        </div>
      </div>`;
    msg = '';
    bind(el);
    DT.Match.clubCard().then(h => { const b = el.querySelector('#clubMatches'); if (b) b.innerHTML = h }).catch(() => {});
    DT.Match.eloCard().then(h => { const b = el.querySelector('#clubElo'); if (b) b.innerHTML = h }).catch(() => {});
    DT.Tour.clubCard().then(h => { const b = el.querySelector('#clubTours'); if (b) b.innerHTML = h }).catch(() => {});
  }

  function renderNoClub(el) {
    let pre = ''; try { pre = sessionStorage.getItem('am-code') || '' } catch (e) {}
    el.innerHTML = `<div class="hello"><div><span class="tag b">Verein</span><h2>Trainiere mit deinem Verein</h2><p class="mut" style="margin-top:8px;max-width:60ch">Im Verein gibt es interne Ranglisten, Wochen-Challenges und Trainingspläne vom Trainer. Du kannst ArrowMind aber auch ganz ohne Verein nutzen.</p></div></div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      <div class="grid g2">
        <form class="card" id="fJoin"><h3>Mit Code beitreten</h3><p class="note" style="margin-top:4px">Den Code bekommst du von deinem Trainer oder Vereinsvorstand.</p>
          <label for="jc">Vereinscode</label><input id="jc" maxlength="8" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em;font-weight:700" value="${esc(pre)}" placeholder="z. B. 7F3A9C" required>
          <div id="jErr" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn" type="submit">Beitreten</button></div></form>
        <form class="card" id="fNew"><h3>Verein anmelden</h3><p class="note" style="margin-top:4px">Du wirst Gründer und kannst Trainer ernennen, Pläne vorgeben und die Statistik deiner Spieler sehen.</p>
          <label for="cn">Vereinsname</label><input id="cn" maxlength="60" required placeholder="z. B. DC Kyritz 1990">
          <label for="cc">Ort</label><input id="cc" maxlength="60" placeholder="z. B. Kyritz">
          <div id="nErr" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn" type="submit">Verein anlegen</button></div></form>
      </div>`;
    msg = '';
    el.querySelector('#fJoin').onsubmit = async e => { e.preventDefault(); const er = el.querySelector('#jErr'); try { await join(el.querySelector('#jc').value); msg = 'Willkommen im Verein!'; render(el) } catch (x) { er.innerHTML = `<div class="msg e">${esc(x.message)}</div>` } };
    el.querySelector('#fNew').onsubmit = async e => { e.preventDefault(); const er = el.querySelector('#nErr');
      try { const { error } = await S.sb.rpc('am_create_club', { p_name: el.querySelector('#cn').value, p_city: el.querySelector('#cc').value, p_player: (S.P.name || '').slice(0, 30) }); if (error) throw error; await S.loadClub(); msg = 'Verein angelegt. Teile jetzt den Einladungscode mit deinen Spielern.'; render(el); DT.App.nav() } catch (x) { er.innerHTML = `<div class="msg e">${esc(x.message)}</div>` } };
  }
  async function join(code) {
    const { error } = await S.sb.rpc('am_join_club', { p_code: String(code || '').trim(), p_player: (S.P.name || '').slice(0, 30) });
    if (error) throw error;
    try { sessionStorage.removeItem('am-code') } catch (e) {}
    await S.loadClub(); DT.App.nav();
  }

  const inviteCard = c => `<div class="card tipcard"><span class="tag">Spieler einladen</span>
    <p class="eyebrow" style="margin-top:12px">Einladungscode</p><p class="big" style="font-size:clamp(36px,6vw,54px);margin:4px 0 8px;letter-spacing:.08em">${esc(c.code)}</p>
    <p class="note">Spieler registrieren sich bei ArrowMind und geben den Code unter „Verein“ ein – oder öffnen direkt den Link.</p>
    <div class="row" style="margin-top:12px"><button class="btn sm" id="cpLink">Link kopieren</button><button class="btn2 sm" id="newCode">Neuer Code</button></div><div id="cpMsg" class="note" style="margin-top:8px"></div></div>`;

  function memberCard(tr) {
    const lvAvg = lv => lv ? ((lv.sc + lv.tr + lv.db + lv.co) / 4).toFixed(1) : '–';
    return `<div class="card"><h3>Mitglieder (${members.length})</h3><div class="scroll" style="margin-top:10px"><table><thead><tr><th>Name</th><th>Rolle</th>${tr ? '<th>Aktiv</th><th>Stufe</th><th></th>' : ''}</tr></thead><tbody>
      ${members.map(m => { const st = stats[m.user_id] || {}, nm = m.name || st.pname || 'Spieler'; return `<tr><td><b>${esc(nm)}</b>${m.user_id === S.user.id ? ' <span class="note">(du)</span>' : ''}</td><td>${esc(ROLE[m.role])}</td>
        ${tr ? `<td>${ago(st.updated_at)}</td><td>${lvAvg(st.lv)}</td><td><div class="row" style="flex-wrap:nowrap">${st.updated_at || m.user_id === S.user.id ? `<button class="btn2 sm" data-stat="${m.user_id}">Statistik</button>` : ''}
          ${m.role !== 'owner' && m.user_id !== S.user.id ? `<button class="btn2 sm" data-role="${m.user_id}|${m.role === 'trainer' ? 'player' : 'trainer'}">${m.role === 'trainer' ? 'zum Spieler' : 'zum Trainer'}</button>` : ''}
          ${m.user_id !== S.user.id && m.role !== 'owner' && (m.role === 'player' || S.clubRole === 'owner' || S.isAdmin) ? `<button class="btn2 sm" data-kick="${m.user_id}" style="color:var(--red)">Löschen</button>` : ''}</div></td>` : ''}</tr>` }).join('')}
      </tbody></table></div></div>`;
  }

  function planList(tr) {
    const mine = plans.filter(p => p.active && (!p.for_user || p.for_user === S.user.id || tr));
    const nameOf = id => { const m = members.find(x => x.user_id === id); return m ? m.name || 'Spieler' : 'Spieler' };
    if (!mine.length) return `<div class="card"><h3>Trainingspläne</h3><p class="note" style="margin-top:8px">${tr ? 'Noch keine Pläne. Lege links einen an.' : 'Dein Trainer hat noch keinen Plan vorgegeben.'}</p></div>`;
    return `<div class="card"><h3>Trainingspläne</h3>${mine.map(p => planBlock(p, tr, nameOf)).join('')}</div>`;
  }
  function planBlock(p, tr, nameOf) {
    const done = ((S.P.cplan || {})[p.id] || []);
    return `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:12px"><div class="row" style="justify-content:space-between"><b>${esc(p.title)}</b><span class="tag ${p.for_user ? 'b' : 'n'}">${p.for_user ? 'für ' + esc(nameOf ? nameOf(p.for_user) : 'dich') : 'für alle'}</span></div>
      ${p.note ? `<p class="note" style="margin-top:4px">${esc(p.note)}</p>` : ''}
      <div class="plan">${(p.blocks || []).map((b, i) => { const g = G[b.g]; if (!g) return ''; const pr = g.presets[b.p] || g.presets[0], d = done.includes(i); return `<div class="blk${d ? ' done' : ''}"><span class="chk">${d ? '✓' : i + 1}</span><div><b>${esc(g.name)} · ${esc(pr.l)}</b>${b.goal != null && b.goal !== '' ? `<small>Ziel: ${esc(b.goal)}</small>` : ''}</div><button class="${d ? 'btn2' : 'btn'} sm" data-pstart='${esc(JSON.stringify({ g: b.g, c: pr.c, goal: b.goal === '' || b.goal == null ? undefined : +b.goal, cp: { id: p.id, i } }))}'>${d ? 'Nochmal' : 'Start'}</button></div>` }).join('')}</div>
      ${tr ? `<div class="row" style="margin-top:6px"><button class="btn2 sm" data-pdel="${p.id}">Plan löschen</button></div>` : ''}</div>`;
  }

  function planEditor() {
    return `<form class="card" id="fPlan"><h3>Trainingsplan vorgeben</h3>
      <label for="pt">Titel</label><input id="pt" maxlength="80" required placeholder="z. B. Doppel-Woche vor dem Ligaspiel">
      <label for="pn">Hinweis für die Spieler</label><input id="pn" maxlength="400" placeholder="optional">
      <label for="pu">Für</label><select id="pu" style="${SEL}"><option value="">alle Spieler</option>${members.filter(m => m.role === 'player').map(m => `<option value="${m.user_id}">${esc(m.name || 'Spieler')}</option>`).join('')}</select>
      <label>Übungen</label>
      <div id="pBlocks">${draft.map((b, i) => `<div class="row" style="margin-bottom:6px;flex-wrap:nowrap"><span class="tag n">${i + 1}</span><span style="flex:1">${esc(G[b.g].name)} · ${esc(G[b.g].presets[b.p].l)}${b.goal !== '' ? ' · Ziel ' + esc(b.goal) : ''}</span><button type="button" class="btn2 sm" data-bdel="${i}">×</button></div>`).join('') || '<p class="note">Noch keine Übung hinzugefügt.</p>'}</div>
      <div class="grid" style="grid-template-columns:minmax(0,1fr) 7em;margin-top:8px"><select id="pg" style="${SEL}">${gameOpts('')}</select><input id="pgoal" type="number" step="any" placeholder="Ziel"></div>
      <div class="row" style="margin-top:8px"><button type="button" class="btn2 sm" id="pAdd">Übung hinzufügen</button></div>
      <div id="pErr" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn" type="submit">Plan speichern</button></div></form>`;
  }

  function clubSettings(c) {
    const ch = (c.settings || {}).challenge || '';
    return `<form class="card" id="fClub"><h3>Verein</h3>
      <label for="vn">Name</label><input id="vn" maxlength="60" value="${esc(c.name)}" required>
      <label for="vc">Ort</label><input id="vc" maxlength="60" value="${esc(c.city || '')}">
      <label for="vch">Wochen-Challenge im Verein</label><select id="vch" style="${SEL}"><option value="">Automatisch (jede Woche eine andere)</option>${Object.keys(G).filter(k => k !== 'test' && !DT.G[k].hidden).flatMap(g => G[g].presets.map(p => `<option value="${g}|${esc(p.l)}"${ch === g + '|' + p.l ? ' selected' : ''}>${esc(G[g].name)} · ${esc(p.l)}</option>`)).join('')}</select>
      <div id="vErr" style="margin-top:10px"></div><div class="row" style="margin-top:12px"><button class="btn" type="submit">Speichern</button></div></form>`;
  }

  function bind(el) {
    const q = s => el.querySelector(s);
    DT.App.bindLb(el);
    el.querySelectorAll('[data-pstart]').forEach(b => b.onclick = () => { const x = JSON.parse(b.dataset.pstart); DT.App.start(x.g, x.c, x) });
    const lv = q('#leave'); if (lv) { let st = 0; lv.onclick = async () => { if (!st) { st = 1; lv.textContent = 'Wirklich verlassen?'; return } const { error } = await S.sb.from('am_club_members').delete().eq('user_id', S.user.id); if (error) { msg = error.message } else { await S.loadClub(); msg = 'Du hast den Verein verlassen.'; DT.App.nav() } render(el) } }
    const cp = q('#cpLink'); if (cp) cp.onclick = () => navigator.clipboard.writeText(joinLink(S.club.code)).then(() => q('#cpMsg').textContent = 'Link kopiert: ' + joinLink(S.club.code), () => q('#cpMsg').textContent = joinLink(S.club.code));
    const nc = q('#newCode'); if (nc) { let st = 0; nc.onclick = async () => { if (!st) { st = 1; nc.textContent = 'Alter Code wird ungültig – sicher?'; return } const { data, error } = await S.sb.rpc('am_new_code', { p_club: S.club.id }); if (error) msg = error.message; else { S.club.code = data; msg = 'Neuer Code: ' + data } render(el) } }
    el.querySelectorAll('[data-stat]').forEach(b => b.onclick = () => { viewUser = b.dataset.stat; render(el) });
    el.querySelectorAll('[data-role]').forEach(b => b.onclick = async () => { const [u, r] = b.dataset.role.split('|'); const { error } = await S.sb.rpc('am_set_role', { p_user: u, p_role: r }); msg = error ? error.message : 'Rolle geändert.'; render(el) });
    el.querySelectorAll('[data-kick]').forEach(b => { let st = 0; b.onclick = async () => { if (!st) { st = 1; b.textContent = 'Wirklich löschen?'; return } b.disabled = true; const { error } = await S.sb.rpc('am_club_kick', { p_user: b.dataset.kick, p_scores: true }); msg = error ? error.message : 'Spieler aus dem Verein gelöscht – seine Einträge in den Vereinsranglisten sind entfernt. Sein eigenes Konto und seine private Statistik bleiben.'; render(el) } });
    const dc = q('#delClub'); if (dc) { let st = 0; dc.onclick = async () => {
      if (st === 0) { st = 1; dc.textContent = 'Verein mit allen Daten löschen?'; return }
      if (st === 1) { st = 2; dc.textContent = 'Endgültig löschen – letzte Warnung'; return }
      dc.disabled = true; const { error } = await S.sb.rpc('am_delete_club', { p_club: S.club.id });
      if (error) { msg = error.message; render(el); return } await S.loadClub(); msg = 'Verein gelöscht.'; render(el) } };
    el.querySelectorAll('[data-pdel]').forEach(b => { let st = 0; b.onclick = async () => { if (!st) { st = 1; b.textContent = 'Wirklich löschen?'; return } const { error } = await S.sb.from('am_club_plans').delete().eq('id', b.dataset.pdel); msg = error ? error.message : 'Plan gelöscht.'; render(el) } });
    const fp = q('#fPlan'); if (fp) {
      const keep = () => ({ t: q('#pt').value, n: q('#pn').value, u: q('#pu').value });
      const restore = k => { q('#pt').value = k.t; q('#pn').value = k.n; q('#pu').value = k.u };
      q('#pAdd').onclick = () => { const k = keep(), [g, p] = q('#pg').value.split('|'); draft.push({ g, p: +p, goal: q('#pgoal').value }); render(el).then(() => restore(k)) };
      el.querySelectorAll('[data-bdel]').forEach(b => b.onclick = () => { const k = keep(); draft.splice(+b.dataset.bdel, 1); render(el).then(() => restore(k)) });
      fp.onsubmit = async e => { e.preventDefault(); if (!draft.length) { q('#pErr').innerHTML = '<div class="msg e">Bitte mindestens eine Übung hinzufügen.</div>'; return }
        const { error } = await S.sb.from('am_club_plans').insert({ club_id: S.club.id, title: q('#pt').value.trim(), note: q('#pn').value.trim(), for_user: q('#pu').value || null, blocks: draft.map(b => ({ g: b.g, p: b.p, goal: b.goal === '' ? null : +b.goal })), created_by: S.user.id });
        if (error) { q('#pErr').innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return } draft = []; msg = 'Plan gespeichert – deine Spieler sehen ihn auf ihrem Dashboard.'; render(el) };
    }
    const fc = q('#fClub'); if (fc) fc.onsubmit = async e => { e.preventDefault();
      const settings = Object.assign({}, S.club.settings || {}, { challenge: q('#vch').value });
      const { error } = await S.sb.from('am_clubs').update({ name: q('#vn').value.trim(), city: q('#vc').value.trim(), settings }).eq('id', S.club.id);
      if (error) { q('#vErr').innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return } await S.loadClub(); msg = 'Verein gespeichert.'; render(el) };
  }

  /* Statistik eines Spielers (nur Trainer) */
  async function renderPlayer(el, uid) {
    const { data, error } = await S.sb.from('dt_state').select('data,updated_at').eq('user_id', uid).maybeSingle();
    const m = members.find(x => x.user_id === uid) || {};
    const back = '<button class="btn2 sm" id="back">← Zurück zum Verein</button>';
    if (error || !data) { el.innerHTML = back + `<div class="card" style="margin-top:14px"><p class="note">${error ? esc(error.message) : 'Noch keine Trainingsdaten.'}</p></div>`; el.querySelector('#back').onclick = () => { viewUser = null; render(el) }; return }
    const P = Object.assign({ hist: [], darts: [], lv: null }, data.data), lv = C.levels(P), rep = C.weeklyReport(P), a = rep.a;
    const pct = (x, y) => y ? Math.round(x / y * 100) : 0;
    el.innerHTML = `${back}<div class="hello" style="margin-top:14px"><div><span class="tag b">Spieler-Statistik</span><h2>${esc(m.name || P.name || 'Spieler')}</h2><p class="mut" style="margin-top:6px">zuletzt aktiv ${ago(data.updated_at)} · ${P.hist.length} Einheiten · ${P.xp || 0} XP</p></div></div>
      <div class="grid g4" style="margin-bottom:16px"><div class="card kpi"><span class="num">${rep.cur.n}</span><span>Einheiten (7 Tage)</span></div><div class="card kpi"><span class="num">${rep.cur.darts}</span><span>Darts (7 Tage)</span></div><div class="card kpi"><span class="num">${pct(a.tre.h, a.tre.n)} %</span><span>Triple-Quote</span></div><div class="card kpi"><span class="num">${pct(a.dbl.h, a.dbl.n)} %</span><span>Doppel-Quote</span></div></div>
      <div class="grid g2"><div class="card"><h3>Stufen</h3>${Object.keys(SK).map(k => `<div class="lvl"><span>${SK[k]}</span><div class="bar"><i style="width:${lv[k] * 20}%"></i></div><span>${lv[k]}/5</span></div>`).join('')}${!P.lv ? '<p class="note">Einstufungstest noch nicht gemacht.</p>' : ''}
          <h3 style="margin-top:18px">Coach-Einschätzung</h3><ul style="padding-left:20px;margin:8px 0">${rep.points.map(x => `<li style="margin:6px 0">${esc(x)}</li>`).join('')}</ul></div>
        <div class="card scroll"><h3>Letzte Einheiten</h3><table style="margin-top:8px"><thead><tr><th>Datum</th><th>Übung</th><th>Ergebnis</th></tr></thead><tbody>${P.hist.slice(-15).reverse().map(h => `<tr><td>${new Date(h.d).toLocaleDateString('de-DE')}</td><td>${esc(G[h.g] ? G[h.g].name : h.g)}</td><td>${esc(h.txt)}</td></tr>`).join('') || '<tr><td colspan="3" class="note">Noch keine Einheiten.</td></tr>'}</tbody></table></div></div>`;
    el.querySelector('#back').onclick = () => { viewUser = null; render(el) };
  }

  DT.Club = { render, myPlans, join, planBlock, reset: () => { viewUser = null; draft = [] } };
})();
