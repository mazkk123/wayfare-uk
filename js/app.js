{
const E = Engine, $ = s => document.querySelector(s), view = $('#view');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k, d) { try { const v = localStorage.getItem('wf.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('wf.' + k, JSON.stringify(v)); } catch (e) { /* private browsing */ } } };

// ---- Labels, colours, icons ----
const I = {
  walk: '<circle cx="13" cy="4" r="1.6"/><path d="M12 8l-1 6 4 3 1 5M11 14l-3 7M12 8l-4 2-1 4M12.500 9l3 3 3 .5"/>', cycle: '<circle cx="5.500" cy="17" r="3.800"/><circle cx="18.500" cy="17" r="3.800"/><path d="M5.500 17l4-8h6l3 8M9.500 9l4 8M8 9h3M15.500 9l-.8-3H17"/>',
  tube: '<circle cx="12" cy="12" r="8"/><path d="M2 12h20" stroke-width="4"/>', bus: '<rect x="4" y="4" width="16" height="14" rx="2.500"/><path d="M4 12h16M8 18v2.500M16 18v2.500M8 15h.01M16 15h.01"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="4"/><path d="M5 11h14M8 17l-3 4M16 17l3 4M9 14h.01M15 14h.01"/>', drive: '<path d="M3 16v-4l2.500-6h13L21 12v4zM3 12h18M6.500 16v3M17.500 16v3"/>',
  taxi: '<path d="M3 17v-4l2.500-5h13L21 13v4zM3 13h18M9 8V5h6v3M6.500 17v2.500M17.500 17v2.500"/>', ferry: '<path d="M4 14l8-3 8 3-2 5H6zM7 12V7h10v5M12 7V4"/>',
  plan: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.500 18H15a3 3 0 000-6H9a3 3 0 010-6h6.500"/>', build: '<path d="M4 6h10M4 12h16M4 18h7M18 15v6M15 18h6"/>',
  status: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', prices: '<path d="M16 8a4 4 0 00-7.500 2v7M6 13h7M6 19h11"/>', locate: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  grow: '<path d="M8 15l4 4 4-4M8 9l4-4 4 4"/>', swap: '<path d="M8 4v16l-4-4M16 20V4l4 4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', refresh: '<path d="M20 11a8 8 0 10-2 6M20 5v6h-6"/>', star: '<path d="M12 4l2.500 5.200 5.500.7-4 3.900 1 5.700-5-2.800-5 2.800 1-5.700-4-3.900 5.500-.7z"/>'
};
Object.assign(I, { hire: I.cycle, dlr: I.tube, overground: I.tube, elizabeth: I.tube, tram: I.train, coach: I.bus });
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || I.train}</svg>`;
const MODE = { walk: 'Walk', cycle: 'Cycle', hire: 'Hire bike', tube: 'Tube', bus: 'Bus', train: 'Train', drive: 'Drive', taxi: 'Taxi', dlr: 'DLR', overground: 'Overground', elizabeth: 'Elizabeth line', tram: 'Tram', ferry: 'Ferry', coach: 'Coach' };
const COLOR = { walk: '#cfcdc4', cycle: '#1f8f4e', hire: '#c8102e', bus: '#dc241f', train: '#0a3d91', drive: '#5c6470', taxi: '#7a4fb5', tube: '#0019a8', dlr: '#00afad', overground: '#ee7623', elizabeth: '#6950a1', tram: '#5fb526', ferry: '#0a8fa8', coach: '#a15c00' };
let NET = null, RAIL = [], TUBE = null;
const colour = l => l.color || (l.line && TUBE && TUBE.lines[l.line] && TUBE.lines[l.line].color) || COLOR[l.mode] || '#555';
const onto = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#17181a' : '#fff'; };
const time = d => { const u = E.uk(new Date(d)); return u.h + ':' + u.mi; };
const dur = m => m < 60 ? Math.round(m) + ' min' : Math.floor(m / 60) + ' hr' + (Math.round(m % 60) ? ' ' + Math.round(m % 60) : '');
const gbp = n => n < .005 ? 'Free' : '£' + n.toFixed(2);
const cost = r => r.costKind === 'est' ? (r.high - r.low > 1 ? `£${Math.round(r.low)}–${Math.round(r.high)}` : 'about £' + Math.round(r.cost)) : gbp(r.cost);
const legCost = c => c.kind === 'est' ? (c.high ? `£${Math.round(c.low)}–${Math.round(c.high)}` : 'about £' + Math.round(c.amt)) : c.kind === 'free' ? 'Free' : c.amt ? gbp(c.amt) : 'Included';
const dist = k => k < 1 ? Math.round(k * 100) * 10 + ' m' : k.toFixed(k < 10 ? 1 : 0) + ' km';

// ---- State ----
const saved = store.get('prefs', {}), prefs = Object.assign({}, E.DEFAULTS, saved, { modes: Object.assign({}, E.DEFAULTS.modes, saved.modes) });
const EX = { from: { name: "King's Cross St. Pancras", lat: 51.5308, lon: -.1238 }, to: { name: 'Cutty Sark, Greenwich', lat: 51.4828, lon: -.0096 } };
const last = store.get('last', null);
const S = {
  tab: 'plan', from: last ? last.from : EX.from, to: last ? last.to : EX.to, example: !last, whenMode: 'now', whenVal: '', list: [], raw: [], hidden: 0, sel: null, trip: null, pos: null, busy: false, live: null, msg: '',
  status: store.get('status', null), statusAt: store.get('statusAt', 0), open: innerWidth >= 820, recent: store.get('recent', []), book: false,
  build: store.get('build', { stops: [EX.from, { name: 'Tower Hill', lat: 51.5098, lon: -.0766 }, EX.to], modes: ['cycle', 'tube'] }), built: null
};
const save = () => store.set('prefs', prefs);
const statusFresh = () => S.status && Date.now() - S.statusAt < 36e5 * 3;
const useStatus = () => statusFresh() ? S.status : null;
const blocked = () => Object.values(useStatus() || {}).filter(s => s.level === 3).map(s => s.id === 'elizabeth-line' ? 'elizabeth' : s.id);
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { e.hidden = true; }, 5000); }

// ---- Map ----
const map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([51.507, -.07], 12);
map.attributionControl.setPrefix('').addAttribution('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, powered by TfL Open Data');
const base = L.layerGroup().addTo(map), routeLayer = L.layerGroup().addTo(map), pins = L.layerGroup().addTo(map), meLayer = L.layerGroup().addTo(map);
const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true }).addTo(map);
let tilesOk = false;
tiles.on('tileload', () => { if (!tilesOk) { tilesOk = true; drawBase(); } });
function drawBase() {
  base.clearLayers();
  if (tilesOk || !TUBE) return;
  // No street tiles: draw the river and the rail network from the saved data instead.
  THAMES.forEach(l => L.polyline(l, { color: '#7fb2d6', weight: 7, interactive: false }).addTo(base));
  Object.values(TUBE.lines).forEach(l => l.routes.forEach(r => L.polyline(r.map(i => TUBE.stations[i].slice(1, 3)), { color: l.color, weight: 2.5, opacity: .75, interactive: false }).addTo(base)));
  if (map.getZoom() > 12) Object.values(TUBE.stations).forEach(s => { if (map.getBounds().contains([s[1], s[2]])) L.circleMarker([s[1], s[2]], { radius: 3.5, weight: 1.5, color: '#17181a', fillColor: '#fff', fillOpacity: 1 }).bindTooltip(document.createTextNode(s[0]).textContent.replace(/[<&]/g, ''), { permanent: map.getZoom() > 13, direction: 'top' }).addTo(base); });
}
let THAMES = [];
map.on('moveend', () => { if (!tilesOk) drawBase(); });
const mark = (p, c, t) => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<div class="pin ${c}"><b>${t}</b></div>`, iconSize: [28, 28], iconAnchor: [14, 33] }), interactive: false });
function drawPins() {
  pins.clearLayers();
  if (S.tab === 'build') S.build.stops.forEach((p, i, a) => p && mark(p, i === a.length - 1 ? 'end' : '', i + 1).addTo(pins));
  else { if (S.from) mark(S.from, '', 'A').addTo(pins); if (S.to) mark(S.to, 'end', 'B').addTo(pins); }
}
function drawRoute(r, fit) {
  routeLayer.clearLayers();
  if (!r) return;
  const all = [];
  r.legs.forEach(l => { l.path.forEach(p => all.push(p)); L.polyline(l.path, { color: '#fff', weight: 10, opacity: .95, interactive: false }).addTo(routeLayer); });
  r.legs.forEach(l => {
    const walk = l.mode === 'walk';
    L.polyline(l.path, { color: walk ? '#17181a' : colour(l), weight: walk ? 5 : 6, dashArray: walk ? '1 9' : l.level === 3 ? '3 10' : null, interactive: false }).addTo(routeLayer);
    if (!walk) [l.from, l.to].forEach(p => L.circleMarker([p.lat, p.lon], { radius: 5, color: '#17181a', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(routeLayer));
  });
  if (fit !== false && all.length) map.fitBounds(all, { paddingTopLeft: [30, 60], paddingBottomRight: [70, 24], maxZoom: 16 });
}
map.on('click', e => {
  const p = { name: 'Pinned place', lat: +e.latlng.lat.toFixed(5), lon: +e.latlng.lng.toFixed(5) }, s = nearest(p);
  if (s && s[1] < 1.2) p.name = (s[1] < .12 ? '' : 'Near ') + s[0];
  const el = document.createElement('div'); el.className = 'acts';
  const opts = S.tab === 'build' ? [['Add as next stop', () => { S.build.stops.push(p); S.build.modes.push('walk'); S.built = null; render(); }]] : [['Start here', () => setEnd('from', p)], ['Go here', () => setEnd('to', p)]];
  opts.forEach(([t, f]) => { const b = document.createElement('button'); b.className = 'btn go'; b.textContent = t; b.onclick = () => { map.closePopup(); f(); }; el.append(b); });
  L.popup({ closeButton: false }).setLatLng(e.latlng).setContent(el).openOn(map);
});
function nearest(p) {
  let b = null;
  const t = (n, lat, lon) => { const d = E.km(p, { lat, lon }); if (!b || d < b[1]) b = [n, d]; };
  if (TUBE) Object.values(TUBE.stations).forEach(s => t(s[0], s[1], s[2]));
  RAIL.forEach(s => t(s.name, s.lat, s.lon));
  return b;
}
function setEnd(k, p) { S[k] = p; S.example = false; S.sel = null; S.tab = 'plan'; render(); plan(); }

// ---- Location ----
function gotPos(c) {
  S.pos = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, at: Date.now() };
  meLayer.clearLayers();
  L.circle([c.latitude, c.longitude], { radius: c.accuracy, weight: 0, fillColor: '#0b6cff', fillOpacity: .12, interactive: false }).addTo(meLayer);
  L.marker([c.latitude, c.longitude], { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), interactive: false }).addTo(meLayer);
}
const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { gotPos(p.coords); ok(S.pos); }, no, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }) : no(new Error('none')));
function hint(t) { const h = $('#maphint'); h.textContent = t || ''; h.hidden = !t; }
async function useMe() {
  hint('Finding you…');
  try { const p = await locate(); hint(''); map.setView([p.lat, p.lon], 15); setEnd('from', { name: 'My location', lat: p.lat, lon: p.lon }); }
  catch (e) { hint('Location is off here. Tap the map to set where you are.'); setTimeout(() => hint(''), 8000); }
}
$('#locate').innerHTML = ic('locate'); $('#grow').innerHTML = ic('grow');
$('#locate').onclick = () => S.trip ? S.pos && map.setView([S.pos.lat, S.pos.lon], 16) : useMe();
$('#grow').onclick = e => { const b = $('#app').classList.toggle('big'); e.currentTarget.setAttribute('aria-pressed', b); setTimeout(() => { map.invalidateSize(); drawRoute(current()); }, 50); };
const current = () => S.trip ? S.trip.route : S.tab === 'build' ? S.built : S.sel || S.list[0];

// ---- Planning ----
const target = () => { const t = S.whenMode !== 'now' && S.whenVal ? E.fromUk(S.whenVal) : new Date(); return { when: t, arriveBy: S.whenMode === 'arr' && S.whenVal ? t : null }; };
function rerank() {
  const t = target(), r = E.rank(S.raw, { prefs, status: useStatus(), arriveBy: t.arriveBy, when: t.when, net: NET });
  S.list = r.list; S.hidden = r.hidden;
}
async function compute(a, b, t, quick, use) {
  const P = use || prefs; // offline answer first, then live
  const local = E.offline(NET, RAIL, a, b, P, t.when, !!t.arriveBy, blocked());
  if (quick) quick(local);
  let live = { routes: [], failed: 1, total: 1 };
  if (navigator.onLine) try { live = await Live.plan(a, b, { prefs: P, when: t.when, arriveBy: t.arriveBy, rail: RAIL }); } catch (e) { /* stay offline */ }
  // Live routes win; offline ones only fill modes that no live source answered.
  const cls = r => { E.summarise(r); return r.modes.map(m => E.TFL.includes(m) ? 'tube' : m).filter((m, i, a) => m !== 'walk' || a.length === 1).sort().join(); }, has = new Set(live.routes.map(cls));
  const gotPT = live.routes.some(r => r.legs.some(l => !['walk', 'cycle', 'hire', 'drive', 'taxi'].includes(l.mode)));
  const fill = local.filter(r => !has.has(cls(r)) && !(gotPT && r.legs.some(l => l.line || l.mode === 'train')));
  return { routes: live.routes.concat(fill), live: live.routes.length > 0 };
}
let gen = 0;
// Never redraw the page under someone who is typing; catch up once they leave the box.
const typing = () => [...view.querySelectorAll('[data-place]')].some(i => { const k = i.dataset.place, p = k[0] === 's' ? S.build.stops[+k.slice(1)] : S[k]; return i === document.activeElement || i.value.trim() !== (p ? p.name : ''); });
document.addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.place) setTimeout(() => { if (S.stale && !typing()) render(); }, 250); });
async function plan(quiet) {
  if (!S.from || !S.to || !RAIL.length) return;
  const g = ++gen, t = target();
  if (E.km(S.from, S.to) < .03) { S.raw = []; S.list = []; S.msg = 'Start and destination are the same place.'; render(); return; }
  S.busy = true; S.msg = '';
  if (!S.example) store.set('last', { from: S.from, to: S.to });
  const show = (raw, live) => { if (g !== gen) return; S.raw = raw; S.live = live; rerank(); if (S.tab === 'plan' && !S.trip && !S.sel) { if (typing()) S.stale = true; else render(); drawPins(); drawRoute(S.list[0]); } };
  const r = await compute(S.from, S.to, t, x => { if (!quiet) show(x, null); });
  if (g !== gen) return;
  S.busy = false; show(r.routes, r.live); net();
}
async function loadStatus() {
  if (!navigator.onLine) return false;
  try { S.status = await Live.status(); if (S.status['elizabeth-line']) { S.status.elizabeth = S.status['elizabeth-line']; delete S.status['elizabeth-line']; } S.statusAt = Date.now(); store.set('status', S.status); store.set('statusAt', S.statusAt); return true; } catch (e) { return false; }
}
function net() {
  const on = S.live, n = $('#net');
  n.textContent = !navigator.onLine ? 'Offline, times estimated' : on ? 'Live, checked ' + time(Date.now()) : on === false ? 'No live data, times estimated' : 'Checking live services…';
}

// ---- Views ----
const btn = (a, t, c, x) => `<button type="button" class="${c || 'btn'}" data-a="${a}" ${x || ''}>${t}</button>`;
const field = (k, label, p) => `<div class="box"><label for="${k}">${label}</label><input id="${k}" data-place="${k}" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Place, station or postcode" value="${esc(p ? p.name : '')}" role="combobox" aria-expanded="false"><button type="button" data-a="clear" data-k="${k}" aria-label="Clear ${label}">${ic('x')}</button></div>`;
function bar(r) {
  const tot = r.legs.reduce((t, l) => t + l.mins + (l.wait || 0), 0);
  return `<div class="bar" aria-hidden="true">${r.legs.map(l => { const c = colour(l), p = l.mins / tot * 100, n = l.mode === 'bus' ? (l.lineName || '').replace('Bus ', '') : l.mode === 'walk' ? l.mins : MODE[l.mode] === 'Tube' ? (l.lineName || '').replace(/ line$/i, '') : l.mins; return `${l.wait ? `<span class="gap" style="flex:${l.wait / tot * 100} 0 0"></span>` : ''}<span style="flex:${Math.max(p, 5)} 1 0;background:${c};color:${onto(c)}">${ic(l.mode)}${p > 17 ? esc(n) : ''}</span>`; }).join('')}</div>`;
}
const how = r => r.legs.filter(l => l.mode !== 'walk' || r.legs.length === 1 || l.mins > 3).map(l => l.lineName && l.mode !== 'train' ? l.lineName : MODE[l.mode]).filter((x, i, a) => x !== a[i - 1]).join(', ');
const warn = r => r.level ? `<p class="warn l${r.level}">${ic('status')}<span>${r.strike ? 'Strike action. ' : ''}${esc(r.why[0] || 'Disruption on this route')}${r.level === 3 ? '. Ranked last.' : ''}</span></p>` : '';
function card(r, i) {
  return `<button type="button" class="route" data-a="open" data-i="${i}"><span class="top"><span class="score ${r.rating < 4 ? 'low' : ''}" aria-label="Rated ${r.rating} out of 10">${r.rating.toFixed(1)}</span>
  <span>${r.tags.length ? `<span class="tags">${r.tags.map(t => `<span>${t}</span>`).join('')}</span><br>` : ''}<b class="t">${dur(r.mins)}</b><small>${time(r.dep)} to ${time(r.arr)}${r.tooLate ? ', already gone' : ''}</small></span>
  <span class="p">${cost(r)}<small>${r.changes ? r.changes + (r.changes > 1 ? ' changes' : ' change') : dist(r.km)}</small></span></span>
  ${bar(r)}<small style="margin-top:6px">${esc(how(r))}${r.src === 'offline' ? ', estimated' : r.source === 'National timetables' ? ', by timetable' : ''}</small>${warn(r)}</button>`;
}
const PRI = { fastest: 'Fastest', balanced: 'Balanced', cheapest: 'Cheapest', easiest: 'Easiest' };
const rng = (id, label, min, max, step, val, out) => `<label class="range"><span>${label}</span><b id="${id}-out">${out}</b><input type="range" id="${id}" data-r="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const OUT = { maxMins: v => v > 0 ? 'under ' + dur(v) : 'any time', maxCost: v => v > 0 ? 'up to £' + v : 'any price', maxKm: v => v > 0 ? 'up to ' + v + ' km' : 'any distance', maxWalk: v => dist(v), maxChanges: v => v > 3 ? 'any number' : v + '' };
function filters() {
  return `<details class="pad" style="padding-block:0 8px" ${S.open ? 'open' : ''} data-a-toggle><summary>Ways to travel and filters${active() ? ` (${active()} changed)` : ''}</summary>
  <div class="modes" role="group" aria-label="Ways to travel">${Object.keys(E.DEFAULTS.modes).map(m => btn('mode', ic(m) + MODE[m], 'chip', `data-m="${m}" aria-pressed="${prefs.modes[m]}"`)).join('')}</div>
  ${rng('maxMins', 'Total time', 0, 300, 5, prefs.maxMins, OUT.maxMins(prefs.maxMins))}${rng('maxCost', 'Budget', 0, 150, 1, prefs.maxCost, OUT.maxCost(prefs.maxCost))}${rng('maxKm', 'Total distance', 0, 600, 5, prefs.maxKm, OUT.maxKm(prefs.maxKm))}${rng('maxWalk', 'Walking in a mixed route', .2, 5, .1, prefs.maxWalk, OUT.maxWalk(prefs.maxWalk))}${rng('maxChanges', 'Changes', 0, 4, 1, Math.min(4, prefs.maxChanges), OUT.maxChanges(prefs.maxChanges))}
  <label class="check"><input type="checkbox" id="stepFree" data-c="stepFree" ${prefs.stepFree ? 'checked' : ''}> Step-free routes (live planning only)</label>${btn('reset', 'Clear filters')}</details>`;
}
const active = () => (prefs.maxMins > 0) + (prefs.maxCost > 0) + (prefs.maxKm > 0) + (prefs.maxWalk !== 2) + (prefs.maxChanges < 4) + (prefs.stepFree ? 1 : 0) + Object.values(prefs.modes).filter(x => !x).length;
function vPlan() {
  return `<div class="sign"><div class="ends"><div class="fields">${field('from', 'From', S.from)}${field('to', 'To', S.to)}</div>${btn('swap', ic('swap'), 'icon', 'aria-label="Swap start and destination"')}</div>
  <div class="when"><select id="whenMode" aria-label="When"><option value="now">Leave now</option><option value="dep">Leave at</option><option value="arr">Arrive by</option></select>${S.whenMode === 'now' ? '' : `<input type="datetime-local" id="whenVal" aria-label="Date and time" value="${esc(S.whenVal)}">`}${btn('go', 'Find routes', '')}</div></div>
  <div class="pad" style="padding-block:12px 2px"><div class="seg" role="group" aria-label="What matters most">${Object.keys(PRI).map(p => btn('pri', PRI[p], '', `data-p="${p}" aria-pressed="${prefs.priority === p}"`)).join('')}</div></div>
  ${filters()}
  <div class="sum"><span>${S.example ? 'Example trip. Set your own above or tap the map.' : S.list.length ? S.list.length + ' ways to get there, rated out of 10' : ''}</span><span>${S.busy ? 'Updating…' : ''}</span></div>
  ${S.list.map(card).join('')}
  ${S.list.length ? '' : `<div class="pad"><p class="note">${S.busy ? 'Working out your routes…' : esc(S.msg || (S.hidden ? 'No route fits your filters.' : 'Pick a start, a destination and at least one way to travel.'))}</p></div>`}
  ${S.hidden ? `<p class="pad soft">${S.hidden} more ${S.hidden > 1 ? 'routes are' : 'route is'} hidden by your filters. ${btn('reset', 'Clear filters')}</p>` : ''}
  <p class="pad soft">${S.live ? 'TfL times are live. Trains and buses outside London follow the timetable, so check for delays before you go. ' : 'Times are estimates from the saved network, not a timetable. Buses appear once live services answer. '}Prices are for one adult.</p>`;
}
function legRow(l, i, r) {
  const c = colour(l), T = S.trip, n = T ? T.leg : -1, stops = l.stops || [], steps = l.steps || [];
  const more = steps.length ? steps : stops.length > 1 ? stops : [];
  return `<li class="leg ${T && T.route === r ? i === n ? 'now' : i < n ? 'past' : '' : ''}"><time>${time(l.dep)}</time><span class="rail ${l.mode === 'walk' ? 'dash' : ''}" style="background:${c}"></span><div class="what">
  <p class="lg"><span>${esc(l.from.name)}</span><span>${legCost(l.cost)}</span></p>
  <span class="pill" style="background:${c};color:${onto(c)}">${ic(l.mode)}${esc(l.lineName || MODE[l.mode])}</span>
  <p>${l.towards ? 'Towards ' + esc(l.towards) + '. ' : ''}${l.platform ? esc(/^\w$/.test(l.platform) ? 'Stop ' + l.platform : l.platform) + '. ' : ''}${dur(l.mins)}${l.km ? ', ' + dist(l.km) : ''}${stops.length ? ', ' + stops.length + (stops.length > 1 ? ' stops' : ' stop') : ''}, to ${esc(l.to.name)}</p>
  <p class="soft">${l.wait > 1 ? 'Allow ' + l.wait + ' min to change or wait. ' : ''}${esc(l.cost.note || '')}${l.note ? '. ' + esc(l.note) : ''}</p>
  ${l.level ? `<p class="warn l${l.level}">${ic('status')}<span style="-webkit-line-clamp:5">${esc(l.lineStatus ? l.lineStatus.reason || l.lineStatus.text : (l.alerts || [])[0] || (l.cancelled ? 'Cancelled' : 'You chose to avoid this line'))}</span></p>` : (l.alerts || []).length ? `<p class="soft">Notice: ${esc(l.alerts[0].slice(0, 220))}</p>` : ''}
  ${more.length ? `<details><summary>${steps.length ? 'Directions' : 'Stops'}</summary><ol>${more.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>` : ''}</div></li>`;
}
const legsList = r => `<ol class="legs" style="padding-top:16px">${r.legs.map((l, i) => legRow(l, i, r)).join('')}<li class="leg"><time>${time(r.arr)}</time><span></span><div class="what"><b>${esc(r.legs[r.legs.length - 1].to.name)}</b></div></li></ol>`;
const PARTS = { time: 'Speed', price: 'Price', ease: 'Ease', reliable: 'Reliability' };
function vRoute(r) {
  return `<div class="sign">${btn('back', ic('back') + ' All routes', 'plain', 'style="padding:0 8px 0 0;margin-left:-4px"')}<div class="head"><div><p class="figure">${dur(r.mins)}</p><p>Leave ${time(r.dep)}, arrive ${time(r.arr)}</p></div><div style="text-align:right"><p class="figure" style="font-size:28px">${cost(r)}</p><p>${r.costKind === 'est' ? 'estimated' : r.costKind === 'live' ? 'TfL fare' : 'published fares'}</p></div></div></div>
  <div class="pad"><div class="acts">${btn('start', 'Start this journey', 'btn go')}${btn('book', 'Book and pay', 'btn dark')}</div>
  ${r.parts ? `<div class="head" style="grid-template-columns:auto minmax(0,1fr);margin-top:16px;align-items:center"><span class="score big" style="width:64px;height:64px;font-size:24px">${r.rating.toFixed(1)}</span><div class="meters" style="margin:0">${Object.keys(PARTS).map(k => `<span>${PARTS[k]}</span><i><b style="width:${Math.max(3, r.parts[k] * 100)}%"></b></i>`).join('')}</div></div>` : ''}
  ${r.level ? `<p class="note bad" style="margin-top:14px">${r.strike ? '<b>Strike action affects this route.</b> ' : ''}${esc(r.why[0])}</p>` : ''}</div>${legsList(r)}`;
}

// ---- Booking and tickets ----
function maps(l) {
  const f = { walk: ['w', 'walking'], cycle: ['c', 'bicycling'], hire: ['c', 'bicycling'] }[l.mode] || ['d', 'driving'], a = l.from.lat + ',' + l.from.lon, b = l.to.lat + ',' + l.to.lon;
  return [['Apple Maps', `https://maps.apple.com/?saddr=${a}&daddr=${b}&dirflg=${f[0]}`], ['Google Maps', `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=${f[1]}`]];
}
const link = (t, u, c) => `<a class="btn ${c || ''}" target="_blank" rel="noopener" href="${esc(u)}">${esc(t)}</a>`;
const sell = (n, d, t, u, c) => `<div class="sell"><div><b>${n}</b><p>${d}</p></div>${link(t, u, c)}</div>`;
function booking(l, r) {
  const u = E.uk(new Date(l.dep)), head = `<p class="lg"><span>${ic(l.mode)} ${esc(l.lineName && l.mode !== 'train' ? l.lineName : MODE[l.mode])}</span><span>${legCost(l.cost)}</span></p><p class="soft">${esc(l.from.name)} to ${esc(l.to.name)}. ${esc(l.cost.note)}</p>`;
  let body = '';
  if (l.mode === 'train' && r.tflFare == null) {
    const [lo, hi] = E.PRICES.trainlineFee, A = l.from.crs, B = l.to.crs, c = l.cost, q = String(Math.floor(u.mi / 15) * 15).padStart(2, '0'), rng = f => `£${(c.low + f).toFixed(0)}–${(c.high + (f ? hi : 0)).toFixed(0)}`;
    const nr = A && B ? `https://www.nationalrail.co.uk/journey-planner/?type=single&origin=${A}&destination=${B}&leavingType=departing&leavingDate=${u.d}${u.mo}${u.y.slice(2)}&leavingHour=${u.h}&leavingMin=${q}&adults=1&extraTime=0#O` : 'https://www.nationalrail.co.uk/';
    body = sell('National Rail, then the train company', `No booking fee. About ${rng(0)}. Opens with your trip filled in.`, 'Book', nr, 'go') +
      sell('Trainline', `Booking fee £${lo.toFixed(2)} to £${hi.toFixed(2)}, waived in the app for same-day UK trips. About ${rng(lo)}.`, 'Compare', 'https://www.thetrainline.com/') +
      sell('TrainSplit', 'Looks for cheaper split tickets and takes a share of the saving.', 'Compare', 'https://trainsplit.com/') +
      (A && B ? sell('BR Fares', `Every fare sold from ${A} to ${B}, to check you are not overpaying. Does not sell tickets.`, 'See fares', `https://www.brfares.com/!fares?orig=${A}&dest=${B}`) : '');
  } else if (l.mode === 'taxi') {
    const e = encodeURIComponent;
    body = sell('Uber', 'Pickup and drop-off filled in. Price shown before you confirm.', 'Book', `https://m.uber.com/ul/?action=setPickup&pickup[latitude]=${l.from.lat}&pickup[longitude]=${l.from.lon}&pickup[nickname]=${e(l.from.name)}&dropoff[latitude]=${l.to.lat}&dropoff[longitude]=${l.to.lon}&dropoff[nickname]=${e(l.to.name)}`, 'go') + sell('Bolt', 'Enter the trip in the app to compare.', 'Compare', 'https://bolt.eu/en-gb/') + sell('Freenow', 'Licensed black cabs in many UK cities.', 'Compare', 'https://www.free-now.com/uk/');
  } else if (l.mode === 'hire') body = sell('Santander Cycles', '£1.65 for each 30 minutes, docking stations in central London.', 'Hire', 'https://tfl.gov.uk/modes/cycling/santander-cycles', 'go') + sell('Lime', 'About £1 to unlock, then around 31p a minute.', 'Compare', 'https://www.li.me/') + sell('Forest', 'Free minutes each day; check the app for the rate after that.', 'Compare', 'https://forest.me/');
  else if (l.mode === 'drive') body = (l.cost.parts || []).map(p => `<div class="sell"><span>${esc(p[0])}</span><b>£${p[1].toFixed(2)}</b></div>`).join('') + `<div class="acts" style="margin-top:8px">${maps(l).map(m => link(m[0], m[1])).join('')}${link('Find parking', 'https://www.justpark.com/')}${l.cost.parts && l.cost.parts.some(p => /Cong|ULEZ/.test(p[0])) ? link('Pay the charge', 'https://tfl.gov.uk/modes/driving/pay-to-drive-in-london') : ''}</div>`;
  else if (l.mode === 'walk' || l.mode === 'cycle') body = `<div class="acts" style="margin-top:8px">${maps(l).map(m => link(m[0], m[1])).join('')}</div>`;
  else if (l.mode === 'coach' || l.mode === 'ferry') body = `<div class="acts" style="margin-top:8px">${l.mode === 'coach' ? link('National Express', 'https://www.nationalexpress.com/en') + link('Megabus', 'https://uk.megabus.com/') : link('Uber Boat', 'https://www.thamesclippers.com/')}</div>`;
  else body = E.inLondon(l.from) ? `<p class="soft">Nothing to book: tap in with the same card or phone all day and TfL caps the total.</p><div class="acts" style="margin-top:8px">${link('Check the fare', 'https://tfl.gov.uk/fares/find-fares/tube-and-rail-fares/single-fare-finder')}</div>` : '<p class="soft">Pay the driver by contactless when you board.</p>';
  return `<section class="book">${head}${body}</section>`;
}
function vBook(r) {
  const legs = [];
  r.legs.filter(l => l.mode !== 'walk' || r.legs.length === 1).forEach(l => { // connecting trains are one through ticket
    const p = legs[legs.length - 1];
    if (p && p.mode === 'train' && l.mode === 'train' && r.tflFare == null && !l.fixed) { const c = Object.assign({}, p.cost); ['amt', 'low', 'high'].forEach(k => { c[k] = (p.cost[k] || 0) + (l.cost[k] || 0); }); legs[legs.length - 1] = Object.assign({}, p, { to: l.to, cost: c }); } else legs.push(l);
  });
  return `<div class="sign">${btn('unbook', ic('back') + ' Route', 'plain', 'style="padding:0 8px 0 0;margin-left:-4px"')}<div class="head"><h2>Book and pay for this journey</h2><p class="figure" style="font-size:28px">${cost(r)}</p></div></div>
  <div class="pad"><p class="note">Each seller opens in its own site or app, where you pay. Book trains first, since those prices rise and seats sell out.</p>${legs.sort((a, b) => (b.mode === 'train') - (a.mode === 'train')).map(l => booking(l, r)).join('')}<p class="soft" style="margin-top:8px">Train and taxi prices are typical ranges, because sellers do not publish live fares openly. The seller's price is the one you pay.</p></div>`;
}

// ---- Status ----
function vStatus() {
  const st = useStatus(), lines = TUBE ? Object.entries(TUBE.lines).map(([id, l]) => ({ id, name: l.name, color: l.color, s: st && st[id] })) : [];
  const rail = st ? Object.values(st).filter(s => s.mode === 'national-rail' && s.level) : [];
  lines.sort((a, b) => ((b.s || {}).level || 0) - ((a.s || {}).level || 0));
  const bad = lines.filter(l => l.s && l.s.level).length, strikes = st ? Object.values(st).filter(s => s.strike).length : 0;
  return `<div class="sign"><div class="head"><div><h2>${!st ? 'Live status has not loaded' : strikes ? strikes + ' line' + (strikes > 1 ? 's' : '') + ' affected by strikes' : bad ? bad + ' line' + (bad > 1 ? 's' : '') + ' with problems' : 'Good service on all lines'}</h2><p style="font-size:14px;margin-top:4px">${st ? 'Checked at ' + time(S.statusAt) : 'Lines are planned as if running normally.'}</p></div>${btn('status', ic('refresh'), 'icon', 'aria-label="Check again"')}</div></div>
  <div class="pad"><p class="soft" style="margin-bottom:12px">Suspended lines are left out of routes and strikes push a route down. Choose Avoid to do the same to any line yourself.</p>
  <ul class="status">${lines.map(l => `<li><i style="background:${l.color}"></i><div><b>${esc(l.name)}</b><br><span class="l${l.s ? l.s.level : ''}" style="font-size:14px">${l.s ? (l.s.strike ? 'Strike action: ' : '') + esc(l.s.text) : 'Status unknown'}</span></div>${btn('avoid', prefs.avoid.includes(l.id) ? 'Avoiding' : 'Avoid', '', `data-l="${l.id}" aria-pressed="${prefs.avoid.includes(l.id)}" aria-label="Avoid ${esc(l.name)}"`)}${l.s && l.s.level && l.s.reason ? `<p class="reason">${esc(l.s.reason)}</p>` : ''}</li>`).join('')}</ul></div>
  ${rail.length ? `<div class="pad"><h3>Train companies with problems</h3><ul class="status" style="margin-top:8px">${rail.map(s => `<li><i style="background:${COLOR.train}"></i><div><b>${esc(s.name)}</b><br><span class="l${s.level}" style="font-size:14px">${esc(s.text)}</span></div><span></span>${s.reason ? `<p class="reason">${esc(s.reason)}</p>` : ''}</li>`).join('')}</ul></div>` : ''}
  <div class="pad"><h3>Coming up and elsewhere</h3><div class="acts" style="margin-top:10px">${link('Planned Tube works', 'https://tfl.gov.uk/tube-dlr-overground/status/')}${link('Train strikes', 'https://www.nationalrail.co.uk/travel-information/industrial-action/')}${link('Motorways, England', 'https://nationalhighways.co.uk/travel-updates/')}${link('Traffic Scotland', 'https://www.traffic.gov.scot/')}${link('Traffic Wales', 'https://traffic.wales/')}</div></div>`;
}

// ---- Build your own ----
function vBuild() {
  const B = S.build;
  return `<div class="sign"><h2>Build your own journey</h2><p style="font-size:14px;margin-top:4px">Add stops, choose how to travel between them, or let Wayfare choose.</p></div><div class="pad">
  ${B.stops.map((p, i) => `<div class="stop">${field('s' + i, i ? i === B.stops.length - 1 ? 'To' : 'Via' : 'From', p)}${B.stops.length > 2 ? btn('unstop', ic('x'), 'icon', `data-i="${i}" aria-label="Remove stop ${i + 1}" style="width:44px"`) : '<span></span>'}</div>${i < B.stops.length - 1 ? `<div class="via"><label for="m${i}" class="soft">by</label><select id="m${i}" data-bm="${i}">${['best', 'walk', 'cycle', 'hire', 'tube', 'bus', 'train', 'drive', 'taxi'].map(m => `<option value="${m}" ${B.modes[i] === m ? 'selected' : ''}>${m === 'best' ? 'Best option' : MODE[m]}</option>`).join('')}</select></div>` : ''}`).join('')}
  <div class="acts" style="margin-top:14px">${btn('addstop', 'Add a stop')}${btn('build', S.busyB ? 'Working…' : 'Plan it', 'btn go')}</div></div>
  ${S.built ? S.built.error ? `<div class="pad"><p class="note bad">${esc(S.built.error)}</p></div>` : `<div class="pad"><div class="head"><div><p class="figure">${dur(S.built.mins)}</p><p class="soft">${time(S.built.dep)} to ${time(S.built.arr)}${S.built.src === 'offline' ? ', estimated' : ''}</p></div><p class="figure" style="font-size:28px">${cost(S.built)}</p></div>${warn(S.built)}<div class="acts" style="margin-top:14px">${btn('startb', 'Start this journey', 'btn go')}${btn('bookb', 'Book and pay', 'btn dark')}</div></div>${legsList(S.built)}` : ''}`;
}
async function build() {
  const B = S.build;
  if (!await settle()) return;
  if (B.stops.some(p => !p)) { toast('Fill in every stop first.'); return; }
  S.busyB = true; render();
  let when = new Date(), legs = [], live = false, err = '', nearSt = p => { const s = RAIL.map(x => [E.km(p, x), x]).sort((a, b) => a[0] - b[0])[0]; return s[0] < 1 ? Object.assign({}, p, { crs: s[1].crs }) : p; };
  for (let i = 0; i < B.stops.length - 1 && !err; i++) {
    const m = B.modes[i], a = B.stops[i], b = B.stops[i + 1], P = Object.assign({}, prefs, { maxMins: 0, maxCost: 0, maxKm: 0, maxChanges: 9, maxWalk: m === 'best' ? prefs.maxWalk : 5, modes: m === 'best' ? prefs.modes : Object.fromEntries(Object.keys(prefs.modes).map(k => [k, k === m])) });
    let got = null;
    if (navigator.onLine || m === 'best') {
      let routes = [];
      if (navigator.onLine) try { routes = (await Live.plan(a, b, { prefs: P, when, arriveBy: null, rail: RAIL })).routes; } catch (e) { /* offline below */ }
      if (!routes.length && m === 'best') routes = E.offline(NET, RAIL, a, b, P, when, false, blocked());
      const rk = E.rank(routes, { prefs: P, status: useStatus(), net: NET, when }).list; got = m === 'best' ? rk[0] : rk.find(r => m === 'walk' || r.legs.some(l => l.mode !== 'walk'));
    }
    if (got && got.src === 'live') live = true;
    if (!got) { got = E.custom(NET, m === 'train' ? [nearSt(a), nearSt(b)] : [a, b], [m], P, when, false, blocked()); if (got.error) { err = got.error; break; } }
    const gap = Math.max(0, Math.round((got.dep - when) / 6e4)); got.legs[0].wait = (got.legs[0].wait || 0) + gap;
    if (got.tflFare != null) { E.price(got, prefs); got.legs.forEach(l => { l.fixed = l.cost; }); }
    legs.push(...got.legs); when = got.arr;
  }
  S.busyB = false;
  if (err) S.built = { error: err, legs: [] };
  else {
    const r = E.finish(legs, new Date(), false, { src: live ? 'live' : 'offline' });
    E.disrupt(E.summarise(r), useStatus(), prefs.avoid); E.price(r, prefs);
    legs.forEach(l => { if (l.fixed) l.cost = l.fixed; });
    r.cost = legs.reduce((t, l) => t + l.cost.amt, 0); r.low = legs.reduce((t, l) => t + (l.cost.low == null ? l.cost.amt : l.cost.low), 0); r.high = legs.reduce((t, l) => t + (l.cost.high == null ? l.cost.amt : l.cost.high), 0);
    S.built = r;
  }
  store.set('build', B); render(); drawRoute(S.built.error ? null : S.built);
}

// ---- Prices and settings ----
function vPrices() {
  const P = E.PRICES, num = (id, t, s, step) => `<label class="set" for="${id}"><span>${t}<small>${s}</small></span><input type="number" inputmode="decimal" id="${id}" data-n="${id}" min="0" step="${step}" value="${prefs[id]}"></label>`;
  const row = (t, v, s) => `<div class="set"><span>${t}<small>${s}</small></span><b style="text-align:right">${v}</b></div>`;
  return `<div class="sign"><h2>What each way costs</h2><p style="font-size:14px;margin-top:4px">One adult, last checked ${P.checked}</p></div>
  <div class="pad"><h3 style="margin-bottom:8px">Your costs</h3>${num('fuel', 'Fuel or charging', 'pence a mile', 1)}${num('parking', 'Parking', '£ each trip', 1)}
  <label class="check"><input type="checkbox" id="railcard" data-c="railcard" ${prefs.railcard ? 'checked' : ''}> I have a railcard (a third off train estimates)</label><label class="check"><input type="checkbox" id="ulez" data-c="ulez" ${prefs.ulez ? 'checked' : ''}> My car does not meet the ULEZ standard</label></div>
  <div class="pad"><h3 style="margin-bottom:8px">Published prices</h3>${row('Tube, zone 1', '£3.00–3.10', 'off-peak and peak')}${row('Tube, zones 1 and 2', '£3.10–3.60', 'off-peak and peak')}${row('Tube, zones 1 to 6', '£4.00–5.90', 'off-peak and peak')}${row('London bus or tram', '£1.85', 'more buses free within an hour')}${row('Bus elsewhere in England', 'up to £3', 'cap drops to £2 from January 2027')}${row('Santander Cycles', '£1.65', 'each 30 minutes')}${row('Lime', '£1 + 31p a minute', 'pay as you go')}${row('Congestion Charge', '£18', '7am to 6pm weekdays, noon to 6pm weekends')}${row('ULEZ', '£12.50', 'older cars, every day')}${row('Trainline booking fee', '£0.59–2.79', 'train companies charge none')}</div>
  <div class="pad"><h3>Put Wayfare on your iPhone</h3><p style="margin-top:6px">Open it in Safari, tap Share, then Add to Home Screen. After one visit it opens without signal, with the whole Tube network, 2,600 stations and the map areas you have already viewed.</p></div>
  <p class="pad soft">Postcodes from postcodes.io. Station data © David Wheatley and contributors, ODbL. Contains OS data © Crown copyright. Timetables outside London from Transitous.</p>`;
}

// ---- Follow mode ----
function vTrip() {
  const T = S.trip, r = T.route, l = r.legs[Math.min(T.leg, r.legs.length - 1)], done = T.leg >= r.legs.length;
  const left = done ? 0 : remaining();
  if (!done && Track.rides(l)) return vRide(T, r, l, left);
  return `<div class="sign">${done ? '<h2>You have arrived</h2>' : `<div class="head"><div><p style="font-weight:600">${l.mode === 'walk' ? 'Walk' : MODE[l.mode] === 'Tube' ? 'Take the ' + esc(l.lineName) : esc(l.lineName || MODE[l.mode])} to</p><h2 style="font-size:27px">${esc(l.to.name)}</h2><p>${l.towards ? 'Towards ' + esc(l.towards) + '. ' : ''}${(l.stops || []).length ? l.stops.length + ' stops, ' : ''}${dur(l.mins)}</p></div><div style="text-align:right"><p class="figure" style="font-size:30px">${dur(left)}</p><p>arrive ${time(Date.now() + left * 6e4)}</p></div></div>`}</div>
  <div class="pad stack">${tripBody(T, r, done, left)}</div>${legsList(r)}`;
}
// On a bus or train: current stop, stops to go, and which vehicle you are on.
function vRide(T, r, l, left) {
  const x = T.at, H = l.halts, n = H.length - 1, on = !!(T.on && x), end = H[n].name;
  const title = !on ? `<p style="font-weight:600">Board the ${esc(l.lineName || MODE[l.mode])} at</p><h2 style="font-size:27px">${esc(H[0].name)}</h2><p>${l.towards ? 'Towards ' + esc(l.towards) + '. ' : ''}${l.platform ? esc(/^\w$/.test(l.platform) ? 'Stop ' + l.platform : l.platform) : ''}</p>`
    : x.left <= 0 ? `<p style="font-weight:600">Get off here</p><h2 style="font-size:27px">${esc(end)}</h2>`
      : `<p style="font-weight:600">${x.here ? 'You are at' : 'You have passed'}</p><h2 style="font-size:27px">${esc(H[x.i].name)}</h2><p>Next stop: <b>${esc(H[x.i + 1].name)}</b></p>`;
  const src = { gps: 'From your location', vehicle: `From live tracking of your ${l.mode === 'bus' ? 'bus, ' + esc(T.vid || '') : 'train'}`, time: 'Estimated from the timetable' };
  const wait = v => Math.max(0, Math.round((v.at[0] - Date.now()) / 6e4));
  const deps = (T.deps || []).slice(0, 3).map(v => btn('board', `${wait(v) ? wait(v) + ' min' : 'Due'}${v.to ? `<small style="font-weight:400">${esc(v.to.replace(/ (Underground|DLR|Rail) Station| \(London\)/g, '').slice(0, 26))}</small>` : ''}`, 'btn', `data-v="${esc(v.id)}" aria-label="I am on the one due in ${wait(v)} minutes"`)).join('');
  return `<div class="sign"><div class="head"><div>${title}</div><div style="text-align:right"><p class="figure" style="font-size:30px;white-space:nowrap">${on ? x.left > 0 ? x.left + (x.left > 1 ? ' stops' : ' stop') : 'Now' : dur(left)}</p><p>${on ? 'get off ' + time(x.eta) : 'arrive ' + time(Date.now() + left * 6e4)}</p></div></div>
  ${on ? `<div class="line" role="img" aria-label="${x.i} of ${n} stops done">${H.map((h, i) => `<i class="${i <= x.i ? 'd' : ''}${i === x.i ? ' h' : ''}"></i>`).join('')}</div><p style="font-size:14px">${src[x.src]}. Get off at ${esc(end)}.</p>` : ''}</div>
  <div class="pad stack">${on && x.left === 1 ? `<p class="note bad" style="font-weight:600;font-size:17px">Get off at the next stop, ${esc(end)}</p>` : ''}
  ${!on ? `<div>${deps ? `<p style="margin-bottom:8px">Coming to ${esc(H[0].name)}. Tap the one you get on:</p><div class="acts">${deps}</div>` : `<p class="soft">${E.inLondon(l.from) && l.mode !== 'train' ? navigator.onLine ? T.polled ? 'No live times for this stop right now.' : 'Checking live times…' : 'No signal for live times.' : `Due ${time(H[0].at)} by the timetable. Live delays are not available here, so check the board or stop display.`}</p>${l.from.crs ? `<div class="acts" style="margin-top:8px">${link('Live departures', `https://www.realtimetrains.co.uk/search/simple/gb-nr:${l.from.crs}`)}</div>` : ''}`}</div>` : ''}
  ${tripBody(T, r, false, left, on ? 'I have got off' : 'I am on board')}</div>
  ${on ? `<ol class="halts">${H.map((h, i) => `<li class="${i < x.i ? 'd' : i === x.i ? 'h' : ''}"${i === x.i ? ' aria-current="step"' : ''}><i style="background:${colour(l)}"></i><span>${esc(h.name)}${i === n ? ' <b>(get off)</b>' : ''}</span><time>${i < x.i ? '' : i === x.i ? x.here ? 'now' : 'passed' : time(T.veh && T.veh.at[i] ? T.veh.at[i] : x.eta - (H[n].at - h.at))}</time></li>`).join('')}</ol>` : ''}
  <details class="pad" style="padding-top:0"><summary>Whole journey</summary><div style="margin:0 -16px">${legsList(r)}</div></details>`;
}
function tripBody(T, r, done, left, next) {
  return `${T.offer ? `<div class="note sign"><h3>${esc(T.offer.why)}</h3><p style="margin-top:4px">New route from ${T.offer.gps ? 'where you are' : esc(T.offer.at)}: ${dur(T.offer.route.mins)}, ${cost(T.offer.route)}, by ${esc(how(T.offer.route))}. Your current route has about ${dur(left)} left.</p><div class="acts">${btn('take', 'Switch to it', 'btn dark')}${btn('keep', 'Keep mine')}</div></div>` : ''}
  ${T.news ? `<p class="note bad">${esc(T.news.length > 170 ? T.news.slice(0, 165).replace(/\s\S*$/, '') + '…' : T.news)}</p>` : ''}
  <div class="acts">${done ? '' : btn('next', next || 'Next step', 'btn go')}${(T.leg || T.on) && !done ? btn('prev', 'Back a step') : ''}${done ? '' : btn('replan', T.busy ? 'Checking…' : 'Replan from here')}${btn('stop', done ? 'Finish' : 'End')}${btn('tbook', 'Tickets')}</div>
  <p class="soft">${T.gps ? 'Following your location' : 'No location signal, so tap the yellow button as you go'}. ${T.checked ? 'Disruption checked ' + time(T.checked) + ', again every minute.' : navigator.onLine ? 'Checking for disruption…' : 'Offline: disruption checks resume with signal.'}</p>`;
}
function remaining() {
  const T = S.trip, r = T.route, l = r.legs[T.leg];
  if (T.on && T.at) return Math.max(1, Math.round((T.at.eta - Date.now()) / 6e4) + r.legs.slice(T.leg + 1).reduce((t, x) => t + x.mins + (x.wait || 0), 0));
  let f = Math.min(.95, (Date.now() - T.legAt) / 6e4 / l.mins);
  if (T.gps && S.pos && l.km) f = Math.max(0, Math.min(1, 1 - E.km(S.pos, l.to) / Math.max(.05, E.km(l.from, l.to))));
  const timed = r.src === 'live' && r.legs.slice(T.leg).some(x => !['walk', 'cycle', 'hire', 'drive', 'taxi'].includes(x.mode)) ? (r.arr - Date.now()) / 6e4 : 0; // cannot beat the timetable
  return Math.max(1, Math.round(timed), Math.round(l.mins * (1 - f) + r.legs.slice(T.leg + 1).reduce((t, x) => t + x.mins + (x.wait || 0), 0)));
}
function startTrip(r) {
  S.trip = { route: r, leg: 0, legAt: Date.now(), gps: false, off: 0, dest: r.legs[r.legs.length - 1].to };
  enter(); store.set('trip', S.trip); render(); drawRoute(r); follow();
}
function follow() {
  if (navigator.geolocation) S.watch = navigator.geolocation.watchPosition(p => { gotPos(p.coords); moved(); }, () => { if (S.trip && S.trip.gps) { S.trip.gps = false; render(); } }, { enableHighAccuracy: true, maximumAge: 5000 });
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { S.lock = w; }).catch(() => {});
  clearInterval(S.timer); S.timer = setInterval(check, 60000); check();
  clearInterval(S.tick); S.tick = setInterval(tick, 10000); poll();
}
function stopTrip() {
  if (S.watch != null) navigator.geolocation.clearWatch(S.watch);
  if (S.lock) S.lock.release().catch(() => {});
  clearInterval(S.timer); clearInterval(S.tick); vehLayer.clearLayers(); S.trip = null; S.watch = S.lock = null; store.set('trip', null); render(); drawPins(); drawRoute(current());
}
// ---- Stop by stop ----
const vehLayer = L.layerGroup().addTo(map), ride = () => { const T = S.trip, l = T && T.route.legs[T.leg]; return l && Track.rides(l) ? l : null; };
function enter() { // new leg: forget the last vehicle, work out where the stops are
  const T = S.trip; Object.assign(T, { on: 0, at: null, veh: null, vid: null, deps: null, polled: 0, told: null, far: 0 }); vehLayer.clearLayers();
  const l = ride(); if (!l) return;
  l.halts.forEach(h => { if (h.lat == null) { const s = TUBE && (h.ids || []).map(i => TUBE.stations[i]).find(Boolean); if (s) { h.lat = s[1]; h.lon = s[2]; } } });
  Track.prepare(l);
  if (l.mode === 'bus' && l.route && navigator.onLine) Live.lineStops(l.route).then(k => { l.halts.slice(1, -1).forEach(h => { h.lat = h.lon = undefined; h.at = null; }); Track.prepare(l, k); if (S.trip === T) locateMe(true); }).catch(() => {});
}
function board(id) {
  const T = S.trip, l = ride(); if (!l) return;
  const v = id && (T.deps || []).find(d => d.id === id);
  T.on = v && v.at[0] > Date.now() ? v.at[0] : Date.now(); T.vid = id || null; T.veh = v ? { at: v.at, seen: Date.now() } : null; T.off = 0;
  locateMe(); store.set('trip', T); render(); poll();
}
function locateMe(draw) {
  const T = S.trip, l = ride(); if (!l || !T.on) return;
  T.at = Track.locate(l, { now: Date.now(), pos: S.pos, veh: T.veh, on: T.on, last: T.at ? T.at.i : 0, timed: l.mode === 'train' && T.route.source === 'National timetables' });
  vehLayer.clearLayers();
  if (T.at.src !== 'gps') L.circleMarker([T.at.point.lat, T.at.point.lon], { radius: 10, color: '#17181a', weight: 3, fillColor: '#ffd60a', fillOpacity: 1, interactive: false }).addTo(vehLayer);
  const key = T.leg + ':' + (T.at.left <= 0 ? 0 : T.at.left === 1 ? 1 : 2);
  if (T.at.left <= 1 && T.told !== key) { T.told = key; chime(); }
  if (draw && !S.book) render();
}
function chime() { // only while the app is open; iPhones do not let web pages vibrate
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  try { const a = S.audio, t = a.currentTime; [0, .25].forEach((d, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = i ? 990 : 740; g.gain.setValueAtTime(.2, t + d); g.gain.exponentialRampToValueAtTime(.001, t + d + .22); o.connect(g).connect(a.destination); o.start(t + d); o.stop(t + d + .23); }); } catch (e) { /* no sound allowed */ }
}
function wake() { try { S.audio = S.audio || new (window.AudioContext || window.webkitAudioContext)(); S.audio.resume(); } catch (e) { /* no sound */ } }
async function poll() { // live vehicles on this line, London only
  const T = S.trip, l = ride(); if (!l || !l.route || l.mode === 'train' || !navigator.onLine || document.hidden || T.polling || !E.inLondon(l.from)) return;
  T.polling = true;
  try {
    const p = await Live.arrivals(l.route); if (S.trip !== T || ride() !== l) return;
    T.deps = Track.departures(l, p);
    if (T.on && T.vid) { const v = Track.follow(l, p, T.vid); if (v) T.veh = v; }
  } catch (e) { /* GPS or timetable instead */ } finally { T.polling = false; if (S.trip === T && ride()) { T.polled = Date.now(); locateMe(); if (!S.book) render(); } }
}
let ticks = 0;
function tick() { if (!ride() || document.hidden) return; locateMe(true); if (++ticks % 2 === 0) poll(); }
function step(n) {
  const T = S.trip; wake();
  if (n > 0 && ride() && !T.on) board();
  else if (n < 0 && T.on) { enter(); render(); poll(); }
  else move(n);
}
function move(n) { const T = S.trip; T.leg = Math.max(0, Math.min(T.route.legs.length, T.leg + n)); T.legAt = Date.now(); T.off = 0; enter(); store.set('trip', T); render(); poll(); if (T.route.legs[T.leg]) map.fitBounds(T.route.legs[T.leg].path, { padding: [50, 50], maxZoom: 16 }); }
function moved() {
  const T = S.trip; if (!T) return;
  const first = !T.gps, l = T.route.legs[T.leg]; T.gps = true;
  if (!l || S.pos.acc > 400) { if (first) render(); return; }
  const riding = Track.rides(l);
  if (riding) {
    if (!T.on) { // moving along the line away from the stop means you are on board
      const p = Track.project(S.pos, l.path, Track.measure(l.path), 0);
      T.far = p.d < 60 && p.s > 250 && S.pos.acc < 80 ? (T.far || 0) + 1 : 0;
      if (T.far >= 3) { board(); toast('Looks like you are on board. Tracking your stops.'); return; }
    } else locateMe();
  }
  if (!(riding && !T.on) && E.km(S.pos, l.to) * 1000 < Math.max(60, Math.min(120, S.pos.acc))) { move(1); return; }
  const nx = T.route.legs[T.leg + 1], here = E.toPath(S.pos, l.path);
  if (nx && nx.path.length > 2 && here > 200 && E.toPath(S.pos, nx.path) < 60 && (!riding || T.on)) { move(1); return; }
  const rest = T.route.legs.slice(T.leg), mapped = rest.every(x => x.path.length > 2 || x.mode === 'walk');
  T.off = Math.min(...rest.map(x => E.toPath(S.pos, x.path))) > (mapped ? 300 : 900) + S.pos.acc ? T.off + 1 : 0;
  if (T.off === 3 && !T.offer) replan('You have left the route');
  if ((first || T.on) && !S.book) render();
}
const here = () => { const T = S.trip, l = T.route.legs[T.leg]; return S.pos && Date.now() - S.pos.at < 18e4 ? { p: { name: 'My location', lat: S.pos.lat, lon: S.pos.lon }, gps: true } : T.on && T.at && ride() ? { p: (h => ({ name: h.name, lat: h.lat, lon: h.lon }))(l.halts[Math.min(T.at.i + (T.at.here ? 0 : 1), l.halts.length - 1)]), gps: false } : { p: l ? l.from : T.dest, gps: false }; };
async function replan(why, onlyIfBetter) {
  const T = S.trip; if (!T || T.busy || !T.route.legs[T.leg]) return;
  T.busy = true; if (!onlyIfBetter) render();
  const h = here(), cur = T.route.legs[T.leg].mode;
  // Only offer your own bike or car if you are on it now.
  const use = Object.assign({}, prefs, { modes: Object.assign({}, prefs.modes, { cycle: cur === 'cycle', drive: cur === 'drive' }) });
  const res = await compute(h.p, T.dest, { when: new Date(), arriveBy: null }, null, use).catch(() => null);
  if (S.trip !== T) return;
  T.busy = false;
  // Compare door to door: the new route's arrival, including any wait before it leaves.
  const list = res ? E.rank(res.routes, { prefs: use, status: useStatus(), when: new Date(), net: NET }).list : [], best = list[0];
  const sig = T.route.legs.slice(T.leg).filter(l => l.mode !== 'walk').map(l => l.mode + (l.line || '')).join('>'), left = remaining(), mins = best && Math.round((best.arr - Date.now()) / 6e4);
  if (best && best.sig !== T.kept && (onlyIfBetter ? best.src === 'live' && best.sig !== sig && best.level < 2 && mins <= left - 5 : best.sig !== sig || T.off >= 3)) T.offer = { route: best, why: onlyIfBetter ? `A route ${left - mins} minutes faster has opened up` : why, gps: h.gps, at: h.p.name };
  else if (!onlyIfBetter) toast(best ? 'Your current route is still the best choice.' : 'No other route found from here.');
  render();
}
async function check() {
  const T = S.trip; if (!T || document.hidden) return;
  if (!await loadStatus() || S.trip !== T) { if (S.trip === T) render(); return; }
  T.checked = Date.now(); T.n = (T.n || 0) + 1;
  const rest = T.route.legs.slice(T.leg), was = T.level || 0;
  E.disrupt(T.route, useStatus(), prefs.avoid);
  T.level = Math.max(0, ...rest.map(l => l.level)); const hit = rest.find(l => l.level === T.level && T.level);
  const why = hit && (hit.lineStatus ? hit.lineStatus.reason || hit.lineStatus.text : (hit.alerts || [])[0] || 'disrupted'), nm = hit && (hit.lineName || MODE[hit.mode]);
  T.news = hit ? why.toLowerCase().startsWith(nm.toLowerCase()) ? why : `${nm}: ${why}` : '';
  const road = rest.filter(l => ['drive', 'taxi', 'bus', 'cycle', 'hire'].includes(l.mode) && E.inLondon(l.from));
  if (road.length && T.n % 3 === 1) try {
    const shut = (await Live.roads()).filter(d => (d.closed || /severe|serious/i.test(d.severity)) && road.some(l => l.path.length > 2 && E.toPath(d, l.path) < 40))[0];
    if (S.trip !== T) return;
    if (shut && T.shut !== shut.text) { T.shut = shut.text; T.news = `Road disruption ahead: ${shut.text}. ${shut.detail.slice(0, 160)}`; T.level = Math.max(T.level, 1); if (!T.offer) { render(); await replan('Road disruption on your route'); return; } } else if (shut) T.news = `Road disruption ahead: ${shut.text}`;
  } catch (e) { /* roads feed is optional */ }
  render();
  if (T.level >= 2 && T.level > was && !T.offer) await replan(hit && hit.lineStatus && hit.lineStatus.strike ? 'Strike action on your route' : 'Disruption on your route');
  else if (T.n % 4 === 0 && !T.offer) await replan('', true);
}

// ---- Rendering and events ----
const TABS = { plan: 'Plan', build: 'Build', status: 'Status', prices: 'Prices' };
function render() {
  S.stale = false;
  const opened = [...view.querySelectorAll('details')].map(d => d.open), keep = $('#panel').scrollTop, key = [S.tab, !!S.sel, S.book, !!S.trip].join();
  view.innerHTML = S.book ? vBook(S.trip ? S.trip.route : S.tab === 'build' ? S.built : S.sel) : S.trip ? vTrip() : S.tab === 'plan' ? S.sel ? vRoute(S.sel) : vPlan() : S.tab === 'build' ? vBuild() : S.tab === 'status' ? vStatus() : vPrices();
  if (S.trip && render.key === key) view.querySelectorAll('details').forEach((d, i) => { if (opened[i]) d.open = true; });
  const w = $('#whenMode'); if (w) w.value = S.whenMode;
  $('#panel').scrollTop = render.key === key ? keep : 0; render.key = key;
  const n = useStatus() ? Object.values(S.status).filter(s => s.level && s.mode !== 'national-rail').length : 0;
  $('#tabs').innerHTML = Object.keys(TABS).map(t => `<button type="button" data-a="tab" data-t="${t}" ${S.tab === t ? 'aria-current="page"' : ''}>${ic(t)}${S.trip && t === 'plan' ? 'Journey' : TABS[t]}${t === 'status' && n ? ` (${n})` : ''}</button>`).join('');
  net();
}
const lab = () => { S.sel = null; S.book = false; };
const act = {
  tab: d => { const t = d.t; if (S.trip && t !== 'plan') { toast('End the journey first to use ' + TABS[t] + '.'); return; } S.tab = t; lab(); render(); drawPins(); drawRoute(t === 'build' ? S.built && !S.built.error ? S.built : null : S.list[0]); if (t === 'status' && !statusFresh()) act.status(); },
  swap: () => { [S.from, S.to] = [S.to, S.from]; render(); drawPins(); plan(); },
  clear: d => { setPlace(d.k, null, true); const i = document.getElementById(d.k); if (i) i.focus(); },
  go: async () => { if (document.activeElement) document.activeElement.blur(); if (!await settle()) return; loadStatus().then(() => plan()); plan(); },
  mode: d => { prefs.modes[d.m] = !prefs.modes[d.m]; save(); rerank(); render(); drawRoute(S.list[0]); if (prefs.modes[d.m]) plan(true); },
  pri: d => { prefs.priority = d.p; save(); rerank(); render(); drawRoute(S.list[0]); },
  reset: () => { ['maxMins', 'maxCost', 'maxKm', 'maxWalk', 'maxChanges', 'stepFree'].forEach(k => { prefs[k] = E.DEFAULTS[k]; }); prefs.modes = Object.assign({}, E.DEFAULTS.modes); save(); rerank(); render(); plan(true); },
  open: d => { S.sel = S.list[d.i]; render(); drawRoute(S.sel); }, back: () => { lab(); render(); drawRoute(S.list[0]); },
  start: () => { wake(); startTrip(S.sel); }, startb: () => { wake(); startTrip(S.built); }, book: () => { S.book = true; render(); }, bookb: () => { S.book = true; render(); }, tbook: () => { S.book = true; render(); }, unbook: () => { S.book = false; render(); },
  status: async () => { const ok = await loadStatus(); if (!ok) toast('Live status is not reachable right now.'); rerank(); render(); },
  avoid: d => { const i = prefs.avoid.indexOf(d.l); i < 0 ? prefs.avoid.push(d.l) : prefs.avoid.splice(i, 1); save(); rerank(); render(); plan(true); toast(i < 0 ? 'Routes will avoid that line.' : 'That line is back in your routes.'); },
  addstop: () => { S.build.stops.push(null); S.build.modes.push('best'); S.built = null; render(); }, unstop: d => { S.build.stops.splice(d.i, 1); S.build.modes.splice(Math.max(0, d.i - 1), 1); S.built = null; render(); drawPins(); drawRoute(null); }, build,
  board: d => { wake(); board(d.v); }, next: () => step(1), prev: () => step(-1), stop: () => { S.sel = null; S.book = false; stopTrip(); }, replan: () => replan('Another way from here'), keep: () => { S.trip.kept = S.trip.offer.route.sig; S.trip.offer = null; render(); },
  take: () => { const T = S.trip; T.route = T.offer.route; T.offer = null; T.news = ''; T.leg = 0; T.level = T.route.level; T.off = 0; T.legAt = Date.now(); enter(); store.set('trip', T); render(); drawRoute(T.route); poll(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b.dataset); if (!e.target.closest('.box')) shut(); });
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('[data-a-toggle]')) S.open = e.target.open; }, true);
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'whenMode') { S.whenMode = t.value; if (t.value !== 'now' && !S.whenVal) { const u = E.uk(new Date(Date.now() + 36e5)); S.whenVal = `${u.date}T${u.h}:${u.mi}`; } render(); plan(); }
  else if (t.id === 'whenVal') { S.whenVal = t.value; plan(); }
  else if (d.r) { prefs[d.r] = d.r === 'maxChanges' && +t.value === 4 ? 9 : +t.value; save(); rerank(); render(); drawRoute(S.list[0]); if (d.r === 'maxWalk') plan(true); }
  else if (d.c) { prefs[d.c] = t.checked; save(); rerank(); render(); if (d.c === 'stepFree') plan(true); }
  else if (d.n) { prefs[d.n] = Math.max(0, +t.value || 0); save(); rerank(); }
  else if (d.bm) { S.build.modes[d.bm] = t.value; S.built = null; render(); drawRoute(null); }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset.r) document.getElementById(t.dataset.r + '-out').textContent = OUT[t.dataset.r](+t.value); if (t.dataset.place) suggest(t); });
document.addEventListener('focusin', e => { if (e.target.dataset.place) { e.target.select(); suggest(e.target, true); } });
document.addEventListener('keydown', e => {
  if (!e.target.dataset || !e.target.dataset.place) return;
  const box = e.target.closest('.box').querySelector('.sugs');
  if (!box || !box.querySelector('button')) { // the keyboard's Go key, before any suggestion has arrived
    if (e.key === 'Enter') { e.preventDefault(); if (S.tab === 'build') settle().then(ok => ok && render()); else act.go(); }
    return;
  }
  const it = [...box.children], i = it.findIndex(x => x.classList.contains('on'));
  if (/Arrow(Up|Down)/.test(e.key)) { e.preventDefault(); if (i >= 0) it[i].classList.remove('on'); const n = it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length]; if (n) n.classList.add('on'); }
  else if (e.key === 'Enter') { e.preventDefault(); const n = it[Math.max(0, i)]; if (n) n.click(); } else if (e.key === 'Escape') shut();
});

// ---- Place search: saved stations at once, addresses when online ----
function shut() { document.querySelectorAll('.sugs').forEach(x => x.remove()); }
function setPlace(k, p, quiet) {
  if (k[0] === 's') { S.build.stops[+k.slice(1)] = p; S.built = null; drawRoute(null); } else { S[k] = p; S.example = false; if (!p) { S.raw = []; S.list = []; S.msg = ''; gen++; S.busy = false; drawRoute(null); } }
  if (p && p.name !== 'My location') { S.recent = [p, ...S.recent.filter(x => x.name !== p.name)].slice(0, 5); store.set('recent', S.recent); }
  render(); drawPins(); if (p && p.lat && !quiet) { if (k[0] === 's') map.setView([p.lat, p.lon], 13); else plan(); }
}
function local(q) {
  const n = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ''), k = n(q), seen = new Set(), out = [];
  const add = (name, sub, lat, lon) => { const x = n(name), s = x === k ? 0 : x.startsWith(k) ? 1 : x.includes(' ' + k) ? 2 : -1; if (s >= 0 && !seen.has(x)) { seen.add(x); out.push([s, { name, sub, lat, lon }]); } };
  if (TUBE) Object.values(TUBE.stations).forEach(s => add(s[0], 'TfL station, zone ' + (s[3] || '?'), s[1], s[2]));
  RAIL.forEach(s => add(s.name, 'Train station, ' + s.crs, s.lat, s.lon));
  RAIL.forEach(s => { if (s.crs.toLowerCase() === k) out.push([0, { name: s.name, sub: 'Train station, ' + s.crs, lat: s.lat, lon: s.lon }]); });
  return out.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).map(x => x[1]);
}
let timer, sg = 0;
function suggest(inp, fresh) {
  clearTimeout(timer); const g = ++sg, q = fresh ? '' : inp.value.trim(), k = inp.dataset.place;
  const draw = (list, msg) => {
    if (g !== sg || !inp.isConnected) return; shut();
    const box = document.createElement('div'); box.className = 'sugs';
    const add = (name, sub, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); } b.onmousedown = e => e.preventDefault(); b.onclick = e => { e.stopPropagation(); sg++; shut(); f(); }; box.append(b); };
    if (!q) add('Use my location', '', async () => { try { const p = await locate(); setPlace(k, { name: 'My location', lat: p.lat, lon: p.lon }); } catch (e) { toast('Location is off here. Tap the map instead.'); } });
    list.slice(0, 6).forEach(p => add(p.name, p.sub, () => setPlace(k, p)));
    if (msg) { const m = document.createElement('p'); m.textContent = msg; box.append(m); }
    if (box.children.length) inp.closest('.box').append(box);
  };
  if (q.length < 2) { draw(S.recent); return; }
  const near = local(q); draw(near);
  if (navigator.onLine) timer = setTimeout(async () => { try { const r = await Live.geocode(q, S.pos || { lat: 51.51, lon: -.12 }); draw(near.slice(0, 3).concat(r.filter(x => !near.slice(0, 3).some(y => y.name === x.name))));
    if (!r.length && !near.length && g === sg) draw([], `Nothing found for "${q}". Check the spelling, or tap the map.`); } catch (e) { if (!near.length && g === sg) draw([], 'Place search is not answering. Try again, use a station name, or tap the map.'); } }, 280);
  else if (!near.length) draw([], 'Offline: search by station name, or tap the map.');
}
// Text typed but not picked from the list: use the best match. False if there is none.
async function settle() {
  for (const inp of view.querySelectorAll('[data-place]')) {
    const k = inp.dataset.place, q = inp.value.trim(), now = k[0] === 's' ? S.build.stops[+k.slice(1)] : S[k];
    if (!q || now && now.name === q) continue;
    clearTimeout(timer); sg++; shut();
    let p = local(q)[0];
    if (!p || p.name.toLowerCase() !== q.toLowerCase()) try { p = (await Live.geocode(q, S.pos || { lat: 51.51, lon: -.12 }))[0] || p; } catch (e) { /* station match, if any */ }
    if (!p) { toast(`Could not find "${q}". Check it, or tap the map.`); inp.focus(); return false; }
    if (k[0] === 's') { S.build.stops[+k.slice(1)] = p; S.built = null; } else { S[k] = p; S.example = false; }
    inp.value = p.name; S.recent = [p, ...S.recent.filter(x => x.name !== p.name)].slice(0, 5); store.set('recent', S.recent);
  }
  drawPins(); return true;
}

// ---- Start ----
addEventListener('online', () => { net(); if (S.trip) check(); else loadStatus().then(() => plan(true)); });
addEventListener('offline', () => { S.live = false; net(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S.trip) check(); else if (Date.now() - S.statusAt > 3e5) loadStatus().then(ok => { if (ok) { rerank(); if (S.tab === 'plan' && !S.sel && !typing()) render(); } }); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render(); drawPins();
Promise.all(['data/tube.json', 'data/rail.json', 'data/thames.json'].map(u => fetch(u).then(r => r.json()))).then(async ([t, r, w]) => {
  TUBE = t; NET = E.makeNet(t); THAMES = w; RAIL = r.map(s => ({ name: s[0], crs: s[1], lat: s[2], lon: s[3] })); drawBase();
  const old = store.get('trip', null);
  if (old) { const fix = x => { x.dep = +new Date(x.dep); x.arr = +new Date(x.arr); }; fix(old.route); old.route.legs.forEach(fix); old.busy = old.polling = false; old.offer = null; S.trip = old; render(); drawRoute(old.route); follow(); return; }
  plan(); if (await loadStatus()) plan(true);
  if (navigator.permissions && last) navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') locate().catch(() => {}); }).catch(() => {});
}).catch(() => { view.innerHTML = '<p class="pad">The saved station data did not load. Reload the page to try again.</p>'; });
window.Wayfare = { S, tick, poll, locateMe, startTrip, replan, check, moved, gotPos };
}
