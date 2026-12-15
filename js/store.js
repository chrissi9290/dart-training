/* ArrowMind – Konten und Speicher (lokal oder Supabase) */
(() => {
  const C = window.DT_CONFIG || {};
  const ls = k => { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } };
  const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
  const ldel = k => { try { localStorage.removeItem(k) } catch (e) {} };
  const norm = p => {
    p = p && typeof p === 'object' ? p : {};
    return Object.assign({ name: '', lv: null, hist: [], darts: [], streak: {}, planDone: {}, reports: [], weekFocus: null, wkAt: 0, plan: null, created: Date.now() }, p);
  };

  const S = {
    P: null, user: null, sb: null, timer: null,
    cloud: () => !!(C.supabaseUrl && C.supabaseKey),
    async lib() {
      if (window.supabase) return;
      await new Promise((ok, err) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/dist/umd/supabase.min.js'; s.onload = ok; s.onerror = err; document.head.appendChild(s) });
    },
    async init() {
      if (S.cloud()) {
        try {
          await S.lib(); S.sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey);
          const { data } = await S.sb.auth.getSession();
          if (data && data.session) { const u = data.session.user; S.user = { id: u.id, email: u.email, name: (u.user_metadata && u.user_metadata.name) || '', cloud: 1 }; await S.pull(); return true }
        } catch (e) { console.warn('Supabase', e) }
      }
      const id = ls('dt2-cur'), u = S.locals().find(x => x.id === id);
      if (u) { S.user = u; S.P = norm(ls('dt2-u-' + u.id)); if (!S.P.name) S.P.name = u.name; return true }
      return false;
    },
    locals: () => ls('dt2-users') || [],
    localLogin(name) {
      name = name.trim(); if (!name) throw new Error('Bitte einen Namen eingeben.');
      const list = S.locals(); let u = list.find(x => x.name.toLowerCase() === name.toLowerCase());
      if (!u) {
        u = { id: 'l' + Date.now().toString(36), name }; list.push(u); lset('dt2-users', list);
        const p = norm({ name }); const old = ls('dt-v1');
        if (old && list.length === 1) { p.lv = old.lv || null; p.hist = (old.hist || []).map(h => ({ g: h.g, d: h.d, v: h.v, txt: h.txt })) }
        lset('dt2-u-' + u.id, p);
      }
      lset('dt2-cur', u.id); S.user = u; S.P = norm(ls('dt2-u-' + u.id)); if (!S.P.name) S.P.name = name;
    },
    async register(email, pw, name) {
      const { data, error } = await S.sb.auth.signUp({ email, password: pw, options: { data: { name }, emailRedirectTo: location.origin + location.pathname } });
      if (error) throw error;
      if (!data.session) return 'bestaetigen';
      await S.login(email, pw); return 'ok';
    },
    async login(email, pw) {
      const { data, error } = await S.sb.auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      const u = data.user; S.user = { id: u.id, email: u.email, name: (u.user_metadata && u.user_metadata.name) || '', cloud: 1 };
      await S.pull();
    },
    /* Seiten-Einstellungen, Admin-Status und Mitgliedschaft */
    site: { notice: '', registration: true, aiCoach: true, challenge: '' },
    pricing: { active: false, month: 4.99, year: 39.99, currency: 'EUR', paypal: '', trialDays: 14, premium: ['ai', 'leaderboard', 'dartpulse'], note: '' },
    isAdmin: false, member: null, created: null, club: null, clubRole: null,
    async meta() {
      if (!S.sb) return;
      try { const { data } = await S.sb.from('am_settings').select('id,value'); (data || []).forEach(r => { if (r.id === 'site') S.site = Object.assign({}, S.site, r.value); if (r.id === 'pricing') S.pricing = Object.assign({}, S.pricing, r.value) }) } catch (e) {}
      if (!S.user || !S.user.cloud) { S.isAdmin = false; S.member = null; return }
      try { const { data } = await S.sb.rpc('am_is_admin'); S.isAdmin = !!data } catch (e) { S.isAdmin = false }
      try { const { data } = await S.sb.from('am_members').select('*').eq('user_id', S.user.id).maybeSingle(); S.member = data } catch (e) {}
      try { const { data } = await S.sb.auth.getUser(); S.created = data && data.user ? data.user.created_at : null } catch (e) {}
      await S.loadClub();
    },
    async loadClub() {
      S.club = null; S.clubRole = null;
      if (!S.sb || !S.user || !S.user.cloud) return;
      try {
        const { data: m } = await S.sb.from('am_club_members').select('club_id,role,name').eq('user_id', S.user.id).maybeSingle();
        if (m) { const { data: c } = await S.sb.from('am_clubs').select('*').eq('id', m.club_id).maybeSingle(); S.club = c; S.clubRole = m.role }
      } catch (e) { console.warn('Verein', e) }
    },
    isTrainer: () => S.clubRole === 'trainer' || S.clubRole === 'owner',
    /* Zugriff auf Bezahl-Funktionen */
    status() {
      const pr = S.pricing, m = S.member, today = new Date().toISOString().slice(0, 10);
      if (m && m.plan === 'lifetime') return { premium: true, label: 'Premium (dauerhaft)' };
      const c = S.club;
      if (c && (c.plan === 'lifetime' || c.plan === 'premium' && (!c.paid_until || c.paid_until >= today))) return { premium: true, club: true, label: 'Premium über ' + c.name + (c.plan === 'premium' && c.paid_until ? ' bis ' + new Date(c.paid_until).toLocaleDateString('de-DE') : '') };
      if (m && m.plan === 'premium' && (!m.paid_until || m.paid_until >= today)) return { premium: true, label: 'Premium' + (m.paid_until ? ' bis ' + new Date(m.paid_until).toLocaleDateString('de-DE') : '') };
      if (!pr.active) return { premium: false, free: true, label: 'Kostenlos – alle Funktionen frei' };
      const trialEnd = S.created ? new Date(new Date(S.created).getTime() + (pr.trialDays || 0) * 864e5) : null;
      if (trialEnd && trialEnd > new Date()) return { premium: false, trial: true, label: 'Testphase bis ' + trialEnd.toLocaleDateString('de-DE'), until: trialEnd };
      return { premium: false, label: m && m.plan === 'premium' ? 'Premium abgelaufen' : 'Kostenlos (Basis)' };
    },
    can(feature) {
      if (S.isAdmin) return true;
      const st = S.status();
      if (st.premium || st.free || st.trial) return true;
      return !(S.pricing.premium || []).includes(feature);
    },
    async pull() {
      let data = null, error = null;
      try { ({ data, error } = await S.sb.from('dt_state').select('data').eq('user_id', S.user.id).maybeSingle()) } catch (e) { error = e }
      const cache = ls('dt2-cache-' + S.user.id);
      if (error) { console.warn(error); S.P = norm(cache); S.dirty = !!cache }
      else S.P = norm(data && data.data ? data.data : cache);
      if (!S.P.name) S.P.name = S.user.name || (S.user.email || '').split('@')[0];
    },
    save() {
      if (!S.user || !S.P) return;
      if (!S.user.cloud) { lset('dt2-u-' + S.user.id, S.P); return }
      lset('dt2-cache-' + S.user.id, S.P);
      clearTimeout(S.timer);
      S.timer = setTimeout(async () => {
        try { const { error } = await S.sb.from('dt_state').upsert({ user_id: S.user.id, data: S.P, updated_at: new Date().toISOString() }); if (error) throw error; S.dirty = false }
        catch (e) { console.warn('Speichern', e); S.dirty = true; S.offlineUI() }
      }, 1200);
    },
    async logout() {
      if (S.user && S.user.cloud && S.sb) await S.sb.auth.signOut();
      S.isAdmin = false; S.member = null; S.club = null; S.clubRole = null;
      ldel('dt2-cur'); S.user = null; S.P = null;
    },
    /* Offline-Warteschlange: Ergebnisse gehen nicht verloren, wenn im Vereinsheim das Netz weg ist */
    outbox: ls('am-outbox') || [],
    isNet: e => !navigator.onLine || /fetch|network|load failed|timeout|offline/i.test(String((e && (e.message || e.details)) || e)),
    async runOp(op) {
      if (!navigator.onLine) throw new Error('offline');
      const r = op.t === 'insert' ? await S.sb.from(op.table).insert(op.row) : await S.sb.rpc(op.fn, op.args);
      if (r.error) throw r.error; return r;
    },
    async queue(op) {
      if (!S.sb) return;
      try { return await S.runOp(op) }
      catch (e) { if (!S.isNet(e)) throw e; S.outbox.push(Object.assign({ at: Date.now() }, op)); lset('am-outbox', S.outbox); S.offlineUI(); return { queued: true } }
    },
    async flush() {
      if (S.flushing || !navigator.onLine || !S.sb || !S.user || !S.user.cloud) return; S.flushing = true;
      try {
        while (S.outbox.length) {
          const op = S.outbox[0];
          try { await S.runOp(op) } catch (e) { if (S.isNet(e)) break; console.warn('Verworfen', op, e) }
          S.outbox.shift(); lset('am-outbox', S.outbox);
        }
        if (S.dirty && S.P) S.save();
      } finally { S.flushing = false; S.offlineUI() }
    },
    offlineUI() {
      let el = document.getElementById('offPill');
      const n = S.outbox.length + (S.dirty ? 1 : 0), off = !navigator.onLine;
      if (!off && !n) { if (el) el.remove(); return }
      if (!el) { el = document.createElement('button'); el.id = 'offPill'; el.className = 'pill'; el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:78px;z-index:60;border-color:var(--red)'; el.onclick = () => S.flush(); document.body.appendChild(el) }
      el.innerHTML = `<span class="dot" style="background:${off ? 'var(--red)' : '#f5b544'}"></span>${off ? 'Offline' : 'Wird übertragen'}${n ? ' · ' + n + ' wartend' : ''}`;
    },
    resetData() { const n = S.P.name; S.P = norm({ name: n }); S.save() },
    importData(json) { const p = JSON.parse(json); S.P = norm(p); S.save() }
  };
  DT.Store = S;
})();
