// dart-Training – KI-Coach (Supabase Edge Function)
// Secret setzen:  supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
// Deploy:         supabase functions deploy coach
// Nur angemeldete Nutzer dürfen die Funktion aufrufen (JWT-Prüfung ist Standard).

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM = `Du bist ein erfahrener Steeldart-Trainer und coachst einen Spieler auf einer Trainingsseite.
Du bekommst eine Zusammenfassung seiner Trainingsdaten als JSON: Stufen 1–5 (Scoring, Treffsicherheit, Doppel, Checkout),
Wochenwerte (Zielerreichung pro Bereich, 1.0 = Ziel erreicht), sein Wurfbild (wie oft Fehlwürfe links, rechts, zu hoch, zu tief landen),
Doppelquoten und die letzten Einheiten.
Regeln:
- Antworte auf Deutsch, direkt und konkret, ohne Floskeln. Höchstens 250 Wörter.
- Beziehe dich auf echte Zahlen aus den Daten. Erfinde keine Werte.
- Gib Technik-Tipps passend zum Wurfbild (Stand, Griff, Ellbogen, Loslassen, Follow-Through, Routine).
- Wenn du Übungen vorschlägst, nimm nur welche aus der Liste "uebungen".
- Wenn zu wenig Daten vorhanden sind, sag das und empfiehl den Einstufungstest bzw. mehr Einheiten.`;

const TASK: Record<string, string> = {
  tag: 'Analysiere meinen aktuellen Stand und sag mir, worauf ich mich heute konzentrieren soll – mit 3 konkreten Punkten.',
  woche: 'Erstelle mir einen Wochenplan für 7 Tage (je 30–45 Minuten) mit Übungen aus der Liste und einem Fokus pro Tag. Danach 2 Technik-Tipps.',
  frage: 'Beantworte meine Frage:',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) throw new Error('Der KI-Coach ist noch nicht eingerichtet (API-Schlüssel fehlt).');
    const { kind, question, summary } = await req.json();
    const task = (TASK[kind] || TASK.tag) + (kind === 'frage' ? ' ' + String(question || '').slice(0, 800) : '');
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 1200,
        system: SYSTEM,
        messages: [{ role: 'user', content: task + '\n\nMeine Daten:\n' + JSON.stringify(summary).slice(0, 20000) }],
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || 'Fehler von der KI');
    const text = (j.content || []).map((c: { text?: string }) => c.text || '').join('').trim();
    return new Response(JSON.stringify({ text }), { headers: { ...cors, 'content-type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), { status: 200, headers: { ...cors, 'content-type': 'application/json' } });
  }
});
