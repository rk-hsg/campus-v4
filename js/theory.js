// ---------------------------------------------------------------------------
// Campus Commuters · theory.js
// «Warum so?» – jede Funktion ist mit einem Konzept aus dem Kurs
// Community Management (HS26, Prof. Dr. V. Lenz-Kesekamp) verknüpft und
// deckungsgleich zur 6-teiligen Struktur der schriftlichen Gruppenarbeit (V24).
// ---------------------------------------------------------------------------
export const THEORY = {
  // ---------------- Kapitel 1: Einführung / Motivation ---------------------
  purpose: {
    title: 'Purpose & kollektive Identität', src: 'VL01 · Strategisches Design; Feverbee (2010)', chapter: 1,
    theory: 'Starke Communitys definieren ein klares Ziel (Purpose) und ein verbindendes Element, das ein bestehendes Interesse aufgreift, statt künstlich ein neues zu erzeugen.',
    here: '«Aus Pendelzeit wird gemeinsame Zeit.» Verbindendes Element: gleiche Strecke, gleiches Zeitfenster und die gemeinsame Lücke im Campusleben (85 % verpassten laut Umfrage bereits Campus-Aktivitäten).',
  },
  types: {
    title: 'Community-Typen & sozio-technisches System', src: 'VL01 · Arten & Bestandteile von Communitys', chapter: 1,
    theory: 'Online-Communitys (z. B. Wissens-, Service-, Produkt-, Brand-, Passion- oder Innovation-Communitys) sind sozio-technische Systeme aus Teilnehmenden und einem digitalen Treffpunkt.',
    here: 'Campus Commuters ist eine bedürfnis- und alltagsgeleitete Hochschul-Community. Das digitale Medium liefert Struktur und Brückenelemente (Check-in, Chat, Streckengruppe), die Begegnung findet offline im Zug statt.',
  },

  // ---------------- Kapitel 2: Zielgruppe ----------------------------------
  personas: {
    title: 'Zielgruppe, Bedürfnisse B1–B5 & drei Personas', src: 'VL01 · Zielgruppen & Personas; Janzik (2012)', chapter: 2,
    theory: 'Personas machen abstrakte Zielgruppen greifbar und bilden das gesamte Aktivitätsspektrum (sehr aktiv, ab und zu aktiv, Lurker) auf Basis empirischer Erkenntnisse ab.',
    here: 'Abgeleitet aus Umfrage (n = 52) und 5 Interviews entstehen 5 Bedürfnisse (B1 Kontakt mit Signal, B2 Anschluss, B3 Fahrzeit nutzen, B4 Ruhe/Kontrolle, B5 Vertrauen) und 3 Personas: Mara (Host), Lea (ab und zu aktiv), Noah (Lurker).',
  },
  participation: {
    title: 'Partizipation: 90-9-1 (Nielsen) vs. 70-20-10 (Schneider)', src: 'VL01 · Kritische Masse & Beteiligung', chapter: 2,
    theory: 'In grossen Online-Communitys gilt oft die 90-9-1-Regel nach Nielsen; in kleineren, fokussierten Communitys (< 5\'000 Mitglieder) ist die Beteiligung deutlich höher (70-20-10 nach Schneider).',
    here: 'Wir rechnen mit 70 % Beobachtenden, 20 % Mitpendelnden und 10 % sehr Aktiven, weil bereits ein 1-Tap-Check-in als hilfreicher Beitrag zählt und Mitlesen ohne Druck erlaubt ist.',
  },
  criticalmass: {
    title: 'Kritische Masse & lokale Dichte', src: 'VL01 · Rogers (2003); Clement et al. (2019)', chapter: 2,
    theory: 'Kritische Masse ist der Tipping-Point, ab dem sich die Nutzung selbst trägt. In Netzwerkmärkten zählt für den individuellen Nutzen die Dichte in der eigenen Nachbarschaft.',
    here: 'Für 4 Morgenzüge (8–10 Uhr) × mind. 3 Mitglieder (12/Tag) bei Ø 2,6 Pendeltagen (~23–24 regelmässig Aktive) und 30 % Aktivitätsquote ergibt sich eine Zielgrösse von rund 80 Mitgliedern auf der Pilotstrecke Zürich–St. Gallen.',
  },
  network: {
    title: 'Direkte & indirekte Netzwerkeffekte', src: 'VL01 · Netzwerkeffekte; Stähler (2002)', chapter: 2,
    theory: 'Direkte Netzwerkeffekte erhöhen den Nutzen pro zusätzlichem Mitglied; indirekte Effekte machen ergänzende Angebote (Komplementärgüter) attraktiver.',
    here: 'Direkt: mehr Mitglieder im selben Morgenzug erhöhen die Trefferwahrscheinlichkeit. Indirekt: ab genügender Dichte lohnen sich feste Lernzüge, Stammtische und Kooperationen mit HSG/Partnern.',
  },
  socialgraph: {
    title: 'Drei Profilebenen & Social Graph', src: 'VL01 · Profile & Social Graph', chapter: 2,
    theory: 'Profile gliedern sich in persönliches, öffentliches und System-Profil. Der Social Graph regelt über Freundschafts- (wechselseitig) und Audiencegraph (einseitig), wer wen sieht und ansprechen darf.',
    here: 'Persönlich (HSG-Mail, Strecke), öffentlich (Vorname, Studiengang, Absicht, Wagen – erst nach eigenem Check-in sichtbar), System (Matching & anonymisierte KPIs). Drei Beziehungen: Zug-Verbindung auf Zeit, Freundschaftsgraph (Direktnachricht erst nach bestätigtem «Mitgefahren»), Audiencegraph (Streckengruppe).',
  },
  relation: {
    title: 'Beziehungen: von Exchange zu Communal', src: 'VL01 & VL04_1 · Clark & Mills (1979); Social Exchange', chapter: 2,
    theory: 'Exchange-Beziehungen beruhen auf Reziprozität (Geben und Nehmen), Communal-Beziehungen auf gegenseitiger Fürsorge und moralischer Verantwortung gegenüber der Gemeinschaft.',
    here: 'Der Einstieg erfolgt über eine Win-Win-Konstellation («Platz frei» gegen «Komme dazu», gemeinsames Lernen). Über wöchentliche Stammgruppen und die Host-Rolle wächst daraus echtes Gemeinschaftsgefühl.',
  },
  roles: {
    title: 'Rollen & Membership Life Cycle', src: 'VL02 · Informelle/formale Rollen; Kim (2000)', chapter: 2,
    theory: 'Mitglieder entwickeln sich über den Lebenszyklus hinweg und übernehmen informelle (durch Verhalten) oder formale (durch Auftrag) Rollen.',
    here: 'Vier Rollenstufen: Beobachter:in → Mitpendelnde → Stammgast → Streckenhost (operativ), ergänzt durch das Kernteam (strategisch). Neue Hosts werden erkannt, unterstützt und verlässlich eingebunden.',
  },
  socialproof: {
    title: 'Social Proof & User Journey', src: 'VL04_1 · Asch (1951); Janzik (2012)', chapter: 2,
    theory: 'Menschen orientieren sich bei Unsicherheit am Verhalten anderer; sichtbare Aktivität baut Hemmschwellen ab – besonders am kritischen Übergang vom stillen Mitlesen zum ersten Kontakt.',
    here: 'Anzeigen wie «4 Mitglieder an Bord», anonyme Zähler-Kreise auf der Karte und Wartelisten-Balken zeigen Lurkern wie Noah, dass andere HSG-Studierende die App bereits nutzen.',
  },

  // ---------------- Kapitel 3: Kommunikationsdesign ------------------------
  bki: {
    title: 'Kommunikationsmatrix (BKI-Matrix)', src: 'VL02 · Bedürfnis-Kommunikation-Information-Matrix', chapter: 3,
    theory: 'Aus den erhobenen Bedürfnissen der Zielgruppe werden systematisch passende Kommunikationskanäle, Botschaften und technische Funktionen abgeleitet.',
    here: 'Alle fünf Bedürfnisse (B1 Kontakt mit Signal → Zug-Chat, B2 Anschluss → Streckengruppe/Kalender, B3 Fahrzeit nutzen → Lernzug, B4 Ruhe/Kontrolle → «Nur mitfahren», B5 Vertrauen → HSG-Login/Meldeknopf) sind 1:1 auf Kanäle abgebildet.',
  },
  models: {
    title: 'Signale & Kommunikationsmodelle', src: 'VL02 · Schulz von Thun, Watzlawick, Shannon/Weaver, Freud, Bühler', chapter: 3,
    theory: 'Nach Schulz von Thun hat jede Nachricht vier Seiten (Sache, Selbstkundgabe, Beziehung, Appell); laut Watzlawick kann man nicht nicht kommunizieren. Störungen entstehen durch Unklarheit.',
    here: 'Vier feste Signale («Platz frei», «Komme dazu», «Mitgefahren», «Nur mitfahren») ersetzen den schwierigen ersten Satz, reduzieren Missverständnisse und machen selbst das Bedürfnis nach Ruhe zu einer klaren, freundlichen Botschaft.',
  },
  comm: {
    title: 'Kommunikationsräume: synchron, asynchron & Mischform', src: 'VL02 · Kommunikationsdesign', chapter: 3,
    theory: 'Synchrone (Echtzeit), asynchrone (zeitversetzt) und Mischformen (Messenger) erfüllen unterschiedliche Kommunikationssituationen mit klarem Zweck.',
    here: 'Im Pilot drei Räume: Zug-Chat (synchron, 60 Min. vor Abfahrt bis 30 Min. nach Ankunft), Streckengruppe (asynchron, dauerhaft) und Direktnachricht (Mischform, erst nach gemeinsamer Fahrt); im Ausbau zusätzlich die Lernzug-Gruppe (Mischform, ein Semester).',
  },
  watzlawick: {
    title: 'Lasswell-Check & Online-Offline-Brücke', src: 'VL02 · Lasswell (1948); BVCM (2010)', chapter: 3,
    theory: 'Lasswell prüft jede Botschaft nach «Who says what in which channel to whom with what effect». Community Management wirkt als Bindeglied zwischen digitalem und realem Raum.',
    here: 'Nur zwei von sieben typischen Botschaften stammen von der App (Vorabend-Push und «Mitgefahren?»-Frage). Alles andere sprechen Menschen – mit dem Ziel einer echten Begegnung im Zug.',
  },
  governance: {
    title: 'Governance: fünf Bausteine für Vertrauen', src: 'VL02 · Governance; Kraut & Resnick (2012)', chapter: 3,
    theory: 'Community Governance verbindet Netiquette, Datenschutz, Urheberrecht und Nutzungsbedingungen mit transparenten Befugnissen, Meldewegen und Einspruchsverfahren.',
    here: 'Fundament ist der geschlossene HSG-Login. Kein GPS-Tracking, Namen erst im selben Zug sichtbar, eigene/frei lizenzierte Unterlagen, Meldeknopf direkt an Hosts UND Kernteam (auch bei Vorfällen im Zug) sowie Datenlöschung jederzeit.',
  },
  cues: {
    title: 'Cues-Filtered-Out-Theorie', src: 'VL04_1 · Pötzsch (2009)', chapter: 3,
    theory: 'Computervermittelte Kommunikation filtert soziale Hinweisreize heraus; wahrgenommene Anonymität begünstigt enthemmtes und regelwidriges Verhalten.',
    here: 'Gegenmassnahmen: geprüfte HSG-Adresse (@student.unisg.ch), echter Vorname, Bestätigung der Netiquette vor dem Einstieg und rascher Wechsel in die persönliche Begegnung im Zug.',
  },

  // ---------------- Kapitel 4: Informationsdesign --------------------------
  info: {
    title: 'Informationsmatrix & Informationsflüsse', src: 'VL02 · Informationsdesign; VL03 · Business Rules', chapter: 4,
    theory: 'Informationsdesign klärt, welche Informationen über, von und für Teilnehmende nötig sind, wie Matching-Regeln greifen und wann Daten fliessen.',
    here: 'SBB-Echtzeitdaten (opendata.ch), Check-ins und Absichten werden über klare Matching-Regeln und datenbasierte Business Rules (max. 1 Push am Vorabend bei passenden Mitfahrenden) gesteuert; Kennzahlen werden direkt intern ausgewertet.',
  },
  ai: {
    title: 'KI-Unterstützung: Werkzeug & Brücke (Art. 50 KI-VO)', src: 'Modul 3 · Gastvortrag K. Jansen (2026); VL02 F20', chapter: 4,
    theory: 'Sprachmodelle können Werkzeug, Stellvertreter, Brücke oder Teilnehmer sein. Wo Beziehungen tragen, darf KI nicht ersetzen; Art. 50 EU-KI-VO verpflichtet seit 2. August 2026 zur Kennzeichnung.',
    here: 'Im Pilot arbeiten nur Menschen. Erst ab Ausbau (Stufe 2) markiert ein KI-Werkzeug mögliche Regelverstösse für Hosts (Entscheidung bleibt menschlich) und ein klar gekennzeichneter Brücken-Bot verbindet passende Mitglieder, ohne Fachfragen selbst zu lösen. Demo-Personen sind als «Demo» markiert.',
  },

  // ---------------- Kapitel 5: Visuelles Design ----------------------------
  visual: {
    title: 'Visuelle Identität, gemeinsame Sprache & Look-and-Feel', src: 'VL02 · Präsentationsschicht; McMillan & Chavis (1986)', chapter: 5,
    theory: 'Optik, Farbgebung und eine eigene Community-Sprache spiegeln die kollektive Identität wider und stärken Gruppenzusammenhalt sowie Wiedererkennung.',
    here: 'Waldgrün (HSG-Nähe), Creme/Sand (Ruhe & Wärme), Graublau (Ziel), das Logo zweier zusammenlaufender Strecken und die vier Begriffe («Platz frei», «Komme dazu», «Mitgefahren», «Nur mitfahren») prägen App, Plakate, Instagram und Sticker.',
  },
  storytelling: {
    title: 'Visuelles Storytelling & vier Erzählfelder', src: 'VL02 · Storytelling; Ullmann & Clawien (2020)', chapter: 5,
    theory: 'Bei sinkender Aufmerksamkeitsspanne wecken Geschichten Emotionen (u. a. Oxytocin/Vertrauen) und bleiben besser im Gedächtnis als reine Fakten. Vier Felder: emotional, informativ, visuell, gesellschaftlich.',
    here: 'Statt Stockfotos zeigen illustrierte Zugszenen («Du bist nicht allein im Zug. Du weisst es nur noch nicht.») den Pendelalltag; Instagram-Posts und der 1:48-Min.-Erklärfilm setzen alle vier Storytelling-Felder konsistent um.',
  },
  paradox: {
    title: 'Usability, Navigation & Auswahlparadox', src: 'VL02 · Präsentationsschicht; VL04_1 · Behavioral Economics', chapter: 5,
    theory: 'Flache Navigation fördert die Akzeptanz; zu viele Optionen überfordern Nutzende und führen laut Auswahlparadox zu Abbrüchen.',
    here: 'Vier flache Haupttabs für einhändige Nutzung am Perron, Check-in in höchstens 3 Taps und bewusst genau 3 gleichwertige Absichten statt komplexer Filter.',
  },

  // ---------------- Kapitel 6: Community Management ------------------------
  empowerment: {
    title: 'Empowerment-Moderation & 4-Stufen-Eingriff', src: 'VL02 · Ziegele & Heinbach (2021); KASI-Prinzip', chapter: 6,
    theory: 'Bestärkende Moderation fokussiert auf Informieren (kognitiv), Wertschätzen (affektiv) und Verbinden (sozial-integrativ). Bei Verstössen greift ein klarer, transparenter Entscheidungsweg.',
    here: 'Hosts begrüssen Neue innert 24 h (44 → 56 % Wiederkehr nach Joyce & Kraut, 2006) und verbinden Mitpendelnde. Bei Verstössen greifen 4 Stufen (Erinnern, Ausblenden, 24 h stumm, Ausschluss durch Kernteam) mit Begründung und Einspruchsrecht.',
  },
  coldstart: {
    title: 'Cold Start & schrittweise Expansion', src: 'VL01 & VL03 · Cold Start; Clement et al. (2019)', chapter: 6,
    theory: 'Ohne Mitglieder fehlt der Nutzen, ohne Nutzen bleiben neue Mitglieder aus. Fokus auf eine Nische, Startbasis, kostenloser Einstieg und aktives Vorleben überwinden das Cold-Start-Problem.',
    here: 'Start im Feb. 2027 auf genau einer Strecke (Zürich HB–St. Gallen) mit 4 Gründer-Hosts, vorbefüllter Gruppe und kostenloser Nutzung. Expansion in 4 Stufen (weitere HSG-Strecken per Warteliste, OST/PHSG, weitere Schweizer Hochschulen) erst nach Erfolg.',
  },
  viral: {
    title: 'Virale Effekte & Kettenreaktion', src: 'VL01 · Virale Effekte; VL03 · Word of Mouth', chapter: 6,
    theory: 'Ab der kritischen Masse kann positive Mundpropaganda eine Kettenreaktion auslösen, bei der Mitglieder neue Mitglieder gewinnen und eigenen Input generieren.',
    here: 'Ausgelöst durch sichtbare Begegnungen in den Morgenzügen (83 % zwischen 8 und 10 Uhr), Einladungslinks direkt in die eigene Streckengruppe nach «Mitgefahren?» und User Generated Content in der Gruppe.',
  },
  hooked: {
    title: 'Fogg-Trigger & Hook-Modell', src: 'VL03 · Fogg (2009); Eyal (2014); Captology', chapter: 6,
    theory: 'Ein Trigger wirkt nur bei gleichzeitiger Motivation, Fähigkeit und passendem Timing (Fogg). Das Hook-Modell (Trigger → Aktion → variable Belohnung → Investition) formt langfristige Gewohnheiten.',
    here: 'Vorabend-Push (max. 1 pro Fahrt, nur bei Treffern) → 1-Tap-Check-in → Gesellschaft & Tipps («Tribe» & «Hunt») → «Mitgefahren» verbessert das Matching. Mit der Zeit übernimmt der interne Trigger.',
  },
  nudging: {
    title: 'Persuasive Design statt Addictive Design & Flow-Ethik', src: 'VL03 · Nudging/Ethik; VL04_1 · Roberts & David (2023)', chapter: 6,
    theory: 'Persuasive Technologie überzeugt ohne Zwang und Täuschung (Oinas-Kukkonen & Harjumaa, 2008). Hoher Screen-Flow mit Telepräsenz fördert hingegen FOMO und Sucht.',
    here: 'Wir nutzen Vereinfachung, Erinnerung, Social Proof, Commitment und Reziprozität – verzichten aber bewusst auf Endlos-Feed, Verknappungsdruck, Ranglisten und Streak-Warnungen. Erfolg sind gemeinsame Fahrten, nicht Bildschirmminuten.',
  },
  incentives: {
    title: 'Motivation, Anreizsysteme & Crowding-out', src: 'VL04_1 · Schaffner et al. (2017); Janzik (2012); 10 Regeln', chapter: 6,
    theory: 'In Themen-Communitys können Wettbewerbe und extrinsische Belohnungen die intrinsische Motivation verdrängen (Crowding-out), während Rückmeldung, Anerkennung und Verantwortung binden.',
    here: 'Kern sind Rückmeldung (24 h), Host-Verantwortung und Mitbestimmung; ergänzt durch nicht-materielle Badges, einen sanften Streak (Pausen an Wochenenden/Ferien, abschaltbar – bewusster Umgang mit Endowment & Verlustaversion) und ein Strecken-Ziel.',
  },
  ikea: {
    title: 'IKEA-Effekt & Mitbestimmung', src: 'VL04_1 · Norton (2009); Regel 8 & 10', chapter: 6,
    theory: 'Wer ein Angebot selbst mitgestaltet, schätzt es höher (IKEA-Effekt). Autonomie und Mitentscheidung stärken langfristige Bindung.',
    here: 'Mitglieder stimmen per Warteliste über neue Phase-2-Strecken sowie in Kurzumfragen über Treffpunkte, Stammzeiten und Semesterziele (z. B. 100 gemeinsame Fahrten) ab.',
  },
  marketing: {
    title: 'Online-Marketing, Leistungsversprechen & PESO', src: 'VL03 · Kreutzer (2021); Earned/Paid/Shared/Owned', chapter: 6,
    theory: 'Das Leistungsversprechen wandelt sich von der Produkt- zur sozialen Orientierung («Du gehörst zu uns»). Erfolgsfaktoren sind Relevanz, Erwartungsmanagement, Touchpoints und Ergebnisorientierung.',
    here: 'Wir werben mit dem sozialen Erlebnis («Du pendelst nicht mehr allein.») über Earned (HSG-Kanäle, Vereine), Shared (Einladungslinks), Owned (@campuscommuters.ch, App) und Offline-Touchpoints – im Pilot bewusst ohne Paid-Budget.',
  },
  influencer: {
    title: 'HSG-Multiplikatoren & Influencer Marketing', src: 'VL03 · Two-Step-Flow; Mörk (2023); Deges (2018)', chapter: 6,
    theory: 'Meinungsführer und Nano-Influencer wirken als glaubwürdige Multiplikatoren, wenn Personality-, Brand-, Content- und Zielgruppen-Fit sowie Reputation stimmen.',
    here: 'Einbindung pendelnder Studierender, Studierendenvereine und Streckenhosts in 4 Schritten (Identifizieren, in Richtung, mit, durch Influencer). Bewusster Verzicht auf virtuelle Influencer wegen Authentizität und Vertrauen (B5).',
  },
  soc: {
    title: 'Dauerhafter Erfolg & Sense of Community', src: 'VL04_1 · Communitypsychologie; VL04_2 · Feedbackschleife', chapter: 6,
    theory: 'Sense of Community entsteht durch Ähnlichkeit, Verlässlichkeit und das Gefühl, Teil einer stabilen Struktur zu sein. Offene Feedbackschleifen sichern nachhaltige Akzeptanz.',
    here: 'Vierstufiger Kreislauf: Nachschub (~3\'000 neue HSG-Studierende/Jahr) → erste gemeinsame Fahrt → feste Stammgruppe als Ritual → aktive Mitglieder werden Hosts. Monatliche Kurzumfragen mit sichtbarer Rückmeldung schliessen die Feedbackschleife.',
  },
  bestpractice: {
    title: 'Superfans, Host-Cockpit & Kommerzialisierung', src: 'VL04_1 · Monetarisierung; VL04_2 · Best Practices', chapter: 6,
    theory: 'Superfans erhalten Anerkennung statt Leistungsdruck; Kennzahlen steuern das Management; Monetarisierung muss zur Community-Identität passen.',
    here: 'Das integrierte Host-Cockpit (#/cockpit) misst Kennzahlen direkt ohne Dritt-Tool. Kosten decken ab Stufe 2 Logo-Partner, HSG/SHSG, gekennzeichnete lokale Anzeigen und ab Stufe 4 Bahnhofs-Partner-Rabatte – ohne Abos, ohne Datenverkauf, kostenlos für Studierende.',
  },
};

export const CHAPTERS = {
  1: 'Einführung / Motivation',
  2: 'Zielgruppe',
  3: 'Kommunikationsdesign',
  4: 'Informationsdesign',
  5: 'Visuelles Design',
  6: 'Community Management',
};
