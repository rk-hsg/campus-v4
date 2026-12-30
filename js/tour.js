// ---------------------------------------------------------------------------
// Campus Commuters · tour.js
// Rundgang mit den vier Hosts (?tour=1). Läuft komplett im Arbeitsspeicher:
// feste Beispielfahrt, kein Firebase, nichts wird gespeichert.
// ---------------------------------------------------------------------------
import { $, $$, esc, ls } from './util.js';

export const HOSTS = [
  { id: 'nina', name: 'Nina' }, { id: 'xenia', name: 'Xenia' }, { id: 'armina', name: 'Armina' }, { id: 'riccardo', name: 'Riccardo' },
];
export const TOUR_KEY = 'TOUR_beispielfahrt';
const D = Date.parse('2027-02-25T07:07:00+01:00'); // Donnerstag im Pilot
export const TOUR_NOW = D + 19 * 60000;
const stop = (id, n, lat, lon, a, d, pl = '') => { const A = a == null ? null : D + a * 60000, B = d == null ? null : D + d * 60000; return { id, n, lat, lon, a: A, d: B, ra: A, rd: B, dl: 0, pl }; };
const TRAIN = {
  k: TOUR_KEY, cat: 'IR', num: '13', to: 'St. Gallen', op: '', s: [
    stop('8503000', 'Zürich HB', 47.37818, 8.54021, null, 0, '6'),
    stop('8503016', 'Zürich Flughafen', 47.45039, 8.5624, 13, 14),
    stop('8506000', 'Winterthur', 47.50033, 8.72382, 28, 29),
    stop('8506206', 'Wil SG', 47.46241, 9.041, 47, 48),
    stop('8506210', 'Gossau SG', 47.41184, 9.25305, 66, 66),
    stop('8506302', 'St. Gallen', 47.42318, 9.3699, 74, null),
  ],
};
export function seedTour() {
  ls.set('cc_uid', 'tour-du');
  ls.set('cc_localdb_v1', { members: { 'tour-du': {
    name: 'Du', program: 'MBI', sem: 2, intent: 'learn', role: 'member', joinedAt: TOUR_NOW - 9 * 864e5,
    home: { id: '8503000', n: 'Zürich HB' }, days: [2, 3, 4], times: { hin: '07:07', zur: '16:53' },
    stats: { rides: 2, km: 164, streak: 2, msgs: 0, together: 2, early: 2 }, gam: true,
    board: { k: TOUR_KEY, t: TRAIN, from: { id: '8503000', n: 'Zürich HB' }, wagon: 4, at: TOUR_NOW },
  } } });
}

const STEPS = [
  { host: 'nina', route: 'heute', target: '#aboard', need: 'B3 · Fahrzeit nutzen', title: 'Wer sitzt in deinem Zug?',
    text: 'Hier siehst du, wer <b class="w-learn">lernen</b> oder <b class="w-talk">reden</b> will. Namen erscheinen erst, wenn du selbst eingecheckt bist.' },
  { host: 'xenia', route: 'heute', target: '#signals', need: 'B1 · Kontakt mit Signal', title: 'Mit einem Tipp dazusetzen',
    text: 'Mara meldet «Platz frei». Du musst niemanden ansprechen: <b>Tippe auf «Komme dazu»</b>, und Mara weiss Bescheid.',
    done: () => !!$('#signals .joined'), doneText: 'Genau so. Mara weiss jetzt, dass du kommst, und du kennst den Wagen.' },
  { host: 'riccardo', route: 'heute', target: '.card.chat', need: 'B5 · Vertrauen', title: 'Der Zug-Chat',
    text: 'Er gilt nur für diesen Zug und schliesst 30 Minuten nach der Ankunft. Mit ⚑ meldest du unangemessene Nachrichten an uns Hosts und das Kernteam.' },
  { host: 'armina', route: 'strecke', target: '#stammtisch', need: 'B2 · Anschluss ans Campusleben', title: 'Komm an den Stammtisch',
    text: 'Unter «Strecke» findest du deine Gruppe und den nächsten Stammtisch. <b>Sag mit einem Tipp zu.</b>',
    done: () => !!$('#stammtisch .btn:not(.ghost)'), doneText: 'Schön, wir sehen uns an Gleis 3!' },
  { host: 'nina', route: 'profil', target: '#p-absicht', need: 'B4 · Ruhe und Kontrolle', title: 'Heute lieber Ruhe?',
    text: '<b>Wähle «Nur mitfahren».</b> Dann sieht dich niemand mit Namen, und niemand spricht dich an.' },
];
const need = (n) => `<span class="tour-need">${esc(n)}</span>`;
const pic = (id, wave) => `<img src="assets/hosts/${id}${wave ? '-winkt' : ''}.webp" alt="">`;
const base = () => location.pathname;
export const startTour = () => { location.href = `${base()}?tour=1#/heute`; };

export function runTour() {
  let i = -1, timer = null, scrolled = -1;
  const root = document.createElement('div'); root.id = 'tour';
  document.body.appendChild(root); document.body.classList.add('touring');
  const leave = (hash = '#/') => { clearInterval(timer); location.href = base() + hash; };
  const crew = () => `<div class="tour-crew">${HOSTS.map((h) => `<figure>${pic(h.id, true)}<figcaption>${h.name}</figcaption></figure>`).join('')}</div>`;

  function panel(end) {
    root.innerHTML = `<div class="tour-panel" role="dialog" aria-modal="true" aria-labelledby="tour-h">
      ${crew()}
      <h1 id="tour-h">${end ? 'Jetzt bist du dran' : 'Hoi, wir sind deine Hosts!'}</h1>
      <p>${end ? 'Steig selbst ein: Die Abfahrten kommen live von der SBB, erfundene Mitfahrende tragen das Etikett «Demo».'
        : 'Fahr mit uns von Zürich nach St. Gallen. In fünf kurzen Schritten zeigen wir dir, wie die App funktioniert.'}</p>
      ${end ? '<button class="btn big light" data-tour="join">Selbst einsteigen</button><button class="btn big line" data-tour="cockpit">Host-Cockpit ansehen</button><button class="link" data-tour="again">Rundgang nochmals starten</button>'
        : '<button class="btn big light" data-tour="next">Los geht’s</button><button class="link" data-tour="exit">Rundgang überspringen</button><small>Beispielfahrt im Pilot. Nichts davon wird gespeichert.</small>'}
    </div>`;
    root.querySelector('.btn').focus({ preventScroll: true });
  }
  function show(n) {
    i = n; scrolled = -1; document.body.dataset.step = i;
    if (i < 0 || i >= STEPS.length) { panel(i >= 0); return; }
    const s = STEPS[i]; const h = HOSTS.find((x) => x.id === s.host);
    root.innerHTML = `<div class="tour-hole"></div><section class="tour-card" role="dialog" aria-labelledby="tour-h" aria-live="polite">
      <div class="tour-pic">${pic(s.host)}</div>
      <button class="tour-x" data-tour="exit" aria-label="Rundgang beenden">×</button>
      <div class="tour-top"><b>${h.name}</b> · Streckenhost</div>
      <h3 id="tour-h">${s.title}</h3><p>${s.text}</p>
      <div class="tour-foot">${need(s.need)}<span class="tour-dots">${STEPS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span></div>
      <div class="tour-btns"><button class="btn ghost" data-tour="back">Zurück</button><button class="btn" data-tour="next">${i === STEPS.length - 1 ? 'Fertig' : 'Weiter'}</button></div>
    </section>`;
    if (location.hash !== `#/${s.route}`) location.hash = `#/${s.route}`;
    root.querySelector('[data-tour=next]').focus({ preventScroll: true });
    setTimeout(place, 60); setTimeout(place, 350);
  }
  // Die App baut ihre Ansicht laufend neu auf, darum wird das Ziel immer frisch gesucht.
  function place() {
    const s = STEPS[i]; if (!s) return;
    const hole = $('.tour-hole', root); const el = $(s.target); if (!hole || !el) return;
    const cardTop = $('.tour-card', root).getBoundingClientRect().top - 34;
    if (scrolled !== i) {
      scrolled = i;
      const r0 = el.getBoundingClientRect();
      window.scrollBy(0, r0.top - Math.max(16, Math.min(90, cardTop - r0.height - 14)));
    }
    const r = el.getBoundingClientRect();
    const top = Math.max(6, r.top - 6); const bottom = Math.min(cardTop, r.bottom + 6);
    hole.style.cssText = `left:${r.left - 6}px;top:${top}px;width:${r.width + 12}px;height:${Math.max(0, bottom - top)}px`;
    if (s.done?.()) { const p = $('.tour-card p', root); if (p.innerHTML !== s.doneText) { p.innerHTML = s.doneText; $('.tour-card', root).classList.add('ok'); } }
  }
  // Während des Rundgangs reagieren nur der Rundgang selbst und das hervorgehobene Element.
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-tour]');
    if (b) {
      e.preventDefault(); e.stopPropagation();
      ({ next: () => show(i + 1), back: () => show(i - 1), again: () => show(0), exit: () => leave(), join: () => leave('#/einsteigen'), cockpit: () => leave('#/cockpit') })[b.dataset.tour]?.();
      return;
    }
    const s = STEPS[i];
    if (root.contains(e.target) || !s || !e.target.closest?.(s.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
  window.addEventListener('resize', () => { scrolled = -1; place(); });
  window.addEventListener('scroll', place, { passive: true });
  timer = setInterval(place, 300);
  show(-1);
}
