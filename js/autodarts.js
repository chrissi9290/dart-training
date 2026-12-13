/* ArrowMind – Autodarts direkt über den Board-Manager (IP:3180) */
(() => {
  const AD = { ws: null, timer: null, host: '', state: 'aus', info: '', prev: [], fails: 0, onThrow: null, onStatus: null, log: [] };

  const hostOf = ip => { ip = (ip || '').trim().replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '').replace(/\/.*$/, ''); return ip ? (ip.includes(':') ? ip : ip + ':3180') : '' };
  const set = (state, info) => { AD.state = state; AD.info = info || ''; AD.onStatus && AD.onStatus(state, AD.info) };

  const toDart = s => {
    s = s || {}; let n = +s.number || 0, m = +s.multiplier || 0;
    const name = String(s.name || ''), bed = String(s.bed || '');
    if (/^m/i.test(name) || m === 0 || n === 0) return { n: 0, m: 0 };
    if (n === 25 || /bull/i.test(name)) { n = 25; m = m >= 2 || /^bull$/i.test(name) || /^d?bull/i.test(bed) && /inner/i.test(bed) ? 2 : 1 }
    const d = { n, m };
    if (m === 1 && n <= 20) d.b = /outer/i.test(bed) ? 'o' : /inner/i.test(bed) ? 'i' : undefined;
    return d;
  };

  /* Wurfliste in einer beliebig verschachtelten Nachricht finden */
  const findThrows = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 6) return null;
    if (Array.isArray(o.throws) && (o.throws.length === 0 || (o.throws[0] && o.throws[0].segment))) return o.throws;
    for (const k in o) { const r = findThrows(o[k], depth + 1); if (r) return r }
    return null;
  };

  const handle = obj => {
    const t = findThrows(obj, 0); if (!t) return;
    const keys = t.map(x => { const s = x.segment || {}; return (s.name || '') + '|' + (x.coords ? Math.round((x.coords.x || 0) * 1000) + ',' + Math.round((x.coords.y || 0) * 1000) : '') });
    const prev = AD.prev; let start = 0;
    const isPrefix = prev.length <= keys.length && prev.every((k, i) => k === keys[i]);
    if (isPrefix) start = prev.length; else start = 0;
    if (keys.length === 0) { AD.prev = []; return }
    if (!isPrefix && keys.length <= prev.length && keys.every((k, i) => k === prev[i])) { AD.prev = keys; return } // Korrektur/Entfernen
    for (let i = start; i < t.length; i++) { const d = toDart(t[i].segment); const c = t[i].coords; if (c && isFinite(c.x) && isFinite(c.y)) d.raw = [+c.x, +c.y]; AD.log.unshift(DT.nm(d)); AD.log = AD.log.slice(0, 12); AD.onThrow && AD.onThrow(d) }
    AD.prev = keys;
  };

  const poll = () => {
    clearInterval(AD.timer);
    AD.timer = setInterval(async () => {
      try {
        const r = await fetch('http://' + AD.host + '/api/state', { cache: 'no-store', targetAddressSpace: 'private' });
        const j = await r.json(); AD.fails = 0; if (AD.state !== 'an') set('an', 'Verbunden über Abfrage (' + AD.host + ')'); handle(j);
      } catch (e) {
        AD.fails++;
        if (AD.fails === 4) set('fehler', hint());
      }
    }, 600);
  };
  const hint = () => location.protocol === 'https:'
    ? 'Keine Verbindung. Die Seite läuft über https, der Board-Manager über http. Erlaube im Browser den Zugriff aufs lokale Netzwerk bzw. „Unsicherer Inhalt“ für diese Seite (Details in den Einstellungen) und prüfe die IP.'
    : 'Keine Verbindung. Prüfe die IP und ob der Board-Manager läuft (im Browser http://' + AD.host + ' öffnen).';

  AD.connect = ip => {
    AD.disconnect(true);
    AD.host = hostOf(ip); if (!AD.host) { set('aus', 'Keine IP eingetragen'); return }
    try { localStorage.setItem('dt2-ip', ip) } catch (e) {}
    AD.prev = []; AD.fails = 0; set('warte', 'Verbinde mit ' + AD.host + ' …');
    let opened = false;
    try {
      const ws = AD.ws = new WebSocket('ws://' + AD.host + '/api/events');
      ws.onopen = () => { opened = true; set('an', 'Verbunden mit Board-Manager ' + AD.host) };
      ws.onmessage = e => { try { handle(JSON.parse(e.data)) } catch (_) {} };
      ws.onclose = () => { if (AD.ws !== ws) return; AD.ws = null; poll() };
      ws.onerror = () => {};
      setTimeout(() => { if (!opened && AD.ws === ws) { try { ws.close() } catch (_) {} AD.ws = null; poll() } }, 3000);
    } catch (e) { poll() }
  };
  AD.disconnect = quiet => {
    clearInterval(AD.timer); AD.timer = null;
    if (AD.ws) { const w = AD.ws; AD.ws = null; try { w.close() } catch (_) {} }
    if (!quiet) set('aus', 'Getrennt');
  };
  AD.handle = handle;
  AD.savedIp = () => { try { return localStorage.getItem('dt2-ip') || '' } catch (e) { return '' } };
  DT.AD = AD;
})();
