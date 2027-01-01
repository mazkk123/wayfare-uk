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
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>', crowd: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9.500" r="2.200"/><path d="M3.500 19c0-3.500 2.300-5.500 5.500-5.500s5.500 2 5.500 5.500M16.500 14c2.500 0 4 1.600 4 4"/>',
  closed: '<circle cx="12" cy="12" r="9"/><path d="M7 12h10" stroke-width="3.500"/>', cone: '<path d="M12 4l6 15H6zM4 20h16M9.500 12h5"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', work: '<rect x="3.500" y="8" width="17" height="11" rx="2"/><path d="M9 8V5h6v3M3.500 13h17"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3.500 2"/>', pin: '<path d="M12 21s-6.500-6-6.500-11a6.500 6.500 0 0113 0c0 5-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.200"/>', share: '<path d="M12 15V4M8 7.500L12 4l4 3.500M6 12v8h12v-8"/>', best: '<path d="M12 4l2.500 5.200 5.500.7-4 3.900 1 5.700-5-2.800-5 2.800 1-5.700-4-3.900 5.500-.7z"/>',
  plan: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.500 18H15a3 3 0 000-6H9a3 3 0 010-6h6.500"/>', build: '<path d="M4 6h10M4 12h16M4 18h7M18 15v6M15 18h6"/>',
  status: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', prices: '<path d="M16 8a4 4 0 00-7.500 2v7M6 13h7M6 19h11"/>', locate: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  grow: '<path d="M8 15l4 4 4-4M8 9l4-4 4 4"/>', swap: '<path d="M8 4v16l-4-4M16 20V4l4 4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', refresh: '<path d="M20 11a8 8 0 10-2 6M20 5v6h-6"/>', star: '<path d="M12 4l2.500 5.200 5.500.7-4 3.900 1 5.700-5-2.800-5 2.800 1-5.700-4-3.900 5.500-.7z"/>'
};
Object.assign(I, { hire: I.cycle, dlr: I.tube, overground: I.tube, elizabeth: I.tube, tram: I.train, coach: I.bus });
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || I.train}</svg>`;
const MODE = { walk: 'Walk', cycle: 'Cycle', hire: 'Hire bike', tube: 'Tube', bus: 'Bus', train: 'Train', drive: 'Drive', taxi: 'Taxi', dlr: 'DLR', overground: 'Overground', elizabeth: 'Elizabeth line', tram: 'Tram', ferry: 'Ferry', coach: 'Coach' };
const COLOR = { walk: '#cfcdc4', cycle: '#1f8f4e', hire: '#c8102e', bus: '#dc241f', train: '#0a3d91', drive: '#5c6470', taxi: '#7a4fb5', tube: '#0019a8', dlr: '#00afad', overground: '#ee7623', elizabeth: '#6950a1', tram: '#5fb526', ferry: '#0a8fa8', coach: '#a15c00' };
const TURN = { straight: '<path d="M12 21V4M6 10l6-6 6 6"/>', right: '<path d="M7 21v-9a3 3 0 013-3h9M14 4l5 5-5 5"/>', 'slight right': '<path d="M8 21v-7l9-9M10 5h7v7"/>', 'sharp right': '<path d="M7 21V5l10 9M17 7v7h-7"/>', uturn: '<path d="M17 21V9a5 5 0 00-10 0v7M3 12l4 4 4-4"/>', roundabout: '<circle cx="12" cy="10" r="4.500"/><path d="M12 21v-6.500M15.500 7L20 3M15.500 3H20v4.500"/>', arrive: I.pin };
const arrow = t => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${/left/.test(t) ? `<g transform="matrix(-1 0 0 1 24 0)">${TURN[t.replace('left', 'right')]}</g>` : TURN[t] || TURN.straight}</svg>`;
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
if (prefs.learn == null) prefs.learn = true;
const EX = { from: { name: "King's Cross St. Pancras", lat: 51.5308, lon: -.1238 }, to: { name: 'Cutty Sark, Greenwich', lat: 51.4828, lon: -.0096 } };
const last = store.get('last', null); // saved by earlier versions
const S = {
  tab: 'plan', from: null, to: null, auto: false, bus: {}, after: '', before: '', cat: 'best', arr: {}, places: store.get('places', {}), trips: store.get('trips', last ? [last] : []), pick: null, whenMode: 'now', whenVal: '', list: [], raw: [], hidden: 0, sel: null, trip: null, pos: null, busy: false, live: null, msg: '',
  status: store.get('status', null), statusAt: store.get('statusAt', 0), recent: store.get('recent', []), book: false,
  build: store.get('build', { stops: [EX.from, { name: 'Tower Hill', lat: 51.5098, lon: -.0766 }, EX.to], modes: ['cycle', 'tube'] }), built: null
};
const save = () => store.set('prefs', prefs);
const statusFresh = () => S.status && Date.now() - S.statusAt < 36e5 * 3;
const useStatus = () => statusFresh() ? S.status : null;
const lineStat = () => Object.assign({}, useStatus(), S.bus); // lines, plus the bus routes on show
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
const mark = (p, t) => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: `<div class="end">${t ? `<b>${t}</b>` : ''}</div>`, iconSize: [30, 30], iconAnchor: [15, 36] }), interactive: false });
function drawPins() {
  pins.clearLayers();
  const dot = p => L.circleMarker([p.lat, p.lon], { radius: 7, color: '#17181a', weight: 4, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(pins);
  if (S.trip) mark(S.trip.dest).addTo(pins);
  else if (S.tab === 'build') S.build.stops.forEach((p, i) => p && (i ? mark(p, i + 1).addTo(pins) : dot(p)));
  else { if (S.from && S.to && S.from.name !== 'My location') dot(S.from); if (S.to) mark(S.to).addTo(pins); }
}
// Keeps what matters clear of the search card and the sheet.
function fit(pts, z) {
  const b = $('#top').getBoundingClientRect(), wide = innerWidth >= 820, foot = wide ? 40 : Math.min(innerHeight * .62, innerHeight - snaps().half + 24);
  map.fitBounds(pts, { paddingTopLeft: [wide ? 470 : 36, wide ? 50 : Math.min(b.bottom + 24, innerHeight * .3)], paddingBottomRight: [wide ? 60 : 72, foot], maxZoom: z || 16, animate: !S.trip });
}
function drawRoute(r, move_) {
  routeLayer.clearLayers();
  if (!r) { drawRoads(); return; }
  const all = [];
  if (page() === 'results') shown().filter(x => x !== r).slice(0, 3).forEach(x => x.legs.forEach(l => L.polyline(l.path, { color: '#85888e', weight: 4, opacity: .55, interactive: false }).addTo(routeLayer)));
  r.legs.forEach(l => { l.path.forEach(p => all.push(p)); L.polyline(l.path, { color: '#fff', weight: 10, opacity: .95, interactive: false }).addTo(routeLayer); });
  r.legs.forEach(l => {
    const walk = l.mode === 'walk';
    L.polyline(l.path, { color: walk ? '#17181a' : colour(l), weight: walk ? 5 : 6, dashArray: walk ? '1 9' : l.level === 3 ? '3 10' : null, interactive: false }).addTo(routeLayer);
    if (!walk) [l.from, l.to].forEach(p => L.circleMarker([p.lat, p.lon], { radius: 5, color: '#17181a', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(routeLayer));
  });
  if (move_ !== false && all.length) fit(all);
  drawRoads();
}
map.on('click', e => {
  if (S.trip || S.pick) return;
  const p = { name: 'Pinned place', lat: +e.latlng.lat.toFixed(5), lon: +e.latlng.lng.toFixed(5) }, s = nearest(p);
  if (s && s[1] < 1.2) p.name = (s[1] < .12 ? '' : 'Near ') + s[0];
  const el = document.createElement('div'); el.className = 'acts';
  const opts = S.tab === 'build' ? [['Add as next stop', () => { S.build.stops.push(p); S.build.modes.push('walk'); S.built = null; render(); }]] : [['Go here', () => goTo(p)], ['Start here', () => { S.from = p; S.auto = false; if (S.to) { render(); plan(); } else openSearch('to'); }]];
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
// ---- Closed roads and incidents on the map ----
const roadLayer = L.layerGroup().addTo(map);
const worst = d => d.closed ? 'shut' : /Serious|Severe/.test(d.severity) ? 'bad' : d.severity === 'Moderate' ? 'mid' : '';
function drawRoads() {
  roadLayer.clearLayers(); const on = store.get('roads', true), pg = page(), r = current(), drives = r && r.legs.some(l => l.mode === 'drive' || l.mode === 'taxi');
  $('#layers').setAttribute('aria-pressed', on); if (!on) return;
  if (drives || prefs.noZone) L.polygon(E.CCZ, { color: '#b3141b', weight: 2, dashArray: '6 6', opacity: .8, fillColor: '#b3141b', fillOpacity: .05, interactive: false }).addTo(roadLayer);
  if (map.getZoom() < 11 || pg === 'home' && !drawRoads.asked) return;
  jams.list.filter(d => worst(d) && Nav.live(d, Date.now())).forEach(d => {
    L.marker([d.lat, d.lon], { title: d.text, alt: d.text, icon: L.divIcon({ className: '', html: `<div class="jam ${worst(d)}">${ic(d.closed ? 'closed' : 'cone')}</div>`, iconSize: [44, 44] }) }).bindPopup(`<b>${d.closed ? 'Road closed' : d.category === 'Works' ? 'Roadworks' : esc(d.category || 'Incident')}</b><br>${esc(d.text)}<br>${esc((d.says || d.detail).slice(0, 260))}`, { maxWidth: 260 }).addTo(roadLayer);
  });
}
map.on('zoomend', () => drawRoads());

// ---- Your walking ----
// Typed figures win, then what your own walks show, then a typical 4.8 km/h. All of it stays on this phone.
const walked = () => Nav.paceOf(store.get('walks', []));
function myPace() { const w = walked(); E.setPace(prefs.pace > 0 ? prefs.pace : prefs.learn && w && w.ready ? w.kmh : 0); return E.pace.kmh; }
const paceFrom = () => prefs.pace > 0 ? 'your speed' : E.pace.own ? 'from your last ' + walked().n + ' walks' : 'a typical speed';
const showPace = v => (prefs.mph ? v / 1.609 : v).toFixed(1) + (prefs.mph ? ' mph' : ' km/h');
const stepsIn = km => prefs.step > 0 ? 'about ' + Math.max(10, Math.round(km * 1e5 / prefs.step / 10) * 10).toLocaleString('en-GB') + ' steps' : '';
function footsteps() {
  const T = S.trip, l = T && T.route.legs[T.leg], w = S.walk;
  if (w && (!l || w.T !== T || w.leg !== T.leg)) endWalk();
  if (prefs.learn && l && l.mode === 'walk') { S.walk = Nav.stride(S.walk, S.pos); S.walk.T = T; S.walk.leg = T.leg; }
}
function endWalk() {
  const w = S.walk; S.walk = null; if (!Nav.counts(w)) return;
  store.set('walks', [{ m: Math.round(w.m), s: Math.round(w.s), at: Date.now() }].concat(store.get('walks', [])).slice(0, 40)); myPace();
}
const uses = () => `Times use <b>${showPace(E.pace.kmh)}</b>, ${paceFrom()}.`;
function paceSheet() {
  const w = walked(), sp = prefs.pace > 0 ? (prefs.mph ? prefs.pace / 1.609 : prefs.pace).toFixed(1) : '';
  return `<h2 tabindex="-1" autofocus>Your walking</h2><p id="uses" style="margin:6px 0 12px">${uses()}</p>
  <label class="set" for="pace"><span>Walking speed<small>Leave empty to use your measured walks</small></span><input type="number" inputmode="decimal" id="pace" min="0" step="0.1" placeholder="${E.pace.own && !sp ? showPace(E.pace.kmh).split(' ')[0] : ''}" value="${sp}"></label>
  <div class="seg" role="group" aria-label="Speed unit">${[[0, 'km/h'], [1, 'mph']].map(([v, t]) => btn('unit', t, 'x', `data-v="${v}" aria-pressed="${!!prefs.mph === !!v}"`)).join('')}</div>
  <label class="set" for="step" style="margin-top:12px"><span>Step length in cm<small>Shows how many steps each walk takes</small></span><input type="number" inputmode="decimal" id="step" min="0" step="1" value="${prefs.step || ''}"></label>
  <details><summary>Find these in the iPhone Health app</summary><ol style="padding-left:20px;margin:0"><li>Open Health and search for Walking Speed.</li><li>Copy the average for the last month.</li><li>Do the same for Walking Step Length.</li></ol><p class="soft">Apple does not let websites read Health, so they need typing in once.</p></details>
  <label class="check"><span>Learn from my walks<small>Uses location during journeys you start here. Only distance, time and date are kept, on this phone.</small></span><input type="checkbox" id="learn" data-c="learn" ${prefs.learn ? 'checked' : ''}></label>
  ${w ? `<p>Your last ${w.n === 1 ? 'walk' : w.n + ' walks'}: on average ${dist(w.km)} in ${dur(Math.max(1, Math.round(w.mins)))}, at ${showPace(w.kmh)}.${w.ready ? '' : ' Used once you have done two walks and 1 km in total.'}</p>${btn('nowalks', 'Delete my walks')}` : '<p class="soft">No walks measured yet. Start a journey with a walk of about 5 minutes or more, and keep the app open.</p>'}`;
}

myPace();

// ---- Location ----
function gotPos(c) {
  const nl = guided(), nv = nl && S.trip.nav, face = c.heading != null && !isNaN(c.heading) && c.speed > .7 ? c.heading : nv && nv.d < 40 ? nv.dir : null; S.speed = c.speed || 0;
  S.pos = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, at: Date.now() };
  meLayer.clearLayers();
  L.circle([c.latitude, c.longitude], { radius: c.accuracy, weight: 0, fillColor: '#0b6cff', fillOpacity: .12, interactive: false }).addTo(meLayer);
  L.marker([c.latitude, c.longitude], { icon: L.divIcon({ className: '', html: `<div class="me">${face == null ? '' : `<i style="transform:rotate(${Math.round(face)}deg)"></i>`}</div>`, iconSize: [20, 20] }), interactive: false }).addTo(meLayer);
}
const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { gotPos(p.coords); ok(S.pos); }, no, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }) : no(new Error('none')));
async function showMe() {
  try { const p = await locate(); fit([[p.lat, p.lon]], 15); if (page() === 'home') render(); return p; } catch (e) { toast('Location is off. Allow it in your phone settings, or search for where you are.'); return null; }
}
$('#layers').innerHTML = ic('cone'); $('#layers').onclick = async () => { const on = !store.get('roads', true) || page() === 'home' && !drawRoads.asked; store.set('roads', on); drawRoads.asked = on; if (on) { toast('Showing closed roads, roadworks and the Congestion Charge zone.'); await roadsNow(); } drawRoads(); };
$('#locate').innerHTML = ic('locate'); $('#locate').onclick = () => { if (S.trip && S.pos) { S.follow = true; centre(true); } else showMe(); };
map.on('dragstart', () => { if (S.follow) { S.follow = false; $('#locate').classList.add('off'); } });
const current = () => S.trip ? S.trip.route : S.tab === 'build' ? S.built && !S.built.error ? S.built : null : S.sel || shown()[0];

// ---- Planning ----
const target = () => { let t = S.whenMode !== 'now' && S.whenVal ? E.fromUk(S.whenVal) : new Date(); const arr = S.whenMode === 'arr' && S.whenVal; if (S.after && !arr) t = clock(S.after, t); return { when: t, arriveBy: arr ? t : null }; };
// A time of day on the day of travel. "After" times already gone mean now; "before" times already gone mean tomorrow.
function clock(hm, base, next) { const d = E.fromUk(E.uk(base).date + 'T' + hm); return d >= base ? d : next ? new Date(+d + 864e5) : base; }
const rides = r => r.legs.filter(l => !Nav.STREET.includes(l.mode));
const firstDep = r => +(rides(r)[0] || r).dep, lastArr = r => +(rides(r).pop() || r).arr;
function rerank() {
  const t = target(), r = E.rank(S.raw, { prefs, status: lineStat(), arriveBy: t.arriveBy, when: t.when, net: NET });
  S.list = r.list; S.hidden = r.hidden;
  if (S.after || S.before) {
    const a = S.after ? +E.fromUk(E.uk(t.when).date + 'T' + S.after) : 0, b = S.before ? +(t.arriveBy ? E.fromUk(E.uk(t.when).date + 'T' + S.before) : clock(S.before, t.when, true)) : Infinity, n = S.list.length;
    S.list = S.list.filter(r => firstDep(r) >= a - 6e4 && lastArr(r) <= b + 3e4); S.hidden += n - S.list.length;
  }
  if (prefs.priority === 'soonest') S.list.sort((x, y) => (x.level === 3) - (y.level === 3) || firstDep(x) - firstDep(y) || x.arr - y.arr);
  if (prefs.priority === 'earliest') S.list.sort((x, y) => (x.level === 3) - (y.level === 3) || x.arr - y.arr);
}
async function compute(a, b, t, quick, use) {
  const P = use || prefs; // offline answer first, then live
  const local = E.offline(NET, RAIL, a, b, P, t.when, !!t.arriveBy, blocked());
  if (quick) quick(local);
  let live = { routes: [], failed: 1, total: 1 };
  if (navigator.onLine) try { live = await Live.plan(a, b, { prefs: P, when: t.when, arriveBy: t.arriveBy, rail: RAIL, roads: roadsFor(a, b) }); } catch (e) { /* stay offline */ }
  // Live routes win; offline ones only fill modes that no live source answered.
  const cls = r => { E.summarise(r); return r.modes.map(m => E.TFL.includes(m) ? 'tube' : m).filter((m, i, a) => m !== 'walk' || a.length === 1).sort().join(); }, has = new Set(live.routes.map(cls));
  const gotPT = live.routes.some(r => r.legs.some(l => !['walk', 'cycle', 'hire', 'drive', 'taxi'].includes(l.mode)));
  const fill = local.filter(r => !has.has(cls(r)) && !(gotPT && r.legs.some(l => l.line || l.mode === 'train')));
  return { routes: live.routes.concat(fill), live: live.routes.length > 0 };
}
let gen = 0;
async function plan(quiet) {
  if (!S.from || !S.to || !RAIL.length) return;
  const g = ++gen, t = target();
  if (E.km(S.from, S.to) < .03) { S.raw = []; S.list = []; S.msg = 'Start and destination are the same place.'; render(); return; }
  S.busy = true; S.msg = '';
  if (S.from.name !== 'Pinned place' && S.to.name !== 'Pinned place') { S.trips = [{ from: S.from, to: S.to }, ...S.trips.filter(x => x.from.name + x.to.name !== S.from.name + S.to.name)].slice(0, 4); store.set('trips', S.trips); }
  const show = (raw, live) => { if (g !== gen) return; S.raw = raw; S.live = live; rerank(); if (S.tab === 'plan' && !S.trip && !S.sel) { render(); drawPins(); if (page() === 'results') drawRoute(shown()[0], !quiet); } };
  const r = await compute(S.from, S.to, t, x => { if (!quiet) show(x, null); });
  if (g !== gen) return;
  S.busy = false; S.planned = Date.now(); show(r.routes, r.live); loadDeps();
  const [x, y] = await Promise.all([slow(r.routes, t), busNow(r.routes, t.when)]); drawRoads(); if (!x && !y || g !== gen) return;
  rerank(); if (page() === 'results' || page() === 'route') { render(); drawRoute(S.sel || shown()[0], false); }
}
// Crowds and road trouble: read the stations these routes walk past or board at, then add the delay.
async function spotsFor(legs, when, max) {
  if (!TUBE || !navigator.onLine) return [];
  const n = {}, st = Object.keys(TUBE.stations).filter(id => id.startsWith('940GZZLU')).map(id => ({ id, name: TUBE.stations[id][0], lat: TUBE.stations[id][1], lon: TUBE.stations[id][2] }));
  legs.forEach(l => {
    if (l.mode !== 'walk' && !Nav.TRAINS.includes(l.mode) || !E.inLondon(l.from)) return;
    st.forEach(s => { const d = E.km(s, l.from), near = l.mode === 'walk' ? d < 8 && E.toPath(s, l.path) < 320 : d < .2; if (near) n[s.id] = (n[s.id] || 0) + (d < .2 || E.km(s, l.to) < .2 ? 3 : 1); });
  });
  const ids = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, max || 12), got = ids.length ? await Live.crowds(ids, when) : {};
  return st.filter(s => got[s.id] != null).map(s => Object.assign(s, { b: got[s.id] }));
}
let jams = { at: 0, list: [] };
const roadsFor = (a, b) => E.inLondon(a) || E.inLondon(b) ? () => Promise.race([roadsNow(), new Promise(ok => setTimeout(ok, 6000, []))]) : null; // never hold a plan up for the roads feed
async function busNow(routes, when) {
  const ids = [...new Set(routes.flatMap(r => r.legs).filter(l => l.mode === 'bus' && l.route && E.inLondon(l.from)).map(l => l.route))]; if (!ids.length || !navigator.onLine) return false;
  try { const b = await Live.buses(ids, when); ids.forEach(i => { delete S.bus['bus-' + i]; }); Object.assign(S.bus, b); return true; } catch (e) { return false; }
}
async function roadsNow() { if (Date.now() - jams.at > 3e5) jams = { at: Date.now(), list: await Live.roads().catch(() => jams.list) }; return jams.list; }
async function slow(routes, t) {
  if (!navigator.onLine || !routes.length) return false;
  try {
    const now = Math.abs(t.when - Date.now()) < 36e5, drive = routes.some(r => r.legs.some(l => (l.mode === 'drive' || l.mode === 'taxi') && (E.inLondon(l.from) || E.inLondon(l.to))));
    const [sp, rd] = await Promise.all([spotsFor(routes.flatMap(r => r.legs), t.when).catch(() => []), now && drive ? roadsNow() : []]);
    routes.forEach(r => { if (r.src !== 'offline') Nav.apply(r, sp, rd, { when: +t.when, arriveBy: t.arriveBy }); r.usual = !now; }); return sp.length > 0 || rd.length > 0 || E.pace.own;
  } catch (e) { return false; }
}
const aroundNote = r => r.legs.filter(l => l.around && l.mode !== 'taxi' || l.around && r.legs.length === 1).map(l => { const a = l.around, t = [a.shut.length && 'closed ' + road1(a.shut[0]) + (a.shut.length > 1 ? ` and ${a.shut.length - 1} more` : ''), a.jam && 'delays at ' + road1(a.jam), a.zone && 'the Congestion Charge zone'].filter(Boolean); return t.length ? `<span class="good">${ic('drive')}<span>Goes around ${esc(t.join(' and '))}${a.mins > 0 ? `, ${a.mins} min longer` : ''}</span></span>` : ''; }).join('');
const road1 = t => t.replace(/^\[\w+\] ?/, '').replace(/\s*\(.*$/, '').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).slice(0, 40);
const crowdNote = r => r.slow > 0 ? `<span class="busy">${ic(r.legs.some(l => l.jam) ? 'drive' : 'crowd')}<span>${r.legs.some(l => l.jam) ? 'Road delays at ' : r.usual ? 'Usually busy near ' : 'Busy near '}${esc(r.slowBy.replace(/^\[\w+\] ?/, '').slice(0, 48))}, +${r.slow} min included</span></span>` : '';
async function loadStatus() {
  if (!navigator.onLine) return false;
  try { S.status = await Live.status(); if (S.status['elizabeth-line']) { S.status.elizabeth = S.status['elizabeth-line']; delete S.status['elizabeth-line']; } S.statusAt = Date.now(); store.set('status', S.status); store.set('statusAt', S.statusAt); return true; } catch (e) { return false; }
}
function net() {
  return !navigator.onLine ? 'Offline, times estimated' : S.live ? 'Live, updated ' + time(S.planned || Date.now()) : S.live === false ? 'No live data, times estimated' : 'Checking live services…';
}
// Next departures for the first bus or train of each route on show (TfL, so London only).
const firstRide = r => r.legs.find(l => Track.rides(l));
async function loadDeps() {
  if (page() !== 'results' || S.whenMode !== 'now' || S.after || !navigator.onLine || document.hidden) return;
  const need = [...new Set(shown().slice(0, 6).map(firstRide).filter(l => l && l.route && l.mode !== 'train' && E.inLondon(l.from)).map(l => l.route))].slice(0, 4).filter(x => !S.arr[x] || Date.now() - S.arr[x].at > 25e3);
  if (!need.length) return;
  await Promise.allSettled(need.map(async x => { S.arr[x] = { at: Date.now(), p: await Live.arrivals(x) }; }));
  if (page() === 'results') render();
}
setInterval(() => { if (page() !== 'results' || document.hidden) return; if (S.whenMode === 'now' && Date.now() - S.planned > 18e4 && !S.busy) plan(true); else loadDeps(); }, 30000);

// ---- Views ----
const btn = (a, t, c, x) => `<button type="button" class="${c || 'btn'}" data-a="${a}" ${x || ''}>${t}</button>`;
const how = r => r.legs.filter(l => l.mode !== 'walk' || r.legs.length === 1 || l.mins > 3).map(l => l.lineName && l.mode !== 'train' ? l.lineName : MODE[l.mode]).filter((x, i, a) => x !== a[i - 1]).join(', ');
const warn = r => r.level ? `<p class="warn l${r.level}">${ic('status')}<span>${r.strike ? 'Strike action. ' : ''}${esc(r.why[0] || 'Disruption on this route')}${r.level === 3 ? '. Ranked last.' : ''}</span></p>` : '';
const PT = r => r.legs.some(l => !['walk', 'cycle', 'hire', 'drive', 'taxi'].includes(l.mode));
const CATS = { best: ['Best', () => true], transit: ['Public transport', PT, 'train'], cycle: ['Cycle', r => !PT(r) && r.modes.some(m => m === 'cycle' || m === 'hire')], walk: ['Walk', r => r.sig === 'walk'], drive: ['Drive', r => r.sig === 'drive'], taxi: ['Taxi', r => r.sig === 'taxi'] };
const inCat = c => S.list.filter(CATS[c][1]), shown = () => inCat(S.cat);
function chips(r) {
  const L_ = r.legs.filter((l, i) => l.mode !== 'walk' || r.legs.length === 1 || l.mins > 1);
  return `<span class="chips">${L_.map(l => {
    if (l.mode === 'walk') return `<span><em class="w">${ic('walk')}${l.mins}</em></span>`;
    const c = colour(l), n = l.mode === 'bus' ? (l.lineName || 'Bus').replace('Bus ', '') : l.mode === 'train' ? l.lineName || 'Train' : l.lineName ? l.lineName.replace(/ line$/i, '') : MODE[l.mode] + (r.legs.length > 1 ? ' ' + l.mins : '');
    return `<span><em style="background:${c};color:${onto(c)}">${ic(l.mode)}${esc(n)}</em></span>`;
  }).join('')}</span>`;
}
function nextUp(r) {
  const l = firstRide(r); if (!l) return r.legs.length === 1 ? `<span class="next">${dist(r.km)}${r.src === 'offline' ? ', estimated' : r.sig === 'drive' || r.sig === 'taxi' ? ', typical traffic' : ''}</span>` : '';
  const from = ` from ${esc(l.from.name)}${/^\w{1,2}$/.test(l.platform || '') ? ` (Stop ${esc(l.platform)})` : ''}`, a = S.whenMode === 'now' && !S.after && S.arr[l.route];
  if (a && Date.now() - a.at < 9e4) {
    const before = r.legs.slice(0, r.legs.indexOf(l)).reduce((t, x) => t + x.mins, 0), d = Track.departures(l, a.p).map(v => Math.round((v.at[0] - Date.now()) / 6e4)).filter(m => m >= before - 1).slice(0, 3);
    if (d.length) return `<span class="next live">Live: <b>${d.map(m => m < 1 ? 'due' : m).join(', ')}${d[d.length - 1] < 1 ? '' : ' min'}</b>${from}</span>`;
  }
  if (r.src === 'offline') return `<span class="next">Estimated,${from}</span>`;
  const at = [...new Set([l.dep, ...(r.also || [])].map(x => +new Date(x)))].sort((x, y) => x - y).slice(0, 3).map(time);
  return `<span class="next"><b>${at.join(', ')}</b>${from}</span>`;
}
const big = m => { m = Math.round(m); return m < 60 ? `<b>${m}</b>min` : `<b>${Math.floor(m / 60)}h</b>${m % 60}m`; };
function card(r) {
  return `<button type="button" class="route" data-a="open" data-i="${S.list.indexOf(r)}"><span class="mins">${big(r.mins)}</span>
  <span>${r.tags.length ? `<span class="tags">${r.tags.join(', ')}</span>` : ''}<span class="when">${time(r.dep)} – ${time(r.arr)}${r.tooLate ? ', already gone' : ''}</span>${chips(r)}${nextUp(r)}${aroundNote(r)}${crowdNote(r)}${warn(r)}</span>
  <span class="price">${cost(r)}<small aria-label="Rated ${r.rating} out of 10">${r.rating.toFixed(1)}/10</small></span></button>`;
}
const PRI = { fastest: 'Fastest', balanced: 'Balanced', cheapest: 'Cheapest', easiest: 'Easiest', soonest: 'Leaves first', earliest: 'Arrives first' };
const rng = (id, label, min, max, step, val, out) => `<label class="range"><span>${label}</span><b id="${id}-out">${out}</b><input type="range" id="${id}" data-r="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const OUT = { maxMins: v => v > 0 ? 'under ' + dur(v) : 'any time', maxCost: v => v > 0 ? 'up to £' + v : 'any price', maxKm: v => v > 0 ? 'up to ' + v + ' km' : 'any distance', maxWalk: v => dist(v), maxChanges: v => v > 3 ? 'any number' : v + '' };
const active = () => (prefs.maxMins > 0) + (prefs.maxCost > 0) + (prefs.maxKm > 0) + (prefs.maxWalk !== 2) + (prefs.maxChanges < 4) + (prefs.stepFree ? 1 : 0) + (prefs.noZone ? 1 : 0) + (prefs.dodge ? 0 : 1) + (S.after ? 1 : 0) + (S.before ? 1 : 0);
function vHome() {
  const pl = (k, n) => { const p = S.places[k]; return `<button type="button" data-a="${p ? 'place' : 'find'}" data-k="${k}">${ic(k)}<span><b>${n}</b><small>${p ? esc(p.name) : 'Set address'}</small></span></button>`; };
  const st = useStatus(), bad = st ? Object.values(st).filter(s => s.level && s.mode !== 'national-rail') : [], strike = bad.filter(s => s.strike);
  const near = S.pos && NET ? Object.values(NET.st).map(s => [E.km(S.pos, s), s]).filter(x => x[0] < 1.6).sort((a, b) => a[0] - b[0]).filter((x, i, a) => a.findIndex(y => y[1].name === x[1].name) === i).slice(0, 4) : [];
  return `<div class="two">${pl('home', 'Home')}${pl('work', 'Work')}</div>
  <button type="button" class="row" data-a="tab" data-t="status"><i>${ic('status')}</i><span><b>${!st ? 'Line status' : strike.length ? 'Strike action on ' + strike.length + (strike.length > 1 ? ' lines' : ' line') : bad.length ? bad.length + (bad.length > 1 ? ' lines' : ' line') + ' with problems' : 'Good service on all lines'}</b><small>${!st ? 'Not loaded yet' : bad.length ? esc(bad.map(s => s.name.replace(/ line$/, '')).join(', ')) : 'Tube, DLR, Overground, Elizabeth line, trams'}</small></span></button>
  ${S.trips.length ? `<p class="cap">Recent journeys<button type="button" data-a="forget">Clear</button></p>${S.trips.map((t, i) => `<button type="button" class="row" data-a="again" data-i="${i}"><i>${ic('clock')}</i><span><b>${esc(t.to.name)}</b><small>from ${esc(t.from.name)}</small></span></button>`).join('')}` : `<p class="cap">Try an example</p><button type="button" class="row" data-a="again" data-i="ex"><i>${ic('plan')}</i><span><b>${esc(EX.to.name)}</b><small>from ${esc(EX.from.name)}</small></span></button>`}
  <button type="button" class="row" data-a="ask" data-k="pace"><i>${ic('walk')}</i><span><b>Your walking</b><small>${showPace(E.pace.kmh)}, ${paceFrom()}</small></span></button>
  ${near.length ? `<p class="cap">Stations near you</p>${near.map(([d, s]) => `<button type="button" class="row" data-a="station" data-id="${s.id}"><i>${ic('tube')}</i><span><b>${esc(s.name)}</b><small><span class="dots">${s.lines.slice(0, 7).map(l => `<i style="background:${TUBE.lines[l].color}"></i>`).join('')}</span>${s.lines.length === 1 ? esc(TUBE.lines[s.lines[0]].name) : s.lines.length + ' lines'}</small></span><small>${Math.max(1, Math.round(d * 1.25 / E.pace.kmh * 60))} min walk</small></button>`).join('')}` : S.pos ? '' : `<button type="button" class="row" data-a="me"><i>${ic('locate')}</i><span><b>Show stations near me</b><small>Uses your location, only while the app is open</small></span></button>`}`;
}
const WHEN = () => S.whenMode === 'now' || !S.whenVal ? 'Leave now' : (S.whenMode === 'arr' ? 'Arrive ' : 'Leave ') + (S.whenVal.slice(0, 10) === E.uk(new Date()).date ? '' : S.whenVal.slice(8, 10) + '/' + S.whenVal.slice(5, 7) + ' ') + S.whenVal.slice(11);
function vResults() {
  const on = Object.values(prefs.modes).filter(Boolean).length, all = Object.keys(prefs.modes).length, list = shown();
  const pill = (k, t, x) => `<button type="button" class="pill2 ${x ? 'on' : ''}" data-a="ask" data-k="${k}">${esc(t)}</button>`;
  return `<div class="hs cats" role="tablist" aria-label="Ways to travel">${Object.keys(CATS).filter(c => c === 'best' || inCat(c).length).map(c => { const l = inCat(c), m = l.length ? Math.min(...l.map(r => r.mins)) : 0; return `<button type="button" role="tab" data-a="cat" data-c="${c}" aria-selected="${S.cat === c}" aria-label="${CATS[c][0]}${m && c !== 'best' ? ', ' + dur(m) : ''}">${ic(CATS[c][2] || c)}${c === 'best' ? 'Best' : dur(m)}</button>`; }).join('')}</div>
  <div class="hs pills">${pill('when', WHEN(), S.whenMode !== 'now')}${pill('sort', PRI[prefs.priority])}${pill('modes', on === all ? 'All modes' : on + ' of ' + all + ' modes', on < all)}${pill('filters', active() ? 'Filters (' + active() + ')' : 'Filters', active())}</div>
  <p class="${S.live && !S.busy && navigator.onLine ? 'vh' : 'meta'}" role="status">${S.finding ? 'Finding where you are…' : S.busy && S.list.length ? S.live ? 'Updating…' : 'Estimates shown, getting live times…' : net()}</p>
  ${list.map(card).join('') || (S.busy || S.finding || !S.from ? '<div class="ghost"></div><div class="ghost"></div><div class="ghost"></div>' : `<div class="pad"><p class="note">${esc(S.msg || (S.hidden ? 'No route fits your filters.' : 'No route found. Try switching on more ways to travel.'))}</p></div>`)}
  ${S.hidden ? `<div class="pad"><p class="soft">${S.hidden} more hidden by your filters.</p>${btn('reset', 'Clear filters')}</div>` : ''}
  <p class="pad soft">Prices are for one adult. ${S.live && list.some(r => r.source === 'National timetables') ? 'Trains and buses outside London follow the timetable, so check for delays before you go.' : ''}</p>`;
}
function legRow(l, i, r) {
  const c = colour(l), T = S.trip, n = T ? T.leg : -1, stops = l.stops || [], steps = l.nav ? l.nav.steps.map((s, k, a) => s.text + (a[k + 1] ? `, ${Nav.far(a[k + 1].s - s.s, l.mode)}` : '')) : l.steps || [];
  const more = steps.length ? steps : stops.length > 1 ? stops : [];
  return `<li class="leg ${T && T.route === r ? i === n ? 'now' : i < n ? 'past' : '' : ''}"><time>${time(l.dep)}</time><span class="rail ${l.mode === 'walk' ? 'dash' : ''}" style="background:${c}"></span><div class="what">
  <p class="lg"><span>${esc(l.from.name)}</span><span>${legCost(l.cost)}</span></p>
  <span class="pill" style="background:${c};color:${onto(c)}">${ic(l.mode)}${esc(l.lineName || MODE[l.mode])}</span>
  <p>${l.towards ? 'Towards ' + esc(l.towards) + '. ' : ''}${l.platform ? esc(/^\w$/.test(l.platform) ? 'Stop ' + l.platform : l.platform) + '. ' : ''}${dur(l.mins)}${l.km ? ', ' + dist(l.km) : ''}${l.mode === 'walk' && prefs.step > 0 ? ', ' + stepsIn(l.km) : ''}${stops.length ? ', ' + stops.length + (stops.length > 1 ? ' stops' : ' stop') : ''}, to ${esc(l.to.name)}</p>
  <p class="soft">${l.wait > 1 ? 'Allow ' + l.wait + ' min to change or wait. ' : ''}${esc(l.cost.note || '')}${l.note ? '. ' + esc(l.note) : ''}</p>
  ${l.extra || l.queue ? `<p class="busy">${ic(l.jam ? 'drive' : 'crowd')}<span>${l.jam ? 'Road delays' : l.queue ? 'Crowded platforms at ' + esc(l.crowd.name) : 'Crowds near ' + esc(l.crowd ? l.crowd.name : 'here')}: +${l.extra || l.queue} min</span></p>` : ''}${l.quieter ? '<p class="soft">Takes a quieter street than the shortest way.</p>' : ''}${l.tight ? '<p class="warn l2">' + ic('status') + '<span>Crowds could make you miss this train. Leave earlier if you can.</span></p>' : ''}
  ${l.level ? `<p class="warn l${l.level}">${ic('status')}<span style="-webkit-line-clamp:5">${esc(l.lineStatus ? (l.missed ? `Buses may not stop at ${l.missed}. ` : '') + (l.lineStatus.reason || l.lineStatus.text) : (l.alerts || [])[0] || (l.cancelled ? 'Cancelled' : 'You chose to avoid this line'))}</span></p>` : (l.alerts || []).length ? `<p class="soft">Notice: ${esc(l.alerts[0].slice(0, 220))}</p>` : ''}
  ${more.length ? `<details><summary>${steps.length ? 'Directions' : 'Stops'}</summary><ol>${more.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>` : ''}</div></li>`;
}
const legsList = r => `<ol class="legs" style="padding-top:16px">${r.legs.map((l, i) => legRow(l, i, r)).join('')}<li class="leg"><time>${time(r.arr)}</time><span></span><div class="what"><b>${esc(r.legs[r.legs.length - 1].to.name)}</b></div></li></ol>`;
const PARTS = { time: 'Speed', price: 'Price', ease: 'Ease', reliable: 'Reliability' };
function footNote(r) {
  const w = r.legs.filter(l => l.mode === 'walk'), km = w.reduce((t, l) => t + l.km, 0), m = w.reduce((t, l) => t + l.mins, 0); if (!w.length) return '';
  return `<button type="button" class="row foot1" data-a="ask" data-k="pace"><i>${ic('walk')}</i><span><b>${dist(km)} on foot, ${dur(m)}</b><small>${prefs.step > 0 ? stepsIn(km) + ', ' : ''}${showPace(E.pace.kmh)}${r.legs.some(l => !Nav.STREET.includes(l.mode)) ? ' plus time in stations' : ', ' + paceFrom()}</small></span></button>`;
}
function vRoute(r) {
  return `<div class="pad"><div class="head"><div><p class="figure">${dur(r.mins)}</p><p>${time(r.dep)} – ${time(r.arr)}</p></div><div style="text-align:right"><p class="figure" style="font-size:26px">${cost(r)}</p><p class="soft">${!r.cost ? '' : r.costKind === 'est' ? 'estimated' : r.costKind === 'live' ? 'TfL fare' : 'published fare'}</p></div></div>
  ${chips(r)}${nextUp(r)}${aroundNote(r)}${crowdNote(r)}${footNote(r)}
  ${(r.crowds || []).length ? `<p class="levels"><span class="soft">${r.usual ? 'Usual crowds at that time' : 'Stations right now'}</span>${r.crowds.map(c => `<span><i class="c${c.b < .3 ? 0 : c.b < .55 ? 1 : c.b < .8 ? 2 : 3}"></i>${esc(c.name)}, ${Nav.label(c.b)}</span>`).join('')}</p>` : ''}
  ${r.level ? `<p class="note bad" style="margin-top:12px">${r.strike ? '<b>Strike action affects this route.</b> ' : ''}${esc(r.why[0])}</p>` : ''}
  ${r.parts ? `<details><summary><span>Rated ${r.rating.toFixed(1)} out of 10</span></summary><div class="meters">${Object.keys(PARTS).map(k => `<span>${PARTS[k]}</span><i><b style="width:${Math.max(3, r.parts[k] * 100)}%"></b></i>`).join('')}</div></details>` : ''}</div>${legsList(r)}`;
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
  return `<div class="pad"><div class="head"><h2>Book and pay</h2><p class="figure" style="font-size:26px">${cost(r)}</p></div></div>
  <div class="pad"><p class="note">Each seller opens in its own site or app, where you pay. Book trains first, since those prices rise and seats sell out.</p>${legs.sort((a, b) => (b.mode === 'train') - (a.mode === 'train')).map(l => booking(l, r)).join('')}<p class="soft" style="margin-top:8px">Train and taxi prices are typical ranges, because sellers do not publish live fares openly. The seller's price is the one you pay.</p></div>`;
}

// ---- Status ----
function vStatus() {
  const st = useStatus(), lines = TUBE ? Object.entries(TUBE.lines).map(([id, l]) => ({ id, name: l.name, color: l.color, s: st && st[id] })) : [];
  const rail = st ? Object.values(st).filter(s => s.mode === 'national-rail' && s.level) : [];
  lines.sort((a, b) => ((b.s || {}).level || 0) - ((a.s || {}).level || 0));
  const bad = lines.filter(l => l.s && l.s.level).length, strikes = st ? Object.values(st).filter(s => s.strike).length : 0;
  return `<div class="pad"><div class="head"><div><h2>${!st ? 'Live status has not loaded' : strikes ? strikes + ' line' + (strikes > 1 ? 's' : '') + ' affected by strikes' : bad ? bad + ' line' + (bad > 1 ? 's' : '') + ' with problems' : 'Good service on all lines'}</h2><p style="font-size:14px;margin-top:4px">${st ? 'Checked at ' + time(S.statusAt) : 'Lines are planned as if running normally.'}</p></div>${btn('status', ic('refresh'), 'btn', 'aria-label="Check again"')}</div></div>
  <div class="pad"><p class="soft" style="margin-bottom:12px">Suspended lines are left out of routes and strikes push a route down. Choose Avoid to do the same to any line yourself.</p>
  <ul class="status">${lines.map(l => `<li><i style="background:${l.color}"></i><div><b>${esc(l.name)}</b><br><span class="l${l.s ? l.s.level : ''}" style="font-size:14px">${l.s ? (l.s.strike ? 'Strike action: ' : '') + esc(l.s.text) : 'Status unknown'}</span></div>${btn('avoid', prefs.avoid.includes(l.id) ? 'Avoiding' : 'Avoid', '', `data-l="${l.id}" aria-pressed="${prefs.avoid.includes(l.id)}" aria-label="Avoid ${esc(l.name)}"`)}${l.s && l.s.level && l.s.reason ? `<p class="reason">${esc(l.s.reason)}</p>` : ''}</li>`).join('')}</ul></div>
  ${rail.length ? `<div class="pad"><h3>Train companies with problems</h3><ul class="status" style="margin-top:8px">${rail.map(s => `<li><i style="background:${COLOR.train}"></i><div><b>${esc(s.name)}</b><br><span class="l${s.level}" style="font-size:14px">${esc(s.text)}</span></div><span></span>${s.reason ? `<p class="reason">${esc(s.reason)}</p>` : ''}</li>`).join('')}</ul></div>` : ''}
  <div class="pad"><h3>Roads in London</h3><ul class="status" style="margin-top:8px">${jams.list.filter(d => d.closed || /Serious|Severe/.test(d.severity)).slice(0, 25).map(d => `<li><i style="background:${d.closed ? '#c8102e' : '#e8710a'}"></i><div><b>${esc(road1(d.text))}</b><br><span class="l${d.closed ? 3 : 2}" style="font-size:14px">${d.closed ? 'Closed' : esc(d.severity) + ' delays'}</span></div>${btn('seeroad', 'Map', '', `data-id="${esc(d.id)}" aria-label="Show ${esc(road1(d.text))} on the map"`)}<p class="reason">${esc((d.says || d.detail).slice(0, 240))}</p></li>`).join('') || `<li><span></span><span class="soft">${jams.at ? 'No closures or serious delays reported.' : 'Loading…'}</span></li>`}</ul></div>
  <div class="pad"><h3>Coming up and elsewhere</h3><div class="acts" style="margin-top:10px">${link('Planned Tube works', 'https://tfl.gov.uk/tube-dlr-overground/status/')}${link('Train strikes', 'https://www.nationalrail.co.uk/travel-information/industrial-action/')}${link('Motorways, England', 'https://nationalhighways.co.uk/travel-updates/')}${link('Traffic Scotland', 'https://www.traffic.gov.scot/')}${link('Traffic Wales', 'https://traffic.wales/')}</div></div>`;
}

// ---- Build your own ----
function vBuild() {
  const B = S.build;
  return `<div class="pad"><h2>Build your own journey</h2><p class="soft" style="margin-top:4px">Add stops, then choose how to travel between them.</p></div><div class="pad">
  ${B.stops.map((p, i) => `<div class="stop"><button type="button" data-a="find" data-k="s${i}"><small>${i ? i === B.stops.length - 1 ? 'To' : 'Via' : 'From'}</small>${p ? esc(p.name) : '<span class="soft">Choose a place</span>'}</button>${B.stops.length > 2 ? btn('unstop', ic('x'), 'x', `data-i="${i}" aria-label="Remove stop ${i + 1}"`) : '<span></span>'}</div>${i < B.stops.length - 1 ? `<div class="via"><label for="m${i}" class="soft">by</label><select id="m${i}" data-bm="${i}">${['best', 'walk', 'cycle', 'hire', 'tube', 'bus', 'train', 'drive', 'taxi'].map(m => `<option value="${m}" ${B.modes[i] === m ? 'selected' : ''}>${m === 'best' ? 'Best option' : MODE[m]}</option>`).join('')}</select></div>` : ''}`).join('')}
  <div class="acts" style="margin-top:14px">${btn('addstop', 'Add a stop')}${btn('build', S.busyB ? 'Working…' : 'Plan it', 'btn go')}</div></div>
  ${S.built ? S.built.error ? `<div class="pad"><p class="note bad">${esc(S.built.error)}</p></div>` : `<div class="pad"><div class="head"><div><p class="figure">${dur(S.built.mins)}</p><p class="soft">${time(S.built.dep)} to ${time(S.built.arr)}${S.built.src === 'offline' ? ', estimated' : ''}</p></div><p class="figure" style="font-size:28px">${cost(S.built)}</p></div>${warn(S.built)}<div class="acts" style="margin-top:14px">${btn('startb', 'Start this journey', 'btn go')}${btn('bookb', 'Book and pay', 'btn dark')}</div></div>${legsList(S.built)}` : ''}`;
}
async function build() {
  const B = S.build;
  if (B.stops.some(p => !p)) { toast('Fill in every stop first.'); return; }
  S.busyB = true; render();
  let when = new Date(), legs = [], live = false, err = '', nearSt = p => { const s = RAIL.map(x => [E.km(p, x), x]).sort((a, b) => a[0] - b[0])[0]; return s[0] < 1 ? Object.assign({}, p, { crs: s[1].crs }) : p; };
  for (let i = 0; i < B.stops.length - 1 && !err; i++) {
    const m = B.modes[i], a = B.stops[i], b = B.stops[i + 1], P = Object.assign({}, prefs, { maxMins: 0, maxCost: 0, maxKm: 0, maxChanges: 9, maxWalk: m === 'best' ? prefs.maxWalk : 5, modes: m === 'best' ? prefs.modes : Object.fromEntries(Object.keys(prefs.modes).map(k => [k, k === m])) });
    let got = null;
    if (navigator.onLine || m === 'best') {
      let routes = [];
      if (navigator.onLine) try { routes = (await Live.plan(a, b, { prefs: P, when, arriveBy: null, rail: RAIL, roads: roadsFor(a, b) })).routes; } catch (e) { /* offline below */ }
      if (!routes.length && m === 'best') routes = E.offline(NET, RAIL, a, b, P, when, false, blocked());
      const rk = E.rank(routes, { prefs: P, status: lineStat(), net: NET, when }).list; got = m === 'best' ? rk[0] : rk.find(r => m === 'walk' || r.legs.some(l => l.mode !== 'walk'));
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
    E.disrupt(E.summarise(r), lineStat(), prefs.avoid); E.price(r, prefs);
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
  return `<div class="pad"><h2>What each way costs</h2><p class="soft" style="margin-top:4px">One adult, last checked ${P.checked}</p></div>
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
  if (!done && guided()) return `${navTop()}<!--cut--><div class="pad stack">${tripBody(T, r, done, left)}</div>${navSteps()}<details class="pad"><summary>Whole journey</summary><div style="margin:0 -16px">${legsList(r)}</div></details>`;
  return `<div class="sign">${done ? '<h2>You have arrived</h2>' : `<div class="head"><div><p style="font-weight:600">${l.mode === 'walk' ? 'Walk' : MODE[l.mode] === 'Tube' ? 'Take the ' + esc(l.lineName) : esc(l.lineName || MODE[l.mode])} to</p><h2 style="font-size:27px">${esc(l.to.name)}</h2><p>${l.towards ? 'Towards ' + esc(l.towards) + '. ' : ''}${(l.stops || []).length ? l.stops.length + ' stops, ' : ''}${dur(l.mins)}</p></div><div style="text-align:right"><p class="figure" style="font-size:30px">${dur(left)}</p><p>arrive ${time(Date.now() + left * 6e4)}</p></div></div>`}</div><!--cut-->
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
  ${on ? `<div class="line" role="img" aria-label="${x.i} of ${n} stops done">${H.map((h, i) => `<i class="${i <= x.i ? 'd' : ''}${i === x.i ? ' h' : ''}"></i>`).join('')}</div><p style="font-size:14px">${src[x.src]}. Get off at ${esc(end)}.</p>` : ''}</div><!--cut-->
  <div class="pad stack">${on && x.left === 1 ? `<p class="note bad" style="font-weight:600;font-size:17px">Get off at the next stop, ${esc(end)}</p>` : ''}
  ${!on ? `<div>${deps ? `<p style="margin-bottom:8px">Coming to ${esc(H[0].name)}. Tap the one you get on:</p><div class="acts">${deps}</div>` : `<p class="soft">${E.inLondon(l.from) && l.mode !== 'train' ? navigator.onLine ? T.polled ? 'No live times for this stop right now.' : 'Checking live times…' : 'No signal for live times.' : `Due ${time(H[0].at)} by the timetable. Live delays are not available here, so check the board or stop display.`}</p>${l.from.crs ? `<div class="acts" style="margin-top:8px">${link('Live departures', `https://www.realtimetrains.co.uk/search/simple/gb-nr:${l.from.crs}`)}</div>` : ''}`}</div>` : ''}
  ${tripBody(T, r, false, left)}</div>
  ${on ? `<ol class="halts">${H.map((h, i) => `<li class="${i < x.i ? 'd' : i === x.i ? 'h' : ''}"${i === x.i ? ' aria-current="step"' : ''}><i style="background:${colour(l)}"></i><span>${esc(h.name)}${i === n ? ' <b>(get off)</b>' : ''}</span><time>${i < x.i ? '' : i === x.i ? x.here ? 'now' : 'passed' : time(T.veh && T.veh.at[i] ? T.veh.at[i] : x.eta - (H[n].at - h.at))}</time></li>`).join('')}</ol>` : ''}
  <details class="pad" style="padding-top:0"><summary>Whole journey</summary><div style="margin:0 -16px">${legsList(r)}</div></details>`;
}
function tripBody(T, r, done, left) {
  return `${T.offer ? `<div class="note offer"><h3>${esc(T.offer.why)}</h3><p style="margin-top:4px">New route from ${T.offer.gps ? 'where you are' : esc(T.offer.at)}: ${dur(T.offer.route.mins)}, ${cost(T.offer.route)}, by ${esc(how(T.offer.route))}. Your current route has about ${dur(left)} left.</p><div class="acts">${btn('take', 'Switch to it', 'btn dark')}${btn('keep', 'Keep mine')}</div></div>` : ''}
  ${T.crush ? `<p class="note">${esc(T.crush)}</p>` : ''}
  ${T.news ? `<p class="note ${/^Rerouted/.test(T.news) ? '' : 'bad'}">${esc(T.news.length > 170 ? T.news.slice(0, 165).replace(/\s\S*$/, '') + '…' : T.news)}</p>` : ''}
  <div class="acts">${(T.leg || T.on) && !done ? btn('prev', 'Back a step') : ''}${done ? '' : btn('replan', T.busy ? 'Checking…' : 'Replan from here')}${/^(walk|cycle)$/.test(r.sig) ? '' : btn('tbook', PT(r) ? 'Tickets' : 'Costs')}</div>
  <p class="soft">${T.gps ? 'Following your location' : 'No location signal, so tap the yellow button as you go'}. ${T.checked ? 'Disruption checked ' + time(T.checked) + ', again every minute.' : navigator.onLine ? 'Checking for disruption…' : 'Offline: disruption checks resume with signal.'}</p>`;
}
function remaining() {
  const T = S.trip, r = T.route, l = r.legs[T.leg];
  if (T.on && T.at) return Math.max(1, Math.round((T.at.eta - Date.now()) / 6e4) + r.legs.slice(T.leg + 1).reduce((t, x) => t + x.mins + (x.wait || 0), 0));
  if (T.nav && guided()) return Math.max(1, Math.round(l.mins * T.nav.left / l.nav.len + r.legs.slice(T.leg + 1).reduce((t, x) => t + x.mins + (x.wait || 0), 0)), Track.rides(r.legs[T.leg + 1] || {}) || r.legs.slice(T.leg + 1).some(Track.rides) ? Math.round((r.arr - Date.now()) / 6e4) : 0);
  let f = Math.min(.95, (Date.now() - T.legAt) / 6e4 / l.mins);
  if (T.gps && S.pos && l.km) f = Math.max(0, Math.min(1, 1 - E.km(S.pos, l.to) / Math.max(.05, E.km(l.from, l.to))));
  const timed = r.src === 'live' && r.legs.slice(T.leg).some(x => !['walk', 'cycle', 'hire', 'drive', 'taxi'].includes(x.mode)) ? (r.arr - Date.now()) / 6e4 : 0; // cannot beat the timetable
  return Math.max(1, Math.round(timed), Math.round(l.mins * (1 - f) + r.legs.slice(T.leg + 1).reduce((t, x) => t + x.mins + (x.wait || 0), 0)));
}
function startTrip(r) {
  S.trip = { route: r, leg: 0, legAt: Date.now(), gps: false, off: 0, dest: r.legs[r.legs.length - 1].to };
  S.follow = true; enter(); store.set('trip', S.trip); render(); drawRoute(r); if (guided() && S.pos && Date.now() - S.pos.at < 6e5 && E.km(S.pos, r.legs[0].from) < 3) centre(true); follow(); say(guided() ? guided().nav.steps[0].text : 'Starting your journey'); guide();
}
function follow() {
  if (navigator.geolocation) S.watch = navigator.geolocation.watchPosition(p => { gotPos(p.coords); footsteps(); moved(); }, () => { if (S.trip && S.trip.gps) { S.trip.gps = false; render(); } }, { enableHighAccuracy: true, maximumAge: 5000 });
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { S.lock = w; }).catch(() => {});
  clearInterval(S.timer); S.timer = setInterval(check, 60000); check();
  clearInterval(S.tick); S.tick = setInterval(tick, 10000); poll();
}
function stopTrip() {
  endWalk();
  if (S.watch != null) navigator.geolocation.clearWatch(S.watch);
  if (S.lock) S.lock.release().catch(() => {});
  clearInterval(S.timer); clearInterval(S.tick); vehLayer.clearLayers(); S.trip = null; S.watch = S.lock = null; store.set('trip', null); S.tab = 'plan'; S.to = S.from = null; render(); drawPins(); drawRoute(null); routeLayer.clearLayers();
}
// ---- Turn by turn ----
const GUIDE = ['walk', 'cycle', 'hire', 'drive'];
function guided() { const T = S.trip, l = T && T.route.legs[T.leg]; return l && l.nav && GUIDE.includes(l.mode) ? l : null; }
function say(t) {
  if (store.get('mute', false) || !window.speechSynthesis) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; speechSynthesis.speak(u); } catch (e) { /* no voice on this device */ }
}
// Fetch directions for every street leg up front, so they still work underground or without signal.
async function guide() {
  const T = S.trip, legs = T.route.legs;
  for (let i = T.leg; i < legs.length && navigator.onLine && S.trip === T; i++) {
    const l = legs[i]; if (l.nav || !GUIDE.includes(l.mode) || l.km < .06 || i && i < legs.length - 1 && l.km < .2) continue; // short changes stay inside the station
    try { const n = await quiet(l.mode, l.from, l.to); if (S.trip !== T || n.km > l.km * 2.2 + .3) continue; useWay(l, n); if (T.leg === i) { T.nav = Nav.at(n, T.gps ? S.pos : null, 0); say(n.steps[0].text); } } catch (e) { continue; }
    store.set('trip', T); if (!S.book) render(); drawRoute(T.route, false);
  }
}
async function quiet(mode, a, b) {
  if (mode === 'drive') return Live.drive(a, b, { roads: E.inLondon(a) || E.inLondon(b) ? await roadsNow() : [], when: new Date(), prefs });
  const all = await Live.ways(mode, a, b); if (mode !== 'walk' || all.length < 2) return all[0];
  const sp = await spotsFor(all.map(x => ({ mode: 'walk', from: a, to: b, path: x.path })), new Date(), 8).catch(() => []);
  return all.map(x => [x.km / E.pace.kmh * 60 + Nav.walkCrowd(x.path, x.km, sp).mins, x]).sort((x, y) => x[0] - y[0])[0][1];
}
function useWay(l, n) { l.nav = n; l.path = n.path; l.km = n.km; delete l.alts; }
async function reroute(why) { // same destination, from where you are now
  const T = S.trip, l = guided(); if (!l || T.finding || !navigator.onLine || Date.now() - (T.foundAt || 0) < 12e3) return;
  T.finding = true; say(why); navTick();
  try {
    const from = { name: 'My location', lat: S.pos.lat, lon: S.pos.lon }, was = T.nav ? T.nav.left / l.nav.len * l.mins : l.mins, n = await quiet(l.mode, from, l.to); if (S.trip !== T || guided() !== l) return;
    const per = l.mins / Math.max(.05, l.km); useWay(l, n); l.mins = Math.max(1, Math.round(n.typ ? (n.typ / 60) + n.jam.mins : n.km * per)); T.nav = Nav.at(n, S.pos, 0); T.said = null; T.stray = 0; T.legAt = Date.now();
    const late = Math.round(l.mins - was); if (late > 0) T.route.arr = new Date(+new Date(T.route.arr) + (T.route.legs.slice(T.leg + 1).some(Track.rides) ? 0 : late * 6e4));
    store.set('trip', T); say(n.steps[0].text); drawRoute(T.route, false);
  } catch (e) { /* keep the old path and try again */ } finally { T.finding = false; T.foundAt = Date.now(); if (S.trip === T && !S.book) render(); }
}
function navTop() {
  const T = S.trip, l = guided(), n = l.nav, a = T.nav || Nav.at(n, null, 0), go = !T.gps || a.s < 8 && a.to > 30, st = go ? n.steps[0] : n.steps[a.i], nx = n.steps[go ? 1 : a.i + 1], left = remaining(), end = st.turn === 'arrive';
  const wide = Math.max(1, Math.round(l.mins * a.left / n.len));
  return `<div class="sign nav"><div class="turn">${arrow(st.turn)}<div>${T.finding ? '<h2>Rerouting…</h2>' : `<p class="figure">${Nav.far(a.to, l.mode)}</p><h2>${esc(end ? 'To ' + l.to.name : st.text)}</h2>`}</div><button type="button" data-a="mute" aria-label="Voice directions" aria-pressed="${!store.get('mute', false)}">${ic(store.get('mute', false) ? 'mute' : 'sound')}</button></div>
  ${nx && !end ? `<p class="then">Then ${arrow(nx.turn)} ${esc(nx.turn === 'arrive' ? 'arrive at ' + l.to.name : nx.text.replace(/^At the roundabout, /, ''))}</p>` : ''}<p class="eta"><b>${dur(wide)}</b> ${Nav.far(a.left, l.mode)} to ${esc(l.to.name)}<span>arrive ${time(Date.now() + left * 6e4)}</span></p></div>`;
}
function navSteps() {
  const T = S.trip, l = guided(), a = T.nav || { i: 1, s: 0 }, from = T.gps && a.s > 8 ? a.i : 0;
  return `<ol class="turns">${l.nav.steps.slice(from).map((s, k, all) => `<li${k ? '' : ' class="on" aria-current="step"'}>${arrow(s.turn)}<span>${esc(s.turn === 'arrive' ? 'Arrive at ' + l.to.name : s.text)}</span><small>${all[k + 1] ? Nav.far(all[k + 1].s - s.s, l.mode) : ''}</small></li>`).join('')}</ol>`;
}
// Keep you in the middle of the part of the map that is not covered.
function centre(zoom) {
  const l = guided(), w = innerWidth >= 820; $('#locate').classList.toggle('off', !S.follow); if (!S.pos || !S.follow) return;
  if (map._animatingZoom) { map.once('zoomend', () => setTimeout(() => S.trip && centre(true), 30)); return; } // let a zoom in progress finish first
  const z = zoom || map.getZoom() < 15 ? l ? l.mode === 'drive' ? 16 : 17 : 15 : map.getZoom(), sz = map.getSize(), top = w ? 0 : $('#top').getBoundingClientRect().bottom, bot = w ? sz.y : sheet.getBoundingClientRect().top, x = w ? (sz.x + 430) / 2 : sz.x / 2, y = Math.max(top + 30, Math.min((top + bot) / 2 + 10, bot - 24));
  map.setView(map.unproject(map.project([S.pos.lat, S.pos.lon], z).add([sz.x / 2 - x, sz.y / 2 - y]), z), z, { animate: !zoom });
}
function navTick() { if (guided() && page() === 'trip' && !S.trip.offer) { $('#top').innerHTML = navTop(); } }
function navMove() { // true when guidance has dealt with this position
  const T = S.trip, l = guided(); if (!l) return false;
  const was = T.nav, a = Nav.at(l.nav, S.pos, was ? was.s : 0); if (a.d > 3000) return false;
  T.nav = a; T.stray = a.d > 30 + Math.min(S.pos.acc, 50) ? (T.stray || 0) + 1 : 0;
  if (T.stray >= 3) { if (navigator.onLine) { reroute('Rerouting'); return true; } return false; }
  if (!T.stray) { const c = Nav.cue(l.nav, a, l.mode, S.speed, T.said); if (c) { T.said = { i: c.i, n: c.n }; say(c.text); } }
  if (!was || was.i !== a.i) { if (!S.book) render(); } else navTick();
  return true;
}
// Crowds have built up since you set off: say so, take a quieter street if there is one, or look for another route.
async function crush() {
  const T = S.trip, rest = T.route.legs.slice(T.leg); if (!navigator.onLine) return;
  const sp = await spotsFor(rest, new Date(), 8).catch(() => []); if (S.trip !== T || !sp.length) return;
  let mins = 0, worst = null, here_ = 0;
  rest.forEach((l, k) => {
    if (l.mode !== 'walk') return; const base = l.mins - (l.extra || 0), c = Nav.walkCrowd(l.path, l.km, sp), x = Math.round(c.mins * (k || !T.nav ? 1 : T.nav.left / l.nav.len)); if (!k) here_ = x;
    l.extra = Math.round(c.mins); l.mins = base + l.extra; mins += x; if (c.top && (!worst || c.top.b > worst.b)) worst = c.top;
  });
  const was = T.crushed == null ? T.route.slow || 0 : T.crushed; T.crushed = mins;
  T.crush = mins >= 2 && worst ? `Busy around ${worst.name}: about ${mins} min slower on foot, already in your arrival time.` : '';
  if (mins >= was + 2 && here_ >= 2 && T.gps && guided()) await reroute('Crowds ahead. Checking for a quieter way');
  if (mins >= was + 4 && !T.offer) await replan('Crowds are slowing your route', true);
}

// ---- Stop by stop ----
const vehLayer = L.layerGroup().addTo(map), ride = () => { const T = S.trip, l = T && T.route.legs[T.leg]; return l && Track.rides(l) ? l : null; };
function enter() { // new leg: forget the last vehicle, work out where the stops are
  const T = S.trip; Object.assign(T, { on: 0, at: null, veh: null, vid: null, deps: null, polled: 0, told: null, far: 0, nav: null, said: null, stray: 0 }); if (guided()) T.nav = Nav.at(guided().nav, T.gps ? S.pos : null, 0); vehLayer.clearLayers();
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
  if (T.at.left <= 1 && T.told !== key) { T.told = key; chime(); setTimeout(() => say(T.at && T.at.left <= 0 ? `Get off here, ${l.halts[l.halts.length - 1].name}` : `Get off at the next stop, ${l.halts[l.halts.length - 1].name}`), 600); }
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
function move(n) { endWalk(); const T = S.trip; T.leg = Math.max(0, Math.min(T.route.legs.length, T.leg + n)); T.legAt = Date.now(); T.off = 0; enter(); store.set('trip', T); render(); poll(); if (T.route.legs[T.leg]) fit(T.route.legs[T.leg].path); if (guided()) { S.follow = true; say(guided().nav.steps[0].text); if (T.gps) centre(true); } if (n > 0 && !T.route.legs[T.leg]) say('You have arrived'); }
function moved() {
  const T = S.trip; if (!T) return;
  const first = !T.gps, l = T.route.legs[T.leg]; T.gps = true;
  if (!l || S.pos.acc > 400) { if (first) render(); return; }
  if (S.follow) centre(first);
  const riding = Track.rides(l);
  if (riding) {
    if (!T.on) { // moving along the line away from the stop means you are on board
      const p = Track.project(S.pos, l.path, Track.measure(l.path), 0);
      T.far = p.d < 60 && p.s > 250 && S.pos.acc < 80 ? (T.far || 0) + 1 : 0;
      if (T.far >= 3) { board(); toast('Looks like you are on board. Tracking your stops.'); return; }
    } else locateMe();
  }
  if (!(riding && !T.on) && E.km(S.pos, l.to) * 1000 < (l.nav ? Math.max(25, Math.min(60, S.pos.acc)) : Math.max(60, Math.min(120, S.pos.acc)))) { move(1); return; }
  const nx = T.route.legs[T.leg + 1], here = E.toPath(S.pos, l.path);
  if (nx && nx.path.length > 2 && here > 200 && E.toPath(S.pos, nx.path) < 60 && (!riding || T.on)) { move(1); return; }
  if (navMove()) { T.off = 0; if (first && !S.book) render(); return; }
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
  // Unprompted offers stay with the kinds of travel you chose: no taxis for someone who set out to walk.
  if (onlyIfBetter) { const pt = PT(T.route), has = m => T.route.legs.some(l => l.mode === m); ['tube', 'bus', 'train'].forEach(m => { use.modes[m] = use.modes[m] && pt; }); ['hire', 'taxi'].forEach(m => { use.modes[m] = use.modes[m] && has(m); }); }
  const res = await compute(h.p, T.dest, { when: new Date(), arriveBy: null }, null, use).catch(() => null);
  if (res) await slow(res.routes, { when: new Date(), arriveBy: null });
  if (S.trip !== T) return;
  T.busy = false;
  // Compare door to door: the new route's arrival, including any wait before it leaves.
  const list = res ? E.rank(res.routes, { prefs: use, status: lineStat(), when: new Date(), net: NET }).list : [], best = list[0];
  const sig = T.route.legs.slice(T.leg).filter(l => l.mode !== 'walk').map(l => l.mode + (l.line || '')).join('>') || 'walk', left = remaining(), mins = best && Math.round((best.arr - Date.now()) / 6e4);
  if (best && best.sig !== T.kept && (onlyIfBetter ? best.src === 'live' && best.sig !== sig && best.level < 2 && mins <= left - 5 : best.sig !== sig || T.off >= 3)) T.offer = { route: best, why: onlyIfBetter ? `${why ? why + ', and one' : 'A route'} ${left - mins} minutes faster has opened up` : why, gps: h.gps, at: h.p.name };
  else if (!onlyIfBetter) toast(best ? 'Your current route is still the best choice.' : 'No other route found from here.');
  render();
}
async function check() {
  const T = S.trip; if (!T || document.hidden) return;
  if (!await loadStatus() || S.trip !== T) { if (S.trip === T) render(); return; }
  T.checked = Date.now(); T.n = (T.n || 0) + 1;
  const rest = T.route.legs.slice(T.leg), was = T.level || 0;
  E.disrupt(T.route, lineStat(), prefs.avoid);
  T.level = Math.max(0, ...rest.map(l => l.level)); const hit = rest.find(l => l.level === T.level && T.level);
  const why = hit && (hit.lineStatus ? hit.lineStatus.reason || hit.lineStatus.text : (hit.alerts || [])[0] || 'disrupted'), nm = hit && (hit.lineName || MODE[hit.mode]);
  T.news = hit ? why.toLowerCase().startsWith(nm.toLowerCase()) ? why : `${nm}: ${why}` : '';
  await crush(); if (S.trip !== T) return;
  if (rest.some(l => l.mode === 'bus')) { if (await busNow([{ legs: rest }], new Date()) && S.trip === T) { E.disrupt(T.route, lineStat(), prefs.avoid); T.level = Math.max(0, ...rest.map(l => l.level)); const b = rest.find(l => l.mode === 'bus' && l.level && l.lineStatus); if (b && !T.news) T.news = (b.missed ? `Buses may not stop at ${b.missed}. ` : '') + (b.lineStatus.reason || `${b.lineName}: ${b.lineStatus.text}`); } }
  const road = rest.filter(l => ['drive', 'taxi', 'cycle', 'hire'].includes(l.mode) && E.inLondon(l.from));
  if (road.length && prefs.dodge) {
    const all = (await roadsNow()).filter(d => Nav.live(d, Date.now())); if (S.trip !== T) return; drawRoads();
    for (const l of road) {
      const from = l === rest[0] && T.nav ? T.nav.s + 30 : 0, car = l.mode === 'drive' || l.mode === 'taxi', w = l.nav || l, ahead = d => l.nav ? Nav.meets(d, l.nav, from) >= from : l.path.length > 2 && E.toPath(d, l.path) < 30;
      const shut = all.filter(d => d.closed && ahead(d))[0], jam = !shut && car && all.filter(d => /Serious|Severe/.test(d.severity) && !/flowing well|no reported delays/i.test(d.detail) && ahead(d))[0], hit = shut || jam; if (!hit) continue;
      const key = hit.id + hit.severity; if (T.shut === key) break; T.shut = key;
      T.news = `${shut ? 'Road closed' : 'Delays'} ahead: ${road1(hit.text)}. ${(hit.says || hit.detail).slice(0, 160)}`;
      if (!car) break; // cyclists can usually get past, so just warn
      if (l === rest[0] && guided()) { T.foundAt = 0; await reroute(shut ? 'Road closed ahead. Finding a way round' : 'Delays ahead. Checking for a quicker way'); if (S.trip === T && guided() && Nav.meets(hit, guided().nav) < 0) T.news = `Rerouted around ${shut ? 'closed ' : 'delays at '}${road1(hit.text)}.`; }
      else if (l.mode === 'drive') { try { const n = await quiet('drive', l.from, l.to); if (S.trip === T) useWay(l, n); } catch (e) { /* keep the old way */ } }
      else if (!T.offer) { render(); await replan('Road disruption on your route'); return; }
      break;
    }
  }
  render();
  if (T.level >= 2 && T.level > was && !T.offer) await replan(hit && hit.lineStatus && hit.lineStatus.strike ? 'Strike action on your route' : 'Disruption on your route');
  else if (T.n % 4 === 0 && !T.offer) await replan('', true);
}

// ---- Sheet: three heights, dragged from anywhere on it ----
const sheet = $('#sheet'), sheetAt = { now: 'half' };
let floor = 0;
function snaps() {
  const H = $('#app').clientHeight, sat = $('#sat').offsetHeight, top = $('#top').firstChild ? $('#top').getBoundingClientRect().bottom + 10 : sat + 64, foot = Math.max($('#cta').offsetHeight, $('#tabs').offsetHeight);
  return { full: top, half: Math.max(top, Math.round(H * (page() === 'home' ? .5 : guided() && page() === 'trip' ? .58 : .39))), peek: H - foot - 72, foot, H };
}
function snap(to) {
  const p = snaps(); if (to) sheetAt.now = to;
  const y = p[sheetAt.now]; floor = p.full; const st = document.documentElement.style;
  st.setProperty('--full', p.full + 'px'); st.setProperty('--y', y - p.full + 'px'); st.setProperty('--foot', p.foot + 'px'); st.setProperty('--fab', p.H - Math.max(y, p.H * .3) + 14 + 'px'); st.setProperty('--mapfoot', (innerWidth < 820 ? p.H - Math.max(y, p.half) : 0) + 'px');
  sheet.classList.toggle('full', sheetAt.now === 'full'); if (sheetAt.now !== 'full') view.scrollTop = 0;
  $('#layers').hidden = $('#locate').hidden = innerWidth < 820 && sheetAt.now === 'full' || !!S.pick;
}
{
  let g = null;
  sheet.addEventListener('touchstart', e => { if (e.touches.length > 1 || e.target.closest('input,select') || innerWidth >= 820) { g = null; return; } const t = e.touches[0]; g = { x: t.clientX, y: t.clientY, ly: t.clientY, lt: e.timeStamp, v: 0, y0: snaps()[sheetAt.now], how: null }; }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (!g) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.how) { if (Math.hypot(dx, dy) < 7) return; g.how = Math.abs(dx) > Math.abs(dy) ? 'x' : sheetAt.now !== 'full' || view.scrollTop <= 0 && dy > 0 || e.target.closest('#grab') ? 'drag' : 'scroll'; if (g.how === 'drag') sheet.classList.add('drag'); }
    if (g.how !== 'drag') return;
    if (e.cancelable) e.preventDefault();
    if (e.timeStamp > g.lt) g.v = (t.clientY - g.ly) / (e.timeStamp - g.lt); g.ly = t.clientY; g.lt = e.timeStamp;
    document.documentElement.style.setProperty('--y', Math.max(0, g.y0 + dy - floor) + 'px'); g.at = g.y0 + dy;
  }, { passive: false });
  const done = () => { if (!g || g.how !== 'drag') { g = null; return; } sheet.classList.remove('drag'); const p = snaps(), to = g.at + g.v * 220; snap(['full', 'half', 'peek'].reduce((a, b) => Math.abs(p[b] - to) < Math.abs(p[a] - to) ? b : a)); g = null; };
  sheet.addEventListener('touchend', done); sheet.addEventListener('touchcancel', done);
  sheet.addEventListener('wheel', e => { if (sheetAt.now !== 'full' && e.deltaY > 0 && innerWidth < 820) snap('full'); }, { passive: true });
  sheet.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.id !== 'grab' && innerWidth < 820 && e.target.getBoundingClientRect().bottom > innerHeight - snaps().foot) snap('full'); });
  $('#grab').onclick = () => snap({ full: 'half', half: 'full', peek: 'half' }[sheetAt.now]);
  addEventListener('resize', () => { snap(); map.invalidateSize(); });
}

// ---- Rendering ----
const TABS = { plan: 'Plan', build: 'Build', status: 'Status', prices: 'Prices' };
function page() { return S.pick ? 'pick' : S.book ? 'book' : S.trip ? 'trip' : S.tab !== 'plan' ? S.tab : !S.to ? 'home' : S.sel ? 'route' : 'results'; }
const bookable = () => S.trip ? S.trip.route : S.tab === 'build' ? S.built : S.sel;
const DEPTH = { home: 0, build: 0, status: 0, prices: 0, trip: 1, results: 1, route: 2, book: 3, pick: 1 };
// so the phone's own back gesture steps back through the app
let armed = false, skip = 0;
function guard() {
  clearTimeout(guard.t); guard.t = setTimeout(() => {
    const want = !$('#search').hidden || DEPTH[page()] > 0;
    try { if (want && !armed) { history.pushState({ wf: 1 }, ''); armed = true; } else if (!want && armed) { armed = false; skip++; history.back(); } } catch (e) { /* not in every frame */ }
  }, 60);
}
function render() {
  const pg = page(), same = render.pg === pg, opened = same ? [...view.querySelectorAll('details')].map(d => d.open) : [], keep = view.scrollTop, side = [...view.querySelectorAll('.hs')].map(x => x.scrollLeft);
  const back = t => `<div class="trip">${btn('back', ic('back'), 'x', 'aria-label="Back"')}<p><b>${t}</b></p>${pg === 'route' ? btn('share', ic('share'), 'x', 'aria-label="Share this route"') : '<span></span>'}</div>`;
  let body = pg === 'pick' ? '' : pg === 'book' ? vBook(bookable()) : pg === 'trip' ? vTrip() : pg === 'home' ? vHome() : pg === 'route' ? vRoute(S.sel) : pg === 'results' ? vResults() : pg === 'build' ? vBuild() : pg === 'status' ? vStatus() : vPrices();
  let top = pg === 'home' ? `<button type="button" class="where" data-a="find" data-k="to">${ic('search')}Where to?</button>`
    : pg === 'results' ? `<div class="trip">${btn('back', ic('back'), 'x', 'aria-label="Back"')}<div class="ends">${['from', 'to'].map(k => `<button type="button" data-a="find" data-k="${k}"><small>${k === 'from' ? 'From' : 'To'}</small>${S[k] ? esc(S[k].name) : 'Finding you…'}</button>`).join('')}</div>${btn('swap', ic('swap'), 'x', 'aria-label="Swap start and destination"')}</div>`
      : pg === 'route' ? back('To ' + esc(S.to.name)) : pg === 'book' ? back('Tickets') : pg === 'pick' ? back('Move the map under the pin') : '';
  if (pg === 'trip') [top, body] = body.split('<!--cut-->');
  $('#top').innerHTML = top; view.innerHTML = body;
  const T = S.trip, done = T && T.leg >= T.route.legs.length, l = T && T.route.legs[T.leg];
  $('#cta').innerHTML = pg === 'results' ? btn('refresh', ic('refresh') + (S.busy ? 'Updating…' : S.live ? '<span>Refresh<small> ' + time(S.planned) + '</small></span>' : 'Refresh')) + btn('viastop', ic('build') + 'Add a stop')
    : pg === 'route' ? btn('start', 'Start', 'btn go') + (/^(walk|cycle)$/.test(S.sel.sig) ? '' : btn('book', PT(S.sel) ? 'Tickets' : S.sel.sig === 'taxi' ? 'Book' : 'Costs')) : pg === 'pick' ? btn('picked', 'Use this place', 'btn go')
      : pg === 'trip' ? done ? btn('stop', 'Finish', 'btn go') : btn('next', !Track.rides(l) ? guided() ? 'I am there' : 'Next step' : T.on ? 'I have got off' : 'I am on board', 'btn go') + btn('stop', 'End') : '';
  $('#tabs').hidden = !['home', 'build', 'status', 'prices'].includes(pg);
  if (!$('#tabs').hidden) $('#tabs').innerHTML = Object.keys(TABS).map(t => `<button type="button" data-a="tab" data-t="${t}" ${S.tab === t ? 'aria-current="page"' : ''}>${ic(t)}${TABS[t]}</button>`).join('');
  $('#cross').hidden = pg !== 'pick'; sheet.hidden = pg === 'pick';
  if (same) { view.querySelectorAll('details').forEach((d, i) => { if (opened[i]) d.open = true; }); view.querySelectorAll('.hs').forEach((x, i) => { x.scrollLeft = side[i] || 0; }); }
  snap(same ? null : ['build', 'status', 'prices', 'book'].includes(pg) ? 'full' : 'half');
  view.scrollTop = same ? keep : 0; render.pg = pg; if (pg !== 'trip') { S.follow = false; $('#locate').classList.remove('off'); }
  guard();
}
function back() {
  const pg = page();
  if (!$('#search').hidden) { closeSearch(); return; }
  if (pg === 'pick') { S.pick = null; render(); }
  else if (pg === 'book') { S.book = false; render(); }
  else if (pg === 'route') { S.sel = null; render(); drawRoute(shown()[0]); loadDeps(); }
  else if (pg === 'results') { gen++; S.to = S.from = null; S.list = S.raw = []; S.busy = S.finding = false; S.msg = ''; S.cat = 'best'; render(); drawPins(); drawRoute(null); }
}
addEventListener('popstate', () => { if (skip) { skip--; return; } armed = false; if (page() !== 'trip') back(); guard(); });

// ---- Options ----
const ask = $('#ask');
function options(k) {
  ask.dataset.k = k;
  ask.innerHTML = { when: () => `<h2>When are you going?</h2><div class="seg">${[['now', 'Leave now'], ['dep', 'Leave at'], ['arr', 'Arrive by']].map(([v, t]) => btn('when', t, 'x', `data-v="${v}" aria-pressed="${S.whenMode === v}"`)).join('')}</div>${S.whenMode === 'now' ? '' : `<input type="datetime-local" id="whenVal" aria-label="Date and time" style="width:100%;margin-top:12px" value="${esc(S.whenVal)}">`}`,
    pace: paceSheet,
    sort: () => `<h2>Put first</h2>${[['fastest', 'Fastest', 'Shortest time door to door'], ['balanced', 'Balanced', 'A fair mix of time, price and ease'], ['cheapest', 'Cheapest', 'Lowest price'], ['easiest', 'Easiest', 'Fewest changes and least walking'], ['soonest', 'Leaves first', 'The next bus or train you can catch'], ['earliest', 'Arrives first', 'Gets there soonest, waiting included']].map(([v, t, d]) => btn('pri', `<span>${t}<small>${d}</small></span>`, 'pick', `data-p="${v}" aria-pressed="${prefs.priority === v}"`)).join('')}`,
    modes: () => `<h2>Ways to travel</h2>${Object.keys(E.DEFAULTS.modes).map(m => `<label class="check">${ic(m)}${{ cycle: 'My own bike', tube: 'Tube, DLR, Overground, tram', drive: 'My car' }[m] || MODE[m]}<input type="checkbox" id="m-${m}" data-m="${m}" ${prefs.modes[m] ? 'checked' : ''}></label>`).join('')}`,
    filters: () => `<h2 tabindex="-1" autofocus>Filters</h2><div class="times"><label>Bus or train leaves after<input type="time" id="after" value="${S.after}"></label><label>Bus or train arrives before<input type="time" id="before" value="${S.before}"></label></div><label class="check"><span>Go around closed roads and jams<small>Drives and taxis in London</small></span><input type="checkbox" id="dodge" data-c="dodge" ${prefs.dodge ? 'checked' : ''}></label><label class="check"><span>Stay out of the Congestion Charge zone<small>Unless you start or finish inside it</small></span><input type="checkbox" id="noZone" data-c="noZone" ${prefs.noZone ? 'checked' : ''}></label>${rng('maxMins', 'Total time', 0, 300, 5, prefs.maxMins, OUT.maxMins(prefs.maxMins))}${rng('maxCost', 'Budget', 0, 150, 1, prefs.maxCost, OUT.maxCost(prefs.maxCost))}${rng('maxKm', 'Total distance', 0, 600, 5, prefs.maxKm, OUT.maxKm(prefs.maxKm))}${rng('maxWalk', 'Walking in a mixed route', .2, 5, .1, prefs.maxWalk, OUT.maxWalk(prefs.maxWalk))}${rng('maxChanges', 'Changes', 0, 4, 1, Math.min(4, prefs.maxChanges), OUT.maxChanges(prefs.maxChanges))}<label class="check">Step-free routes, live planning only<input type="checkbox" id="stepFree" data-c="stepFree" ${prefs.stepFree ? 'checked' : ''}></label>` }[k]() + `<div class="foot">${k === 'filters' ? btn('reset', 'Clear') : ''}${btn('done', k === 'pace' ? 'Done' : 'Show routes', 'btn go')}</div>`;
  if (!ask.open) { ask.was = JSON.stringify([S.whenMode, S.whenVal, S.after, S.before, prefs]); ask.showModal(); }
}
ask.addEventListener('close', () => { myPace(); if (ask.dataset.k === 'pace' && (page() !== 'results' && page() !== 'route' || S.trip)) { save(); render(); return; } if (ask.was === JSON.stringify([S.whenMode, S.whenVal, S.after, S.before, prefs])) return; save(); if (!inCat(S.cat).length) S.cat = 'best'; rerank(); render(); plan(true).then(() => { if (page() === 'results') drawRoute(shown()[0]); else if (page() === 'route') { S.sel = S.list.find(r => r.sig === S.sel.sig) || S.sel; render(); drawRoute(S.sel); } }); });
ask.addEventListener('click', e => { if (e.target === ask) ask.close(); });

// ---- Going somewhere ----
async function goTo(p) {
  S.to = p; S.sel = null; S.tab = 'plan'; S.cat = 'best'; S.list = S.raw = []; S.msg = '';
  if (!S.from) {
    S.finding = true; render(); drawPins();
    const at = S.pos && Date.now() - S.pos.at < 6e4 ? S.pos : await locate().catch(() => null);
    S.finding = false; if (S.to !== p) return;
    if (!at) { render(); openSearch('from', 'Location is off, so where are you starting?'); return; }
    if (!S.from) S.from = { name: 'My location', lat: at.lat, lon: at.lon };
  }
  render(); drawPins(); plan();
}
const act = {
  tab: d => { S.tab = d.t; S.sel = null; S.book = false; if (d.t !== 'plan') S.to = S.from = null; render(); drawPins(); drawRoute(current()); if (d.t === 'status') { if (!statusFresh()) act.status(); roadsNow().then(() => page() === 'status' && render()); } },
  seeroad: d => { const x = jams.list.find(j => j.id === d.id); if (!x) return; store.set('roads', true); drawRoads.asked = true; snap('peek'); map.setView([x.lat, x.lon], 15); drawRoads(); roadLayer.eachLayer(m => { if (m.getLatLng && m.getLatLng().lat === x.lat && m.getLatLng().lng === x.lon) m.openPopup(); }); },
  find: d => openSearch(d.k), place: d => goTo(S.places[d.k]), me: showMe, back,
  again: d => { const t = d.i === 'ex' ? EX : S.trips[d.i]; S.from = t.from.name === 'My location' ? null : t.from; goTo(t.to); },
  forget: () => { S.trips = []; S.recent = []; store.set('trips', []); store.set('recent', []); render(); },
  station: d => { const s = NET.st[d.id]; goTo({ name: s.name, lat: s.lat, lon: s.lon }); },
  swap: () => { if (!S.from) return; [S.from, S.to] = [S.to, S.from]; S.list = S.raw = []; render(); drawPins(); plan(); },
  cat: d => { S.cat = d.c; render(); drawRoute(shown()[0]); loadDeps(); },
  refresh: () => { if (S.busy) return; S.arr = {}; loadStatus().then(() => plan(true)); S.busy = true; render(); },
  viastop: () => { S.build = { stops: [S.from, null, S.to], modes: ['best', 'best'] }; S.built = null; S.tab = 'build'; S.to = S.from = null; render(); drawPins(); drawRoute(null); openSearch('s1'); },
  ask: d => options(d.k), unit: d => { prefs.mph = d.v === '1'; save(); options('pace'); }, nowalks: () => { store.set('walks', []); S.walk = null; myPace(); options('pace'); }, done: () => ask.close(),
  when: d => { S.whenMode = d.v; if (d.v !== 'now' && !S.whenVal) { const u = E.uk(new Date(Date.now() + 36e5)); S.whenVal = `${u.date}T${u.h}:${u.mi}`; } options('when'); },
  pri: d => { prefs.priority = d.p; ask.close(); },
  reset: () => { ['maxMins', 'maxCost', 'maxKm', 'maxWalk', 'maxChanges', 'stepFree', 'dodge', 'noZone'].forEach(k => { prefs[k] = E.DEFAULTS[k]; }); S.after = S.before = ''; save(); if (ask.open) options('filters'); else { rerank(); render(); drawRoute(shown()[0]); } },
  open: d => { S.sel = S.list[d.i]; render(); drawRoute(S.sel); },
  share: async () => { const r = S.sel, t = `${dur(r.mins)} to ${S.to.name}: ${how(r)}. Leave ${time(r.dep)}, arrive ${time(r.arr)}, ${cost(r)}.`; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Route copied.'); } } catch (e) { if (e.name !== 'AbortError') toast(t); } },
  start: () => { wake(); startTrip(S.sel); }, startb: () => { wake(); startTrip(S.built); }, book: () => { S.book = true; render(); }, bookb: () => { S.book = true; render(); }, tbook: () => { S.book = true; render(); },
  status: async () => { jams.at = 0; const [ok] = await Promise.all([loadStatus(), roadsNow()]); if (!ok) toast('Live status is not reachable right now.'); render(); },
  avoid: d => { const i = prefs.avoid.indexOf(d.l); i < 0 ? prefs.avoid.push(d.l) : prefs.avoid.splice(i, 1); save(); render(); toast(i < 0 ? 'Routes will avoid that line.' : 'That line is back in your routes.'); },
  addstop: () => { S.build.stops.push(null); S.build.modes.push('best'); S.built = null; render(); openSearch('s' + (S.build.stops.length - 1)); }, unstop: d => { S.build.stops.splice(d.i, 1); S.build.modes.splice(Math.max(0, d.i - 1), 1); S.built = null; render(); drawPins(); drawRoute(null); }, build,
  picked: () => { const c = map.getCenter(), wide = innerWidth >= 820, q = wide ? map.containerPointToLatLng([innerWidth / 2 + 215, innerHeight / 2]) : c, p = { name: 'Pinned place', lat: +q.lat.toFixed(5), lon: +q.lng.toFixed(5) }, s = nearest(p), k = S.pick; if (s && s[1] < 1.2) p.name = (s[1] < .12 ? '' : 'Near ') + s[0]; S.pick = null; setPlace(k, p); },
  board: d => { wake(); board(d.v); }, next: () => step(1), prev: () => step(-1), stop: () => { S.sel = null; S.book = false; stopTrip(); }, replan: () => replan('Another way from here'), keep: () => { S.trip.kept = S.trip.offer.route.sig; S.trip.offer = null; render(); },
  take: () => { const T = S.trip; T.route = T.offer.route; T.offer = null; T.news = ''; T.leg = 0; T.level = T.route.level; T.off = 0; T.legAt = Date.now(); T.crushed = null; T.crush = ''; S.follow = true; enter(); store.set('trip', T); render(); drawRoute(T.route); poll(); guide(); },
  mute: () => { const m = !store.get('mute', false); store.set('mute', m); if (m && window.speechSynthesis) speechSynthesis.cancel(); navTick(); if (!m) say('Voice directions on'); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b.dataset); });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'whenVal') S.whenVal = t.value;
  else if (t.id === 'after' || t.id === 'before') S[t.id] = t.value;
  else if (d.r) prefs[d.r] = d.r === 'maxChanges' && +t.value === 4 ? 9 : +t.value;
  else if (d.m) prefs.modes[d.m] = t.checked;
  else if (t.id === 'pace' || t.id === 'step') {
    let v = +t.value || 0; if (t.id === 'pace' && prefs.mph) v *= 1.609;
    const [lo, hi] = t.id === 'pace' ? [1.5, 9] : [25, 130];
    if (v && (v < lo || v > hi)) { toast(t.id === 'pace' ? 'Enter a walking speed from 1.5 to 9 km/h (1 to 5.5 mph).' : 'Enter a step length from 25 to 130 cm.'); v = prefs[t.id] || 0; t.value = !v ? '' : t.id === 'pace' && prefs.mph ? (v / 1.609).toFixed(1) : v; }
    prefs[t.id] = Math.round(v * 100) / 100; save(); myPace(); $('#uses').innerHTML = uses();
  } else if (d.c) { prefs[d.c] = t.checked; save(); if (d.c === 'learn') { if (!t.checked) S.walk = null; myPace(); $('#uses').innerHTML = uses(); } }
  else if (d.n) { prefs[d.n] = Math.max(0, +t.value || 0); save(); }
  else if (d.bm) { S.build.modes[d.bm] = t.value; S.built = null; render(); drawRoute(null); }
});
document.addEventListener('input', e => { const t = e.target; if (t.dataset.r) document.getElementById(t.dataset.r + '-out').textContent = OUT[t.dataset.r](+t.value); });

// ---- Search: saved stations at once, addresses and postcodes when online ----
const box = $('#search'); let timer, sg = 0, sk = null;
const ASKS = { to: 'Where to?', from: 'Starting from', home: 'Your home address', work: 'Your work address' };
function openSearch(k, why) {
  sk = k; box.hidden = false;
  box.innerHTML = `<div class="sbar"><button type="button" data-a="closes" aria-label="Close search">${ic('back')}</button><input id="q" type="search" enterkeyhint="go" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${ASKS[k] || 'Add a place'}" aria-label="${ASKS[k] || 'Add a place'}"><button type="button" data-a="wipe" aria-label="Clear">${ic('x')}</button></div><div id="hits"></div>`;
  $('#q').focus(); hits('', why); guard();
}
function closeSearch() { sg++; clearTimeout(timer); box.hidden = true; box.innerHTML = ''; if (S.to && !S.from && !S.finding) { S.to = null; } render(); drawPins(); }
act.closes = closeSearch; act.wipe = () => { $('#q').value = ''; $('#q').focus(); hits(''); };
function setPlace(k, p) {
  sg++; clearTimeout(timer); box.hidden = true; box.innerHTML = '';
  if (p.name !== 'My location' && k !== 'home' && k !== 'work') { S.recent = [p, ...S.recent.filter(x => x.name !== p.name)].slice(0, 8); store.set('recent', S.recent); }
  if (k === 'home' || k === 'work') { S.places[k] = p; store.set('places', S.places); render(); toast(`${k === 'home' ? 'Home' : 'Work'} saved on this phone.`); }
  else if (k[0] === 's') { S.build.stops[+k.slice(1)] = p; S.built = null; store.set('build', S.build); render(); drawPins(); drawRoute(null); }
  else if (k === 'from') { S.from = p; S.list = S.raw = []; S.sel = null; if (S.to) { render(); drawPins(); plan(); } else { render(); openSearch('to'); } }
  else goTo(p);
}
function local(q) {
  const n = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ''), k = n(q), seen = new Set(), out = [];
  const add = (name, sub, lat, lon, icon) => { const x = n(name), s = x === k ? 0 : x.startsWith(k) ? 1 : x.includes(' ' + k) ? 2 : -1; if (s >= 0 && !seen.has(x)) { seen.add(x); out.push([s, { name, sub, lat, lon, icon }]); } };
  if (TUBE) Object.values(TUBE.stations).forEach(s => add(s[0], 'TfL station, zone ' + (s[3] || '?'), s[1], s[2], 'tube'));
  RAIL.forEach(s => add(s.name, 'Train station, ' + s.crs, s.lat, s.lon, 'train'));
  RAIL.forEach(s => { if (s.crs.toLowerCase() === k) out.push([0, { name: s.name, sub: 'Train station, ' + s.crs, lat: s.lat, lon: s.lon, icon: 'train' }]); });
  return out.sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).map(x => x[1]);
}
const bias = () => S.pos || { lat: 51.51, lon: -.12 };
function hits(q, why) {
  const g = ++sg, k = sk; clearTimeout(timer);
  const draw = (list, msg) => {
    if (g !== sg) return; const h = $('#hits'); h.textContent = '';
    const row = (icon, name, sub, side, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'row'; b.innerHTML = `<i>${ic(icon)}</i><span><b></b><small></small></span><small></small>`; b.querySelector('b').textContent = name; const s = b.querySelectorAll('small'); if (sub) s[0].textContent = sub; else s[0].remove(); s[1].textContent = side || ''; b.onclick = f; h.append(b); };
    if (msg) { const p = document.createElement('p'); p.textContent = msg; h.append(p); }
    if (!q) {
      if (k !== 'to') row('locate', 'My location', '', '', async () => { try { const p = await locate(); setPlace(k, { name: 'My location', lat: p.lat, lon: p.lon }); } catch (e) { toast('Location is off. Search for a place or choose it on the map.'); } });
      row('pin', 'Choose on the map', '', '', () => { sg++; box.hidden = true; box.innerHTML = ''; S.pick = k; render(); drawRoute(null); map.closePopup(); });
      if (k !== 'home' && k !== 'work') ['home', 'work'].forEach(x => S.places[x] && row(x, x === 'home' ? 'Home' : 'Work', S.places[x].name, '', () => setPlace(k, S.places[x])));
    }
    list.slice(0, 8).forEach(p => row(q ? p.icon || 'pin' : 'clock', p.name, p.sub, S.pos ? dist(E.km(S.pos, p)) : '', () => setPlace(k, { name: p.name, sub: p.sub, lat: p.lat, lon: p.lon })));
  };
  if (q.length < 2) { q = ''; draw(S.recent, why); return; }
  const near = local(q); draw(near, near.length ? '' : navigator.onLine ? 'Searching…' : 'Offline: search by station name, or choose on the map.');
  if (navigator.onLine) timer = setTimeout(async () => { try { const r = await Live.geocode(q, bias()), all = near.slice(0, 3).concat(r.filter(x => !near.slice(0, 3).some(y => y.name === x.name))); draw(all, all.length ? '' : `Nothing found for "${q}". Check the spelling, or choose on the map.`); } catch (e) { if (!near.length) draw([], 'Place search is not answering. Try a station name, or choose on the map.'); } }, 250);
}
box.addEventListener('input', e => { if (e.target.id === 'q') hits(e.target.value.trim()); });
box.addEventListener('keydown', async e => {
  if (e.key === 'Escape') { closeSearch(); return; }
  if (e.target.id !== 'q') return;
  const it = [...box.querySelectorAll('#hits .row')], i = it.findIndex(x => x.classList.contains('on')), q = e.target.value.trim(), k = sk;
  if (/Arrow(Up|Down)/.test(e.key) && it.length) { e.preventDefault(); if (i >= 0) it[i].classList.remove('on'); const n = it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length]; n.classList.add('on'); n.scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter') {
    e.preventDefault(); if (i >= 0) { it[i].click(); return; } if (q.length < 2) return;
    // Go pressed before the list caught up: use the best match for exactly what was typed.
    const near = local(q)[0]; if (near && near.name.toLowerCase() === q.toLowerCase()) { setPlace(k, near); return; }
    try { const p = (await Live.geocode(q, bias()))[0] || near; if (!box.hidden && sk === k && $('#q').value.trim() === q && p) setPlace(k, { name: p.name, sub: p.sub, lat: p.lat, lon: p.lon }); } catch (x) { if (near) setPlace(k, near); }
  }
});

// ---- Start ----
addEventListener('online', () => { if (S.trip) check(); else loadStatus().then(() => { render(); plan(true); }); });
addEventListener('offline', () => { S.live = false; if (box.hidden) render(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S.trip) { check(); poll(); } else { if (page() === 'results' && S.whenMode === 'now' && Date.now() - S.planned > 6e4) plan(true); if (Date.now() - S.statusAt > 3e5) loadStatus().then(ok => { if (ok && box.hidden) { rerank(); if (page() === 'home' || page() === 'results') render(); } }); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
Promise.all(['data/tube.json', 'data/rail.json', 'data/thames.json'].map(u => fetch(u).then(r => r.json()))).then(async ([t, r, w]) => {
  TUBE = t; NET = E.makeNet(t); THAMES = w; RAIL = r.map(s => ({ name: s[0], crs: s[1], lat: s[2], lon: s[3] })); drawBase();
  const old = store.get('trip', null);
  if (old) { const fix = x => { x.dep = +new Date(x.dep); x.arr = +new Date(x.arr); }; fix(old.route); old.route.legs.forEach(fix); old.busy = old.polling = false; old.offer = null; S.trip = old; S.follow = true; render(); drawPins(); drawRoute(old.route); follow(); guide(); return; }
  if (S.to) plan();
  if (navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted' && page() === 'home') showMe(); }).catch(() => {});
  if (await loadStatus()) { if (page() === 'home' && box.hidden) render(); else if (page() === 'results') plan(true); }
}).catch(() => { view.innerHTML = '<p class="pad">The saved station data did not load. Reload the page to try again.</p>'; });
window.Wayfare = { fix: c => { gotPos(c); footsteps(); }, myPace, endWalk, S, drawRoads, roadsNow, jams: () => jams, prefs, guided, crush, tick, poll, locateMe, startTrip, replan, check, moved, gotPos, goTo, snap, page };
}
