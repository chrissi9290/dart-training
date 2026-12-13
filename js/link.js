/* ArrowMind – Verbindung zu DartPulse (Liga). Eigener Login mit dem DartPulse-Konto. */
(() => {
  const URL = 'https://tqctedjeeosgosegwwax.supabase.co';
  const KEY = 'sb_publishable_MgzR6QKrHGciXlnRBIjlCA_Bwn28ngB';
  const L = {
    sb: null, user: null, profile: null, ready: false,
    async init() {
      try {
        await DT.Store.lib();
        L.sb = window.supabase.createClient(URL, KEY, { auth: { storageKey: 'am-dartpulse', persistSession: true, autoRefreshToken: true } });
        const { data } = await L.sb.auth.getSession();
        if (data && data.session) { L.user = data.session.user; await L.loadProfile() }
      } catch (e) { console.warn('DartPulse', e) }
      L.ready = true;
    },
    async login(email, pw) {
      if (!L.sb) await L.init();
      const { data, error } = await L.sb.auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      L.user = data.user; await L.loadProfile();
    },
    async loadProfile() {
      const { data } = await L.sb.from('profiles').select('id,name,placement_avg,placement_at').eq('id', L.user.id).maybeSingle();
      L.profile = data;
    },
    async logout() { try { await L.sb.auth.signOut() } catch (e) {} L.user = null; L.profile = null },
    sendOn() { try { return localStorage.getItem('am-dp-send') !== '0' } catch (e) { return true } },
    setSend(on) { try { localStorage.setItem('am-dp-send', on ? '1' : '0') } catch (e) {} },
    /* normales Trainingsergebnis an DartPulse melden */
    async sendResult(g, r) {
      if (!L.user || !L.sendOn()) return false;
      const { error } = await L.sb.from('training_results').insert({ player_id: L.user.id, mode: 'ArrowMind · ' + DT.G[g].name, opts: { source: 'arrowmind' }, score: r.v, summary: r.txt });
      if (error) throw error; return true;
    },
    /* Einstufungsspiel: Average in DartPulse eintragen – wie das Einstufungsspiel in DartPulse selbst */
    async placement(cur, r) {
      if (!L.user) return false;
      const avg = +(+r.v).toFixed(2);
      const { error } = await L.sb.from('profiles').update({ placement_avg: avg, placement_at: new Date().toISOString() }).eq('id', L.user.id);
      if (error) throw error;
      const darts = cur.th.map(d => d.n === 0 ? { s: 0, m: 1 } : { s: d.n, m: d.m }).slice(-300);
      await L.sb.from('training_results').insert({ player_id: L.user.id, mode: 'placement', opts: { level: 0, start: 501, legs: 3, darts }, score: avg,
        summary: (r.won ? 'Sieg ' : 'Niederlage ') + cur.s.legs[0] + ':' + cur.s.legs[1] + ' gegen Einstufungs-Bot (Ø 65) · Ø ' + avg.toFixed(1) + ' · über ArrowMind' });
      await L.loadProfile(); return true;
    }
  };
  DT.Link = L;
})();
