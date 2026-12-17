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
  let roster = [], teams = [], tab = 'uebersicht', editR = null, editT = null, agg = null, elo = new Map();
  const POS = ['Vorsitz', 'Stellv. Vorsitz', 'Kassenwart', 'Sportwart', 'Trainer', 'Co-Trainer', 'Kapitän', 'Spieler'];
  const pid = r => r.user_id || r.id;
  const teamName = id => (teams.find(t => t.id === id) || {}).name || '';
  const myRoster = () => roster.find(r => r.user_id === S.user.id) || {};
  const isOwner = () => S.clubRole === 'owner' || S.isAdmin;
  const coaches = t => isOwner() || (t.trainers || []).includes(S.user.id);
  /* Spielstatistik aus allen Vereinsspielen (Match, Turnier, Liga) */
  async function loadAgg() {
    const { data } = await S.sb.from('am_matches').select('stats,winner,sides,created_at').eq('club_id', S.club.id).order('created_at', { ascending: false }).limit(1000);
    const A = {};
    (data || []).forEach(m => ((m.stats || {}).players || []).forEach(p => { if (!p.id) return; const x = A[p.id] = A[p.id] || { n: 0, w: 0, pts: 0, darts: 0, n180: 0, hi: 0, last: m.created_at };
      x.n++; if (p.won) x.w++; x.pts += (p.avg || 0) * (p.darts || 0) / 3; x.darts += p.darts || 0; x.n180 += p.n180 || 0; x.hi = Math.max(x.hi, p.hi || 0) }));
    agg = A; try { elo = await DT.Match.eloMap() } catch (e) { elo = new Map() }
  }
  const avgOf = id => { const x = (agg || {})[id]; return x && x.darts ? (x.pts / x.darts * 3).toFixed(1) : '–' };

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
    const [r3, r4, r5] = await Promise.all([S.sb.from('am_club_plans').select('*').eq('club_id', c.id).order('created_at', { ascending: false }), S.sb.from('am_roster').select('*').eq('club_id', c.id).order('name'), S.sb.from('am_teams').select('*').eq('club_id', c.id).order('name')]);
    plans = r3.data || []; roster = r4.data || []; teams = r5.data || [];
    if (!agg) await loadAgg();
  }
  /* Pläne für den eingeloggten Spieler (Dashboard) */
  async function myPlans() {
    if (!S.club) return [];
    const { data } = await S.sb.from('am_club_plans').select('*').eq('club_id', S.club.id).eq('active', true).order('created_at', { ascending: false });
    let team = null; try { const r = await S.sb.from('am_roster').select('team_id').eq('user_id', S.user.id).maybeSingle(); team = r.data && r.data.team_id } catch (e) {}
    return (data || []).filter(p => p.for_user ? p.for_user === S.user.id : !p.for_team || p.for_team === team);
  }

  async function render(el) {
    if (!(S.user && S.user.cloud && S.sb)) { el.innerHTML = `<h2>Verein</h2><div class="card"><p>Vereine gibt es mit einem Online-Konto.</p><p class="note" style="margin-top:8px">Melde dich ab und registriere dich mit E-Mail und Passwort. Deine bisherigen Daten kannst du vorher unter „Mehr“ kopieren und danach wieder einfügen.</p></div>`; return }
    if (!S.club) return renderNoClub(el);
    el.innerHTML = '<p class="note">Lade Verein …</p>';
    try { await loadAll() } catch (e) { el.innerHTML = `<div class="msg e">${esc(e.message)}</div>`; return }
    if (viewUser) return renderPlayer(el, viewUser);
    const c = S.club, tr = S.isTrainer(), me = myRoster();
    const TABS = [['uebersicht', 'Übersicht'], ['kader', 'Kader (' + roster.length + ')'], ['teams', 'Teams (' + teams.length + ')'], ['training', 'Mannschaftstraining']].concat(tr ? [['verwaltung', 'Verwaltung']] : []);
    if (!TABS.some(x => x[0] === tab)) tab = 'uebersicht';
    el.innerHTML = `<div class="hello"><div><span class="tag b">${esc(me.position || ROLE[S.clubRole])}${me.team_id ? ' · ' + esc(teamName(me.team_id)) : ''}</span><h2>${esc(c.name)}</h2><p class="mut" style="margin-top:6px">${esc(c.city || '')}${c.city ? ' · ' : ''}${roster.length} Spieler · ${teams.length} Teams</p></div>${tr ? (S.clubRole === 'owner' ? '<button class="btn2 sm" id="delClub">Verein löschen</button>' : '') : '<button class="btn2 sm" id="leave">Verein verlassen</button>'}</div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
      <div class="tabs" style="margin-bottom:18px;max-width:720px">${TABS.map(([k, l]) => `<button aria-pressed="${tab === k}" data-ctab="${k}">${l}</button>`).join('')}</div>
      ${tab === 'uebersicht' ? `<div class="grid g2">
        <div class="grid">${claimCard()}${myTeamsCard()}${DT.App.lbCard()}${planList(tr)}</div>
        <div class="grid"><div id="clubElo"></div><div id="clubTours"></div><div id="clubMatches"></div></div></div>`
      : tab === 'kader' ? kaderTab(tr)
      : tab === 'teams' ? teamsTab(tr)
      : tab === 'training' ? '<div id="ttRoot"></div>'
      : `<div class="grid g2"><div class="grid">${inviteCard(c)}${planEditor()}</div><div class="grid">${clubSettings(c)}</div></div>`}`;
    msg = '';
    bind(el);
    if (tab === 'training') DT.TeamTrain.view(el.querySelector('#ttRoot'), { teams, roster, coaches, agg, elo });
    if (tab === 'uebersicht') DT.Match.clubCard().then(h => { const b = el.querySelector('#clubMatches'); if (b) b.innerHTML = h }).catch(() => {});
    if (tab === 'uebersicht') DT.Match.eloCard().then(h => { const b = el.querySelector('#clubElo'); if (b) b.innerHTML = h }).catch(() => {});
    if (tab === 'uebersicht') DT.Tour.clubCard().then(h => { const b = el.querySelector('#clubTours'); if (b) b.innerHTML = h }).catch(() => {});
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

  /* ---------- Kader ---------- */
  const posSel = (name, v, dis) => `<select name="${name}" style="${SEL}"${dis ? ' disabled' : ''}>${POS.map(p => `<option${p === v ? ' selected' : ''}>${p}</option>`).join('')}</select>`;
  const teamSel = (name, v) => `<select name="${name}" style="${SEL}"><option value="">– kein Team –</option>${teams.map(t => `<option value="${t.id}"${t.id === v ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`;
  function kaderTab(tr) {
    const own = isOwner();
    const row = r => {
      const id = pid(r), x = (agg || {})[id] || {}, mine = r.user_id === S.user.id, ownerRow = (members.find(m => m.user_id === r.user_id) || {}).role === 'owner';
      if (editR === r.id) return `<tr><td colspan="7"><form class="grid" data-rf="${r.id}" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end;padding:6px 0 12px">
        <div><label>Name</label><input name="n" maxlength="40" value="${esc(r.name)}" required></div><div><label>Position</label>${posSel('p', r.position, !own && ['Trainer', 'Co-Trainer'].includes(r.position))}</div><div><label>Team</label>${teamSel('t', r.team_id)}</div>
        <div class="row"><button class="btn sm" type="submit">Speichern</button><button class="btn2 sm" type="button" data-rx>Abbrechen</button></div></form>
        ${!own ? '<p class="note">Trainer ernennt nur der Vereinsadmin.</p>' : ''}${!r.user_id ? '<p class="note">Kein Konto: Der Spieler kann sich später registrieren, mit dem Vereinscode beitreten und sich diesen Eintrag unter „Übersicht“ zuordnen – seine Spiele bleiben erhalten.</p>' : ''}</td></tr>`;
      return `<tr><td><b>${esc(r.name)}</b>${mine ? ' <span class="note">(du)</span>' : ''}</td><td>${esc(r.position)}</td><td>${esc(teamName(r.team_id)) || '<span class="note">–</span>'}</td>
        <td>${r.user_id ? '<span class="tag g">Konto</span>' : '<span class="tag n">ohne Konto</span>'}</td><td>${elo.has(id) ? Math.round(elo.get(id)) : '–'}</td><td>${x.n || 0} · Ø ${avgOf(id)}</td>
        <td>${tr ? `<div class="row" style="flex-wrap:nowrap"><button class="btn2 sm" data-rs="${r.id}">Statistik</button><button class="btn2 sm" data-re="${r.id}">Bearbeiten</button>${!mine && !ownerRow && (own || !['Trainer', 'Co-Trainer'].includes(r.position)) ? `<button class="btn2 sm" data-rd="${r.id}" style="color:var(--red)">Löschen</button>` : ''}</div>` : `<button class="btn2 sm" data-rs="${r.id}">Statistik</button>`}</td></tr>`;
    };
    return `<div class="grid">${tr ? `<form class="card" id="fRoster"><h3>Spieler hinzufügen</h3><p class="note" style="margin-top:4px">Für Spieler ohne Konto oder ohne Handy: Sie stehen dann im Kader, spielen Vereinsspiele, Turniere und Trainings mit und erscheinen in Ranglisten. Wer ein Konto hat, tritt einfach mit dem Vereinscode bei.</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end"><div><label for="rn">Name</label><input id="rn" name="n" maxlength="40" required placeholder="z. B. Max Mustermann"></div><div><label>Position</label>${posSel('p', 'Spieler')}</div><div><label>Team</label>${teamSel('t', '')}</div><div><button class="btn" type="submit" style="width:100%">Hinzufügen</button></div></div>
        <div id="rErr" style="margin-top:8px"></div></form>` : ''}
      <div class="card"><h3>Kader (${roster.length})</h3><div class="scroll" style="margin-top:10px"><table><thead><tr><th>Name</th><th>Position</th><th>Team</th><th>Konto</th><th>Elo</th><th>Spiele</th><th></th></tr></thead><tbody>${roster.map(row).join('')}</tbody></table></div>
        <p class="note" style="margin-top:8px">Elo und Spiele zählen alle Vereinsspiele, Turniere und Liga-Spieltage.</p></div></div>`;
  }

  /* ---------- Teams ---------- */
  function teamsTab(tr) {
    const coachList = members.filter(m => m.role === 'owner' || m.role === 'trainer');
    const nameOfU = u => (roster.find(r => r.user_id === u) || members.find(m => m.user_id === u) || {}).name || 'Trainer';
    const form = t => `<form class="card" data-tf="${t ? t.id : ''}"><h3>${t ? 'Team bearbeiten' : 'Neues Team'}</h3>
      <label>Name</label><input name="n" maxlength="40" required value="${esc(t ? t.name : '')}" placeholder="z. B. 1. Mannschaft, Damen, Jugend">
      <label>Trainer</label><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px">${coachList.map(m => `<label class="check" style="margin:4px 0"><input type="checkbox" name="tr" value="${m.user_id}"${t && (t.trainers || []).includes(m.user_id) ? ' checked' : ''}>${esc(nameOfU(m.user_id))}</label>`).join('') || '<p class="note">Noch keine Trainer – ernenne sie im Kader.</p>'}</div>
      <div class="row" style="margin-top:12px"><button class="btn sm" type="submit">${t ? 'Speichern' : 'Team anlegen'}</button>${t ? '<button class="btn2 sm" type="button" data-tx>Abbrechen</button>' : ''}${t && isOwner() ? `<button class="btn2 sm" type="button" data-tdel="${t.id}" style="color:var(--red)">Team löschen</button>` : ''}</div><div class="tErr" style="margin-top:8px"></div></form>`;
    const card = t => { const ps = roster.filter(r => r.team_id === t.id).sort((a, b) => (elo.get(pid(b)) || 1000) - (elo.get(pid(a)) || 1000));
      if (editT === t.id) return form(t);
      return `<div class="card"><div class="row" style="justify-content:space-between"><h3>${esc(t.name)}</h3>${tr && coaches(t) ? `<div class="row"><button class="btn2 sm" data-ctab="training">Mannschaftstraining</button><button class="btn2 sm" data-te="${t.id}">Bearbeiten</button></div>` : ''}</div>
        <p class="note" style="margin-top:4px">Trainer: ${(t.trainers || []).map(nameOfU).map(esc).join(', ') || '–'} · ${ps.length} Spieler</p>
        ${ps.length ? `<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Spieler</th><th>Position</th><th>Elo</th><th>Ø</th><th>Spiele</th><th>Siege</th></tr></thead><tbody>${ps.map(r => { const id = pid(r), x = (agg || {})[id] || {}; return `<tr><td>${tr ? `<a href="#verein" data-rs="${r.id}">${esc(r.name)}</a>` : esc(r.name)}</td><td>${esc(r.position)}</td><td>${elo.has(id) ? Math.round(elo.get(id)) : '–'}</td><td>${avgOf(id)}</td><td>${x.n || 0}</td><td>${x.w || 0}</td></tr>` }).join('')}</tbody></table></div>` : '<p class="note" style="margin-top:8px">Noch keine Spieler – im Kader einem Team zuordnen.</p>'}
        ${plans.filter(p => p.for_team === t.id && p.active).map(p => planBlock(p, tr && coaches(t))).join('')}</div>` };
    const free = roster.filter(r => !r.team_id);
    return `<div class="grid g2"><div class="grid">${teams.map(card).join('') || '<div class="card"><p class="note">Noch keine Teams. Teams sind z. B. eure Mannschaften – jedes Team hat seine Trainer, die ihm Trainingspläne geben.</p></div>'}</div>
      <div class="grid">${tr ? form(null) : ''}${free.length ? `<div class="card"><h3>Ohne Team (${free.length})</h3><p style="margin-top:8px">${free.map(r => esc(r.name)).join(', ')}</p></div>` : ''}
      <div class="card"><h3>So funktioniert’s</h3><p class="note" style="margin-top:6px">Der Verein ist die große Einheit: Alle spielen gegeneinander, Turniere, Ranglisten und Elo gelten für den ganzen Verein. Teams sind eure Mannschaften – ihre Trainer geben ihnen eigene Trainingspläne und sehen ihre Statistik.</p></div></div></div>`;
  }

  /* Eintrag im Kader dem eigenen Konto zuordnen */
  function claimCard() {
    if (S.isTrainer()) return '';
    const open = roster.filter(r => !r.user_id && !['Trainer', 'Co-Trainer'].includes(r.position));
    if (!open.length) return '';
    return `<form class="card tipcard" id="fClaim"><span class="tag">Schon im Kader?</span><h3 style="margin-top:10px">Bist du schon eingetragen?</h3><p class="note" style="margin-top:4px">Wenn dein Verein dich schon angelegt hat, wähle deinen Namen – deine bisherigen Spiele zählen dann für dich.</p>
      <select id="clm" style="${SEL};margin-top:10px">${open.map(r => `<option value="${r.id}">${esc(r.name)}${r.team_id ? ' · ' + esc(teamName(r.team_id)) : ''}</option>`).join('')}</select>
      <div class="row" style="margin-top:12px"><button class="btn sm" type="submit">Das bin ich</button></div></form>`;
  }
  function myTeamsCard() {
    const mine = teams.filter(t => (t.trainers || []).includes(S.user.id)), me = myRoster();
    const t0 = me.team_id && teams.find(t => t.id === me.team_id);
    if (!mine.length && !t0) return '';
    const list = mine.length ? mine : [t0];
    return list.map(t => { const ps = roster.filter(r => r.team_id === t.id);
      return `<div class="card"><div class="row" style="justify-content:space-between"><h3>${mine.length ? 'Dein Team: ' : 'Mein Team: '}${esc(t.name)}</h3><button class="btn2 sm" data-ctab="teams">Ansehen</button></div><p class="note" style="margin-top:6px">${ps.map(r => esc(r.name)).join(', ') || 'Noch keine Spieler'}</p></div>` }).join('');
  }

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
    const myTeam = myRoster().team_id;
    const mine = plans.filter(p => p.active && (tr || (p.for_user ? p.for_user === S.user.id : !p.for_team || p.for_team === myTeam)));
    const nameOf = id => { const m = members.find(x => x.user_id === id); return m ? m.name || 'Spieler' : 'Spieler' };
    if (!mine.length) return `<div class="card"><h3>Trainingspläne</h3><p class="note" style="margin-top:8px">${tr ? 'Noch keine Pläne. Lege links einen an.' : 'Dein Trainer hat noch keinen Plan vorgegeben.'}</p></div>`;
    return `<div class="card"><h3>Trainingspläne</h3>${mine.map(p => planBlock(p, tr, nameOf)).join('')}</div>`;
  }
  function planBlock(p, tr, nameOf) {
    const done = ((S.P.cplan || {})[p.id] || []);
    return `<div style="border-top:1px solid var(--line);margin-top:12px;padding-top:12px"><div class="row" style="justify-content:space-between"><b>${esc(p.title)}</b><span class="tag ${p.for_user || p.for_team ? 'b' : 'n'}">${p.for_user ? 'für ' + esc(nameOf ? nameOf(p.for_user) : 'dich') : p.for_team ? 'Team ' + esc(teamName(p.for_team)) : 'für alle'}</span></div>
      ${p.note ? `<p class="note" style="margin-top:4px">${esc(p.note)}</p>` : ''}
      <div class="plan">${(p.blocks || []).map((b, i) => { const g = G[b.g]; if (!g) return ''; const pr = g.presets[b.p] || g.presets[0], d = done.includes(i); return `<div class="blk${d ? ' done' : ''}"><span class="chk">${d ? '✓' : i + 1}</span><div><b>${esc(g.name)} · ${esc(pr.l)}</b>${b.goal != null && b.goal !== '' ? `<small>Ziel: ${esc(b.goal)}</small>` : ''}</div><button class="${d ? 'btn2' : 'btn'} sm" data-pstart='${esc(JSON.stringify({ g: b.g, c: pr.c, goal: b.goal === '' || b.goal == null ? undefined : +b.goal, cp: { id: p.id, i } }))}'>${d ? 'Nochmal' : 'Start'}</button></div>` }).join('')}</div>
      ${tr ? `<div class="row" style="margin-top:6px"><button class="btn2 sm" data-pdel="${p.id}">Plan löschen</button></div>` : ''}</div>`;
  }

  function planEditor() {
    return `<form class="card" id="fPlan"><h3>Trainingsplan vorgeben</h3>
      <label for="pt">Titel</label><input id="pt" maxlength="80" required placeholder="z. B. Doppel-Woche vor dem Ligaspiel">
      <label for="pn">Hinweis für die Spieler</label><input id="pn" maxlength="400" placeholder="optional">
      <label for="pu">Für</label><select id="pu" style="${SEL}"><option value="">den ganzen Verein</option>${teams.filter(coaches).map(t => `<option value="t:${t.id}">Team ${esc(t.name)}</option>`).join('')}${members.filter(m => m.role === 'player').map(m => `<option value="${m.user_id}">${esc(m.name || 'Spieler')}</option>`).join('')}</select>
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
    el.querySelectorAll('[data-ctab]').forEach(b => b.onclick = e => { e.preventDefault(); tab = b.dataset.ctab; editR = editT = null; render(el) });
    const fr = q('#fRoster'); if (fr) fr.onsubmit = async e => { e.preventDefault();
      const { error } = await S.sb.rpc('am_roster_save', { p_id: null, p_name: fr.n.value.trim(), p_team: fr.t.value || null, p_position: fr.p.value });
      if (error) { q('#rErr').innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return } msg = fr.n.value.trim() + ' ist jetzt im Kader.'; render(el).then(() => { const n = el.querySelector('#rn'); if (n) n.focus() }) };
    el.querySelectorAll('[data-re]').forEach(b => b.onclick = () => { editR = b.dataset.re; render(el) });
    el.querySelectorAll('[data-rx]').forEach(b => b.onclick = () => { editR = null; render(el) });
    el.querySelectorAll('[data-rf]').forEach(f => f.onsubmit = async e => { e.preventDefault();
      const r = roster.find(x => x.id === f.dataset.rf);
      const { error } = await S.sb.rpc('am_roster_save', { p_id: r.id, p_name: f.n.value.trim(), p_team: f.t.value || null, p_position: f.p.disabled ? r.position : f.p.value });
      msg = error ? error.message : 'Gespeichert.'; if (!error) { editR = null; if (r.user_id === S.user.id) await S.loadClub() } render(el) });
    el.querySelectorAll('[data-rd]').forEach(b => { let st = 0; b.onclick = async () => {
      const r = roster.find(x => x.id === b.dataset.rd); if (!st) { st = 1; b.textContent = 'Wirklich löschen?'; return } b.disabled = true;
      const { error } = r.user_id ? await S.sb.rpc('am_club_kick', { p_user: r.user_id, p_scores: true }) : await S.sb.rpc('am_roster_delete', { p_id: r.id });
      msg = error ? error.message : r.name + ' wurde aus dem Verein gelöscht.'; render(el) } });
    el.querySelectorAll('[data-rs]').forEach(b => b.onclick = e => { e.preventDefault(); const r = roster.find(x => x.id === b.dataset.rs); viewUser = r.user_id ? r.user_id : 'r:' + r.id; render(el) });
    el.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { editT = b.dataset.te; render(el) });
    el.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { editT = null; render(el) });
    el.querySelectorAll('[data-tf]').forEach(f => f.onsubmit = async e => { e.preventDefault();
      const trs = [...f.querySelectorAll('[name=tr]')].filter(x => x.checked).map(x => x.value);
      const { error } = await S.sb.rpc('am_team_save', { p_id: f.dataset.tf || null, p_name: f.n.value.trim(), p_trainers: trs });
      if (error) { f.querySelector('.tErr').innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return } editT = null; msg = 'Team gespeichert. Ordne die Spieler im Kader zu.'; render(el) });
    el.querySelectorAll('[data-tdel]').forEach(b => { let st = 0; b.onclick = async () => { if (!st) { st = 1; b.textContent = 'Team wirklich löschen?'; return }
      const { error } = await S.sb.rpc('am_team_delete', { p_id: b.dataset.tdel }); editT = null; msg = error ? error.message : 'Team gelöscht – die Spieler bleiben im Kader.'; render(el) } });
    const fcl = q('#fClaim'); if (fcl) fcl.onsubmit = async e => { e.preventDefault();
      const { error } = await S.sb.rpc('am_roster_claim', { p_id: q('#clm').value }); msg = error ? error.message : 'Verbunden – deine bisherigen Spiele zählen jetzt für dich.'; agg = null; render(el) };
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
        const { error } = await S.sb.from('am_club_plans').insert({ club_id: S.club.id, title: q('#pt').value.trim(), note: q('#pn').value.trim(), for_user: q('#pu').value && !q('#pu').value.startsWith('t:') ? q('#pu').value : null, for_team: q('#pu').value.startsWith('t:') ? q('#pu').value.slice(2) : null, blocks: draft.map(b => ({ g: b.g, p: b.p, goal: b.goal === '' ? null : +b.goal })), created_by: S.user.id });
        if (error) { q('#pErr').innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return } draft = []; msg = 'Plan gespeichert – deine Spieler sehen ihn auf ihrem Dashboard.'; render(el) };
    }
    const fc = q('#fClub'); if (fc) fc.onsubmit = async e => { e.preventDefault();
      const settings = Object.assign({}, S.club.settings || {}, { challenge: q('#vch').value });
      const { error } = await S.sb.from('am_clubs').update({ name: q('#vn').value.trim(), city: q('#vc').value.trim(), settings }).eq('id', S.club.id);
      if (error) { q('#vErr').innerHTML = `<div class="msg e">${esc(error.message)}</div>`; return } await S.loadClub(); msg = 'Verein gespeichert.'; render(el) };
  }

  /* Statistik eines Spielers (nur Trainer) */
  async function renderRosterPlayer(el, rid) {
    const r = roster.find(x => x.id === rid) || {}, x = (agg || {})[rid] || {};
    const { data } = await S.sb.from('am_scores').select('game,variant,score,created_at').eq('roster_id', rid).order('created_at', { ascending: false }).limit(20);
    el.innerHTML = `<button class="btn2 sm" id="back">← Zurück zum Verein</button><div class="hello" style="margin-top:14px"><div><span class="tag b">${esc(r.position || 'Spieler')}${r.team_id ? ' · ' + esc(teamName(r.team_id)) : ''}</span><h2>${esc(r.name || 'Spieler')}</h2><p class="mut" style="margin-top:6px">ohne Konto – vom Verein angelegt</p></div></div>
      <div class="grid g4" style="margin-bottom:16px"><div class="card kpi"><span class="num">${elo.has(rid) ? Math.round(elo.get(rid)) : '–'}</span><span>Elo</span></div><div class="card kpi"><span class="num">${x.n || 0}</span><span>Spiele</span></div><div class="card kpi"><span class="num">${avgOf(rid)}</span><span>3-Dart-Ø</span></div><div class="card kpi"><span class="num">${x.n180 || 0}</span><span>180er</span></div></div>
      <div class="card scroll"><h3>Trainings (zu zweit gespielt)</h3>${(data || []).length ? `<table style="margin-top:8px"><thead><tr><th>Datum</th><th>Übung</th><th>Ergebnis</th></tr></thead><tbody>${data.map(d => `<tr><td>${new Date(d.created_at).toLocaleDateString('de-DE')}</td><td>${esc(G[d.game] ? G[d.game].name : d.game)} · ${esc(d.variant)}</td><td>${esc(d.score)}</td></tr>`).join('')}</tbody></table>` : '<p class="note" style="margin-top:8px">Noch keine Trainings. Spieler ohne Konto trainieren „zu zweit“ mit einem Mitglied an dessen Gerät.</p>'}</div>`;
    el.querySelector('#back').onclick = () => { viewUser = null; render(el) };
  }
  async function renderPlayer(el, uid) {
    if (String(uid).startsWith('r:')) return renderRosterPlayer(el, uid.slice(2));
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

  DT.Club = { render, myPlans, join, planBlock, reset: () => { viewUser = null; draft = []; agg = null; editR = editT = null } };
})();
