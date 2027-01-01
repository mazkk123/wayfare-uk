// Live data. Every source is public and needs no key; each failure falls back to the offline engine.
(function (root) {
  const E = root.Engine, TFL = 'https://api.tfl.gov.uk', NATION = 'https://api.transitous.org/api/v5/plan';
  const LINE = { 'elizabeth-line': 'elizabeth', 'national-rail': 'train', walking: 'walk', cycle: 'cycle', 'cycle-hire': 'hire', 'river-bus': 'ferry', 'cable-car': 'ferry' };
  const NAMES = { elizabeth: 'Elizabeth line', dlr: 'DLR', tram: 'London Tram' };

  async function get(url, ms) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 14000);
    try {
      const r = await fetch(url, { signal: c.signal, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status + ' from ' + new URL(url).host);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const qs = o => Object.entries(o).filter(x => x[1] !== undefined && x[1] !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const clean = s => String(s || '').replace(/ (Underground|DLR|Rail) Station| \(London\)| \(for Maritime Greenwich\)| \(Manchester Metrolink\)/g, '').replace(/\s+/g, ' ').trim();
  const text = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();

  // ---- Line status, planned works and strikes ----
  async function status() {
    const list = await get(`${TFL}/Line/Mode/tube,dlr,overground,elizabeth-line,tram,national-rail/Status`);
    const out = {};
    list.forEach(l => {
      let level = 0, reason = '', label = 'Good service';
      (l.lineStatuses || []).forEach(s => {
        const v = E.severity(s.statusSeverity);
        if (v > level || label === 'Good service') { level = Math.max(level, v); label = s.statusSeverityDescription; reason = text(s.reason); }
      });
      const strike = level > 0 && E.STRIKE.test(reason);
      out[l.id] = { id: l.id, name: l.name + (/tube|overground/.test(l.modeName) && !/line$/i.test(l.name) ? ' line' : ''), mode: l.modeName, level: strike ? Math.max(2, level) : level, text: label, reason, strike };
    });
    return out;
  }
  async function roads() {
    const list = await get(`${TFL}/Road/all/Disruption?stripContent=false`, 20000);
    return list.map(d => {
      let p = null;
      try { const v = JSON.parse(d.point || '[]'); if (v.length === 2) p = { lon: +v[0], lat: +v[1] }; } catch (e) { /* no location given */ }
      if (!p) return null;
      const says = text(d.comments), shut = (d.streets || []).filter(s => /^closed/i.test(s.closure)), where = shut.length ? shut : d.streets || [];
      // "Lane one closed" is not a closed road.
      const closed = shut.length > 0 || /\b(road|bridge|street|carriageway|tunnel|slip road)( is| will be| has been)? closed|\broad closure|is closed (north|south|east|west)bound/i.test(says) && !/\blanes? .{0,30}clos/i.test(says);
      const pts = []; shut.forEach(s => (s.segments || []).forEach(g => { try { JSON.parse(g.lineString).forEach(v => pts.push({ lat: v[1], lon: v[0] })); } catch (e) { /* no line */ } }));
      const names = [...new Set(where.map(s => s.name).concat(d.location || '').flatMap(n => { const m = /^\s*(?:\[(\w+)\])?\s*([^(\[]*)/.exec(n); return [m[1], m[2]]; }).filter(Boolean).map(n => n.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()).filter(Boolean))];
      const way = /\b(north|south|east|west)bound/i.exec(shut.length ? shut.map(s => s.directions).join() : says), both = /both|all (directions|approaches)/i.test(shut.length ? shut.map(s => s.directions).join() : says);
      return { id: d.id, lat: p.lat, lon: p.lon, severity: d.severity || '', category: d.category || '', text: text(d.location), says, detail: text(d.currentUpdate || d.comments), closed, pts, names, dir: way && !both ? way[1].toLowerCase() : '', start: +new Date(d.startDateTime) || 0, end: +new Date(d.endDateTime) || 0 };
    }).filter(Boolean);
  }
  // Diversions and suspensions for the bus routes asked about, in force at the time of travel.
  async function buses(ids, when) {
    const out = {}; if (!ids.length) return out;
    (await get(`${TFL}/Line/${ids.slice(0, 25).map(encodeURIComponent).join()}/Status`)).forEach(l => {
      const on = (l.lineStatuses || []).filter(s => s.statusSeverity !== 10 && (!(s.validityPeriods || []).length || s.validityPeriods.some(v => new Date(v.fromDate) <= when && new Date(v.toDate) >= when))).map(s => ({ level: E.severity(s.statusSeverity), text: s.statusSeverityDescription, reason: text(s.reason) })).sort((a, b) => b.level - a.level)[0];
      if (on) { const strike = E.STRIKE.test(on.reason); out['bus-' + l.id] = { id: 'bus-' + l.id, bus: true, name: 'Bus ' + l.name, mode: 'bus', level: strike ? Math.max(2, on.level) : on.level, strike, reason: on.reason, text: on.text === 'Special Service' ? /diver/i.test(on.reason) ? 'on diversion' : 'service change' : on.text }; }
    });
    return out;
  }
  // How full Tube stations are, 0 to 1 of their own busiest: live for now, the usual pattern for later.
  const kept = {};
  async function crowds(ids, when) {
    const now = Math.abs(when - Date.now()) < 18e5, day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' }).format(when), u = E.uk(when), out = {};
    await Promise.allSettled(ids.map(async id => {
      const k = id + (now ? '' : day), c = kept[k];
      if (!c || now && Date.now() - c.at > 24e4) kept[k] = { at: Date.now(), r: get(`${TFL}/crowding/${id}/${now ? 'Live' : day}`, 9000) };
      let r; try { r = await kept[k].r; } catch (e) { delete kept[k]; throw e; }
      if (now) { if (r.dataAvailable) out[id] = r.percentageOfBaseline; return; }
      const q = u.h + ':' + String(Math.floor(u.mi / 15) * 15).padStart(2, '0'), band = (r.timeBands || []).find(x => x.timeBand.startsWith(q)); if (band) out[id] = band.percentageOfBaseLine;
    }));
    return out;
  }
  const arrivals = line => get(`${TFL}/Line/${line}/Arrivals`, 12000);
  const lineStops = async line => (await get(`${TFL}/Line/${line}/StopPoints`)).map(s => ({ ids: [s.id, s.naptanId, s.stationNaptan, s.parentId].filter(Boolean), name: clean(s.commonName), lat: s.lat, lon: s.lon }));
  async function docks(p, field) {
    const r = await get(`${TFL}/BikePoint?${qs({ lat: p.lat, lon: p.lon, radius: 700 })}`);
    return (r.places || []).map(x => ({ name: x.commonName, lat: x.lat, lon: x.lon, n: +((x.additionalProperties.find(k => k.key === field) || {}).value || 0) }))
      .filter(x => x.n > 1).sort((a, b) => E.km(p, a) - E.km(p, b))[0];
  }

  // ---- TfL journey planner ----
  function tflJourney(j, a, b) {
    const legs = j.legs.map((l, i) => {
      const m = l.mode.id, opt = (l.routeOptions || [])[0] || {}, id = (opt.lineIdentifier || {}).id, mode = LINE[m] || m;
      let path = [];
      try { path = JSON.parse(l.path.lineString || '[]'); } catch (e) { /* straight line below */ }
      const F = l.departurePoint, T = l.arrivalPoint;
      const from = { name: clean(F.commonName) || (i ? 'Interchange' : a.name), lat: F.lat, lon: F.lon }, to = { name: clean(T.commonName) || 'Interchange', lat: T.lat, lon: T.lon };
      if (!i) from.name = a.name;
      if (i === j.legs.length - 1) to.name = b.name;
      if (path.length < 2) path = [[from.lat, from.lon], [to.lat, to.lon]];
      const alerts = (l.disruptions || []).map(d => text(d.description)).filter(Boolean);
      const isLine = E.TFL.includes(mode);
      return {
        mode, from, to, mins: l.duration, dep: E.fromUk(l.departureTime), arr: E.fromUk(l.arrivalTime), path, alerts,
        km: path.slice(1).reduce((t, p, k) => t + E.km({ lat: path[k][0], lon: path[k][1] }, { lat: p[0], lon: p[1] }), 0),
        line: isLine || mode === 'train' ? id : undefined, route: id,
        lineName: mode === 'bus' ? 'Bus ' + (opt.name || '') : NAMES[mode] || (mode === 'tube' && opt.name ? opt.name.replace(/( line)?$/i, ' line') : opt.name) || '',
        towards: ((opt.directions || [])[0] || '').replace(/ Underground Station/, ''), platform: F.platformName || F.stopLetter || '',
        stops: (l.path.stopPoints || []).map(s => clean(s.name)),
        // Boarding stop, each stop on the way, then where you get off.
        halts: mode === 'walk' || mode === 'cycle' ? undefined : [{ name: clean(F.commonName), ids: [F.naptanId, F.individualStopId].filter(Boolean), lat: F.lat, lon: F.lon }, ...(l.path.stopPoints || []).slice(0, -1).map(s => ({ name: clean(s.name), ids: s.id ? [s.id] : [] })), { name: clean(T.commonName), ids: [T.naptanId, T.individualStopId].filter(Boolean), lat: T.lat, lon: T.lon }],
        summary: (l.instruction || {}).summary,
        steps: ((l.instruction || {}).steps || []).map(s => text(`${s.descriptionHeading || ''} ${s.description || ''}`)).filter(Boolean)
      };
    });
    legs.forEach((l, i) => { l.wait = i ? Math.max(0, Math.round((l.dep - legs[i - 1].arr) / 6e4)) : 0; });
    return { legs, mins: j.duration, dep: E.fromUk(j.startDateTime), arr: E.fromUk(j.arrivalDateTime), src: 'live', source: 'TfL', tflFare: j.fare && j.fare.totalCost ? j.fare.totalCost / 100 : undefined };
  }
  async function tfl(a, b, when, arriveBy, modes, extra) {
    const u = E.uk(when);
    const r = await get(`${TFL}/Journey/JourneyResults/${a.lat},${a.lon}/to/${b.lat},${b.lon}?` + qs(Object.assign({
      date: u.y + u.mo + u.d, time: u.h + u.mi, timeIs: arriveBy ? 'Arriving' : 'Departing', mode: modes, walkingSpeed: 'Average'
    }, extra)));
    return (r.journeys || []).map(j => tflJourney(j, a, b));
  }

  // ---- Whole-country planner: Transitous, open timetables including National Rail and buses ----
  function decode(s, prec) {
    const out = [], f = Math.pow(10, prec); let i = 0, lat = 0, lon = 0;
    const next = () => { let r = 0, sh = 0, c; do { c = s.charCodeAt(i++) - 63; r += (c & 31) * Math.pow(2, sh); sh += 5; } while (c >= 32); return r % 2 ? -(r + 1) / 2 : r / 2; };
    while (i < s.length) { lat += next(); lon += next(); out.push([lat / f, lon / f]); }
    return out;
  }
  const OPERATOR = { lner: 'london-north-eastern-railway', gwr: 'great-western-railway', northern: 'northern-rail' };
  const MOTIS = { WALK: 'walk', BIKE: 'cycle', CAR: 'drive', SUBWAY: 'tube', TRAM: 'tram', BUS: 'bus', COACH: 'coach', FERRY: 'ferry' };
  function nationJourney(j, a, b, rail) {
    const crs = p => { const s = rail.map(x => [E.km(p, x), x]).sort((x, y) => x[0] - y[0])[0]; return s && s[0] < .8 ? s[1].crs : undefined; };
    const legs = j.legs.map((l, i) => {
      const agency = l.agencyName || '', short = l.routeShortName || l.displayName || '';
      let mode = MOTIS[l.mode] || 'train', line;
      if (/elizabeth/i.test(agency + short)) { mode = 'elizabeth'; line = 'elizabeth'; }
      else if (/docklands|^dlr$/i.test(agency + '|' + short) || /^dlr$/i.test(short)) { mode = 'dlr'; line = 'dlr'; }
      else if (mode === 'train') line = OPERATOR[agency.toLowerCase()] || agency.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      else if (mode === 'tube') line = short.toLowerCase().replace(/ line$/, '').replace(/ (&|and) /g, '-').replace(/ /g, '-');
      const P = (p, end) => ({ name: p.name === 'START' ? a.name : p.name === 'END' ? b.name : clean(p.name), lat: p.lat, lon: p.lon, crs: mode === 'train' ? crs(p) : undefined });
      const path = l.legGeometry && l.legGeometry.points ? decode(l.legGeometry.points, l.legGeometry.precision || 6) : [[l.from.lat, l.from.lon], [l.to.lat, l.to.lon]];
      const late = l.realTime && l.scheduledEndTime ? Math.round((new Date(l.endTime) - new Date(l.scheduledEndTime)) / 6e4) : 0;
      const alerts = (l.alerts || []).map(x => text(`${x.headerText || ''}. ${x.descriptionText || ''}`));
      if (late > 4) alerts.unshift(`Running ${late} minutes late`);
      return {
        mode, line, from: P(l.from), to: P(l.to), mins: Math.round(l.duration / 60), dep: new Date(l.startTime), arr: new Date(l.endTime), path, alerts, cancelled: !!l.cancelled, alertLevel: late > 4 ? 1 : 0,
        km: path.slice(1).reduce((t, p, k) => t + E.km({ lat: path[k][0], lon: path[k][1] }, { lat: p[0], lon: p[1] }), 0),
        lineName: mode === 'bus' ? 'Bus ' + short : mode === 'train' ? agency || short || 'Train' : mode === 'tram' ? (E.inLondon(l.from) ? 'London Tram' : 'Tram ' + short) : NAMES[mode] || (mode === 'tube' ? short.replace(/( line)?$/i, ' line') : short), towards: l.headsign || '', platform: l.from.track ? 'Platform ' + l.from.track : '',
        halts: mode === 'walk' || mode === 'cycle' || mode === 'drive' ? undefined : [l.from, ...(l.intermediateStops || []), l.to].map((s, k, x) => ({ name: s.name === 'START' ? a.name : s.name === 'END' ? b.name : clean(s.name), ids: [], lat: s.lat, lon: s.lon, at: +new Date(k === x.length - 1 ? l.endTime : k ? s.arrival || s.departure : l.startTime) })),
        stops: (l.intermediateStops || []).map(s => s.name).concat(l.to.name === 'END' ? [] : l.to.name),
        steps: (l.steps || []).filter(s => s.streetName).map(s => s.streetName).filter((s, k, x) => s !== x[k - 1])
      };
    }).filter(l => l.mode !== 'walk' || l.km > .02);
    legs.forEach((l, i) => { l.wait = i ? Math.max(0, Math.round((l.dep - legs[i - 1].arr) / 6e4)) : 0; });
    return { legs, mins: Math.round(j.duration / 60), dep: new Date(j.startTime), arr: new Date(j.endTime), src: 'live', source: 'National timetables' };
  }
  async function nation(a, b, when, arriveBy, rail, extra) {
    const r = await get(NATION + '?' + qs(Object.assign({ fromPlace: a.lat + ',' + a.lon, toPlace: b.lat + ',' + b.lon, time: new Date(when).toISOString(), arriveBy: !!arriveBy, numItineraries: 5, detailedTransfers: true, joinInterlinedLegs: true }, extra)), 20000);
    return (r.itineraries || []).concat(r.direct || []).map(j => nationJourney(j, a, b, rail));
  }

  // ---- Streets: driving, cycling and walking ----
  const STREET = { drive: 'routed-car', taxi: 'routed-car', cycle: 'routed-bike', hire: 'routed-bike', walk: 'routed-foot' };
  // Every sensible way between two points, as guided paths.
  async function ways(mode, a, b) {
    const r = await get(`https://routing.openstreetmap.de/${STREET[mode]}/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson&steps=true${mode === 'walk' || mode === 'drive' ? '&alternatives=3' : ''}`);
    return r.routes.map(x => root.Nav.parse(x, mode !== 'drive' && mode !== 'taxi')).filter((x, i, l) => !i || x.km < l[0].km * 1.35);
  }
  // ---- Drives around closed roads, jams and the Congestion Charge zone ----
  // The router limits how much can be fenced off, so the zone is blocked by two thin barriers and its six bridges, then checked.
  const CUTS = [[[-0.1245,51.5288],[-0.1241,51.5288],[-0.1241,51.5078],[-0.1245,51.5078],[-0.1245,51.5288]],[[-0.1635,51.5163],[-0.1295,51.5183],[-0.1295,51.5186],[-0.1635,51.5166],[-0.1635,51.5163]]];
  const BRIDGES = [[51.4946, -.1235], [51.5008, -.1217], [51.5085, -.1168], [51.5096, -.1042], [51.5087, -.0988], [51.5075, -.0877]], RING = [[51.5055, -.0754], [51.508, -.1558]];
  async function around(a, b, shut, zone, via) {
    const P = p => ({ lat: p.lat, lon: p.lon }), locations = [P(a), ...(via ? [{ lat: via[0], lon: via[1], type: 'through', radius: 45 }] : []), P(b)];
    const q = { locations, costing: 'auto', units: 'kilometers', exclude_locations: shut.slice(0, 40).map(P).concat(zone ? BRIDGES.map(x => ({ lat: x[0], lon: x[1] })) : []) }; if (zone) q.exclude_polygons = CUTS;
    const w = root.Nav.parseV((await get('https://valhalla1.openstreetmap.de/route?json=' + encodeURIComponent(JSON.stringify(q)), 12000)).trip, decode); w.other = true; return w;
  }
  const recent = new Map();
  // Fastest drive once closures, incidents and (if asked) the charge zone are allowed for. o: { roads, when, prefs }
  function drive(a, b, o) {
    const zone = !!(o.prefs || {}).noZone && !E.inZone(a) && !E.inZone(b), dodge = (o.prefs || {}).dodge !== false, roads = dodge ? (o.roads || []).filter(d => root.Nav.live(d, o.when || Date.now())) : [];
    const key = [a.lat, a.lon, b.lat, b.lon, zone, roads.length, roads.filter(d => d.closed).map(d => d.id).join()].join(), c = recent.get(key);
    if (c && Date.now() - c.at < 6e4) return c.p;
    const p = find(a, b, roads, zone); recent.set(key, { at: Date.now(), p }); p.catch(() => recent.delete(key)); if (recent.size > 20) recent.delete(recent.keys().next().value);
    return p;
  }
  async function find(a, b, roads, zone) {
    const city = E.inLondon(a) && E.inLondon(b), N = root.Nav, bad = roads.filter(d => d.closed), start = { lat: a.lat, lon: a.lon };
    const mark = w => { // typical time, not empty roads; the two routers assume different speeds
      w.typ = w.secs * (w.other ? city ? 1.3 : 1.05 : city ? 1.45 : 1.12); w.shut = bad.filter(d => N.meets(d, w) >= 0); w.jam = N.roadDelay(w, roads); w.zone = zone && E.zoneKm(w.path) > .15;
      w.score = w.typ + w.jam.mins * 60 + w.shut.length * 3600 + (w.zone ? 7200 : 0); return w;
    };
    const fair = (x, p) => { if (x.typ < p.typ) { x.score += p.typ - x.typ; x.typ = p.typ; } return x; }; // a detour is never quicker than the way it replaces
    const best = l => l.reduce((x, y) => y.score < x.score ? y : x), first = (await ways('drive', a, b)).map(mark), plain = first[0]; let all = first, w = best(all);
    const avoided = new Set(plain.shut);
    for (let n = 0; n < 2 && (w.shut.length || w.zone || w.jam.mins >= 6); n++) {
      all.forEach(x => x.shut.forEach(d => avoided.add(d)));
      const pts = [...avoided].concat(w.jam.mins >= 6 ? w.jam.all : []).filter(d => E.km(d, start) > .06 && E.km(d, b) > .06).flatMap(d => d.pts.length ? [d.pts[0], d.pts[d.pts.length >> 1], d.pts[d.pts.length - 1]] : [d]);
      const got = await Promise.allSettled((w.zone ? [null, ...RING] : [null]).map(v => around(a, b, pts, zone, v))), more = got.filter(g => g.status === 'fulfilled').map(g => fair(mark(g.value), plain));
      if (!more.length) break; all = all.concat(more); w = best(all);
    }
    w.around = { shut: plain.shut.filter(d => !w.shut.includes(d)).map(d => d.text), zone: zone && plain.zone && !w.zone, jam: plain.jam.what && w !== plain && !w.jam.all.includes(plain.jam.what) ? plain.jam.what.text : '', mins: Math.round((w.typ - plain.typ) / 60) };
    return w;
  }
  async function street(mode, a, b, o) {
    if ((mode === 'drive' || mode === 'taxi') && o) {
      const w = await drive(a, b, mode === 'taxi' ? Object.assign({}, o, { prefs: Object.assign({}, o.prefs, { noZone: false }) }) : o), l = E.directLeg(mode, a, b);
      Object.assign(l, { km: w.km, mins: Math.round(w.typ / 60) + 3, path: w.path, nav: w, steps: w.steps.map(s => s.text), around: w.around });
      if (w.shut.length) { l.alertLevel = 2; l.alerts = [`Road closed: ${w.shut[0].text}. No way round found.`]; }
      return l;
    }
    const all = await ways(mode, a, b), x = all[0], base = E.directLeg(mode, a, b);
    // The router assumes empty roads, so London driving is slowed to typical speeds.
    const slow = STREET[mode] === 'routed-car' ? (E.inLondon(a) && E.inLondon(b) ? 1.45 : 1.12) : 1;
    base.km = x.km;
    base.mins = mode === 'cycle' || mode === 'hire' ? Math.round(base.km / 15 * 60) + 2 : mode === 'walk' ? Math.round(base.km / E.pace.kmh * 60) : Math.round(x.secs * slow / 60) + 3;
    base.path = x.path; base.nav = x; if (all.length > 1) base.alts = all;
    return base;
  }

  // Whole postcodes (with or without the space), part postcodes such as "E14 5", and districts such as "SE10".
  async function postcode(q) {
    const c = q.toUpperCase().replace(/[^A-Z0-9]/g, ''), api = 'https://api.postcodes.io/';
    if (!/^[A-Z]{1,2}\d[A-Z\d]?(\d[A-Z]{0,2})?$/.test(c) || !/^[a-z0-9 -]+$/i.test(q)) return [];
    const area = x => [].concat(x.admin_ward || [], x.admin_district || [], x.country || []).slice(0, 2).join(', '), at = x => ({ name: x.postcode, sub: area(x), lat: x.latitude, lon: x.longitude }), ok = x => x.latitude != null;
    if (/\d[A-Z]{2}$/.test(c) && c.length > 4) try { const r = (await get(api + 'postcodes/' + c, 8000)).result; return ok(r) ? [at(r)] : []; } catch (e) {
      if (!/^404/.test(e.message)) throw e;
      // Withdrawn postcodes still have a last known position.
      try { const r = (await get(api + 'terminated_postcodes/' + c, 8000)).result; return ok(r) ? [{ name: r.postcode, sub: 'Old postcode, last known position', lat: r.latitude, lon: r.longitude }] : []; } catch (e2) { return []; }
    }
    const [o, l] = await Promise.allSettled([get(api + 'outcodes/' + c, 8000), get(api + 'postcodes?' + qs({ q: c, limit: 5 }), 8000)]), out = [];
    if (o.status === 'fulfilled' && o.value.result) { const r = o.value.result; out.push({ name: r.outcode, sub: 'Centre of this postcode district, ' + (r.admin_district || [])[0], lat: r.latitude, lon: r.longitude }); }
    if (l.status === 'fulfilled') out.push(...(l.value.result || []).filter(ok).map(at));
    if (o.status === 'rejected' && l.status === 'rejected') throw l.reason;
    return out;
  }
  async function geocode(q, bias) {
    const pc = await postcode(q);
    if (pc.length || /^[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}$/i.test(q)) return pc;
    const r = await get('https://api.transitous.org/api/v1/geocode?' + qs({ text: q, language: 'en', place: bias.lat + ',' + bias.lon, placeBias: 3 }), 8000), seen = new Set();
    return r.filter(x => x.country === 'GB').map(x => ({ name: x.name, sub: [x.street && !x.name.includes(x.street) ? x.street : '', ...(x.areas || []).filter(a => a.adminLevel > 4).slice(-2).reverse().map(a => a.name), x.zip].filter(Boolean).join(', '), lat: x.lat, lon: x.lon }))
      .filter(x => { const k = x.name + x.sub; return !seen.has(k) && seen.add(k); });
  }

  async function plan(a, b, o) {
    const M = o.prefs.modes, d = E.km(a, b), jobs = [], when = o.when, by = o.arriveBy, one = p => p.then(l => [E.finish([l], when, by, { src: 'live', source: 'Street routing' })]);
    const step = o.prefs.stepFree ? { accessibilityPreference: 'StepFreeToVehicle' } : {}, wmin = Math.max(10, Math.round(o.prefs.maxWalk / E.pace.kmh * 60)), walk = { maxWalkingMinutes: Math.min(wmin, 60) };
    // TfL only knows three walking speeds. The nearest is asked for and the rest is corrected in Nav.apply.
    const near = !E.pace.own ? null : E.pace.kmh < 4.1 ? ['Slow', 3.5] : E.pace.kmh > 5.3 ? ['Fast', 5.8] : ['Average', 4.8], foot = near ? { walkingSpeed: near[0] } : {};
    const mine = p => p.then(rs => { if (near) rs.forEach(r => r.legs.forEach(l => { if (l.mode === 'walk') l.nominal = near[1]; })); return rs; });
    Object.assign(walk, foot);
    const tubes = 'tube,dlr,overground,elizabeth-line,tram';
    const road = Promise.resolve((M.drive || M.taxi) && o.roads ? o.roads() : []).catch(() => []).then(roads => ({ roads, when, prefs: o.prefs }));
    if (M.walk && d < 12) jobs.push(one(street('walk', a, b)));
    if (M.cycle && d < 60) jobs.push(one(street('cycle', a, b)));
    if (M.drive) jobs.push(one(road.then(r => street('drive', a, b, r))));
    if (M.taxi && d < 60) jobs.push(one(road.then(r => street('taxi', a, b, r))));
    if (M.hire && d < 14 && E.inHireArea(a) && E.inHireArea(b)) jobs.push((async () => {
      const [s, e] = await Promise.all([docks(a, 'NbBikes'), docks(b, 'NbEmptyDocks')]);
      if (!s || !e) return [];
      const [w1, ride, w2] = await Promise.all([street('walk', a, s), street('hire', s, e), street('walk', e, b)]);
      ride.note = `${s.n} bikes at ${s.name}; ${e.n} free docks at ${e.name}`;
      return [E.finish([w1, ride, w2].filter(l => l.km > .02), when, by, { src: 'live', source: 'Live dock counts' })];
    })());
    if (E.inLondon(a) && E.inLondon(b)) {
      const all = [M.tube && tubes, M.bus && 'bus', M.train && 'national-rail'].filter(Boolean).join(',');
      if (all) jobs.push(mine(tfl(a, b, when, by, all + ',walking', Object.assign({}, walk, step))));
      if (M.tube) jobs.push(mine(tfl(a, b, when, by, tubes + ',walking', Object.assign({}, walk, step))));
      if (M.bus) jobs.push(mine(tfl(a, b, when, by, 'bus,walking', Object.assign({}, walk, step))));
      if (M.cycle && (M.tube || M.train)) jobs.push(mine(tfl(a, b, when, by, [M.tube && tubes, M.train && 'national-rail', 'cycle', 'walking'].filter(Boolean).join(','), Object.assign({ cyclePreference: 'LeaveAtStation' }, foot))));
    } else {
      const wheel = Object.assign(o.prefs.stepFree ? { pedestrianProfile: 'WHEELCHAIR' } : {}, E.pace.own ? { pedestrianSpeed: (E.pace.kmh / 3.6).toFixed(2) } : {}), w = { maxPreTransitTime: wmin * 60, maxPostTransitTime: wmin * 60 };
      jobs.push(nation(a, b, when, by, o.rail, Object.assign({}, w, wheel)));
      if (M.cycle) jobs.push(nation(a, b, when, by, o.rail, Object.assign({ preTransitModes: 'BIKE', maxPreTransitTime: 1800, numItineraries: 3 }, wheel)));
    }
    const done = await Promise.allSettled(jobs), routes = done.flatMap(x => x.status === 'fulfilled' ? x.value : []);
    return { routes, failed: done.filter(x => x.status === 'rejected').length, total: jobs.length };
  }

  root.Live = { buses, drive, crowds, ways, arrivals, lineStops, status, roads, plan, street, geocode, tfl, nation, tflJourney, nationJourney, decode, get };
})(typeof window === 'undefined' ? globalThis : window);
