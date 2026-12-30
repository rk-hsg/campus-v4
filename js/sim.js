// ---------------------------------------------------------------------------
// Campus Commuters · sim.js
// Simulierte Demo-Pendler (klar als «Demo» gekennzeichnet). Deterministisch
// pro Zug (Seed = Zug-ID): alle Geräte sehen dieselben Demo-Personen. Sie
// steigen an echten Halten ein/aus – die Zahl an Bord ändert sich live.
// Zweck: Cold-Start-Problem & kritische Masse im Prototyp sichtbar machen.
// ---------------------------------------------------------------------------
import { hash, rng, pick, zurichParts } from './util.js';
import { TOUR_KEY } from './tour.js';
import { touchesStGallen, HSG_STATION, positionOf, stopTimes } from './sbb.js';

const FIRST = ['Lea', 'Mara', 'Jonas', 'Amira', 'Luca', 'Noah', 'Mia', 'Elena', 'Nico', 'Lara', 'Jan', 'Sofia', 'Timo', 'Nina', 'Leon', 'Anna', 'Yannick', 'Selina', 'David', 'Chiara', 'Fabian', 'Laura', 'Marco', 'Julia', 'Sven', 'Alina', 'Robin', 'Tamara', 'Matteo', 'Lena', 'Samuel', 'Jana', 'Gian', 'Aline', 'Joël', 'Valentina', 'Cédric', 'Zoe', 'Florian', 'Hanna', 'Rahel', 'Arian', 'Mehmet', 'Ladina', 'Dario'];
const LAST = 'ABBCDEFGHKKLMMNRSSTWZ';
const PROG = ['Assessment', 'BWL', 'VWL', 'IA', 'Law', 'Law & Economics', 'CS', 'MBF', 'MACFin', 'MBI', 'MGM', 'MiMM', 'SIM', 'MiM'];
const COURSES = ['Corporate Finance', 'Statistik', 'Makro II', 'Privatrecht', 'Marketing', 'Data Science', 'Accounting', 'Community Management', 'Mikro I', 'Programmieren'];

function person(r, id, extra = {}) {
  const intentRoll = r();
  return {
    id, demo: true,
    name: `${pick(r, FIRST)} ${pick(r, LAST.split(''))}.`,
    program: pick(r, PROG), sem: 1 + Math.floor(r() * 6),
    course: pick(r, COURSES),
    // Verteilung angelehnt an eigene Umfrage (n = 52): mehrheitlich Reden, danach Lernen & Mitfahren
    intent: intentRoll < 0.60 ? 'talk' : intentRoll < 0.80 ? 'learn' : 'ride',
    wagon: 1 + Math.floor(r() * 12),
    role: 'member',
    ...extra,
  };
}

function isRitualTrain(t) {
  const z = t.s.findIndex((s) => s.id === '8503000');
  if (z < 0 || !t.s.some((s) => /^Wil/.test(s.n)) || !touchesStGallen(t) || !/^(IC|IR)$/.test(t.cat)) return false;
  const sg = t.s.findIndex((s) => s.id === HSG_STATION.id);
  if (sg < z) return false;
  const p = zurichParts(stopTimes(t.s[z]).dep);
  return p.wd === 2 && p.h === 7 && p.m >= 0 && p.m <= 14;
}

/** Index von Zürich HB (sonst Winterthur) in Zügen, die auf der Pilotstrecke bis/ab St. Gallen fahren */
function pilotIdx(t) {
  if (!t.s.some((s) => s.id === HSG_STATION.id)) return -1;
  const z = t.s.findIndex((s) => s.id === '8503000');
  return z >= 0 ? z : t.s.findIndex((s) => s.id === '8506000');
}
/** Beispielfahrt der Führung: die Personas aus der Gruppenarbeit */
function tourPassengers(t) {
  const x = t.s.length - 1;
  return [
    { name: 'Mara K.', program: 'BWL', sem: 4, course: 'Corporate Finance', intent: 'learn', role: 'host', wagon: 7, free: true, b: 0 },
    { name: 'Jonas S.', program: 'VWL', sem: 3, course: 'Makro II', intent: 'talk', role: 'member', wagon: 5, b: 0 },
    { name: 'Noah M.', program: 'Assessment', sem: 1, intent: 'ride', role: 'member', b: 0 },
  ].map((p, i) => ({ id: `demo-tour-${i}`, demo: true, x, ...p }));
}

const memo = new Map();
/** Alle Demo-Personen, die diesem Zug zugeordnet sind (mit Ein-/Ausstiegsindex). */
export function demoPassengers(t) {
  if (memo.has(t.k)) return memo.get(t.k);
  const r = rng(hash(t.k));
  const n = t.s.length;
  const sgIdx = t.s.findIndex((s) => s.id === HSG_STATION.id);
  const people = t.k === TOUR_KEY ? tourPassengers(t) : [];
  if (people.length) { /* Führung */ } else if (isRitualTrain(t)) {
    const z = t.s.findIndex((s) => s.id === '8503000');
    const w = t.s.findIndex((s) => /^Winterthur$/.test(s.n));
    // Abgeglichen mit den drei Personas aus V24 (Mara K., Lea S., Noah M.)
    const fixed = [
      { name: 'Mara K.', program: 'BWL', sem: 4, course: 'Corporate Finance', intent: 'learn', role: 'host', free: true },
      { name: 'Lea S.', program: 'MBI', sem: 2, course: 'Statistik', intent: 'learn' },
      { name: 'Jonas S.', program: 'VWL', sem: 3, course: 'Makro II', intent: 'talk', b: w },
      { name: 'Noah M.', program: 'Assessment', sem: 1, intent: 'ride', b: w },
    ];
    fixed.forEach((f, i) => people.push({ ...person(r, `demo-${t.k}-f${i}`), ...f, wagon: 7, b: f.b > 0 ? f.b : z, x: sgIdx }));
    for (let i = 0; i < 7; i++) people.push(person(r, `demo-${t.k}-r${i}`, { intent: 'learn', wagon: 7, b: r() < 0.7 ? z : (w > 0 ? w : z), x: sgIdx }));
  } else if (pilotIdx(t) >= 0) {
    // Nur Züge der Pilotstrecke. Zwei Personen (lernen, reden) sind auf der ganzen Strecke dabei und haben Platz frei.
    const z = pilotIdx(t); const lo = Math.min(z, sgIdx), hi = Math.max(z, sgIdx);
    people.push(person(r, `demo-${t.k}-0`, { intent: 'learn', free: true, b: lo, x: hi }));
    people.push(person(r, `demo-${t.k}-1`, { intent: 'talk', free: true, b: lo, x: hi }));
    if (r() < 0.45) people.push(person(r, `demo-${t.k}-2`, { b: lo + Math.floor(r() * (hi - lo)), x: hi }));
  }
  // Ein- und Ausstiegsnamen
  for (const p of people) { p.boardName = t.s[p.b]?.n; p.boardId = t.s[p.b]?.id; p.alightName = t.s[p.x]?.n; p.alightId = t.s[p.x]?.id; }
  memo.set(t.k, people);
  if (memo.size > 3000) memo.delete(memo.keys().next().value);
  return people;
}

/** Wer ist JETZT an Bord (abhängig von der aktuellen Zugposition)? */
export function demoOnBoard(t, now) {
  const pos = positionOf(t, now);
  if (pos.state === 'arrived') return [];
  const idx = pos.idx; // Segment idx → idx+1 bzw. am Bahnhof idx
  return demoPassengers(t).filter((p) => idx >= p.b && idx < p.x);
}

/** Demo-Baseline für die Pilotstrecke (für Statistiken & Host-Cockpit) */
export const DEMO_ROUTE_BASE = { members: 37, hosts: 3, ritual: 10, weeklyRides: 24, retentionPct: 64 };
