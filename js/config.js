// ===========================================================================
//  Campus Commuters · KONFIGURATION
//  ---------------------------------------------------------------------------
//  1) Firebase einrichten (siehe FIREBASE_SETUP.md, ca. 5 Minuten)
//  2) Den Block «firebaseConfig» aus der Firebase-Konsole hier einfügen
//     (alles zwischen den geschweiften Klammern ersetzen)
//  Ohne Firebase läuft die App im «Lokalen Demo-Modus» (Daten nur im
//  eigenen Browser) – sie funktioniert also immer, auch offline vom Backend.
// ===========================================================================

export const firebaseConfig = {
  apiKey: "AIzaSyA1zR0NssCj6P8nCofNwORj1M7vH__kg2w",
  authDomain: "campus-v2-28596.firebaseapp.com",
  databaseURL: "https://campus-v2-28596-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "campus-v2-28596",
  storageBucket: "campus-v2-28596.firebasestorage.app",
  messagingSenderId: "415301599548",
  appId: "1:415301599548:web:7c7bfcfed04d6c296c1e39"
};

// Einstellungen für die Community (abgeglichen mit schriftlicher Ausarbeitung V24)
export const SETTINGS = {
  pilotRoute: { id: 'zh-sg', name: 'Zürich – St. Gallen', from: 'Zürich HB', to: 'St. Gallen' },
  criticalMassGoal: 80,        // Zielgrösse Pilotstrecke: rund 80 Mitglieder (V24, Folie 14)
  stammtisch: { id: 'stammtisch-feb', title: 'Stammtisch am Gleis', when: 'Do, 25. Feb · 17:15', where: 'Bahnhof St. Gallen, Gleis 3', note: 'Kaffee vor dem 17:38er. Offen für alle auf der Strecke – auch wer sonst «nur mitfährt».' },
  ritual: { id: 'lernzug-di-0707', title: 'Lernzug · Dienstag 07:07 · Wagen 7', host: 'Mara K.', note: 'Ruhig lernen, 10 Min. Pause in Wil. Einsteigen in Zürich HB oder Winterthur.' },
};
