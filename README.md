# Campus Commuters 🚆

**«Aus Pendelzeit wird gemeinsame Zeit.»**
Gruppe 8 · Community Management HS26 · Universität St. Gallen

Sieh, wer aus der HSG in deinem Zug sitzt – und ob die Person **reden**, **lernen** oder einfach **mitfahren** will.

## Was die App kann

| Bereich | Funktion |
|---|---|
| **Beitreten** | QR scannen → Vorname, Studiengang, Absicht → Standort (oder Bahnhof von Hand) → Live-Abfahrten → Wagen → einsteigen. Keine Registrierung, kein Passwort (HSG-Verifizierung `@student.unisg.ch` für die Demo übersprungen). |
| **Live-Fahrplan** | Echte SBB-Daten über [transport.opendata.ch](https://transport.opendata.ch): Abfahrten, Gleis, Verspätung, alle Halte. |
| **Führung** | Die vier Hosts zeigen in fünf Schritten, wo man klickt. Start über die Startseite, das Profil oder direkt per Link **`?tour=1`**. Läuft als feste Beispielfahrt im Arbeitsspeicher, ohne Firebase und ohne Fahrplanabfrage; nichts wird gespeichert. |
| **Signale** | «Platz frei» und «Komme dazu» im eigenen Zug. «Nur mitfahren» blendet Signale, Zug-Chat und den eigenen Namen im Cockpit-Feed aus. |
| **Live-Karte** | Alle Züge im Einzugsgebiet fahren animiert über die Karte (Position aus Fahrplan + Echtzeit-Verspätung berechnet). Fremde Züge zeigen aus Datenschutzgründen nur anonyme Zähler-Kreise mit Absichts-Ring (grün lernen · orange reden · grau mitfahren); Namen erscheinen erst im eigenen Zug. |
| **Heute** | Mein Zug mit Live-Fortschritt, nächster Halt, wer an Bord ist (inkl. «steigt in Winterthur ein»), «Zum Reden/Lernen dazusetzen», Zug-Chat. |
| **Strecke** | Kritische-Masse-Meter (Zielgrösse: 80 Mitglieder), Warteliste für Phase-2-Strecken (ab 25 Interessierten), Lernzug-Ritual (Di 07:07, Wagen 7; Vorschau auf den Ausbau ab Sept. 2027), Stammtisch-RSVP, Netiquette, Streckenchat mit Melden (an Hosts & Kernteam) und Blockieren. |
| **Profil** | Pendelprofil, Membership Life Cycle (`Beobachter:in → Mitpendelnde → Stammgast → Streckenhost`), Badges & Streaks (jederzeit abschaltbar), Daten löschen. |
| **Theorie-Ebene** | Bei jeder Funktion ein 🎓-Chip: «Warum so?» mit dem Kurskonzept dahinter. Standardmässig sauber ausgeblendet; aktivierbar im Profil oder direkt per URL-Parameter **`?theorie=1`** (z. B. `index.html?theorie=1` oder `#/heute?theorie=1`, deaktivieren mit `?theorie=0`). Vollständige Übersicht mit **32 Kurskonzepten** (aufklappbar nach Kapiteln) unter `#/theorie`, deckungsgleich zur 6-teiligen Struktur der schriftlichen Gruppenarbeit. |
| **Host-Cockpit** | `#/cockpit` (Alias `#/beamer`) – Vollbild-Live-Karte mit internem Dashboard für Hosts & Kernteam: Erfolgskreislauf-KPIs (Mitglieder, «Mitgefahren»/Woche, Wiederkehrquote, Streckenhosts), Kritische Masse, 24-h-Begrüssung (Empowerment-Moderation), echte Meldungen inkl. 4-Stufen-Prüfung & Ausblenden, Host-Ernennung durch das Kernteam (ohne öffentliches Ranking) und chronologischer Live-Feed mit Datum. |
| **Szenario «Lea»** | Taste **S** im Host-Cockpit (oder Button im Profil): Zeitreise zu Dienstag 06:58, Zeitraffer ×20 – der Lernzug mit 11 Mitgliedern (inkl. Personas Mara K., Lea S. und Noah M.) fährt live von Zürich nach St. Gallen. |

Simulierte **Demo-Pendler** (klar als «Demo» markiert) fahren nur auf der Pilotstrecke Zürich–St. Gallen (37 Mitglieder, davon rund 20 bis 30 gleichzeitig unterwegs). Ein-/ausschaltbar (Taste **D** im Cockpit oder Schalter im Profil).

## Online stellen (GitHub Pages, gratis)

1. Neues **öffentliches** Repository auf GitHub erstellen, z. B. `campus-v4`.
2. Den **Inhalt dieses Ordners** hineinpushen (die `index.html` muss im Hauptverzeichnis liegen).
3. Auf GitHub: **Settings → Pages → Build and deployment → Source: «Deploy from a branch» → Branch: `main` / `/ (root)` → Save**.
4. Nach 1–2 Minuten erreichbar unter `https://DEINNAME.github.io/campus-v4/`.
5. **Firebase einrichten** (für Live-Sync zwischen allen Geräten): siehe [`FIREBASE_SETUP.md`](FIREBASE_SETUP.md).

Lokal testen: `python3 -m http.server 8080` im Ordner, dann `http://localhost:8080` (direkt per Doppelklick auf die HTML-Datei geht nicht, weil die App JavaScript-Module nutzt).

## Kurzer Rundgang für Prüfende

1. **App starten** (`index.html`): In 3 Taps Absicht wählen, Bahnhof/Zug wählen und einsteigen.
2. **Strecke & Profil prüfen:** Kritische Masse (`80 Mitglieder`), Phase-2-Warteliste, Netiquette, abschaltbare Gamification und Kontolöschung testen.
3. **Theorie-Ebene öffnen:** `?theorie=1` anhängen (blendet die 🎓-Chips sofort bei allen Funktionen ein), im Profil umschalten oder direkt `#/theorie` öffnen (32 aufklappbare Konzepte aus VL01–VL04 & Gastvortrag).
4. **Host-Cockpit öffnen:** Im Profil `🧭 Host-Cockpit` (`#/cockpit`) wählen → Kennzahlen, 24-h-Begrüssung, 4-Stufen-Prüfung und per **S** das Szenario «Dienstag 07:07» im Zeitraffer ansehen.

Tasten im Host-Cockpit: **D** Demo · **S** Szenario · **F** Vollbild · **C** Schweiz · **Z** Pilotstrecke · **Esc** zurück.

## Technik

- Reines HTML/CSS/JavaScript (PWA via `manifest.webmanifest`), kein Build-Schritt, keine Abhängigkeit von externen CDNs (Leaflet, Firebase, QR-Code und Inter-Schriften liegen lokal in `vendor/`).
- **Daten:** Firebase Realtime Database (EU-Standort `europe-west1`, anonyme Anmeldung, Sicherheitsregeln in `database.rules.json`) – oder automatisch lokaler Modus ohne Konfiguration.
- **Karte:** reduzierter Schweiz-Umriss mit Seen (BFS/swisstopo, `assets/ch.geo.json`), grosse Städte, BAV-Schienennetz (swisstopo) in HSG-Grün – frei nutzbar, kein API-Key. **Fahrplan:** opendata.ch.
- **Datenschutz:** Kein GPS wird gespeichert (der Standort dient nur der Bahnhofsuche im Browser). Sichtbar ist nur «welcher Zug», und nur während der Fahrt. «Nur mitfahren» = anonym gezählt.

## Ordnerstruktur

```
index.html            App-Einstieg (PWA)
manifest.webmanifest  PWA-Manifest
css/app.css           Design (inkl. Host-Cockpit)
js/app.js             Oberfläche, Ablauf, Host-Cockpit
js/sbb.js             SBB-Live-Daten & Zugpositionen
js/map.js             Animierte Karte mit Datenschutz-Aggregation
js/store.js           Firebase / lokaler Speicher
js/sim.js             Demo-Pendler (deterministisch, gekennzeichnet)
js/tour.js            Führung mit den Hosts (?tour=1)
js/theory.js          32 Kurskonzepte («Warum so?», Kapitel 1–6)
js/config.js          Konfiguration (Firebase & Pilot-Parameter)
database.rules.json   Firebase-Sicherheitsregeln
FIREBASE_SETUP.md     Schritt-für-Schritt-Anleitung
```
