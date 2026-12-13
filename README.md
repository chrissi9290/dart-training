# dart-Training

Trainingscenter für Steeldart: Startseite, Anmeldung, Dashboard mit Tagesplan, über 15 Trainings, Einstufungstest, Coach mit Live-Tipps und Wochenbericht, Statistik – und Autodarts direkt über den Board-Manager.

Online: https://chrissi9290.github.io/dart-training/

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Seitengerüst (Startseite, Login, Dashboard, Training, Coach, Statistik, Einstellungen) |
| `css/style.css` | Design |
| `js/config.js` | Supabase-Zugang (leer = lokale Profile) |
| `js/games.js` | Alle Trainingsspiele und der Einstufungstest |
| `js/coach.js` | Coach: Wurfbild-Analyse, Live-Tipps, Tagesplan, Wochenbericht, Stufenanpassung, KI-Anbindung |
| `js/autodarts.js` | Verbindung zum Autodarts Board-Manager (`ws://IP:3180/api/events`, Ersatz: `http://IP:3180/api/state`) |
| `js/store.js` | Konten und Speicher (lokal oder Supabase) |
| `js/app.js` | Oberfläche |
| `supabase/schema.sql` | Tabelle für Online-Konten |
| `supabase/functions/coach/` | KI-Coach (Claude) als Edge Function |

## GitHub Pages einschalten
Settings → Pages → „Deploy from a branch“ → `main` / `/ (root)` → Save.

## Autodarts verbinden
Einstellungen → IP des Board-Managers eintragen (z. B. `192.168.178.50`) → Verbinden.
Weil GitHub Pages über https läuft und der Board-Manager über http, muss der Browser den Zugriff erlauben:
Chrome fragt nach „Geräte im lokalen Netzwerk“ → Zulassen. Sonst: Schloss-Symbol → Website-Einstellungen → „Unsicherer Inhalt“ und „Lokales Netzwerk“ → Zulassen, neu laden.

## Online-Konten
Supabase-Projekt `dart-training` (Frankfurt), Tabelle `dt_state` mit Row Level Security, Zugang in `js/config.js`.
Im Supabase-Dashboard unter Authentication → URL Configuration muss die Site URL `https://chrissi9290.github.io/dart-training/` sein, sonst führen Bestätigungs-Mails ins Leere.

## KI-Coach
Die Edge Function `coach` nutzt Google Gemini (kostenlos) über das Secret `GEMINI_API_KEY`. Ist zusätzlich `ANTHROPIC_API_KEY` gesetzt, antwortet Claude. Secrets: Supabase → Edge Functions → Secrets.
Der API-Schlüssel bleibt auf dem Server. Jede Anfrage kostet ein paar Cent API-Guthaben.
