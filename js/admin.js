/* ArrowMind – Adminbereich und Mitgliedschaft */
(() => {
  const S = DT.Store;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dDE = t => t ? new Date(t).toLocaleDateString('de-DE') : '–';
  const ago = t => { if (!t) return '–'; const d = Math.floor((Date.now() - new Date(t)) / 864e5); return d <= 0 ? 'heute' : d === 1 ? 'gestern' : 'vor ' + d + ' Tagen' };
  const FEAT = { ai: 'KI-Coach (Gemini)', leaderboard: 'Ranglisten & Wochen-Challenge', dartpulse: 'DartPulse-Verbindung', bot: 'Gegen den Bot', heat: 'Heatmap & Fortschrittskurven' };
  const PLAN = { free: 'Kostenlos', premium: 'Premium', lifetime: 'Premium (dauerhaft)' };
  const money = (v, cur) => (+v || 0).toLocaleString('de-DE', { style: 'currency', currency: cur || 'EUR' });
  const paypalUrl = (pp, amount) => { if (!pp) return ''; let u = pp.trim(); if (!/^https?:\/\//.test(u)) u = 'https://paypal.me/' + u.replace(/^@/, ''); return u.replace(/\/$/, '') + '/' + (+amount).toFixed(2) + 'EUR' };

  let tab = 'uebersicht', members = null, q = '', edit = null, msg = '', clubs = [], cedit = null;
  function vereine(box, root) {
    box.innerHTML = `<div class="card"><h3>Vereine (${clubs.length})</h3><div class="scroll" style="margin-top:12px"><table><thead><tr><th>Verein</th><th>Ort</th><th>Gründer</th><th>Mitglieder</th><th>Code</th><th>Seit</th><th>Plan</th><th></th></tr></thead><tbody>
      ${clubs.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.city)}</td><td>${esc(c.owner || '')}</td><td>${c.members}</td><td><code>${esc(c.code)}</code></td><td>${dDE(c.created_at)}</td><td>${esc(PLAN[c.plan] || c.plan)}${c.paid_until ? '<br><small class="mut">bis ' + dDE(c.paid_until) + '</small>' : ''}</td><td><button class="btn2 sm" data-ce="${c.id}">Plan</button> <button class="btn2 sm" data-cdel="${c.id}" style="color:var(--red)">Löschen</button></td></tr>
        ${cedit === c.id ? `<tr><td colspan="8"><form class="grid g4" data-cf="${c.id}" style="align-items:end;padding:8px 0 14px"><div><label>Plan</label><select name="plan" style="width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter">${Object.entries(PLAN).map(([k, l]) => `<option value="${k}"${k === c.plan ? ' selected' : ''}>${l}</option>`).join('')}</select></div><div><label>Bezahlt bis</label><input type="date" name="paid" value="${c.paid_until || ''}"></div><div class="row"><button class="btn sm" type="submit">Speichern</button><button class="btn2 sm" type="button" data-cx>Abbrechen</button></div></form></td></tr>` : ''}`).join('')}
      </tbody></table></div>${clubs.length ? '' : '<p class="note">Noch kein Verein angemeldet.</p>'}<p class="note" style="margin-top:10px">Ein Verein mit Premium schaltet Premium für alle seine Mitglieder frei.</p></div>`;
    box.querySelectorAll('[data-ce]').forEach(b => b.onclick = () => { cedit = cedit === b.dataset.ce ? null : b.dataset.ce; vereine(box, root) });
    box.querySelectorAll('[data-cx]').forEach(b => b.onclick = () => { cedit = null; vereine(box, root) });
    box.querySelectorAll('[data-cdel]').forEach(b => { let st = 0; b.onclick = async () => {
      const c = clubs.find(x => x.id === b.dataset.cdel);
      if (st === 0) { st = 1; b.textContent = 'Mit allen Daten löschen?'; return }
      if (st === 1) { st = 2; b.textContent = `„${c ? c.name : ''}“ endgültig löschen`; return }
      b.disabled = true; const { error } = await S.sb.rpc('am_delete_club', { p_club: b.dataset.cdel });
      msg = error ? error.message : 'Verein gelöscht – Mitglieder behalten ihr Konto und ihre private Statistik.'; if (!error && S.club && S.club.id === b.dataset.cdel) await S.loadClub(); renderAdmin(root) } });
    box.querySelectorAll('[data-cf]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const fd = new FormData(f);
      const { error } = await S.sb.rpc('am_admin_club_plan', { p_club: f.dataset.cf, p_plan: fd.get('plan'), p_until: fd.get('paid') || null });
      if (error) { alertIn(f, error.message); return } msg = 'Vereinsplan gespeichert.'; cedit = null; renderAdmin(root) });
  }

  async function load() {
    const { data, error } = await S.sb.rpc('am_member_list');
    if (error) throw error; members = data || [];
  }

  async function renderAdmin(el) {
    if (!S.isAdmin) { el.innerHTML = '<h2>Admin</h2><div class="card"><p class="mut">Kein Zugriff. Der Adminbereich ist nur für Admins mit Online-Konto.</p></div>'; return }
    const tabs = [['uebersicht', 'Übersicht'], ['vereine', 'Vereine'], ['mitglieder', 'Mitglieder'], ['einstellungen', 'Einstellungen'], ['bezahlung', 'Bezahlung']];
    el.innerHTML = `<div class="hello"><div><span class="tag b">Admin</span><h2>Verwaltung</h2></div></div>
      <div class="cats">${tabs.map(([k, l]) => `<button aria-pressed="${k === tab}" data-at="${k}">${l}</button>`).join('')}</div>
      ${msg ? `<div class="msg" style="margin-bottom:14px">${esc(msg)}</div>` : ''}<div id="adm"><p class="note">Lade …</p></div>`;
    msg = '';
    el.querySelectorAll('[data-at]').forEach(b => b.onclick = () => { tab = b.dataset.at; edit = null; renderAdmin(el) });
    const box = el.querySelector('#adm');
    try { if (!members || tab === 'uebersicht') await load() } catch (e) { box.innerHTML = `<div class="msg e">${esc(e.message)}</div>`; return }
    if (tab === 'vereine') { try { const { data, error } = await S.sb.rpc('am_club_list'); if (error) throw error; clubs = data || [] } catch (e) { box.innerHTML = `<div class="msg e">${esc(e.message)}</div>`; return } }
    ({ uebersicht, vereine, mitglieder, einstellungen, bezahlung })[tab](box, el);
  }

  function uebersicht(box) {
    const now = Date.now(), act7 = members.filter(m => m.last_active && now - new Date(m.last_active) < 7 * 864e5).length;
    const prem = members.filter(m => m.plan !== 'free').length, sess = members.reduce((s, m) => s + (m.sessions || 0), 0);
    const neu = members.filter(m => now - new Date(m.created_at) < 30 * 864e5).length, pr = S.pricing;
    box.innerHTML = `<div class="grid g4" style="margin-bottom:16px">
        <div class="card kpi"><span class="num">${members.length}</span><span>Mitglieder</span></div>
        <div class="card kpi"><span class="num">${act7}</span><span>aktiv (7 Tage)</span></div>
        <div class="card kpi"><span class="num">${neu}</span><span>neu (30 Tage)</span></div>
        <div class="card kpi"><span class="num">${prem}</span><span>Premium-Spieler</span></div>
        <div class="card kpi"><span class="num">${new Set(members.filter(m => m.club).map(m => m.club)).size}</span><span>Vereine</span></div>
        <div class="card kpi"><span class="num">${sess}</span><span>Einheiten gesamt</span></div>
        <div class="card kpi"><span class="num">${pr.active ? 'aktiv' : 'aus'}</span><span>Gebühr</span></div></div>
      <div class="card"><h3>Neueste Mitglieder</h3><div class="scroll"><table><thead><tr><th>Name</th><th>Seit</th><th>Zuletzt aktiv</th><th>Einheiten</th></tr></thead><tbody>
        ${members.slice(0, 8).map(m => `<tr><td>${esc(m.name)}${m.is_admin ? ' <span class="tag b">Admin</span>' : ''}</td><td>${dDE(m.created_at)}</td><td>${ago(m.last_active || m.last_sign_in_at)}</td><td>${m.sessions}</td></tr>`).join('')}</tbody></table></div></div>`;
  }

  function mitglieder(box, root) {
    const list = members.filter(m => !q || (m.name + ' ' + m.email).toLowerCase().includes(q.toLowerCase()));
    box.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h3>Mitglieder (${members.length})</h3><input id="mq" placeholder="Name oder E-Mail suchen" value="${esc(q)}" style="max-width:320px"></div>
      <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Name</th><th>E-Mail</th><th>Seit</th><th>Aktiv</th><th>Einheiten</th><th>XP</th><th>Verein</th><th>Plan</th><th></th></tr></thead><tbody>
      ${list.map(m => `<tr${m.blocked ? ' style="opacity:.55"' : ''}><td><b>${esc(m.name)}</b>${m.is_admin ? ' <span class="tag b">Admin</span>' : ''}${m.blocked ? ' <span class="tag">gesperrt</span>' : ''}</td><td>${esc(m.email)}</td><td>${dDE(m.created_at)}</td><td>${ago(m.last_active || m.last_sign_in_at)}</td><td>${m.sessions}</td><td>${m.xp}</td><td>${esc(m.club || '–')}${m.club_role && m.club_role !== 'player' ? '<br><small class="mut">' + (m.club_role === 'owner' ? 'Gründer' : 'Trainer') + '</small>' : ''}</td>
        <td>${esc(PLAN[m.plan] || m.plan)}${m.paid_until ? '<br><small class="mut">bis ' + dDE(m.paid_until) + '</small>' : ''}</td><td><button class="btn2 sm" data-ed="${m.user_id}">Bearbeiten</button></td></tr>
        ${edit === m.user_id ? `<tr><td colspan="9"><form class="grid g4" data-f="${m.user_id}" style="align-items:end;padding:8px 0 14px">
          <div><label>Plan</label><select name="plan" style="width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter">${Object.entries(PLAN).map(([k, l]) => `<option value="${k}"${k === m.plan ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
          <div><label>Bezahlt bis</label><input type="date" name="paid" value="${m.paid_until || ''}"></div>
          <div><label>Notiz</label><input name="note" maxlength="300" value="${esc(m.note)}" placeholder="z. B. PayPal 12.12."></div>
          <div><label class="check"><input type="checkbox" name="blocked"${m.blocked ? ' checked' : ''}>gesperrt</label><label class="check"><input type="checkbox" name="admin"${m.is_admin ? ' checked' : ''}${m.user_id === S.user.id ? ' disabled' : ''}>Admin</label></div>
          <div class="row"><button class="btn sm" type="submit">Speichern</button><button class="btn2 sm" type="button" data-x>Abbrechen</button></div></form></td></tr>` : ''}`).join('')}
      </tbody></table></div>${list.length ? '' : '<p class="note">Keine Treffer.</p>'}</div>`;
    const mq = box.querySelector('#mq'); mq.oninput = () => { q = mq.value; const pos = mq.selectionStart; mitglieder(box, root); const n = box.querySelector('#mq'); n.focus(); n.setSelectionRange(pos, pos) };
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { edit = edit === b.dataset.ed ? null : b.dataset.ed; mitglieder(box, root) });
    box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { edit = null; mitglieder(box, root) });
    box.querySelectorAll('[data-f]').forEach(f => f.onsubmit = async e => {
      e.preventDefault(); const id = f.dataset.f, fd = new FormData(f), m = members.find(x => x.user_id === id);
      try {
        const { error } = await S.sb.from('am_members').upsert({ user_id: id, plan: fd.get('plan'), paid_until: fd.get('paid') || null, note: fd.get('note') || '', blocked: !!fd.get('blocked'), updated_at: new Date().toISOString() });
        if (error) throw error;
        const wantAdmin = !!fd.get('admin');
        if (id !== S.user.id && wantAdmin !== m.is_admin) { const r = wantAdmin ? await S.sb.from('am_admins').insert({ user_id: id }) : await S.sb.from('am_admins').delete().eq('user_id', id); if (r.error) throw r.error }
        msg = 'Gespeichert: ' + m.name; edit = null; await load(); renderAdmin(root);
      } catch (x) { alertIn(f, x.message) }
    });
  }
  const alertIn = (el, t) => { const d = document.createElement('div'); d.className = 'msg e'; d.style.gridColumn = '1/-1'; d.textContent = t; el.appendChild(d) };

  async function saveSetting(id, value) {
    const { error } = await S.sb.from('am_settings').upsert({ id, value, updated_at: new Date().toISOString() });
    if (error) throw error;
  }

  function einstellungen(box, root) {
    const st = S.site, games = Object.keys(DT.G).filter(k => k !== 'test' && !DT.G[k].hidden);
    box.innerHTML = `<div class="grid g2"><form class="card" id="fs"><h3>Seite</h3>
        <label for="sn">Hinweis-Banner für alle (leer = aus)</label><textarea id="sn" maxlength="300" placeholder="z. B. Am Samstag Wartung von 10–11 Uhr">${esc(st.notice)}</textarea>
        <label class="check"><input type="checkbox" id="sr"${st.registration ? ' checked' : ''}>Neue Registrierungen erlauben</label>
        <label class="check"><input type="checkbox" id="sa"${st.aiCoach ? ' checked' : ''}>KI-Coach (Gemini) eingeschaltet</label>
        <label for="sc">Wochen-Challenge</label><select id="sc" style="width:100%;padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);font:16px Inter">
          <option value="">Automatisch (jede Woche eine andere)</option>${games.flatMap(g => DT.G[g].presets.map(p => `<option value="${g}|${esc(p.l)}"${st.challenge === g + '|' + p.l ? ' selected' : ''}>${esc(DT.G[g].name)} · ${esc(p.l)}</option>`)).join('')}</select>
        <div class="row" style="margin-top:16px"><button class="btn" type="submit">Speichern</button></div></form>
      <div class="card"><h3>Hinweise</h3><ul style="padding-left:20px;margin:10px 0;color:var(--mut);font-size:15px">
        <li style="margin:6px 0">Der Banner erscheint oben auf jeder Seite, auch vor dem Anmelden.</li>
        <li style="margin:6px 0">Ist die Registrierung aus, können sich nur bestehende Mitglieder anmelden. Lokale Profile bleiben möglich.</li>
        <li style="margin:6px 0">Ohne KI-Coach läuft der eingebaute Coach mit Tagesplan, Wochenbericht und Live-Tipps weiter.</li>
        <li style="margin:6px 0">Eine feste Wochen-Challenge gilt, bis du wieder „Automatisch“ wählst.</li></ul></div></div>`;
    box.querySelector('#fs').onsubmit = async e => {
      e.preventDefault();
      const v = { notice: box.querySelector('#sn').value.trim(), registration: box.querySelector('#sr').checked, aiCoach: box.querySelector('#sa').checked, challenge: box.querySelector('#sc').value };
      try { await saveSetting('site', v); S.site = v; msg = 'Einstellungen gespeichert.'; DT.App && DT.App.notice(); renderAdmin(root) } catch (x) { alertIn(e.target, x.message) }
    };
  }

  function bezahlung(box, root) {
    const pr = S.pricing, prem = members.filter(m => m.plan !== 'free');
    box.innerHTML = `<div class="grid g2"><form class="card" id="fp"><h3>Gebühr</h3>
        <label class="check"><input type="checkbox" id="pa"${pr.active ? ' checked' : ''}>Gebühr aktiv – Premium-Funktionen nur für zahlende Mitglieder</label>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><label for="pm">Preis pro Monat (€)</label><input id="pm" type="number" step="0.01" min="0" value="${pr.month}"></div><div><label for="py">Preis pro Jahr (€)</label><input id="py" type="number" step="0.01" min="0" value="${pr.year}"></div></div>
        <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><label for="pcm">Verein pro Monat (€)</label><input id="pcm" type="number" step="0.01" min="0" value="${pr.clubMonth ?? 19.99}"></div><div><label for="pcy">Verein pro Jahr (€)</label><input id="pcy" type="number" step="0.01" min="0" value="${pr.clubYear ?? 199}"></div></div>
        <label for="pt">Kostenlose Testphase für neue Mitglieder (Tage)</label><input id="pt" type="number" min="0" max="90" value="${pr.trialDays}">
        <label for="pp">PayPal.me-Name oder Link</label><input id="pp" placeholder="z. B. ChristophWachauf oder https://paypal.me/…" value="${esc(pr.paypal)}">
        <label>Premium-Funktionen (bei aktiver Gebühr gesperrt für Basis-Mitglieder)</label>
        ${Object.entries(FEAT).map(([k, l]) => `<label class="check" style="margin-top:6px"><input type="checkbox" data-pf="${k}"${(pr.premium || []).includes(k) ? ' checked' : ''}>${l}</label>`).join('')}
        <label for="pn">Hinweistext auf der Mitgliedschafts-Seite</label><textarea id="pn" maxlength="400">${esc(pr.note)}</textarea>
        <div class="row" style="margin-top:16px"><button class="btn" type="submit">Speichern</button></div></form>
      <div class="grid"><div class="card"><h3>So läuft die Bezahlung</h3><ol style="padding-left:20px;margin:10px 0;font-size:15px;color:var(--mut)">
          <li style="margin:6px 0">Spieler oder Verein wählt auf „Mitgliedschaft“ Monat oder Jahr und zahlt per PayPal – Spieler mit E-Mail, Vereine mit Vereinsname als Verwendungszweck.</li>
          <li style="margin:6px 0">Du siehst die Zahlung in PayPal und setzt unter „Mitglieder“ bzw. „Vereine“ den Plan auf Premium mit „bezahlt bis“. Ein Vereins-Premium gilt für alle Mitglieder.</li>
          <li style="margin:6px 0">Ist das Datum abgelaufen, gilt automatisch wieder Basis.</li></ol>
          <p class="note">Später lässt sich das auf automatische Zahlungen (z. B. Stripe) umstellen.</p></div>
        <div class="card"><h3>Premium-Mitglieder (${prem.length})</h3>${prem.length ? `<table><tbody>${prem.map(m => `<tr><td>${esc(m.name)}</td><td>${esc(PLAN[m.plan])}</td><td>${m.paid_until ? 'bis ' + dDE(m.paid_until) : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="note" style="margin-top:8px">Noch niemand.</p>'}</div></div></div>`;
    box.querySelector('#fp').onsubmit = async e => {
      e.preventDefault(); const g = id => box.querySelector(id);
      const v = { active: g('#pa').checked, month: +g('#pm').value || 0, year: +g('#py').value || 0, clubMonth: +g('#pcm').value || 0, clubYear: +g('#pcy').value || 0, currency: 'EUR', paypal: g('#pp').value.trim(), trialDays: Math.max(0, Math.min(90, +g('#pt').value || 0)), premium: [...box.querySelectorAll('[data-pf]')].filter(x => x.checked).map(x => x.dataset.pf), note: g('#pn').value.trim() };
      try { await saveSetting('pricing', v); S.pricing = v; msg = 'Bezahl-Einstellungen gespeichert.'; renderAdmin(root) } catch (x) { alertIn(e.target, x.message) }
    };
  }

  /* Seite „Mitgliedschaft“ für alle */
  function renderMember(el) {
    const pr = S.pricing, st = S.status(), cloud = S.user && S.user.cloud;
    const yearSave = pr.month && pr.year ? Math.round((1 - pr.year / (pr.month * 12)) * 100) : 0;
    el.innerHTML = `<div class="hello"><div><span class="tag b">Mitgliedschaft</span><h2>Dein Zugang</h2></div></div>
      <div class="grid g2"><div class="card"><p class="eyebrow">Aktueller Status</p><p class="off" style="margin-top:6px">${esc(st.label)}</p>
        ${pr.note ? `<p style="margin-top:12px">${esc(pr.note)}</p>` : ''}
        <h3 style="margin-top:18px;font-size:16px">Premium enthält</h3><ul style="padding-left:20px;margin:8px 0">${(pr.premium || []).map(k => `<li style="margin:4px 0">${esc(FEAT[k] || k)}</li>`).join('') || '<li>alle Funktionen</li>'}</ul>
        <p class="note">Alle Übungen, Tagesplan, Coach-Tipps, Aufgaben und Statistik bleiben immer kostenlos.</p>${S.club ? `<p class="note" style="margin-top:8px">Hat dein Verein Premium, hast du es automatisch auch.</p>` : ''}</div>
      ${!pr.active ? `<div class="card tipcard"><h3>Aktuell komplett kostenlos</h3><p style="margin-top:8px">Alle Funktionen sind frei. Wenn später eine Gebühr kommt, erfährst du es hier rechtzeitig. Bezahlen kann dann der Verein für alle oder jeder Spieler selbst.</p></div>`
        : st.premium ? `<div class="card tipcard"><h3>Danke für deine Unterstützung!</h3><p style="margin-top:8px">Du hast vollen Zugriff auf alle Funktionen.</p></div>`
        : `<div class="grid"><div class="card"><h3>Monatlich</h3><p class="off" style="margin:8px 0">${money(pr.month)}</p>${pr.paypal && cloud ? `<a class="btn" href="${esc(paypalUrl(pr.paypal, pr.month))}" target="_blank" rel="noopener">Mit PayPal zahlen</a>` : ''}</div>
          <div class="card"><h3>Jährlich ${yearSave > 0 ? `<span class="tag g">${yearSave} % sparen</span>` : ''}</h3><p class="off" style="margin:8px 0">${money(pr.year)}</p>${pr.paypal && cloud ? `<a class="btn" href="${esc(paypalUrl(pr.paypal, pr.year))}" target="_blank" rel="noopener">Mit PayPal zahlen</a>` : ''}</div>
          ${S.club && S.isTrainer() ? `<div class="card"><h3>Für den ganzen Verein</h3><p class="note" style="margin-top:4px">Premium für alle Mitglieder von ${esc(S.club.name)}.</p><div class="row" style="margin-top:10px"><span class="off" style="font-size:20px">${money(pr.clubMonth ?? 19.99)} / Monat</span><span class="mut">oder</span><span class="off" style="font-size:20px">${money(pr.clubYear ?? 199)} / Jahr</span></div>${pr.paypal ? `<div class="row" style="margin-top:12px"><a class="btn sm" href="${esc(paypalUrl(pr.paypal, pr.clubMonth ?? 19.99))}" target="_blank" rel="noopener">Monat zahlen</a><a class="btn2 sm" href="${esc(paypalUrl(pr.paypal, pr.clubYear ?? 199))}" target="_blank" rel="noopener">Jahr zahlen</a></div>` : ''}<p class="note" style="margin-top:8px">Verwendungszweck: ${esc(S.club.name)}</p></div>` : ''}
          <p class="note">${cloud ? `Gib bei PayPal deine E-Mail <b>${esc(S.user.email)}</b> als Verwendungszweck an. Nach Eingang wird dein Konto freigeschaltet.` : 'Für Premium brauchst du ein Online-Konto (Registrieren mit E-Mail).'}</p></div>`}</div>`;
  }

  DT.Admin = { renderAdmin, renderMember };
})();
