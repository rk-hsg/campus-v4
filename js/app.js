// ---------------------------------------------------------------------------
// Campus Commuters · app.js – UI, Routing, Zustand
// ---------------------------------------------------------------------------
import { clock, bus, $, $$, esc, hm, fmtChatTime, dayLabel, relMin, minutesUntil, initials, firstLetter, colorFor, ls, toast, throttle, TOUR, INTENTS, PROGRAMS, zurichParts, haversineKm } from './util.js';
import * as sbb from './sbb.js';
import { createStore } from './store.js';
import { demoOnBoard, demoPassengers, DEMO_ROUTE_BASE } from './sim.js';
import { createMap, bubblesHTML } from './map.js';
import { THEORY, CHAPTERS } from './theory.js';
import { SETTINGS } from './config.js';
import { HOSTS, TOUR_NOW, seedTour, startTour, runTour } from './tour.js';
 
// ------------------------------- Zustand ----------------------------------
function parseTheoryFlag(qs) {
  const v = new URLSearchParams(qs || '').get('theorie');
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  return null;
}
function readHashTheoryFlag() {
  const i = location.hash.indexOf('?');
  return i >= 0 ? parseTheoryFlag(location.hash.slice(i + 1)) : null;
}
const initTheoryFlag = readHashTheoryFlag() ?? parseTheoryFlag(location.search);
if (initTheoryFlag !== null) ls.set('cc_theory', initTheoryFlag);
 
const S = {
  store: null,
  members: {},          // uid → member (alle, persistent)
  trains: new Map(),    // Live-Netz
  netAt: 0, netLoading: false, netError: null, netProgress: 0,
  people: new Map(),    // trainKey → [personen an bord]
  route: '',
  demo: ls.get('cc_demo', true),
  theory: initTheoryFlag ?? ls.get('cc_theory', false),
  waitlist: ls.get('cc_waitlist', []),
  greeted: ls.get('cc_greeted', []),
  demoReportDone: ls.get('cc_demo_rep', null),
  reports: [],
  localReports: ls.get('cc_local_reports', []),
  reportsDenied: false,
  hostOverrides: ls.get('cc_host_ovr', {}),
  thOpen: new Set(),
  gam: ls.get('cc_gam', true),
  blocked: ls.get('cc_blocked', []),
  onlyPpl: false,
  sel: null, follow: null,
  j: null,              // Join-/Einsteige-Assistent
  chats: {}, demoReplies: {}, rsvp: {}, feed: [],
  deps: { id: null, list: [], at: 0, loading: false },
  ref: new URLSearchParams(location.search).get('ref'),
};
// Vorschau: Direktlinks auf Strecke/Profil ohne Konto zeigen ein Beispielprofil (nur im Arbeitsspeicher, kein Firebase)
const PREVIEW = TOUR && new URLSearchParams(location.search).get('ansicht') === '1';
const meId = () => S.store?.uid;
const roleOf = (uid, m) => S.hostOverrides[uid] || m?.role || 'member';
const me = () => {
  const uid = meId();
  const m = S.members[uid];
  return m ? { ...m, role: roleOf(uid, m) } : null;
};
const nowTs = () => (TOUR ? clock.now() : Date.now());
const memberCount = () => Object.values(S.members).filter(Boolean).length + (S.demo ? DEMO_ROUTE_BASE.members - (TOUR ? 1 : 0) : 0);
const AUSBAU = '<span class="pill ausbau">Ausbau ab Sept. 2027</span>';
const clean = (o) => JSON.parse(JSON.stringify(o));
window.CC = S; // Debug in der Konsole
 
// ------------------------------- Start ------------------------------------
async function boot() {
  renderSplash('Verbinde …');
  if (TOUR) { clock.scenario = { label: 'Beispielfahrt', virtStart: TOUR_NOW, realStart: Date.now(), speed: 1 }; seedTour(); }
  S.store = await createStore();
  $('#mode-badge').innerHTML = S.store.mode === 'firebase'
    ? '<span class="dot ok"></span>Live · alle Geräte synchron'
    : '<span class="dot warn"></span>Lokaler Demo-Modus';
 
  let firstMembers;
  const membersReady = new Promise((res) => { firstMembers = res; setTimeout(res, 6000); });
  S.store.on('members', (v) => {
    const before = S.members;
    S.members = Object.fromEntries(Object.entries(v || {}).filter(([, m]) => m && m.name));
    for (const [uid, m] of Object.entries(S.members)) {
      if (m?.board?.t) sbb.mergeTrain(S.trains, m.board.t);
      if (!before[uid] && S.membersLoaded && uid !== meId() && S.route === 'cockpit') announce(m);
    }
    S.membersLoaded = true; firstMembers();
    recompute(); rerender();
  });
  S.store.onLast('feed', 50, (v) => {
    S.feed = Object.entries(v || {})
      .map(([id, f]) => ({ id, ...f }))
      .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0) || (b.id > a.id ? 1 : -1));
    if (S.route === 'cockpit') renderFeed();
  });
  S.store.onLast('reports', 40, (v) => {
    S.reportsDenied = false;
    S.reports = Object.entries(v || {})
      .map(([id, r]) => ({ id, ...r }))
      .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
    rerender();
  }, () => { S.reportsDenied = true; rerender(); });
  S.store.on('rsvp', (v) => { S.rsvp = v || {}; rerender(); });
  if (S.store.mode === 'firebase') {
    S.store.on('net', (v) => {
      if (!v || !v.trains || !clock.isLive) return;
      if (v.at > S.netAt && v.by !== meId()) { ingestNetwork(Object.values(v.trains), v.at); }
    });
  }
 
  // Präsenz
  await membersReady;
  const ping = () => {
    if (!me()) return;
    S.store.update(`members/${meId()}`, { lastSeen: Date.now(), online: true });
    if (!S.dcSet) { S.dcSet = true; S.store.onDisconnectUpdate(`members/${meId()}`, { online: false }); }
  };
  ping(); setInterval(ping, 60000);
 
  window.addEventListener('hashchange', route);
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', onKey);
  bus.on('clock', () => { S.netAt = 0; S.trains = new Map(); refreshNetwork(true); rerender(); });
 
  setInterval(() => { recompute(); tickLive(); }, 1000);
  setInterval(() => refreshNetwork(), 15000);
  refreshNetwork(true);
  route();
  if (PREVIEW) startPreview(); else if (TOUR) runTour();
}
 
function startPreview() {
  const bar = document.createElement('a');
  bar.href = location.pathname; bar.id = 'preview-bar';
  bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--nav-h) + 18px + var(--safe-b));z-index:900;background:#0d5129;color:#fff;font-size:13px;font-weight:600;padding:9px 16px;border-radius:999px;white-space:nowrap;text-decoration:none;box-shadow:0 6px 20px -6px rgba(0,0,0,.5)';
  bar.textContent = 'Beispielprofil · Selbst einsteigen →';
  document.body.appendChild(bar);
  const el = $(S.route === 'strecke' ? '#warteliste' : S.route === 'profil' ? '.card.gam' : '#none');
  if (el) setTimeout(() => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - ($('#view header')?.offsetHeight || 0) - 12), 80);
}
 
// ------------------------- Live-Netz (SBB) --------------------------------
function ingestNetwork(list, at) {
  const m = new Map();
  for (const t of list) {
    if (!t || !t.s || t.s.length < 2) continue;
    for (const s of t.s) { if (s.ra == null && s.a != null) s.ra = s.a; if (s.rd == null && s.d != null) s.rd = s.d; }
    m.set(t.k, t);
  }
  for (const mem of Object.values(S.members)) if (mem?.board?.t) sbb.mergeTrain(m, mem.board.t);
  S.trains = m; S.netAt = at; S.netError = null;
  recompute(); rerender();
}
 
async function refreshNetwork(force = false) {
  if (S.netLoading || TOUR) return;
  const age = Date.now() - S.netAt;
  const isCockpit = S.route === 'cockpit';
  const shared = S.store?.mode === 'firebase' && clock.isLive;
  // Im Firebase-Modus holt das Host-Cockpit (oder jemand, wenn die Daten veraltet sind) die Fahrpläne
  // und verteilt sie an alle – so bleibt die SBB-API auch bei vielen Geräten entspannt.
  const limit = shared ? (isCockpit ? 150000 : 300000) : 120000;
  if (!force && age < limit) return;
  if (force && shared && !isCockpit && S.netAt && age < 240000) return;
  if (shared && !isCockpit && !force) {
    const net = await S.store.once('net/at').catch(() => 0);
    if (net && Date.now() - net < 240000) return;
  }
  // Offline-Cache für die ersten Sekunden
  if (!S.trains.size && clock.isLive) {
    const c = ls.get('cc_net_cache');
    if (c && Date.now() - c.at < 3 * 3600e3) ingestNetwork(c.trains, 1);
  }
  S.netLoading = true; S.netProgress = 0; rerenderMapStatus();
  try {
    const hubs = isCockpit || !shared ? [...sbb.HUBS_CORE, ...sbb.HUBS_EXTRA] : sbb.HUBS_CORE;
    const got = await sbb.fetchNetwork(hubs, (p) => { S.netProgress = p; rerenderMapStatus(); });
    if (!got.size) throw new Error('Keine Fahrplandaten erhalten');
    const now = clock.now();
    const list = [...got.values()].filter((t) => sbb.trainEnd(t) > now - 60000 && sbb.trainStart(t) < now + 90 * 60000);
    ingestNetwork(list, Date.now());
    if (clock.isLive) {
      ls.set('cc_net_cache', { at: Date.now(), trains: list.filter((t) => sbb.touchesStGallen(t) || sbb.isLong(t)).slice(0, 220) });
      if (shared) S.store.set('net', clean({ at: Date.now(), by: meId(), trains: Object.fromEntries(list.filter((t) => sbb.trainStart(t) < now + 25 * 60000).map((t) => [t.k, slimNet(t)])) })).catch((e) => console.warn('net publish', e));
    }
  } catch (e) {
    console.warn(e); S.netError = e.message;
  } finally { S.netLoading = false; rerenderMapStatus(); }
}
const r5 = (x) => (x == null ? null : Math.round(x * 1e5) / 1e5);
function slim(t) { return { ...t, s: t.s.map((s) => ({ ...s, lat: r5(s.lat), lon: r5(s.lon) })) }; }
// Kompakt fürs Verteilen an alle Handys (ohne Gleis/Betreiber)
function slimNet(t) { return { k: t.k, cat: t.cat, num: t.num, to: t.to, s: t.s.map((s) => ({ id: s.id, n: s.n, lat: r5(s.lat), lon: r5(s.lon), a: s.a, d: s.d, ra: s.ra !== s.a ? s.ra : undefined, rd: s.rd !== s.d ? s.rd : undefined })) }; }
const trainFor = (k) => S.trains.get(k) || Object.values(S.members).find((m) => m?.board?.k === k)?.board?.t || null;
 
// --------------------- Wer sitzt in welchem Zug? --------------------------
function realOnTrain(k) {
  const out = [];
  for (const [uid, m] of Object.entries(S.members)) {
    if (!m?.board || m.board.k !== k || S.blocked.includes(uid)) continue;
    out.push({ id: uid, name: m.name, intent: m.intent, program: m.program, sem: m.sem, wagon: m.board.wagon, free: !!m.board.free, joining: m.board.joining || null, boardName: m.board.from?.n, boardId: m.board.from?.id, role: roleOf(uid, m), me: uid === meId() });
  }
  return out;
}
function recompute() {
  const now = clock.now();
  const map = new Map();
  for (const t of S.trains.values()) {
    if (!sbb.isActive(t, now)) continue;
    const real = realOnTrain(t.k);
    const demo = S.demo ? demoOnBoard(t, now) : [];
    if (real.length || demo.length) map.set(t.k, [...real, ...demo]);
  }
  S.people = map;
  mapCtl?.setState({ trains: S.trains, people: map, mine: me()?.board?.k || null, onlyWithPeople: S.onlyPpl, selected: S.sel });
  if (S.follow && mapCtl && S.route === 'cockpit') { const t = S.trains.get(S.follow); if (t && sbb.isActive(t, now) && Date.now() % 4000 < 1000) { const p = sbb.positionOf(t, now); mapCtl.map.panTo([p.lat, p.lon], { animate: true, duration: 1 }); } }
}
const pplOn = (k) => {
  // Wer mitfährt oder unterwegs noch zusteigt. So ist der Zug auch dann nicht leer, wenn er schon vor Zürich HB losfuhr.
  const t = trainFor(k); if (!t) return S.people.get(k) || [];
  if (sbb.trainEnd(t) < clock.now() - 30 * 60000) return [];
  return [...realOnTrain(k), ...(S.demo ? demoPassengers(t).filter((p) => { const o = sbb.positionOf(t, clock.now()); return o.state !== 'arrived' && !(o.idx >= p.x); }) : [])];
};
// Datenschutz: vor dem Einsteigen nur anonyme Absichts-Punkte + Anzahl (keine Initialen)
function miniStack(list, withCount = true) {
  if (!list.length) return '';
  const vis = list.slice(0, 3).map((p) => (p.intent === 'ride'
    ? '<i class="ms anon"></i>'
    : `<i class="ms" style="--c:${INTENTS[p.intent].color};--r:${INTENTS[p.intent].color}"></i>`)).join('');
  return `<span class="mstack">${vis}${list.length > 3 ? `<i class="ms more">+${list.length - 3}</i>` : ''}</span>${withCount ? `<small>${list.length} an Bord</small>` : ''}`;
}
 
// ---------------------------- Routing -------------------------------------
let mapCtl = null;
const PHONE_BOUNDS = [[47.22, 8.35], [47.58, 9.48]];
const PILOT_BOUNDS = [[47.31, 8.48], [47.54, 9.45]];
const CH_VIEW_BOUNDS = [[45.82, 5.95], [47.82, 10.5]];
function fitPilotBeamer() {
  const w = $('.b-panel')?.offsetWidth || 0;
  mapCtl?.fitBounds(PILOT_BOUNDS, { paddingTopLeft: [w + 40, 30], paddingBottomRight: [30, 30] });
}
function fitChBeamer() {
  const w = $('.b-panel')?.offsetWidth || 0;
  mapCtl?.fitBounds(CH_VIEW_BOUNDS, { paddingTopLeft: [w + 40, 30], paddingBottomRight: [30, 30] });
}
function route() {
  const hashTheory = readHashTheoryFlag();
  if (hashTheory !== null && hashTheory !== S.theory) { S.theory = hashTheory; ls.set('cc_theory', hashTheory); }
  const raw = (location.hash.replace(/^#\/?/, '') || '').split('?')[0];
  const r = raw === 'beamer' ? 'cockpit' : raw; // Alias für bestehende Links
  const known = ['heute', 'karte', 'strecke', 'profil', 'cockpit', 'theorie', 'join', 'einsteigen'];
  let next = known.includes(r) ? r : (me() ? 'heute' : 'join');
  // Direktlink ohne Konto: Beispielprofil statt Startseite. Karte, Cockpit und Einstieg laufen immer in der normalen App.
  if (!TOUR && S.membersLoaded && !me() && ['strecke', 'profil'].includes(next)) { location.replace(`${location.pathname}?tour=1&ansicht=1#/${next}`); return; }
  if (PREVIEW && ['karte', 'cockpit', 'join', 'einsteigen'].includes(next)) { location.replace(`${location.pathname}#/${next === 'einsteigen' ? 'join' : next}`); return; }
  if (!me() && !['join', 'cockpit', 'theorie', 'karte'].includes(next)) next = 'join';
  if (next === 'join' && !S.j) S.j = { step: 0, intent: 'talk', program: PROGRAMS[0], sem: 3 };
  if (next === 'einsteigen' && (!S.j || S.j.mode !== 'board')) {
    const h = me()?.home;
    S.j = { mode: 'board', step: 3, stations: h ? [{ id: h.id, name: h.n }] : [] };
  }
  S.route = next;
  document.body.dataset.route = next;
  if (next !== 'cockpit') $('#b-pop')?.remove();
  $$('.sheet,.sheet-bg').forEach((e) => e.remove());
  const showMap = next === 'karte' || next === 'cockpit';
  $('#map-layer').hidden = !showMap;
  if (showMap) {
    if (!mapCtl) {
      mapCtl = createMap($('#map'), { dark: next === 'cockpit', onTrainClick: openTrain, bounds: next === 'cockpit' ? PILOT_BOUNDS : PHONE_BOUNDS });
      window.CCmap = mapCtl; // Debug
      recompute();
    }
    mapCtl.setDark(next === 'cockpit');
    mapCtl.start();
    setTimeout(() => mapCtl?.map.invalidateSize(), 120);
    if (next === 'cockpit') { refreshNetwork(true); setTimeout(() => fitPilotBeamer(), 150); }
  } else mapCtl?.stop();
  if (next === 'join' && S.j?.step === 4 && S.j.station) loadDeps(S.j.station);
  render(true);
  window.scrollTo(0, 0);
}
 
// ---------------------------- Rendering -----------------------------------
const rerender = throttle(() => render(false), 700);
function render(full) {
  if (!S.route) return;
  const view = $('#view');
  const ae = document.activeElement;
  const keep = ae && ae.id && view.contains(ae) ? { id: ae.id, v: ae.value, s: ae.selectionStart, e: ae.selectionEnd } : null;
  if (!full && keep && (S.route === 'join' || S.route === 'einsteigen')) return; // beim Tippen im Assistenten nicht stören
  const scrollers = $$('[data-keep-scroll]', view).map((el) => [el.dataset.keepScroll, el.scrollTop, el.scrollHeight - el.scrollTop - el.clientHeight < 30]);
  const feedTop = S.route === 'cockpit' ? ($('.c-scroll')?.scrollTop || 0) : 0;
  const html = ({ join: vJoin, einsteigen: vJoin, heute: vHeute, karte: vKarte, strecke: vStrecke, profil: vProfil, cockpit: vCockpit, theorie: vTheorie })[S.route]?.() || '';
  view.innerHTML = html;
  $('#nav').hidden = ['join', 'cockpit', 'einsteigen'].includes(S.route) || !me();
  $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === S.route));
  for (const [k, top, atBottom] of scrollers) { const el = $(`[data-keep-scroll="${k}"]`, view); if (el) el.scrollTop = atBottom ? el.scrollHeight : top; }
  $$('[data-keep-scroll]', view).forEach((el) => { if (!scrollers.find((s) => s[0] === el.dataset.keepScroll)) el.scrollTop = el.scrollHeight; });
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.value = keep.v; el.focus(); try { el.setSelectionRange(keep.s, keep.e); } catch { /* */ } } }
  if (S.route === 'cockpit') { renderFeed(); const cs = $('.c-scroll'); if (cs) cs.scrollTop = feedTop; }
  tickLive();
}
function renderSplash(msg) {
  $('#view').innerHTML = `<div class="splash"><img src="assets/logo.svg" alt="" class="splash-logo"><h1>Campus Commuters</h1><p class="slogan">«Aus Pendelzeit wird gemeinsame Zeit.»</p><p class="muted">${esc(msg)}</p></div>`;
}
 
/** Sekündliche Live-Aktualisierung ohne Neuaufbau */
function tickLive() {
  const now = clock.now();
  $$('[data-rel]').forEach((el) => { el.textContent = relMin(+el.dataset.rel, now); });
  $$('[data-clock]').forEach((el) => { el.textContent = hm(now) + (clock.isLive || TOUR ? '' : ' ⏩'); });
  $$('[data-prog]').forEach((el) => {
    const t = trainFor(el.dataset.prog); if (!t) return;
    const p = sbb.progressOf(t, now);
    el.style.setProperty('--p', `${(p * 100).toFixed(2)}%`);
  });
  $$('[data-nextstop]').forEach((el) => {
    const t = trainFor(el.dataset.nextstop); if (!t) return;
    const pos = sbb.positionOf(t, now);
    if (pos.state === 'waiting') el.innerHTML = `Abfahrt ${relMin(sbb.trainStart(t), now)} · Gleis ${esc(t.s[0].pl || '–')}`;
    else if (pos.state === 'arrived') el.textContent = 'Angekommen';
    else if (pos.state === 'station') el.innerHTML = `Halt in <b>${esc(pos.atStation.n)}</b> · weiter ${relMin(sbb.stopTimes(pos.atStation).dep, now)}`;
    else el.innerHTML = `Nächster Halt <b>${esc(pos.next.n)}</b> ${relMin(sbb.stopTimes(pos.next).arr, now)}`;
  });
  if (S.route === 'cockpit') cockpitStats();
}
 
// ------------------------------- Bausteine --------------------------------
const th = (id) => (S.theory && THEORY[id] ? `<button class="th" data-act="theory" data-id="${id}" title="Warum so? – Kurstheorie">🎓 ${esc(THEORY[id].title.split(':')[0].split('(')[0].trim())}</button>` : '');
const avatar = (m, size = '') => (m.intent === 'ride' && !m.me
  ? `<span class="av av-anon ${size}">•</span>`
  : `<span class="av ${size}${m.demo ? ' av-demo' : ''}" style="--c:${colorFor(m.name)}">${esc(initials(m.name))}</span>`);
const chip = (intent, n) => `<span class="chip chip-${intent}">${n != null ? n + ' ' : ''}${INTENTS[intent].verb}</span>`;
const delayTag = (s) => { const d = Math.round(((s.rd ?? s.ra) - (s.d ?? s.a)) / 60000) || s.dl || 0; return d > 0 ? `<span class="late">+${d}'</span>` : '<span class="ontime">pünktlich</span>'; };
const lineBadge = (t) => `<span class="line line-${sbb.isLong(t) ? 'long' : 'reg'}">${esc(sbb.lineLabel(t))}</span>`;
const demoTag = '<span class="demo-tag" title="Simulierte Person zur Veranschaulichung (Transparenz analog Art. 50 KI-VO)">Demo</span>';
 
function stopOf(t, id) { return t.s.find((s) => s.id === id) || t.s[0]; }
 
function peopleList(list, t) {
  const vis = list.filter((p) => p.intent !== 'ride' || p.me);
  const anon = list.length - vis.length;
  const pos = t ? sbb.positionOf(t) : null;
  return `<ul class="ppl">${vis.map((p) => {
    const bi = t ? t.s.findIndex((s) => s.id === p.boardId) : -1;
    const notYet = pos && bi > pos.idx + (pos.state === 'moving' ? 1 : 0) - 1 && bi > 0 && bi > pos.idx;
    return `<li>${avatar(p)}<div class="grow"><b>${esc(p.name)}${p.me ? ' <span class="you">du</span>' : ''}${p.role === 'host' ? ' <span class="host">Host</span>' : ''}${p.demo ? ' ' + demoTag : ''}</b>${p.free ? '<span class="seat">Platz frei</span>' : ''}${p.joining && p.joining === meId() ? '<span class="seat in">Kommt zu dir</span>' : ''}<small><span class="it it-${p.intent}">${esc(INTENTS[p.intent].label)}</span> · ${esc(p.course || p.program || '')}${p.sem ? ` · ${p.sem}. Sem.` : ''}</small></div><small class="r ${notYet ? 'green' : ''}">${notYet ? `steigt ${esc(p.boardName)} ein` : esc(p.boardName || '')}${p.wagon ? `<br>Wagen ${p.wagon}` : ''}</small></li>`;
  }).join('')}${anon ? `<li>${avatar({ intent: 'ride' })}<div class="grow"><b>${anon} Mitglied${anon > 1 ? 'er' : ''}</b><small>Nur mitfahren · nicht sichtbar</small></div></li>` : ''}</ul>`;
}
 
function countIntents(list) { const c = { learn: 0, talk: 0, ride: 0 }; list.forEach((p) => c[p.intent]++); return c; }
 
// =============================== JOIN =====================================
function vJoin() {
  const j = S.j; const boarding = j.mode === 'board';
  const steps = boarding ? 3 : 6;
  const cur = boarding ? j.step - 2 : j.step;
  const bar = j.step > 0 ? `<div class="steps">${Array.from({ length: steps - (boarding ? 0 : 1) }, (_, i) => `<i class="${i < cur ? 'on' : ''}"></i>`).join('')}</div>` : '';
  const back = j.step > (boarding ? 3 : 0) ? '<button class="back" data-act="j-back" aria-label="Zurück">‹</button>' : (boarding ? '<a class="back" href="#/heute">‹</a>' : '');
  let body = '';
  if (j.step === 0) {
    const n = memberCount();
    body = `<div class="hero" style="padding-top:24px">
      <div class="hero-bg"></div>
      <img src="assets/logo.svg" class="hero-logo" alt="Campus Commuters Logo" style="width:104px;height:104px;border-radius:28px;margin:auto 0 18px">
      <h1>Campus Commuters</h1>
      <p class="slogan" style="margin-bottom:18px">«Aus Pendelzeit wird gemeinsame Zeit.»</p>
      <p class="lead">Sieh, wer aus der HSG in deinem Zug sitzt – und ob die Person <b>reden</b>, <b>lernen</b> oder einfach <b>mitfahren</b> will.</p>
      <div class="hero-stats" style="margin:22px 0 26px"><div><b>${n}</b><small>Mitglieder</small></div><div><b>${countActiveTrains()}</b><small>Züge mit HSG an Bord</small></div><div><b data-clock></b><small>${clock.isLive ? 'live' : 'Szenario'}</small></div></div>
      <button class="btn big" data-act="j-next">Jetzt einsteigen</button>
      <a class="link" href="#/karte" style="margin-top:16px">Live-Karte ansehen →</a>
      <button class="link" data-act="tour">Rundgang mit den Hosts →</button>
      <p class="fine">Demo-Version zur schriftlichen Gruppenarbeit: Die HSG-Verifizierung (@student.unisg.ch) ist übersprungen.</p>
    </div>`;
  } else if (j.step === 1) {
    body = `<h2>Wer bist du?</h2><p class="muted">Nur Vorname und Studiengang sind für andere sichtbar.</p>
      <label class="fld"><span>Vorname</span><input id="j-name" maxlength="24" autocomplete="given-name" placeholder="z. B. Lea" value="${esc(j.name || '')}"></label>
      <label class="fld"><span>Initiale Nachname <small>(optional)</small></span><input id="j-last" maxlength="2" placeholder="B" value="${esc(j.last || '')}"></label>
      <div class="row2"><label class="fld"><span>Studiengang</span><select id="j-prog">${PROGRAMS.map((p) => `<option ${p === j.program ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
      <label class="fld"><span>Semester</span><select id="j-sem">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => `<option ${s === +j.sem ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
      <button class="btn big" data-act="j-next" id="j-go1" ${j.name ? '' : 'disabled'}>Weiter</button>
      ${th('socialgraph')}`;
  } else if (j.step === 2) {
    body = `<h2>Was machst du im Zug?</h2><p class="muted">Deine Absicht ist der wichtigste Filter – niemand wird gestört, der seine Ruhe will.</p>
      <div class="intents">${Object.entries(INTENTS).map(([k, v]) => `<button class="intent ${j.intent === k ? 'on' : ''}" data-act="j-intent" data-v="${k}"><span class="ic">${v.icon}</span><span><b>${v.label}</b><small>${v.desc}</small></span><i class="radio"></i></button>`).join('')}</div>
      <button class="btn big" data-act="j-next">Weiter</button>
      ${th('participation')}${th('personas')}${th('paradox')}`;
  } else if (j.step === 3) {
    const st = j.stations || [];
    body = `<h2>${boarding ? 'Wo steigst du ein?' : 'Wo bist du gerade?'}</h2><p class="muted">Wir brauchen nur den Bahnhof – kein Live-Standort wird gespeichert.</p>
      <button class="btn ghost geo" data-act="j-geo">${j.geo === 'loading' ? '<span class="spin"></span> Standort wird ermittelt …' : '📍 Nächsten Bahnhof per Standort finden'}</button>
      ${j.geo === 'denied' ? '<p class="note">Kein Standort verfügbar – gib den Bahnhof einfach von Hand ein.</p>' : ''}
      <label class="fld"><span>Bahnhof suchen</span><input id="j-q" placeholder="z. B. Winterthur" autocomplete="off" value="${esc(j.q || '')}"></label>
      <div class="list" id="j-results">${st.map((s) => `<button class="li" data-act="j-station" data-id="${esc(s.id)}"><span>🚉</span><span class="grow"><b>${esc(s.name)}</b>${s.dist != null ? `<small>${s.dist < 1000 ? s.dist + ' m' : (s.dist / 1000).toFixed(1) + ' km'} entfernt</small>` : ''}</span><span>›</span></button>`).join('')}</div>
      <p class="muted small">Schnellwahl</p>
      <div class="chips">${sbb.QUICK_STATIONS.map((s) => `<button class="qchip" data-act="j-quick" data-id="${s.id}">${esc(s.name)}</button>`).join('')}</div>
      ${!boarding ? '<button class="link" data-act="j-skip">Gerade nicht unterwegs – nur der Community beitreten</button>' : ''}
      ${th('governance')}`;
  } else if (j.step === 4) {
    const d = S.deps;
    const list = d.id === j.station?.id ? d.list : [];
    body = `<h2>Welcher Zug?</h2><p class="muted">Abfahrten ab <b>${esc(j.station?.name || '')}</b> · live von der SBB</p>
      ${d.loading && !list.length ? '<div class="loading"><span class="spin"></span> Lade Live-Abfahrten …</div>' : ''}
      ${d.error ? `<p class="note">Fahrplan gerade nicht erreichbar (${esc(d.error)}). <button class="link" data-act="j-reload">Nochmals versuchen</button></p>` : ''}
      <div class="list deps">${list.map((t) => {
        const s = stopOf(t, j.station.id); const p = pplOn(t.k); const hsg = sbb.touchesStGallen(t);
        return `<button class="li dep ${hsg ? 'hsg' : ''}" data-act="j-train" data-k="${esc(t.k)}">
          <span class="time"><b>${hm(s.d)}</b>${delayTag(s)}</span>
          <span class="grow">${lineBadge(t)} <b>${esc(t.to)}</b><small>Gleis ${esc(s.pl || '–')}${hsg ? ' · <span class="hsg-tag">HSG-Strecke</span>' : ''}</small></span>
          <span class="mini-ppl">${miniStack(p)}</span></button>`;
      }).join('')}</div>
      ${!list.length && !d.loading && !d.error ? '<p class="note">Keine Zugabfahrten gefunden. Ist das ein Bus-/Tramhalt? Wähle einen Bahnhof.</p>' : ''}
      ${th('bki')}${th('socialproof')}`;
  } else if (j.step === 5) {
    const t = trainFor(j.train); const s = t ? stopOf(t, j.station.id) : null;
    const p = t ? pplOn(t.k) : [];
    const c = countIntents(p);
    const activeIntent = (boarding ? me()?.intent : j.intent) || 'talk';
    const targetIntent = activeIntent === 'ride' ? null : activeIntent;
    const matchW = targetIntent ? p.filter((x) => x.intent === targetIntent && x.wagon).map((x) => x.wagon) : [];
    const popular = matchW.length ? +Object.entries(matchW.reduce((a, w) => ((a[w] = (a[w] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1])[0][0] : null;
    const popLabel = targetIntent === 'learn' ? 'Lernenden' : 'zum Reden';
    body = `<h2>Fast drin!</h2>
      ${t ? `<div class="card trainhead">${lineBadge(t)} <b>${hm(s.d)} ${esc(j.station.name)} → ${esc(t.to)}</b><small>Gleis ${esc(s.pl || '–')} · ${delayTag(s)} · Ankunft ${hm(sbb.trainEnd(t))}</small></div>` : ''}
      ${p.length ? `<div class="card"><b>${p.length} Mitglied${p.length > 1 ? 'er' : ''} an Bord</b><div class="chips">${c.learn ? chip('learn', c.learn) : ''}${c.talk ? chip('talk', c.talk) : ''}${c.ride ? chip('ride', c.ride) : ''}</div>${popular ? `<p class="muted small">Die meisten ${popLabel} sitzen in Wagen ${popular}.</p>` : ''}</div>` : '<div class="card"><b>Du bist die erste Person aus der Community in diesem Zug.</b><p class="muted small">Pionierarbeit! Andere sehen dich ab jetzt.</p></div>'}
      <h3>In welchem Wagen sitzt du? <small class="muted">(optional)</small></h3>
      <div class="wagons">${Array.from({ length: 12 }, (_, i) => i + 1).map((w) => `<button class="wg ${j.wagon === w ? 'on' : ''} ${w === popular ? 'pop' : ''}" data-act="j-wagon" data-v="${w}">${w}</button>`).join('')}<button class="wg wide ${j.wagon === 0 ? 'on' : ''}" data-act="j-wagon" data-v="0">weiss nicht</button></div>
      ${!boarding ? `<label class="check"><input type="checkbox" id="j-rules" ${j.rules ? 'checked' : ''}><span>Ich halte mich an die <button class="link inline" data-act="netiquette">Netiquette</button>: respektvoll im Chat <i>und</i> im Zug.</span></label>` : ''}
      <button class="btn big board" data-act="j-finish" ${!boarding && !j.rules ? 'disabled' : ''}>🚆 Einsteigen</button>
      ${th('cues')}`;
  }
  return `<section class="join step-${j.step}">${back}${bar}<div class="join-body">${body}</div></section>`;
}
 
async function loadDeps(station) {
  if (S.deps.loading && S.deps.id === station.id) return;
  S.deps = { id: station.id, list: S.deps.id === station.id ? S.deps.list : [], loading: true, error: null };
  rerender();
  try {
    const list = await sbb.departures(station.id, { limit: 90 });
    const now = clock.now();
    const upcoming = list.filter((t) => (stopOf(t, station.id).rd || 0) > now - 3 * 60000);
    S.deps.list = [
      ...upcoming.filter((t) => sbb.touchesStGallen(t)),
      ...upcoming.filter((t) => !sbb.touchesStGallen(t)),
    ].slice(0, 14);
    list.forEach((t) => sbb.mergeTrain(S.trains, t));
    recompute();
  } catch (e) { S.deps.error = e.message; }
  S.deps.loading = false; S.deps.at = Date.now();
  render(true);
}
 
const searchStations = throttle(async (q) => {
  try { S.j.stations = await sbb.searchStations(q); } catch { S.j.stations = []; }
  if (S.route === 'join' || S.route === 'einsteigen') {
    const box = $('#j-results');
    if (box) box.innerHTML = S.j.stations.map((s) => `<button class="li" data-act="j-station" data-id="${esc(s.id)}"><span>🚉</span><span class="grow"><b>${esc(s.name)}</b></span><span>›</span></button>`).join('');
  }
}, 350);
 
function useGeo() {
  if (!('geolocation' in navigator)) { S.j.geo = 'denied'; render(true); return; }
  S.j.geo = 'loading'; render(true);
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      S.j.stations = await sbb.nearbyStations(pos.coords.latitude, pos.coords.longitude);
      S.j.geo = 'ok';
      if (!S.j.stations.length) S.j.geo = 'denied';
    } catch { S.j.geo = 'denied'; }
    render(true);
  }, () => { S.j.geo = 'denied'; render(true); setTimeout(() => $('#j-q')?.focus(), 50); }, { enableHighAccuracy: false, timeout: 9000, maximumAge: 120000 });
}
 
function chooseStation(st) {
  S.j.station = { id: st.id, name: st.name, lat: st.lat, lon: st.lon };
  S.j.step = 4; render(true); loadDeps(S.j.station);
}
 
async function finishJoin(withTrain = true) {
  const j = S.j;
  const existing = me();
  const name = existing ? existing.name : `${(j.name || 'Gast').trim()}${j.last ? ' ' + j.last.trim().toUpperCase().slice(0, 1) + '.' : ''}`;
  const base = existing || {
    name, program: j.program, sem: +j.sem, intent: j.intent, joinedAt: Date.now(), role: 'member',
    home: j.station ? { id: j.station.id, n: j.station.name } : null,
    days: [1, 2, 4], times: { hin: '07:07', zur: '16:53' },
    stats: { rides: 0, km: 0, streak: 0, msgs: 0 }, ref: S.ref || null, gam: true,
  };
  let board = null;
  const t = withTrain && j.train ? trainFor(j.train) : null;
  if (t) {
    const from = stopOf(t, j.station.id);
    board = { k: t.k, t: slim(t), from: { id: from.id, n: from.n }, wagon: j.wagon || null, at: Date.now() };
    const st = { ...(base.stats || {}) };
    const day = new Date(clock.now()).toISOString().slice(0, 10);
    if (st.lastDay !== day) {
      const gap = st.lastDay ? (Date.parse(day) - Date.parse(st.lastDay)) / 864e5 : 99;
      st.streak = gap <= 3 ? (st.streak || 0) + 1 : 1; // Wochenende zählt nicht als Unterbruch
      st.lastDay = day;
    }
    st.rides = (st.rides || 0) + 1;
    const others = pplOn(t.k).filter((p) => !p.me).length;
    const km = sbb.routeKm(t, from.id, t.s.some((x) => x.id === sbb.HSG_STATION.id && t.s.indexOf(x) > t.s.indexOf(from)) ? sbb.HSG_STATION.id : null);
    if (others) st.km = Math.round(((st.km || 0) + km) * 10) / 10;
    st.together = (st.together || 0) + (others ? 1 : 0);
    if (zurichParts(sbb.stopTimes(from).dep).h < 8) st.early = (st.early || 0) + 1;
    if (j.wagon === 7) st.w7 = (st.w7 || 0) + 1;
    base.stats = st;
  }
  const rec = clean({ ...base, board, lastSeen: Date.now(), online: true });
  await S.store.set(`members/${meId()}`, rec);
  S.members[meId()] = rec;
  if (!existing) S.store.push('feed', { type: 'join', name: rec.name, intent: rec.intent, uid: meId(), ts: Date.now() });
  if (board) S.store.push('feed', { type: 'board', name: rec.intent === 'ride' ? 'Ein Mitglied' : rec.name, intent: rec.intent, uid: meId(), line: sbb.lineLabel(t), to: t.to, k: t.k, ts: Date.now() });
  S.j = null;
  confetti();
  toast(board ? `🚆 Eingestiegen in ${esc(sbb.lineLabel(t))} → ${esc(t.to)}` : '👋 Willkommen in der Community!', 'ok');
  location.hash = '#/heute';
}
 
// =============================== HEUTE ====================================
function vHeute() {
  const m = me(); if (!m) return '';
  const now = clock.now();
  const t = m.board ? trainFor(m.board.k) : null;
  const onTrain = t && sbb.trainEnd(t) > now - 30 * 60000;
  let head;
  if (onTrain) {
    const from = stopOf(t, m.board.from.id);
    head = `<header class="today">
      <div class="today-top"><span>${esc(dayLabel(now))} · <b data-clock></b></span><button class="pill-btn" data-act="alight">Aussteigen</button></div>
      <h1>${hm(from.d)} ${esc(from.n)} → ${esc(t.to)}</h1>
      <p>${lineBadge(t)} Gleis ${esc(from.pl || '–')} · ${delayTag(from)} · Ankunft ${hm(sbb.trainEnd(t))}${m.board.wagon ? ` · Wagen ${m.board.wagon}` : ''}</p>
      <div class="prog" data-prog="${esc(t.k)}"><div class="prog-track">${t.s.map((s, i) => `<i style="left:${(stopFrac(t, i) * 100).toFixed(2)}%" title="${esc(s.n)}"></i>`).join('')}<span class="prog-fill"></span><span class="prog-train">🚆</span></div>
        <div class="prog-ends"><small>${esc(t.s[0].n)}</small><small>${esc(t.s[t.s.length - 1].n)}</small></div></div>
      <p class="nextstop" data-nextstop="${esc(t.k)}"></p>
      <a class="today-map" href="#/karte" data-act="show-mine">Auf der Karte zeigen →</a>
    </header>`;
  } else {
    head = `<header class="today idle">
      <div class="today-top"><span>${esc(dayLabel(now))} · <b data-clock></b></span><span class="hi">Hoi ${esc(m.name.split(' ')[0])} 👋</span></div>
      <h1>Wohin fährst du heute?</h1>
      <p>Sag der Community, in welchem Zug du sitzt – 3 Taps.</p>
      <a class="btn light big" href="#/einsteigen">🚆 Einsteigen</a>
    </header>`;
  }
  let aboard = '';
  if (onTrain) {
    const p = pplOn(t.k).filter((x) => !S.blocked.includes(x.id));
    const c = countIntents(p);
    const matchIntent = m.intent === 'ride' ? null : m.intent;
    const peers = matchIntent ? p.filter((x) => x.intent === matchIntent && !x.me && x.wagon) : [];
    const seat = m.intent === 'ride' ? null : (p.find((x) => x.free && !x.me && x.wagon && x.intent === m.intent) || p.find((x) => x.free && !x.me && x.wagon && x.intent !== 'ride'));
    const joined = m.board.joining ? p.find((x) => x.id === m.board.joining) : null;
    const mw = peers.length ? +Object.entries(peers.reduce((a, x) => ((a[x.wagon] = (a[x.wagon] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1])[0][0] : null;
    const others = p.filter((x) => !x.me).length;
    aboard = `<section class="card" id="aboard">
      <div class="card-h"><h3>${p.length} Mitglied${p.length === 1 ? '' : 'er'} an Bord</h3>${mw ? `<small>${m.intent === 'learn' ? 'Lernende' : 'Zum Reden'} in Wagen ${mw}</small>` : ''}</div>
      <div class="chips">${c.learn ? chip('learn', c.learn) : ''}${c.talk ? chip('talk', c.talk) : ''}${c.ride ? chip('ride', c.ride) : ''}</div>
      ${peopleList(p, t)}
      ${!others ? '<p class="muted small">Noch niemand sonst. ' + (m.intent === 'ride' ? 'Dein Name bleibt verborgen.' : 'Wer zusteigt, sieht dich.') + ' Teile den Link mit Mitpendelnden!</p>' : ''}
      ${m.intent === 'ride' ? '<p class="muted small">🎧 Du fährst für dich. Andere sehen nur, dass ein Mitglied mitfährt.</p><button class="btn ghost big" data-act="open-up">Doch Gesellschaft? Auf «Reden» wechseln</button>' : `<div id="signals">
        ${joined ? `<div class="joined"><span class="grow">✓ <b>Du kommst dazu:</b> ${esc(joined.name)}${joined.wagon ? ` · Wagen ${joined.wagon}` : ''}</span><button class="link inline" data-act="seat-cancel">Doch nicht</button></div>`
          : seat ? `<button class="btn big" data-act="seat-join" data-id="${esc(seat.id)}">Komme dazu · ${esc(seat.name)}, Wagen ${seat.wagon}</button>` : ''}
        <button class="btn big ghost" data-act="seat-free">${m.board.free ? '✓ Platz frei · Wagen ' + m.board.wagon + ' (beenden)' : 'Platz frei neben mir'}</button></div>`}
      ${th('bki')}${th('models')}${th('network')}${th('socialproof')}
    </section>
    ${m.intent === 'ride' ? '' : chatBox(`train-${t.k}`, `Zug-Chat · ${sbb.lineLabel(t)} → ${t.to}`, 'Nur für Mitglieder in diesem Zug · schliesst 30 Min. nach Ankunft', 'comm', t)}`;
  }
  const trig = nextCommuteTrigger(m);
  const home = m.home;
  if (home && (S.deps.id !== home.id || Date.now() - S.deps.at > 60000) && !S.deps.loading) setTimeout(() => loadDeps(home), 10);
  const deps = home && S.deps.id === home.id ? S.deps.list.slice(0, 5) : [];
  return `${head}<div class="pad">
    ${aboard}
    ${trig ? `<section class="card trigger"><div class="card-h"><h3>🔔 ${esc(trig.title)}</h3></div><p>${trig.text}</p>
      <div class="row"><button class="btn small" data-act="notify">Erinnerung 10 Min. vorher</button><a class="btn small ghost" href="#/strecke">Zur Strecke</a></div>${th('hooked')}</section>` : ''}
    <a class="card ritual-mini" href="#/strecke"><span class="cal">📅</span><span class="grow"><b>Fester Lernzug · Dienstag 07:07</b><small>Vorschau: Ausbau ab Sept. 2027</small></span><span>›</span></a>
    ${home ? `<section class="card"><div class="card-h"><h3>Nächste Abfahrten ab ${esc(home.n)}</h3>${S.deps.loading ? '<span class="spin"></span>' : ''}</div>
      <div class="list deps compact">${deps.map((d) => { const s = stopOf(d, home.id); const p = pplOn(d.k); return `<button class="li dep ${sbb.touchesStGallen(d) ? 'hsg' : ''}" data-act="quick-board" data-k="${esc(d.k)}"><span class="time"><b>${hm(s.d)}</b>${delayTag(s)}</span><span class="grow">${lineBadge(d)} ${esc(d.to)}<small>Gleis ${esc(s.pl || '–')} · <span data-rel="${s.rd || s.d}"></span></small></span><span class="mini-ppl">${miniStack(p, false)}</span></button>`; }).join('') || '<p class="muted small">Lade …</p>'}</div></section>` : ''}
    ${gamCard(m, true)}
  </div>`;
}
function stopFrac(t, i) {
  let total = 0; const cum = [0];
  for (let k = 0; k < t.s.length - 1; k++) { total += haversineKm(t.s[k], t.s[k + 1]); cum.push(total); }
  return total ? cum[i] / total : 0;
}
function nextCommuteTrigger(m) {
  const days = m.days || [];
  const routeN = memberCount() - 1;
  if (days.length) return { title: 'Deine nächste Fahrt', text: `Hin ${esc(m.times?.hin || '')} · zurück ${esc(m.times?.zur || '')} – <b>${routeN} weitere Pendelnde</b> auf deiner Strecke. Wer fährt mit dir?` };
  return null;
}
 
function gamCard(m, compact) {
  if (!S.gam || m.gam === false) return compact ? '' : `<section class="card"><h3>Fortschritt</h3><p class="muted small">Gamification ist ausgeschaltet. Deine Fahrten zählen trotzdem für die Community.</p><button class="btn small ghost" data-act="toggle-gam">Wieder einschalten</button></section>`;
  const st = m.stats || {};
  const badges = badgesOf(m);
  const stage = stageOf(m);
  return `<section class="card gam">
    <div class="card-h"><h3>Deine gemeinsame Zeit</h3>${compact ? '<a href="#/profil" class="small">alle Badges ›</a>' : ''}</div>
    <div class="stats3"><div><b>${st.streak || 0}🔥</b><small>Pendeltage in Folge</small></div><div><b>${Math.round(st.km || 0)}</b><small>km gemeinsam</small></div><div><b>${st.rides || 0}</b><small>Fahrten</small></div></div>
    ${compact ? '' : `<div class="lifecycle">${['Beobachter:in', 'Mitpendelnde', 'Stammgast', 'Streckenhost'].map((s, i) => `<div class="lc ${i <= stage ? 'on' : ''}"><i></i><small>${s}</small></div>`).join('')}</div>
      <p class="muted small lc-note">${stageHint(m, stage)}${stage === 3 ? ' <a href="#/cockpit" class="link inline">Host-Cockpit öffnen →</a>' : ''}</p>${th('roles')}`}
    <div class="badges">${badges.slice(0, compact ? 4 : 99).map((b) => `<span class="badge ${b.on ? 'on' : ''}" title="${esc(b.desc)}"><i>${b.icon}</i><small>${esc(b.name)}</small></span>`).join('')}</div>
    ${compact ? '' : `${th('incentives')}${th('nudging')}${th('bestpractice')}`}
  </section>`;
}
const STAGE_NAMES = ['Beobachter:in', 'Mitpendelnde', 'Stammgast', 'Streckenhost'];
function stageOf(m) {
  const st = m?.stats || {};
  if (m?.role === 'host') return 3;
  if ((st.rides || 0) >= 5 || ((st.rides || 0) >= 3 && (st.msgs || 0) >= 3)) return 2;
  if ((st.rides || 0) >= 1 || (st.msgs || 0) >= 1) return 1;
  return 0;
}
function stageHint(m, stage) {
  const r = m.stats?.rides || 0;
  if (stage === 3) return 'Du bist Streckenhost – danke für deinen Einsatz auf der Strecke!';
  if (stage === 2) return 'Du bist Stammgast. Neue Streckenhosts werden vom Kernteam im Host-Cockpit ernannt.';
  if (stage === 1) return `Noch ${Math.max(1, 5 - r)} Fahrt${5 - r === 1 ? '' : 'en'} bis Stammgast. Neue Hosts werden später vom Kernteam angefragt.`;
  return 'Mitlesen ist jederzeit erlaubt. Nach der ersten Fahrt oder Nachricht wirst du Mitpendelnde.';
}
function badgesOf(m) {
  const st = m.stats || {};
  const refs = Object.values(S.members).filter((x) => x?.ref === meId()).length;
  const rsvp = Object.values(S.rsvp).some((e) => e && e[meId()]);
  return [
    { icon: '🎟️', name: 'Erste Fahrt', desc: 'Zum ersten Mal eingestiegen', on: (st.rides || 0) >= 1 },
    { icon: '🤝', name: 'Gemeinsam', desc: 'Mit anderen Mitgliedern im selben Zug', on: (st.together || 0) >= 1 },
    { icon: '7️⃣', name: 'Wagen-7-Stammgast', desc: 'In Wagen 7 eingestiegen (Lernzug)', on: (st.w7 || 0) >= 1 },
    { icon: '🌅', name: 'Frühaufsteher', desc: 'Vor 8 Uhr unterwegs', on: (st.early || 0) >= 1 },
    { icon: '💬', name: 'Stimme der Strecke', desc: 'Erste Nachricht geschrieben', on: (st.msgs || 0) >= 1 },
    { icon: '☕', name: 'Stammtisch', desc: 'Zum Stammtisch zugesagt', on: rsvp },
    { icon: '🌉', name: 'Brückenbauer', desc: 'Jemand ist über deinen Link beigetreten', on: refs >= 1 },
    { icon: '🔥', name: '5er-Streak', desc: '5 Pendeltage in Folge', on: (st.streak || 0) >= 5 },
    { icon: '🧭', name: 'Streckenhost', desc: 'Kümmert sich um die Strecke', on: m.role === 'host' },
  ].sort((a, b) => b.on - a.on);
}
 
// ---------------------------- Chat ----------------------------------------
const chatSubs = new Map();
function ensureChat(ch) {
  if (chatSubs.has(ch)) return;
  chatSubs.set(ch, S.store.onLast(`chat/${ch}`, 40, (v) => { S.chats[ch] = Object.entries(v || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => a.ts - b.ts); rerender(); }));
}
function allReports() {
  const map = new Map();
  for (const r of S.localReports) map.set(r.id, r);
  for (const r of S.reports) map.set(r.id, r);
  return [...map.values()].sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
}
function hiddenReasonFor(ch, msgId) {
  const hit = allReports().find((r) => r.ch === ch && r.msg === msgId && r.hidden);
  return hit ? (hit.reason || 'Netiquette') : null;
}
/** Beispielnachrichten: nur in der Anzeige, als «Demo» markiert, nie in der Datenbank */
function demoMsgs(ch, t) {
  if (!S.demo) return [];
  const now = nowTs();
  if (t) {
    const [a, b] = demoPassengers(t).filter((p) => p.intent !== 'ride');
    if (!a || !b) return [];
    const t0 = Math.min(sbb.stopTimes(t.s[a.b]).dep, clock.now()) - (clock.isLive || TOUR ? 0 : clock.now() - now);
    return [
      { id: 'd1', uid: a.id, name: a.name, host: a.role === 'host', text: `Wagen ${a.wagon}, neben mir ist noch Platz.`, ts: t0 - 4 * 60000, demo: true },
      { id: 'd2', uid: b.id, name: b.name, text: 'Steige gleich ein. Bis nachher!', ts: t0 - 2 * 60000, demo: true },
      ...(S.demoReplies[ch] || []),
    ];
  }
  const z = zurichParts(now); const y = now - (z.h * 60 + z.m) * 60000 - 6 * 3600e3; // gestern, 18 Uhr
  return [
    { id: 'd1', uid: 'demo-mara', name: 'Mara K.', host: true, text: `Stammtisch: ${SETTINGS.stammtisch.when}, Gleis 3. Wer kommt?`, ts: y + 12 * 60000, demo: true },
    { id: 'd2', uid: 'demo-lea', name: 'Lea S.', text: 'Ich! Bringe Noah mit.', ts: y + 21 * 60000, demo: true },
    { id: 'd4', uid: 'demo-liam', name: 'Liam O.', text: 'Hat jemand Lust, Statistik zu lernen? Bin so lost 😭', ts: y + 34 * 60000, demo: true },
    { id: 'd5', uid: 'demo-fabio', name: 'Fabio N.', text: 'Ich! Sitze morgen in Wagen 7, komm dazu.', ts: y + 37 * 60000, demo: true },
    { id: 'd6', uid: 'demo-mod', name: 'Mitglied', text: '', hid: 'Respektlos / beleidigend', ts: y + 52 * 60000, demo: true },
    { id: 'd7', uid: 'demo-mara', name: 'Mara K.', host: true, text: 'Heute 6 Min. Verspätung wegen Stellwerkstörung in Wil :/', ts: y + 61 * 60000, demo: true },
    { id: 'd8', uid: 'demo-gianluca', name: 'Gianluca R.', text: 'Danke fürs Update! Dann hole ich noch schnell einen Kaffee.', ts: y + 62 * 60000, demo: true },
    { id: 'd3', uid: 'demo-jonas', name: 'Jonas S.', text: 'Tipp: Ab Winterthur wird es voll. Schreibt im Zug-Chat, wo ihr sitzt.', ts: y + 74 * 60000, demo: true },
    { id: 'd9', uid: 'demo-sophie', name: 'Sophie E.', text: 'Hat jemand morgen im IC 5 ein MacBook-Ladekabel dabei?', ts: y + 83 * 60000, demo: true },
  ];
}
function chatBox(ch, title, sub, theoryId, t = null) {
  ensureChat(ch);
  const msgs = [...(S.chats[ch] || []), ...demoMsgs(ch, t)].sort((a, b) => a.ts - b.ts).filter((x) => !S.blocked.includes(x.uid));
  const inputId = `chat-in-${ch.replace(/[^a-z0-9]/gi, '').slice(0, 30)}`;
  return `<section class="card chat" id="chat-${esc(ch)}">
    <div class="card-h"><h3>${esc(title)}</h3></div>${sub ? `<p class="muted small">${esc(sub)}</p>` : ''}
    <div class="msgs" data-keep-scroll="${esc(ch)}">${msgs.map((x) => {
      const hid = x.hid || hiddenReasonFor(ch, x.id);
      const timeStr = ch.startsWith('train') ? hm(x.ts) : fmtChatTime(x.ts, nowTs());
      if (hid) {
        return `<div class="msg moderated"><div><small>Moderation · ${esc(timeStr)}${x.demo ? ' ' + demoTag : ''}</small><p class="muted small">Beitrag ausgeblendet (Grund: ${esc(hid)})</p></div></div>`;
      }
      return `<div class="msg ${x.uid === meId() ? 'mine' : ''}">${x.uid === meId() ? '' : `<span class="av sm" style="--c:${colorFor(x.name)}">${esc(initials(x.name))}</span>`}<div><small>${esc(x.name)}${x.host ? ' · Host' : ''} · ${esc(timeStr)}${x.demo ? ' ' + demoTag : ''}</small><p>${esc(x.text)}</p></div>${x.uid !== meId() ? `<button class="flag" data-act="report" data-ch="${esc(ch)}" data-id="${esc(x.id)}" data-uid="${esc(x.uid)}" title="Melden / blockieren">⚑</button>` : ''}</div>`;
    }).join('') || '<p class="muted small empty">Noch keine Nachrichten. Sag Hoi! 👋</p>'}</div>
    <form class="chat-in" data-act="send" data-ch="${esc(ch)}"><input id="${inputId}" maxlength="500" placeholder="Nachricht an ${ch.startsWith('train') ? 'den Zug' : 'die Strecke'} …" autocomplete="off"><button class="send" aria-label="Senden">›</button></form>
    ${theoryId ? th(theoryId) : ''}${th('ai')}
  </section>`;
}
async function sendChat(ch, input) {
  const text = input.value.trim();
  if (!text || !me()) return;
  input.value = '';
  postChat(ch, text);
}
function postChat(ch, text) {
  const m = me();
  S.store.push(`chat/${ch}`, clean({ uid: meId(), name: m.name, text: text.slice(0, 500), ts: nowTs(), host: m.role === 'host' || undefined }));
  const st = { ...(m.stats || {}) }; st.msgs = (st.msgs || 0) + 1;
  S.store.update(`members/${meId()}`, { stats: st });
  if (ch.startsWith('route')) S.store.push('feed', { type: 'msg', name: m.name, uid: meId(), ts: Date.now() });
}
 
// =============================== KARTE ====================================
function countActiveTrains() { return [...S.people.values()].filter((l) => l.length).length; }
function vKarte() {
  const ppl = [...S.people.values()].reduce((a, l) => a + l.length, 0);
  return `<div class="map-ui${me() ? '' : ' map-guest'}">
    <div class="map-top">
      <div class="glass stat map-exp"><b>Vorschau</b><small>Ausbau ab Sept. 2027</small></div>
      <div class="glass stat"><b data-clock></b><small>${clock.isLive ? 'Live' : esc(clock.scenario.label)}</small></div>
      <div class="glass stat"><b>${countActiveTrains()}</b><small>Züge mit Mitgliedern</small></div>
      <div class="glass stat"><b>${ppl}</b><small>an Bord</small></div>
      <div id="map-status" class="glass status">${mapStatusHTML()}</div>
    </div>
    <div class="map-bot">
    <div class="map-tools">
      <button class="glass tool ${S.onlyPpl ? 'on' : ''}" data-act="only-ppl" title="Nur Züge mit Mitgliedern zeigen" aria-pressed="${!!S.onlyPpl}">👥<small>Nur Mitglieder</small></button>
      <button class="glass tool ${S.demo ? 'on' : ''}" data-act="toggle-demo" title="Erfundene Demo-Pendler ein- oder ausblenden" aria-pressed="${!!S.demo}">🧪<small>Demo-Pendler</small></button>
      ${me()?.board ? '<button class="glass tool" data-act="show-mine" title="Zu meinem Zug springen">📍<small>Mein Zug</small></button>' : ''}
      <button class="glass tool" data-act="fit-home" title="Pilotstrecke Zürich – St. Gallen zeigen">🎯<small>Zürich–<br>St. Gallen</small></button>
      <button class="glass tool" data-act="fit-ch" title="Ganze Schweiz zeigen">🇨🇭<small>Ganze Schweiz</small></button>
    </div>
    <div class="legend glass"><span><i class="lg lg-long"></i>Fernverkehr</span><span><i class="lg lg-reg"></i>S-Bahn</span><span><i class="lg lg-learn"></i>lernen</span><span><i class="lg lg-talk"></i>reden</span><span><i class="lg lg-ride"></i>mitfahren</span><span class="lg-demo"><b class="demo-tag${S.demo ? '' : ' off'}">Demo-Pendler ${S.demo ? 'an' : 'aus'}</b></span></div>
    </div>
    ${!me() ? '<a class="btn big map-cta" href="#/join">Jetzt beitreten</a>' : ''}
  </div>`;
}
function mapStatusHTML() {
  if (S.netLoading) return `<span class="spin"></span> Fahrplan ${Math.round(S.netProgress * 100)} %`;
  if (S.netError && !S.trains.size) return `⚠️ ${esc(S.netError)} <button class="link" data-act="net-retry">neu laden</button>`;
  const n = [...S.trains.values()].filter((t) => sbb.isActive(t)).length;
  return `<span class="dot ok"></span>${n} Züge live`;
}
function rerenderMapStatus() { const el = $('#map-status'); if (el) el.innerHTML = mapStatusHTML(); const b = $('#b-net'); if (b) b.innerHTML = mapStatusHTML(); }
 
function openTrain(k) {
  S.sel = k; recompute();
  const t = trainFor(k); if (!t) return;
  const p = pplOn(k);
  const pos = sbb.positionOf(t);
  const nextIdx = pos.state === 'moving' ? pos.idx + 1 : pos.idx;
  const inThisTrain = me()?.board?.k === k;
  const showPeople = inThisTrain || S.route === 'cockpit';
  const canBoard = me() && !inThisTrain && pos.state !== 'arrived';
  const c = countIntents(p);
  sheet(`<div class="sheet-h">${lineBadge(t)}<h3>→ ${esc(t.to)}</h3><button class="x" data-act="close-sheet">×</button></div>
    <p class="muted" data-nextstop="${esc(t.k)}"></p>
    <div class="prog small" data-prog="${esc(t.k)}"><div class="prog-track">${t.s.map((s, i) => `<i style="left:${(stopFrac(t, i) * 100).toFixed(2)}%"></i>`).join('')}<span class="prog-fill"></span><span class="prog-train">🚆</span></div><div class="prog-ends"><small>${esc(t.s[0].n)}</small><small>${esc(t.s[t.s.length - 1].n)}</small></div></div>
    ${p.length
      ? `<div class="chips">${c.learn ? chip('learn', c.learn) : ''}${c.talk ? chip('talk', c.talk) : ''}${c.ride ? chip('ride', c.ride) : ''}</div>${showPeople ? peopleList(p, t) : `<p class="muted small">🔒 <b>${p.length} Mitglied${p.length > 1 ? 'er' : ''} an Bord.</b> Aus Datenschutzgründen siehst du Namen erst, wenn du selbst in diesem Zug eingecheckt bist.</p>`}`
      : '<p class="muted">Noch keine Mitglieder in diesem Zug.</p>'}
    <details class="stops"><summary>Alle Halte (${t.s.length})</summary><ol>${t.s.map((s, i) => `<li class="${i < nextIdx ? 'past' : ''}"><b>${hm(s.a || s.d)}</b> ${esc(s.n)} ${(s.dl || 0) > 0 ? `<span class="late">+${s.dl}'</span>` : ''}</li>`).join('')}</ol></details>
    ${canBoard ? `<button class="btn big" data-act="board-here" data-k="${esc(k)}" data-i="${Math.min(nextIdx, t.s.length - 2)}">Ich sitze in diesem Zug</button>` : ''}
    ${th('info')}${th('governance')}`);
  tickLive();
}
 
// =============================== STRECKE ==================================
const WAITLIST_ROUTES = [
  { id: 'vae', line: 'VAE', name: 'Luzern – Rapperswil – St. Gallen', base: 19, goal: 25 },
  { id: 'rheintal', line: 'IR 13', name: 'Chur – Buchs – St. Gallen', base: 14, goal: 25 },
  { id: 'bodensee', line: 'RE / S1', name: 'Konstanz – Kreuzlingen – St. Gallen', base: 11, goal: 25 },
];
function vStrecke() {
  const real = Object.values(S.members).filter(Boolean);
  const members = memberCount();
  const hosts = Object.entries(S.members).filter(([u, m]) => m && roleOf(u, m) === 'host').length + (S.demo ? DEMO_ROUTE_BASE.hosts : 0);
  const ritual = S.rsvp[SETTINGS.ritual.id] || {};
  const ritualN = Object.keys(ritual).length + (S.demo ? DEMO_ROUTE_BASE.ritual : 0);
  const inRitual = !!ritual[meId()];
  const stt = S.rsvp[SETTINGS.stammtisch.id] || {};
  const yes = Object.values(stt).filter((v) => v === 'yes').length + (S.demo ? 6 : 0);
  const maybe = Object.values(stt).filter((v) => v === 'maybe').length + (S.demo ? 4 : 0);
  const my = stt[meId()];
  const now = clock.now();
  const moving = [...S.people.entries()].filter(([k]) => { const t = S.trains.get(k); return t && sbb.touchesStGallen(t) && sbb.isActive(t, now); }).reduce((a, [, l]) => a + l.length, 0);
  const goal = SETTINGS.criticalMassGoal;
  const pct = Math.min(100, Math.round((members / goal) * 100));
  return `<header class="route-h"><small>STRECKENGRUPPE · PILOT</small><h1>${esc(SETTINGS.pilotRoute.name)}</h1>
    <div class="route-stats"><span><b>${members}</b> Mitglieder</span><span><b>${hosts}</b> Hosts</span><span><b>${moving}</b> jetzt unterwegs</span></div></header>
  <div class="pad">
    <section class="card cm"><div class="card-h"><h3>Kritische Masse</h3><small>${members} / ${goal} Mitglieder</small></div>
      <div class="meter"><span style="width:${pct}%"></span><i style="left:100%"></i></div>
      <p class="muted small">${pct >= 100 ? 'Ziel erreicht – die Strecke trägt sich selbst. Zeit für die nächste Strecke!' : `Noch ${goal - members} bis zur Zielgrösse (ca. 30 % regelmässig aktiv nach 70-20-10). Jede Person mehr macht jede Fahrt wertvoller.`}</p>
      <button class="btn small ghost" data-act="invite">🌉 Mitpendelnde einladen</button>${th('criticalmass')}${th('viral')}${th('marketing')}${th('influencer')}</section>
    <section class="card" id="warteliste">
      <div class="card-h"><h3>Warteliste für weitere Strecken</h3>${AUSBAU}</div>
      <p class="muted small">Neue Strecken starten erst ab 25 Interessierten (lokale kritische Masse).</p>
      <div class="wl">${WAITLIST_ROUTES.map((r) => {
        const on = S.waitlist.includes(r.id);
        const n = r.base + (on ? 1 : 0);
        return `<div class="wl-item">
          <div class="grow"><b><span class="line ${/^(VAE|IC|IR)\b/.test(r.line) ? 'line-long' : 'line-reg'}">${esc(r.line)}</span> ${esc(r.name)}</b>
          <div class="meter wl-m"><span style="width:${Math.min(100, Math.round((n / r.goal) * 100))}%"></span></div>
          <small class="muted">${n} / ${r.goal} für Streckenstart</small></div>
          <button class="btn small ${on ? '' : 'ghost'}" data-act="waitlist" data-id="${r.id}">${on ? '✓ Vorgemerkt' : 'Vormerken'}</button>
        </div>`;
      }).join('')}</div>${th('ikea')}
    </section>
    <section class="card ritual"><div class="card-h"><small class="eyebrow">RITUAL · JEDE WOCHE</small>${AUSBAU}</div>
      <h3>${esc(SETTINGS.ritual.title)}</h3><p class="muted small">Host: ${esc(SETTINGS.ritual.host)} · ${esc(SETTINGS.ritual.note)}</p>
      <div class="stack">${['Mara K.', 'Lea S.', ...Object.keys(ritual).map((u) => S.members[u]?.name || '?')].slice(0, 6).map((n) => `<span class="av sm" style="--c:${colorFor(n)}">${esc(initials(n))}</span>`).join('')}<small>${inRitual ? 'Du und ' + (ritualN - 1) : ritualN} dabei</small></div>
      <button class="btn ${inRitual ? 'ghost' : ''}" data-act="ritual">${inRitual ? '✓ Ich bin dabei' : 'Beim Lernzug mitmachen'}</button>${th('coldstart')}${th('soc')}</section>
    <section class="card" id="stammtisch"><small class="eyebrow">NÄCHSTER STAMMTISCH</small><h3>${esc(SETTINGS.stammtisch.when)} · ${esc(SETTINGS.stammtisch.where)}</h3>
      <p class="muted small">${esc(SETTINGS.stammtisch.note)}</p>
      <div class="row"><button class="btn ${my === 'yes' ? '' : 'ghost'}" data-act="rsvp" data-v="yes">${my === 'yes' ? '✓ ' : ''}Ich komme</button><button class="btn ${my === 'maybe' ? '' : 'ghost'}" data-act="rsvp" data-v="maybe">Vielleicht</button></div>
      <p class="muted small">${yes} kommen · ${maybe} vielleicht</p>${th('network')}</section>
    <section class="card rules"><h3>📜 Netiquette der Strecke</h3><ol><li>Respekt im Chat <b>und</b> im Zug.</li><li>«Nur mitfahren» heisst: in Ruhe lassen.</li><li>Kein Live-Standort, nur «welcher Zug».</li><li>Probleme melden: an Streckenhosts <b>und</b> an das Kernteam.</li><li>Nur eigene oder frei lizenzierte Unterlagen teilen.</li></ol>${th('governance')}${th('empowerment')}${th('cues')}</section>
    ${chatBox(`route-${SETTINGS.pilotRoute.id}`, 'Gruppe', 'Asynchron planen: Wer kommt morgen? Wo hat\'s Platz?', 'comm')}
  </div>`;
}
 
// =============================== PROFIL ===================================
function vProfil() {
  const m = me(); if (!m) return '';
  const d = m.days || [];
  return `<header class="prof-h"><span class="av xl" style="--c:${colorFor(m.name)}">${esc(initials(m.name))}</span><div><h1>${esc(m.name)}</h1><p>${esc(m.program)} · ${m.sem}. Semester${m.role === 'host' ? ' · <span class="host">Streckenhost</span>' : ''}</p><small class="ver">✓ Demo-Login (HSG-Verifizierung im Pilot per @student.unisg.ch)</small></div></header>
  <div class="pad">
    <section class="card"><h3>Mein Pendelprofil</h3>
      <div class="kv"><span>Heimatbahnhof</span><b>${esc(m.home?.n || '–')}</b></div>
      <p class="muted small">MEINE TAGE</p>
      <div class="days">${['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((x, i) => `<button class="day ${d.includes(i + 1) ? 'on' : ''}" data-act="day" data-v="${i + 1}">${x}</button>`).join('')}</div>
      <div class="row2 even"><label class="fld"><span>Hin</span><input id="p-hin" type="time" value="${esc(m.times?.hin || '07:07')}"></label><label class="fld"><span>Zurück</span><input id="p-zur" type="time" value="${esc(m.times?.zur || '16:53')}"></label></div>
      <p class="muted small">MEINE ABSICHT IM ZUG</p>
      <div class="intents" id="p-absicht">${Object.entries(INTENTS).map(([k, v]) => `<button class="intent ${m.intent === k ? 'on' : ''}" data-act="p-intent" data-v="${k}"><span class="ic">${v.icon}</span><span><b>${v.label}</b><small>${v.desc}</small></span><i class="radio"></i></button>`).join('')}</div>
      <button class="btn" data-act="p-save">Speichern</button>${th('socialgraph')}
    </section>
    ${gamCard(m, false)}
    <section class="card cp-card"><h3>🧭 Host-Cockpit</h3>
      <p class="muted">Der Arbeitsplatz für Streckenhosts und Kernteam. Sie sehen hier auf einen Blick, wie es der Community geht und wer Unterstützung braucht.</p>
      <ul><li><b>Begrüssen:</b> neue Mitglieder innert 24 Stunden</li><li><b>Meldungen prüfen:</b> gemeldete Nachrichten ansehen und entscheiden</li><li><b>Hosts ernennen:</b> aktive Mitglieder zu Hosts machen</li><li><b>Überblick:</b> Live-Karte, Kennzahlen und Aktivitäten</li></ul>
      <a class="btn big ghost" href="#/cockpit">Host-Cockpit öffnen</a>
      <p class="muted small">Im Mock-up für alle offen, damit man es ansehen kann. Im Pilot haben nur Hosts und Kernteam Zugang.</p>
    </section>
    <section class="card"><h3>Einstellungen</h3>
      ${toggleRow('toggle-theory', S.theory, 'Theorie-Ebene «Warum so?»', 'Zeigt bei jeder Funktion das Kurskonzept dahinter')}
      ${toggleRow('toggle-demo', S.demo, 'Demo-Pendler anzeigen', 'Simulierte, klar markierte Personen auf echten Zügen')}
      ${toggleRow('toggle-gam', S.gam && m.gam !== false, 'Gamification', 'Streaks & Badges – jederzeit abschaltbar')}
      <div class="row wrap"><button class="btn small ghost" data-act="tour">👋 Rundgang</button><a class="btn small ghost" href="#/theorie">🎓 Alle Konzepte</a><button class="btn small ghost" data-act="scenario">${clock.isLive ? '⏩ Szenario «Lea, Di 07:07»' : '⏹ Szenario beenden'}</button><button class="btn small ghost" data-act="invite">🌉 Einladen</button></div>
    </section>
    <section class="card"><h3>Datenschutz</h3><p class="muted small">Gespeichert: Vorname, Initiale, Studiengang, Semester, Absicht, Heimatbahnhof, aktueller Zug & Wagen, deine Chatnachrichten. <b>Nicht</b> gespeichert: GPS-Position, Kontakte, Telefonnummer. Auf der Karte erscheinen fremde Züge nur als Anzahl – Namen erst, wenn du im selben Zug sitzt. Speicherort: ${S.store.mode === 'firebase' ? 'Firebase (EU-Rechenzentrum)' : 'nur dieses Gerät'}.</p>
      <button class="btn small danger" data-act="delete-me">Mein Konto & alle Daten löschen</button>${th('governance')}</section>
    <p class="foot">Campus Commuters · Gruppe 8 · Community Management HS26 · <span id="mode-badge2">${S.store.mode === 'firebase' ? 'Live-Backend' : 'Lokaler Modus'}</span></p>
  </div>`;
}
const toggleRow = (act, on, title, desc) => `<button class="toggle-row" data-act="${act}"><span class="grow"><b>${title}</b><small>${desc}</small></span><i class="sw ${on ? 'on' : ''}"></i></button>`;
 
// =============================== THEORIE ==================================
function vTheorie() {
  const by = {};
  for (const [id, c] of Object.entries(THEORY)) (by[c.chapter] ||= []).push([id, c]);
  const total = Object.keys(THEORY).length;
  const chKeys = Object.keys(CHAPTERS).filter((ch) => by[ch]?.length);
  const allOpen = chKeys.every((ch) => S.thOpen.has(ch));
  return `<header class="route-h"><small>«WARUM SO?» · ${total} KURSKONZEPTE</small><h1>Theorie hinter der App</h1><p>Jede Funktion ist auf ein Konzept aus dem Kurs Community Management (HS26) zurückgeführt – deckungsgleich zur 6-teiligen Struktur der schriftlichen Gruppenarbeit.</p></header>
  <div class="pad">
    <div class="th-bar">
      <small class="muted">Kapitel antippen zum Aufklappen</small>
      <button class="btn small ghost" data-act="th-toggle-all">${allOpen ? 'Alle zuklappen' : 'Alle aufklappen'}</button>
    </div>
    ${chKeys.map((ch) => {
      const open = S.thOpen.has(ch);
      const list = by[ch];
      return `<section class="th-ch ${open ? 'open' : ''}">
        <button class="th-ch-btn" data-act="th-ch" data-ch="${ch}" aria-expanded="${open}">
          <span class="th-num">${ch}</span>
          <span class="grow"><b>${esc(CHAPTERS[ch])}</b><small>${list.length} Konzept${list.length === 1 ? '' : 'e'}</small></span>
          <i class="th-chev" aria-hidden="true">›</i>
        </button>
        ${open ? `<div class="th-ch-body">${list.map(([id, c]) => theoryCard(id, c)).join('')}</div>` : ''}
      </section>`;
    }).join('')}
    ${me() ? '<a class="btn big ghost" href="#/cockpit">🧭 Zum Host-Cockpit</a>' : '<a class="btn big" href="#/join">Jetzt beitreten</a>'}
  </div>`;
}
const theoryCard = (id, c) => `<article class="card theory" id="t-${id}"><small class="eyebrow">${esc(c.src)}</small><h3>${esc(c.title)}</h3><p>${esc(c.theory)}</p><div class="here"><b>So in der App:</b> ${esc(c.here)}</div></article>`;
 
// ============================ HOST-COCKPIT ================================
function newMembersToGreet() {
  const cutoff = Date.now() - 24 * 3600e3;
  const list = Object.entries(S.members)
    .filter(([uid, m]) => m && uid !== meId() && (m.joinedAt || 0) >= cutoff && !S.greeted.includes(uid))
    .map(([uid, m]) => ({ id: uid, name: m.name, info: `${m.program || 'HSG'} · neu`, demo: false }));
  if (S.demo && !S.greeted.includes('demo-noah')) {
    list.push({ id: 'demo-noah', name: 'Noah M.', info: 'Assessment · Winterthur', demo: true });
  }
  return list.slice(0, 3);
}
 
function hostCandidates() {
  const real = Object.entries(S.members)
    .filter(([, m]) => m && m.name)
    .map(([uid, m]) => {
      const role = roleOf(uid, m);
      const eff = { ...m, role };
      const score = (m.stats?.msgs || 0) * 2 + (m.stats?.rides || 0) + (uid === meId() ? 0.5 : 0);
      return { uid, name: m.name, role, stage: STAGE_NAMES[stageOf(eff)], info: `${m.program || 'HSG'} · ${STAGE_NAMES[stageOf(eff)]}`, score, me: uid === meId(), demo: false };
    })
    .sort((a, b) => (b.role === 'host') - (a.role === 'host') || b.score - a.score);
  if (S.demo && real.length < 3) {
    const leaRole = S.hostOverrides['demo-lea'] || 'member';
    real.push({ uid: 'demo-lea', name: 'Lea S.', role: leaRole, stage: leaRole === 'host' ? 'Streckenhost' : 'Stammgast', info: `MBI · ${leaRole === 'host' ? 'Streckenhost' : 'Stammgast'}`, score: 0, me: false, demo: true });
  }
  return real.slice(0, 4);
}
 
function vCockpit() {
  const toGreet = newMembersToGreet();
  const reps = allReports();
  const openReps = reps.filter((r) => !r.status || r.status === 'open');
  const doneReps = reps.filter((r) => r.status && r.status !== 'open');
  const repDone = S.demoReportDone;
  const cands = hostCandidates();
  const exitHref = me() ? '#/heute' : '#/join';
  return `<div class="beamer cockpit">
    <aside class="b-panel glass-dark">
      <div class="b-brand">
        <img src="assets/logo.svg" alt="">
        <div class="grow"><h1>Host-Cockpit</h1><p>Campus Commuters · Pilot ZH–SG</p></div>
        <a class="c-back" href="${exitHref}">← App</a>
      </div>
 
      <div class="c-scroll">
        <div class="c-sec-h"><small>ERFOLGSKREISLAUF · KENNZAHLEN (INTERN)</small>${S.demo ? demoTag : ''}</div>
        <div class="c-kpi4">
          <div><b id="c-members">0</b><small>Mitglieder</small></div>
          <div><b id="c-rides">0</b><small>«Mitgefahren» / Wo.</small></div>
          <div><b id="c-ret">–</b><small>Wiederkehr 4 Wo.</small></div>
          <div><b id="c-hosts">0</b><small>Streckenhosts</small></div>
        </div>
 
        <div class="b-cm">
          <div class="card-h"><small>Kritische Masse Pilotstrecke</small><small id="b-cm-txt"></small></div>
          <div class="meter"><span id="b-cm" style="width:0"></span></div>
        </div>
 
        <div class="b-grid">
          <div><b id="b-trains">0</b><small>Züge mit Mitgliedern</small></div>
          <div><b id="b-board">0</b><small>gerade an Bord</small></div>
        </div>
        <div class="b-intents" id="b-intents"></div>
 
        <div class="c-mod">
          <div class="c-sec-h"><small>MODERATION · 24-H-BEGRÜSSUNG</small><small class="c-hint">44 → 56 % Wiederkehr</small></div>
          ${toGreet.length
            ? toGreet.map((u) => `<div class="c-row"><span class="grow"><b>${esc(u.name)}</b>${u.demo ? ' ' + demoTag : ''}<small>${esc(u.info)}</small></span><button class="c-pill" data-act="c-greet" data-id="${esc(u.id)}" data-name="${esc(u.name)}">👋 Begrüssen</button></div>`).join('')
            : '<div class="c-row"><small class="c-ok">✓ Alle neuen Mitglieder innert 24 h begrüsst</small></div>'}
        </div>
 
        <div class="c-mod">
          <div class="c-sec-h"><small>GOVERNANCE · MELDUNGEN (${openReps.length} OFFEN)</small><span class="c-ai-tag" title="Erst ab Ausbau Stufe 2 geplant">KI ab Stufe 2</span></div>
          ${openReps.map((r) => `<div class="c-row">
            <span class="grow"><b>${esc(r.reason)}</b>${r.author ? ` · ${esc(r.author)}` : ''}${r.demo ? ' ' + demoTag : ''}<small>${esc(r.chLabel || (r.ch?.startsWith('train') ? 'Zug-Chat' : 'Streckengruppe'))} · ${esc(fmtChatTime(r.ts))}${r.text ? ` · «${esc(r.text.slice(0, 48))}${r.text.length > 48 ? '…' : ''}»` : ''}</small></span>
            <button class="c-pill warn" data-act="c-review" data-id="${esc(r.id)}">Prüfen</button>
          </div>`).join('')}
          ${doneReps.slice(0, 2).map((r) => `<div class="c-row"><small class="c-ok">✓ ${esc(r.reason)} · ${esc(r.status)}</small></div>`).join('')}
          ${S.demo && !openReps.length ? (repDone
            ? `<div class="c-row"><small class="c-ok">✓ Demo-Fall erledigt (${esc(repDone)})</small><button class="c-pill ghost" data-act="c-rep-reset">Zurücksetzen</button></div>`
            : `<div class="c-row"><span class="grow"><b>Mögliche Beleidigung</b> ${demoTag}<small>Zug-Chat · Kontext durch Host prüfen</small></span><button class="c-pill warn" data-act="c-review" data-id="demo">Prüfen</button></div>`) : ''}
          ${!openReps.length && !S.demo ? '<div class="c-row"><small class="c-ok">✓ Keine offenen Meldungen</small></div>' : ''}
          ${S.reportsDenied ? '<small class="c-note">Hinweis: Neue database.rules.json in Firebase veröffentlichen, damit Meldungen anderer Geräte hier live erscheinen (im Pilot per RLS nur für Hosts & Kernteam).</small>' : '<small class="c-note">Jeder Eingriff wird begründet; Ausschluss & Einspruch entscheidet das Kernteam.</small>'}
        </div>
 
        <div class="c-mod">
          <div class="c-sec-h"><small>ROLLEN · HOST-ERNENNUNG (KERNTEAM)</small><small class="c-hint">intern · kein Ranking</small></div>
          ${cands.length
            ? cands.map((u) => `<div class="c-row">
                <span class="grow"><b>${esc(u.name)}${u.me ? ' <span class="you">du</span>' : ''}${u.role === 'host' ? ' <span class="host">Host</span>' : ''}${u.demo ? ' ' + demoTag : ''}</b><small>${esc(u.info)}</small></span>
                <button class="c-pill ${u.role === 'host' ? 'ghost' : ''}" data-act="c-host" data-uid="${esc(u.uid)}" data-name="${esc(u.name)}" data-demo="${u.demo ? '1' : ''}">${u.role === 'host' ? 'Entziehen' : '🧭 Ernennen'}</button>
              </div>`).join('')
            : '<div class="c-row"><small class="muted">Noch keine Mitglieder registriert.</small></div>'}
        </div>
 
        <div class="c-sec-h"><small>AKTIVITÄTEN · CHRONOLOGISCH</small></div>
        <div class="b-feed" id="b-feed"></div>
      </div>
 
      <div class="b-foot"><span data-clock></span> · ${S.store.mode === 'firebase' ? '<span><span class="dot ok"></span>Live-Sync</span> · ' : '<span><span class="dot warn"></span>Lokal</span> · '}<span id="b-net">${mapStatusHTML()}</span>${S.demo ? ' · <span class="demo-tag">Demo an</span>' : ''}${clock.isLive ? '' : ` · <b>${esc(clock.scenario.label)}</b>`}</div>
    </aside>
    <div class="b-keys glass-dark">
      <button class="c-key" data-act="toggle-demo"><b>D</b> Demo</button>
      <button class="c-key" data-act="c-scenario"><b>S</b> Szenario Di 07:07</button>
      <button class="c-key" data-act="c-fit-pilot"><b>Z</b> Pilot</button>
      <button class="c-key" data-act="c-fit-ch"><b>C</b> Schweiz</button>
      <a class="c-key" href="#/theorie"><b>🎓</b> Theorie</a>
      <a class="c-key" href="${exitHref}"><b>Esc</b> App</a>
    </div>
  </div>`;
}
function joinUrl() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
function cockpitStats() {
  const realEntries = Object.entries(S.members).filter(([, m]) => Boolean(m));
  const realList = realEntries.map(([, m]) => m);
  const real = realList.length;
  const members = real + (S.demo ? DEMO_ROUTE_BASE.members : 0);
  const hosts = realEntries.filter(([u, m]) => roleOf(u, m) === 'host').length + (S.demo ? DEMO_ROUTE_BASE.hosts : 0);
  const realRides = realList.reduce((a, m) => a + (m.stats?.together || m.stats?.rides || 0), 0);
  const rides = realRides + (S.demo ? DEMO_ROUTE_BASE.weeklyRides : 0);
  const repeatReal = real ? Math.round((realList.filter((m) => (m.stats?.rides || 0) >= 2).length / real) * 100) : 0;
  const ret = S.demo ? DEMO_ROUTE_BASE.retentionPct : repeatReal;
 
  const cmEl = $('#c-members'); if (!cmEl) return;
  if (+cmEl.dataset.v !== members) { cmEl.dataset.v = members; cmEl.textContent = members; cmEl.classList.remove('bump'); void cmEl.offsetWidth; cmEl.classList.add('bump'); }
  $('#c-rides').textContent = rides;
  $('#c-ret').textContent = `${ret} %`;
  $('#c-hosts').textContent = hosts;
 
  const lists = [...S.people.values()];
  $('#b-trains').textContent = lists.filter((l) => l.length).length;
  const all = lists.flat();
  $('#b-board').textContent = all.length;
  const c = countIntents(all); const n = all.length || 1;
  $('#b-intents').innerHTML = ['talk', 'learn', 'ride'].map((k) => `<div class="bi"><span style="width:${(c[k] / n) * 100}%;background:${INTENTS[k].color}"></span><small>${INTENTS[k].icon} ${c[k]} ${INTENTS[k].verb}</small></div>`).join('');
  $('#b-cm').style.width = `${Math.min(100, (members / SETTINGS.criticalMassGoal) * 100)}%`;
  $('#b-cm-txt').textContent = `${members} / ${SETTINGS.criticalMassGoal} Mitglieder`;
}
function renderFeed() {
  const el = $('#b-feed'); if (!el) return;
  const top = el.scrollTop;
  const txt = (f) => ({
    join: `👋 <b>${esc(f.name)}</b> ist beigetreten`,
    board: `🚆 <b>${esc(f.intent === 'ride' ? 'Ein Mitglied' : f.name)}</b> ${f.intent === 'ride' ? 'fährt mit' : 'sitzt'} in ${esc(f.line)} → ${esc(f.to)}`,
    rsvp: `☕ <b>${esc(f.name)}</b> kommt zum Stammtisch`,
    msg: `💬 <b>${esc(f.name)}</b> schreibt im Streckenchat`,
    ritual: `📅 <b>${esc(f.name)}</b> macht beim Lernzug mit`,
    report: `⚑ Neue Meldung (${esc(f.reason || 'Netiquette')})`,
    host: `🧭 <b>${esc(f.name)}</b> ist jetzt Streckenhost`,
  }[f.type] || '');
  const sorted = [...S.feed].sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0));
  el.innerHTML = sorted.map((f) => { const age = Date.now() - f.ts; return `<div class="fi ${age >= -5000 && age < 8000 ? 'new' : ''}"><span>${txt(f)}</span><small>${esc(fmtChatTime(f.ts))}</small></div>`; }).join('') || '<p class="muted small">Noch keine Live-Aktivitäten – steige in der App ein, um Einträge zu sehen.</p>';
  el.scrollTop = top;
}
function announce(m) {
  if (m.intent === 'ride') m = { ...m, name: 'Ein Mitglied', board: null, program: '' };
  let pop = $('#b-pop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'b-pop'; pop.className = 'b-pop'; document.body.appendChild(pop); }
  while (pop.children.length >= 3) pop.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'pop';
  el.innerHTML = `<span class="av xl" style="--c:${colorFor(m.name)}">${esc(firstLetter(m.name))}</span><div><b>${esc(m.name)} ${m.board ? 'ist eingestiegen' : 'ist dabei'}</b><small>${esc(m.program || '')} · will ${esc(INTENTS[m.intent]?.verb || '')}${m.board?.t ? ` · ${esc(sbb.lineLabel(m.board.t))} → ${esc(m.board.t.to)}` : ''}</small></div>`;
  pop.appendChild(el);
  setTimeout(() => el.classList.add('out'), 4200); setTimeout(() => el.remove(), 5000);
  if (m.board?.k && mapCtl) { mapCtl.flash(m.board.k); }
}
 
// ---------------------------- Sheets & Effekte ----------------------------
function sheet(html) {
  closeSheet();
  const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.dataset.act = 'close-sheet';
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.innerHTML = `<div class="grab"></div>${html}`;
  document.body.append(bg, sh);
  requestAnimationFrame(() => { bg.classList.add('in'); sh.classList.add('in'); });
}
function closeSheet() { $$('.sheet,.sheet-bg').forEach((e) => e.remove()); if (S.sel) { S.sel = null; recompute(); } }
function theorySheet(id) {
  const c = THEORY[id]; if (!c) return;
  sheet(`<div class="sheet-h"><span class="eyebrow">Kapitel ${c.chapter} · ${esc(CHAPTERS[c.chapter])}</span><button class="x" data-act="close-sheet">×</button></div>${theoryCard(id, c)}<a class="link" href="#/theorie" data-act="th-open-ch" data-ch="${c.chapter}">Kapitel ${c.chapter} & alle Konzepte ansehen →</a>`);
}
function confetti() {
  const host = document.createElement('div'); host.className = 'confetti';
  const colors = ['#0f5c32', '#1d7a45', '#e3d9c6', '#7ba7b3', '#c0622b', '#f2c14e'];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.4}s;--x:${(Math.random() - 0.5) * 200}px;--r:${Math.random() * 720}deg`;
    host.appendChild(p);
  }
  document.body.appendChild(host); setTimeout(() => host.remove(), 2600);
}
 
// ------------------------------- Szenario ---------------------------------
function zurichMs(y, mo, d, h, mi) {
  let guess = Date.UTC(y, mo - 1, d, h, mi) - 3600e3;
  for (let k = 0; k < 2; k++) { const p = zurichParts(guess); guess += ((h - p.h) * 60 + (mi - p.m)) * 60000; }
  return guess;
}
function startScenario() {
  if (!clock.isLive) { clock.stop(); S.follow = null; toast('Zurück im Live-Modus'); return; }
  let t = Date.now();
  for (let i = 0; i < 8; i++) { if (zurichParts(t).wd === 2 && (i > 0 || zurichParts(t).h < 7)) break; t += 864e5; }
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date(t)).split('-').map(Number);
  clock.start('Szenario «Lea» · Di 07:07 · Zeitraffer ×20', zurichMs(ymd[0], ymd[1], ymd[2], 6, 58), 20);
  S.demo = true;
  toast('⏩ Szenario: Dienstag 06:58, Zürich HB – der Lernzug fährt gleich ab');
  let tries = 0;
  const seek = () => {
    if (clock.isLive) return;
    const rt = [...S.trains.values()].find((x) => demoPassengers(x).length >= 10);
    if (rt) {
      S.follow = rt.k; S.sel = rt.k; recompute();
      mapCtl?.focusTrain(rt.k, 10.5); mapCtl?.flash(rt.k, 20000);
      toast('📖 Lernzug gefunden: IC ab Zürich HB · Wagen 7 · 11 Mitglieder', 'ok');
    } else if (++tries < 20) setTimeout(seek, 1500);
  };
  setTimeout(seek, 2500);
}
 
// ------------------------------- Events -----------------------------------
function onInput(e) {
  const t = e.target;
  if (!S.j) return;
  if (t.id === 'j-name') { S.j.name = t.value; const b = $('#j-go1'); if (b) b.disabled = !t.value.trim(); }
  if (t.id === 'j-last') S.j.last = t.value;
  if (t.id === 'j-prog') S.j.program = t.value;
  if (t.id === 'j-sem') S.j.sem = t.value;
  if (t.id === 'j-q') { S.j.q = t.value; searchStations(t.value); }
  if (t.id === 'j-rules') { S.j.rules = t.checked; const b = $('[data-act="j-finish"]'); if (b) b.disabled = !t.checked; }
}
function onKey(e) {
  if (e.target.tagName === 'INPUT' && e.key === 'Enter' && e.target.closest('.chat-in')) { e.preventDefault(); sendChat(e.target.closest('.chat-in').dataset.ch, e.target); return; }
  if (e.key === 'Enter' && e.target.id === 'j-name' && S.j.name?.trim()) { S.j.step = 2; render(true); return; }
  if (S.route !== 'cockpit' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'd') { S.demo = !S.demo; ls.set('cc_demo', S.demo); recompute(); render(true); }
  if (k === 's') startScenario();
  if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
  if (k === 'c') { S.follow = null; fitChBeamer(); }
  if (k === 'z') { S.follow = null; fitPilotBeamer(); }
  if (k === 'escape') location.hash = me() ? '#/heute' : '#/join';
}
document.addEventListener('submit', (e) => { const f = e.target.closest('.chat-in'); if (f) { e.preventDefault(); sendChat(f.dataset.ch, f.querySelector('input')); } });
 
async function onClick(e) {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const j = S.j;
  if (el.tagName === 'BUTTON' || a === 'close-sheet') e.preventDefault();
  switch (a) {
    case 'j-next':
      if (j.step === 1 && !j.name?.trim()) return;
      j.step++; render(true); if (j.step === 1) setTimeout(() => $('#j-name')?.focus(), 60); break;
    case 'j-back': j.step = Math.max(0, j.step - 1); render(true); break;
    case 'j-intent': j.intent = el.dataset.v; render(true); break;
    case 'j-geo': useGeo(); break;
    case 'j-quick': chooseStation(sbb.QUICK_STATIONS.find((s) => s.id === el.dataset.id)); break;
    case 'j-station': chooseStation((j.stations || []).find((s) => s.id === el.dataset.id)); break;
    case 'j-reload': loadDeps(j.station); break;
    case 'j-train': j.train = el.dataset.k; j.step = 5; render(true); break;
    case 'j-wagon': j.wagon = +el.dataset.v; render(true); break;
    case 'j-skip': j.station = null; j.train = null; j.step = 5.5; finishJoinNoTrain(); break;
    case 'j-finish': if (j.mode !== 'board' && !j.rules) return; await finishJoin(true); break;
    case 'netiquette': sheet(`<div class="sheet-h"><h3>Netiquette</h3><button class="x" data-act="close-sheet">×</button></div><ol class="rules-ol"><li>Respektvoll im Chat <b>und</b> im Zug.</li><li>Wer «nur mitfahren» angibt, wird nicht angesprochen.</li><li>Kein Live-Standort – nur der Zug ist sichtbar, und nur während der Fahrt.</li><li>Probleme melden: an Streckenhosts und an das Kernteam (auch wenn ein Host beteiligt ist).</li><li>Nur eigene oder frei lizenzierte Lernunterlagen teilen (Urheberrecht).</li><li>Keine KI-Teilnehmer im Chat – ein optionaler Brücken-Bot ist stets klar gekennzeichnet (Art. 50 KI-VO).</li></ol>`); break;
    case 'theory': theorySheet(el.dataset.id); break;
    case 'th-ch': {
      const ch = el.dataset.ch;
      if (S.thOpen.has(ch)) S.thOpen.delete(ch); else S.thOpen.add(ch);
      render(true); break;
    }
    case 'th-toggle-all': {
      const chKeys = Object.keys(CHAPTERS);
      if (chKeys.every((ch) => S.thOpen.has(ch))) S.thOpen.clear();
      else chKeys.forEach((ch) => S.thOpen.add(ch));
      render(true); break;
    }
    case 'th-open-ch': {
      if (el.dataset.ch) S.thOpen.add(el.dataset.ch);
      closeSheet(); break;
    }
    case 'close-sheet': closeSheet(); break;
    case 'alight': await S.store.update(`members/${meId()}`, { board: null }); toast('Ausgestiegen – bis zur nächsten Fahrt!'); break;
    case 'tour': if (!TOUR || PREVIEW) startTour(); break;
    case 'open-up': await S.store.update(`members/${meId()}`, { intent: 'talk' }); toast('Absicht: Reden. Andere im Zug sehen dich jetzt.', 'ok'); break;
    case 'seat-join': {
      const m = me(); const t = trainFor(m.board.k); const p = pplOn(m.board.k).find((x) => x.id === el.dataset.id);
      if (!p) { toast('Dieser Platz ist nicht mehr frei'); break; }
      const ch = `train-${t.k}`;
      await S.store.update(`members/${meId()}`, { board: clean({ ...m.board, wagon: p.wagon, joining: p.id, free: null }) });
      postChat(ch, `Komme dazu, ${p.name.split(' ')[0]}!`);
      if (p.demo) setTimeout(() => { S.demoReplies[ch] = [{ id: 'dr', uid: p.id, name: p.name, host: p.role === 'host', text: 'Super, ich halte dir den Platz frei.', ts: nowTs() + 1, demo: true }]; render(false); }, 1500);
      toast(`${esc(p.name)} weiss jetzt, dass du kommst · Wagen ${p.wagon}`, 'ok'); break;
    }
    case 'seat-cancel': await S.store.update(`members/${meId()}`, { board: clean({ ...me().board, joining: null }) }); break;
    case 'seat-free':
    case 'seat-wagon': {
      const b = me().board; const w = el.dataset.v ? +el.dataset.v : b.wagon;
      if (!b.free && !w) {
        sheet(`<div class="sheet-h"><h3>In welchem Wagen sitzt du?</h3><button class="x" data-act="close-sheet">×</button></div><div class="wagons">${Array.from({ length: 12 }, (_, i) => `<button class="wg" data-act="seat-wagon" data-v="${i + 1}">${i + 1}</button>`).join('')}</div>`);
        break;
      }
      closeSheet();
      await S.store.update(`members/${meId()}`, { board: clean({ ...b, wagon: w, free: !b.free, joining: null }) });
      toast(b.free ? 'Signal beendet' : `Andere sehen jetzt: Platz frei in Wagen ${w}`, 'ok'); break;
    }
    case 'focus-chat': $('.chat-in input')?.focus(); break;
    case 'quick-board': {
      const m = me(); S.j = { mode: 'board', step: 5, station: { id: m.home.id, name: m.home.n }, train: el.dataset.k };
      location.hash = '#/einsteigen'; render(true); break;
    }
    case 'board-here': {
      const t = trainFor(el.dataset.k); const s = t.s[+el.dataset.i];
      closeSheet();
      S.j = { mode: 'board', step: 5, station: { id: s.id, name: s.n }, train: t.k };
      location.hash = '#/einsteigen'; break;
    }
    case 'show-mine': { const k = me()?.board?.k; if (!k) break; if (S.route !== 'karte') { location.hash = '#/karte'; setTimeout(() => mapCtl?.focusTrain(k, 10), 400); } else mapCtl?.focusTrain(k, 10); break; }
    case 'fit-ch': S.follow = null; mapCtl?.fitCH(); break;
    case 'fit-home': mapCtl?.fitBounds(PHONE_BOUNDS); break;
    case 'only-ppl': S.onlyPpl = !S.onlyPpl; recompute(); render(true); break;
    case 'toggle-demo': S.demo = !S.demo; ls.set('cc_demo', S.demo); recompute(); render(true); toast(S.demo ? '🧪 Demo-Pendler sichtbar (klar markiert)' : 'Nur echte Mitglieder'); break;
    case 'toggle-theory': S.theory = !S.theory; ls.set('cc_theory', S.theory); render(true); break;
    case 'toggle-gam': S.gam = !(S.gam && me()?.gam !== false); ls.set('cc_gam', S.gam); await S.store.update(`members/${meId()}`, { gam: S.gam }); break;
    case 'net-retry': refreshNetwork(true); break;
    case 'ritual': {
      const on = !(S.rsvp[SETTINGS.ritual.id] || {})[meId()];
      await S.store.set(`rsvp/${SETTINGS.ritual.id}/${meId()}`, on ? 'yes' : null);
      if (on) { S.store.push('feed', { type: 'ritual', name: me().name, uid: meId(), ts: Date.now() }); toast('📅 Du bist beim Lernzug dabei – Dienstag 07:07, Wagen 7', 'ok'); }
      break;
    }
    case 'waitlist': {
      const id = el.dataset.id;
      const set = new Set(S.waitlist);
      const added = !set.has(id);
      added ? set.add(id) : set.delete(id);
      S.waitlist = [...set];
      ls.set('cc_waitlist', S.waitlist);
      render(true);
      toast(added ? '✓ Vorgemerkt – die Strecke startet ab 25 Pendelnden' : 'Vormerkung entfernt');
      break;
    }
    case 'rsvp': {
      const cur = (S.rsvp[SETTINGS.stammtisch.id] || {})[meId()];
      const v = cur === el.dataset.v ? null : el.dataset.v;
      await S.store.set(`rsvp/${SETTINGS.stammtisch.id}/${meId()}`, v);
      if (v === 'yes') S.store.push('feed', { type: 'rsvp', name: me().name, uid: meId(), ts: Date.now() });
      break;
    }
    case 'report': {
      sheet(`<div class="sheet-h"><h3>Nachricht melden</h3><button class="x" data-act="close-sheet">×</button></div><p class="muted">Die Meldung geht an die Streckenhosts <b>und</b> an das Kernteam – auch falls ein Host selbst beteiligt ist.</p>
        <div class="list">${['Respektlos / beleidigend', 'Spam / Werbung', 'Unangenehme Situation im Zug', 'Urheberrecht'].map((r) => `<button class="li" data-act="report-send" data-r="${esc(r)}" data-ch="${esc(el.dataset.ch)}" data-id="${esc(el.dataset.id)}"><span class="grow">${esc(r)}</span>›</button>`).join('')}</div>
        <button class="btn ghost danger" data-act="block" data-uid="${esc(el.dataset.uid)}">Person blockieren</button>`);
      break;
    }
    case 'report-send': {
      const ch = el.dataset.ch; const msgId = el.dataset.id;
      const msgObj = [...(S.chats[ch] || []), ...demoMsgs(ch, trainFor(ch.replace('train-', '')))].find((x) => x.id === msgId);
      const chLabel = ch.startsWith('train') ? 'Zug-Chat' : `Streckengruppe ${SETTINGS.pilotRoute.name}`;
      const rec = clean({
        ch, chLabel, msg: msgId,
        author: msgObj?.name || 'Mitglied',
        authorUid: msgObj?.uid || null,
        text: (msgObj?.text || '').slice(0, 300),
        reason: el.dataset.r,
        by: meId(),
        byName: me()?.name || 'Mitglied',
        status: 'open',
        ts: Date.now(),
        demo: msgObj?.demo || undefined,
      });
      // Demo-Nachrichten: Meldung bleibt auf diesem Gerät, nichts geht in die Datenbank
      const id = rec.demo ? null : S.store.push('reports', rec);
      S.localReports = [{ id: id || `loc-${Date.now()}`, ...rec }, ...S.localReports].slice(0, 30);
      ls.set('cc_local_reports', S.localReports);
      if (!rec.demo) S.store.push('feed', { type: 'report', name: me()?.name || 'Mitglied', reason: el.dataset.r, uid: meId(), ts: Date.now() });
      closeSheet(); toast('Danke – Meldung ist im Host-Cockpit eingegangen'); break;
    }
    case 'block': S.blocked = [...new Set([...S.blocked, el.dataset.uid])]; ls.set('cc_blocked', S.blocked); closeSheet(); recompute(); render(true); toast('Blockiert – du siehst diese Person nicht mehr'); break;
    case 'notify': {
      const m = me(); const k = m.board?.k; const t = k && trainFor(k);
      if (!('Notification' in window)) { toast('Dein Browser unterstützt keine Benachrichtigungen'); break; }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Benachrichtigungen nicht erlaubt'); break; }
      const dep = t ? sbb.stopTimes(stopOf(t, m.board.from.id)).dep : null;
      const wait = dep ? dep - clock.now() - 10 * 60000 : 4000;
      setTimeout(() => new Notification('Campus Commuters', { body: t ? `In 10 Min: ${sbb.lineLabel(t)} → ${t.to}. ${pplOn(k).length} Mitglieder an Bord.` : `Stammtisch: ${SETTINGS.stammtisch.when}, ${SETTINGS.stammtisch.where}`, icon: 'assets/icon-192.png' }), Math.max(3000, wait));
      toast(dep && wait > 4000 ? `🔔 Erinnerung kommt ${relMin(dep - 10 * 60000)}` : '🔔 Test-Erinnerung in 3 Sekunden'); break;
    }
    case 'invite': {
      const url = `${joinUrl()}?ref=${meId()}`;
      const data = { title: 'Campus Commuters', text: 'Wer aus der HSG sitzt in deinem Zug? Aus Pendelzeit wird gemeinsame Zeit.', url };
      if (navigator.share) { try { await navigator.share(data); } catch { /* abgebrochen */ } } else { await navigator.clipboard?.writeText(url); toast('🔗 Einladungslink kopiert'); }
      break;
    }
    case 'scenario': startScenario(); if (!clock.isLive) location.hash = '#/karte'; break;
    case 'day': {
      const d = new Set(me().days || []); const v = +el.dataset.v; d.has(v) ? d.delete(v) : d.add(v);
      await S.store.update(`members/${meId()}`, { days: [...d].sort() }); break;
    }
    case 'p-intent': await S.store.update(`members/${meId()}`, clean({ intent: el.dataset.v, ...(el.dataset.v === 'ride' && me().board ? { board: { ...me().board, free: null, joining: null } } : {}) })); toast(`Absicht: ${INTENTS[el.dataset.v].label}`); break;
    case 'p-save': await S.store.update(`members/${meId()}`, { times: { hin: $('#p-hin').value, zur: $('#p-zur').value } }); toast('Gespeichert ✓', 'ok'); break;
    case 'c-host': {
      const uid = el.dataset.uid; const name = el.dataset.name; const isDemo = el.dataset.demo === '1';
      const cur = isDemo ? (S.hostOverrides[uid] || 'member') : roleOf(uid, S.members[uid]);
      const nextRole = cur === 'host' ? 'member' : 'host';
      if (isDemo) {
        S.hostOverrides[uid] = nextRole; ls.set('cc_host_ovr', S.hostOverrides);
      } else {
        try {
          await S.store.set(`members/${uid}/role`, nextRole);
          delete S.hostOverrides[uid]; ls.set('cc_host_ovr', S.hostOverrides);
        } catch {
          S.hostOverrides[uid] = nextRole; ls.set('cc_host_ovr', S.hostOverrides);
        }
        if (nextRole === 'host') S.store.push('feed', { type: 'host', name, uid: meId() || uid, ts: Date.now() });
      }
      if (nextRole === 'host') confetti();
      toast(nextRole === 'host' ? `🧭 ${esc(name)} wurde als Streckenhost ernannt` : `${esc(name)} ist wieder reguläres Mitglied`, 'ok');
      render(true);
      break;
    }
    case 'c-greet': {
      const id = el.dataset.id; const name = el.dataset.name;
      S.greeted = [...new Set([...S.greeted, id])];
      ls.set('cc_greeted', S.greeted);
      const first = (name || '').split(' ')[0];
      const text = `Willkommen auf der Strecke, ${first}! Fragen zu Zügen oder Lernrunden gern hier rein.`;
      if (me()) {
        S.store.push(`chat/route-${SETTINGS.pilotRoute.id}`, clean({ uid: meId(), name: me().name, text, ts: Date.now(), host: true }));
      }
      toast(`👋 ${esc(name)} begrüsst (Empowerment-Moderation)`, 'ok');
      render(true);
      break;
    }
    case 'c-review': {
      const rid = el.dataset.id || 'demo';
      const rep = rid === 'demo' ? null : allReports().find((r) => r.id === rid);
      const headInfo = rep
        ? `<b>${esc(rep.reason)}</b> · ${esc(rep.author || 'Mitglied')} (${esc(rep.chLabel || 'Chat')}, ${esc(fmtChatTime(rep.ts))})${rep.text ? `<br>«${esc(rep.text)}»` : ''}`
        : `<b>Demo-Meldung (KI-Hinweis ab Stufe 2):</b> «So eine dumme Frage, so ein Schwachsinn!»`;
      sheet(`<div class="sheet-h"><h3>Fall prüfen · 4-Stufen-Modell</h3><button class="x" data-act="close-sheet">×</button></div>
        <p class="muted small">${headInfo}<br><i>Entscheidungsweg:</i> Erst prüfen (bestärken? stehen lassen? Verstoss?), dann verhältnismässig handeln – und jeden Eingriff begründen.</p>
        <div class="list">
          <button class="li" data-act="c-rep-act" data-id="${esc(rid)}" data-step="Kein Verstoss (stehen gelassen)"><span class="grow"><b>0 · Raum geben</b><small>Sachliche Kritik aushalten, kein Eingriff nötig</small></span><span>›</span></button>
          <button class="li" data-act="c-rep-act" data-id="${esc(rid)}" data-step="Stufe 1: Privat erinnert"><span class="grow"><b>1 · Erinnern</b><small>Privat schreiben, Regel nennen (nicht die Person)</small></span><span>›</span></button>
          <button class="li" data-act="c-rep-act" data-id="${esc(rid)}" data-hide="1" data-step="Stufe 2: Ausgeblendet"><span class="grow"><b>2 · Ausblenden</b><small>Beitrag im Chat verbergen, Grund transparent nennen</small></span><span>›</span></button>
          <button class="li" data-act="c-rep-act" data-id="${esc(rid)}" data-hide="1" data-step="Stufe 3: 24 h stumm"><span class="grow"><b>3 · 24 h stumm</b><small>Mitlesen möglich, Schreiben pausiert (Host-Kompetenz)</small></span><span>›</span></button>
          <button class="li" data-act="c-rep-act" data-id="${esc(rid)}" data-hide="1" data-step="Stufe 4: An Kernteam eskaliert"><span class="grow"><b>4 · Ausschluss prüfen</b><small>Entscheid nur durch Kernteam, Einspruch innert 1 Woche</small></span><span>›</span></button>
        </div>${th('empowerment')}${th('governance')}`);
      break;
    }
    case 'c-rep-act': {
      const rid = el.dataset.id || 'demo';
      const step = el.dataset.step;
      const hide = el.dataset.hide === '1';
      if (rid === 'demo') {
        S.demoReportDone = step; ls.set('cc_demo_rep', step);
      } else {
        const patch = { status: step, hidden: hide, resolvedAt: Date.now(), resolvedBy: me()?.name || 'Host' };
        S.localReports = S.localReports.map((r) => (r.id === rid ? { ...r, ...patch } : r));
        if (!S.localReports.some((r) => r.id === rid)) {
          const orig = S.reports.find((r) => r.id === rid);
          if (orig) S.localReports = [{ ...orig, ...patch }, ...S.localReports];
        }
        ls.set('cc_local_reports', S.localReports);
        if (!S.localReports.find((r) => r.id === rid)?.demo) S.store.update(`reports/${rid}`, patch).catch(() => { /* lokale Spiegelung greift */ });
      }
      closeSheet(); toast(`✓ ${esc(step)} (mit Begründung)`, 'ok'); render(true); break;
    }
    case 'c-rep-reset': S.demoReportDone = null; ls.del('cc_demo_rep'); render(true); break;
    case 'c-scenario': startScenario(); render(true); break;
    case 'c-fit-pilot': S.follow = null; fitPilotBeamer(); break;
    case 'c-fit-ch': S.follow = null; fitChBeamer(); break;
    case 'delete-me': {
      if (!confirm('Konto und alle deine Daten wirklich löschen?')) break;
      const left = await removeOwnPosts();
      await S.store.remove(`members/${meId()}`);
      for (const ev of Object.keys(S.rsvp)) S.store.remove(`rsvp/${ev}/${meId()}`);
      ['cc_gam', 'cc_blocked', 'cc_waitlist', 'cc_greeted', 'cc_host_ovr'].forEach(ls.del);
      toast(left ? `Konto gelöscht. ${left} Beiträge konnten nicht entfernt werden, bitte melde dich beim Kernteam.` : 'Alles gelöscht. Danke fürs Mitfahren!'); S.j = null; location.hash = '#/join'; break;
    }
    default: break;
  }
}
/** Eigene Chatnachrichten und Aktivitäten entfernen; gibt zurück, wie viele stehen bleiben mussten */
async function removeOwnPosts() {
  const uid = meId(); const paths = []; let left = 0;
  const [chat, feed] = await Promise.all(['chat', 'feed'].map((p) => S.store.once(p).catch(() => null)));
  for (const [ch, msgs] of Object.entries(chat || {})) for (const [id, x] of Object.entries(msgs || {})) if (x?.uid === uid) paths.push(`chat/${ch}/${id}`);
  for (const [id, f] of Object.entries(feed || {})) if (f?.uid === uid) paths.push(`feed/${id}`);
  await Promise.all(paths.map((p) => S.store.remove(p).catch(() => { left++; })));
  return left;
}
async function finishJoinNoTrain() {
  if (!S.j.rules) {
    S.j.step = 5; S.j.noTrain = true;
    sheet(`<div class="sheet-h"><h3>Netiquette</h3><button class="x" data-act="close-sheet">×</button></div><p>Respektvoll im Chat und im Zug · «Nur mitfahren» heisst in Ruhe lassen · kein Live-Standort · Probleme melden.</p><button class="btn big" data-act="j-accept-notrain">Einverstanden & beitreten</button>`);
    document.addEventListener('click', function once(ev) {
      if (ev.target.closest('[data-act="j-accept-notrain"]')) { document.removeEventListener('click', once); closeSheet(); S.j.rules = true; finishJoin(false); }
    });
    return;
  }
  finishJoin(false);
}
 
boot().catch((e) => { console.error(e); renderSplash('Fehler beim Start: ' + e.message); });
