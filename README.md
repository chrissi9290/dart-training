# ArrowMind

KI-Trainingscenter für Steeldart: Startseite, Anmeldung, Dashboard mit Tagesplan, 23 Trainings inklusive Bot-Gegner, JDC-Challenge, Cricket, 170-Leiter, Druck-Doppel, Setup-Training, Zufalls-Ziele und 9-Darter-Jagd, Tages-/Wochen-Aufgaben mit XP und Level, Ranglisten mit Wochen-Challenge, Sprachansage, Einstufungstest, Coach mit Live-Tipps und Wochenbericht, Heatmap des Trefferbilds, Fortschrittskurven – Autodarts optional über den Board-Manager.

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
| `js/tasks.js` | Aufgaben, XP/Level, Sprachansage |
| `js/match.js` | Matches (Einzel, Doppel, gegen Bot) mit Gesamtscore-Eingabe, Doppel-Trainings (Team gegen Bot, Checkout-Staffel, Team-Scoring), Vereinstabelle |
| `js/tour.js` | Vereinsturniere: Jeder gegen Jeden (auch Hin & Rück) oder K.-o., Einzel oder Doppel, Tabelle, Turnierbaum |
| `js/club.js` | Vereine: beitreten per Code, gründen, Mitglieder, Rollen, Trainingspläne, Spielerstatistik für Trainer |
| `js/admin.js` | Adminbereich (Übersicht, Mitglieder, Einstellungen, Bezahlung) und Seite „Mitgliedschaft“ |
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


## Admin & Bezahlung
Admins stehen in der Tabelle `am_admins`. Seiten-Einstellungen und Preise liegen in `am_settings` (`site`, `pricing`), Mitgliedschaften in `am_members` (Plan, bezahlt bis, gesperrt). Die Mitgliederliste kommt über die Funktion `am_member_list()`, die nur für Admins Daten liefert. Bezahlt wird vorerst per PayPal.me, freigeschaltet wird im Adminbereich.

## Vereine
Tabellen `am_clubs`, `am_club_members` (ein Verein pro Spieler, Rollen Spieler/Trainer/Gründer) und `am_club_plans`. Beitritt per Code (`am_join_club`) oder Link `?verein=CODE`. Ranglisten (`am_scores.club_id`) sind nur im eigenen Verein sichtbar. Trainer dürfen die Trainingsdaten ihrer Spieler lesen. Premium kann für einen Spieler oder für den ganzen Verein gelten.

## Matches
Tabelle `am_matches` (Spielform, Einstellungen, Seiten, Ergebnis, Statistik je Spieler). Sichtbar für den eigenen Verein. Ein laufendes Spiel wird lokal gespeichert und übersteht ein Neuladen.

## Turniere & Rangliste
Tabelle `am_tournaments` (Spielplan und Ergebnisse als JSON). Turnierspiele laufen über die Match-Eingabe und landen zusätzlich in `am_matches`. Die Vereinsrangliste (Elo, Start 1000, K=32) wird aus allen Matches zwischen angemeldeten Vereinsmitgliedern berechnet.

## Turniere

- Ablauf: Gruppenphase + K.-o., nur K.-o. oder nur Gruppen (Jeder gegen Jeden)
- Gruppen: nach Größe oder Anzahl, Auslosung oder Topf-System nach Elo, Hin-/Rückspiel, Punkte für Sieg und Niederlage, bis zu 4 Tiebreaks (Leg-Differenz, direkter Vergleich, Legs, Siege, Average), Weiterkommende je Gruppe und Lucky Loser
- K.-o.: Setzung über Kreuz / nach Leistung / ausgelost, Gleiche Gruppe trifft sich nicht in Runde 1, Freilose, Spiel um Platz 3, Legs/Sets je Runde (frühe Runden, Achtel-, Viertel-, Halbfinale, Finale, Platz 3)
- Boards: 1–8 Boards, automatische oder manuelle Belegung, Leitstand mit Live-Stand, Board-Bildschirm (#brett) für jedes Board-Gerät
- Eingabe per Gesamtscore; Autodarts ist optional und trägt die Darts nur zusätzlich ein
- Tabellen: `am_tour_matches`, RPC `am_tour_result` (K.-o.-Fortschritt serverseitig)

## Board, Liga & Offline

- **Querformat:** Auf Tablets im Querformat steht der Spielstand links und die Eingabe rechts; mit „Vollbild“ verschwinden Kopf- und Navigationsleiste
- **Schreiber:** Pro Turnier oder Spieltag wählbar – der Verlierer des letzten Spiels am Board oder wer gerade frei ist (gleichmäßig verteilt). Wird im Leitstand, am Board-Bildschirm und im Match angezeigt
- **Turnierstatistik:** bester Average, höchstes Finish, meiste 180er, kürzestes Leg und eine Tabelle aller Spieler; Urkunden für die Plätze 1–3 zum Drucken oder als PDF
- **Doppel-K.-o.:** Gewinner- und Verliererrunde mit großem Finale, auch nach der Gruppenphase (Spalten `nw_id`/`nl_id` legen fest, wohin Sieger und Verlierer gehen; Freilose laufen automatisch durch)
- **Liga-Spieltag:** zwei Mannschaften, 2–8 Spieler, 1–4 Einzel je Spieler, 0–4 Doppel mit frei wählbaren Paarungen, Mannschaftsstand und Legs, auf mehreren Boards
- **Offline-Modus:** Ein Service Worker hält die Seite verfügbar; Matchergebnisse, Turnierergebnisse und Trainingsscores landen ohne Netz in einer Warteschlange und werden automatisch nachgesendet

## Löschen

- Seiten-Admin: Admin → Vereine → „Löschen“ (RPC `am_delete_club`, löscht Verein samt Mitgliedschaften, Plänen, Ranglisten, Matches und Turnieren)
- Vereinsadmin: kann Spieler und Trainer löschen und den eigenen Verein löschen; Trainer nur Spieler (RPC `am_club_kick`, entfernt auch die Ranglisten-Einträge im Verein)

## App für Android & iOS

ArrowMind ist eine installierbare Web-App (PWA): `manifest.webmanifest`, Icons unter `icons/`, Service Worker `sw.js`.
- Android (Chrome): Banner bzw. Menü → „App installieren“
- iPhone/iPad (Safari): Teilen → „Zum Home-Bildschirm“
Die App startet im Vollbild mit eigenem Symbol und funktioniert offline.

## Verein: Kader, Teams, Positionen

- **Kader** (`am_roster`): alle Spieler des Vereins – mit Konto (automatisch beim Beitritt) oder vom Vereinsadmin/Trainer angelegt (ohne Konto). Spieler ohne Konto spielen Matches, Turniere, Liga-Spieltage und Trainings zu zweit mit und stehen in Elo und Ranglisten. Wer später ein Konto anlegt und beitritt, ordnet sich seinem Eintrag zu (`am_roster_claim`), seine Spiele bleiben erhalten.
- **Positionen**: Vorsitz, Stellv. Vorsitz, Kassenwart, Sportwart, Trainer, Co-Trainer, Kapitän, Spieler. Trainer/Co-Trainer bekommen Trainerrechte; ernennen darf nur der Vereinsadmin (`am_roster_save`).
- **Teams** (`am_teams`): Mannschaften mit eigenen Trainern; Trainingspläne gehen an den ganzen Verein, ein Team oder einen Spieler (`am_club_plans.for_team`). Spiele, Turniere, Elo und Ranglisten gelten für den ganzen Verein.
- **Training zu zweit**: Jede Übung (außer Einstufungstest und Bot) abwechselnd zu zweit – je eine Aufnahme, getrennte Wertung; das Ergebnis des Partners geht mit `roster_id` in die Vereinsrangliste.

## Liga-Spieltag im Ligaformat

4 Stammspieler + bis zu 4 Ersatzspieler je Team. Block 1: 8 Einzel (1–1, 2–2, 3–3, 4–4, 1–2, 2–1, 3–4, 4–3) · 2 Doppel · Block 2: 8 Einzel. Ab dem Doppel kann gewechselt werden (auch zurück); ein Wechsel gilt für das Doppel und alle noch nicht begonnenen Spiele in Block 2. Die Blöcke laufen nacheinander. Doppel-Paarungen lassen sich vor dem Doppel ändern.

## Mannschaftstraining

Verein → Mannschaftstraining (`js/teamtrain.js`): Der KI-Coach vergleicht die Ergebnisse der anwesenden Spieler mit dem ganzen Verein (Trainings-Ranglisten und Match-Average), wählt die zwei schwächsten Bereiche (Doppel, Scoring, Checkout, Präzision) und baut daraus ca. 60/90/120 Minuten: Einwerfen, zwei Schwerpunkte, Druck-Spiel, Abschluss-Match (zwei Teams nach Elo). Spieler werden auf die Boards verteilt und in jedem Abschnitt neu gemischt; die zuletzt gespielten Übungen werden vermieden. Der Plan lässt sich als Team-Trainingsplan senden.
