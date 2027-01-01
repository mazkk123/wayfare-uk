// Planning engine: pure functions, no DOM and no network. Runs in the page and in Node (see test/).
(function (root) {
  // ---- Published prices. Check these when fares change (TfL usually March, buses November). ----
  const PRICES = {
    checked: '28 December 2026',
    bus: 1.85, // London bus and tram single, planned from November 2026 (MD3517)
    busOutside: 3, // England single fare cap; £2 from January 2027
    tubeZ1: { 1: [3.1, 3.0], 2: [3.6, 3.1], 3: [3.9, 3.3], 4: [4.8, 3.6], 5: [5.3, 3.8], 6: [5.9, 4.0] }, // zone 1 to n: [peak, off-peak], March 2026
    tubeOuter: { 1: [2.2, 2.1], 2: [2.4, 2.2], 3: [3.1, 2.3], 4: [3.6, 2.4], 5: [4.0, 2.6] }, // journeys avoiding zone 1: approximate
    santander: 1.65, // each 30 minutes, classic bike
    limeUnlock: 1, limeMin: 0.31,
    congestion: 18, ulez: 12.5,
    trainlineFee: [0.59, 2.79]
  };
  const HOLIDAYS = ['2026-12-25', '2026-12-28', '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-03', '2027-05-31', '2027-08-30', '2027-12-27', '2027-12-28'];
  const DEFAULTS = {
    modes: { walk: true, cycle: true, hire: true, tube: true, bus: true, train: true, drive: true, taxi: true },
    priority: 'fastest', maxMins: 0, maxWalk: 2, maxCost: 0, maxKm: 0, maxChanges: 9, stepFree: false,
    fuel: 17, parking: 10, ulez: false, railcard: false, avoid: [],
    dodge: true, noZone: false
  };
  const TFL = ['tube', 'dlr', 'overground', 'elizabeth', 'tram'];
  // Congestion Charge zone, traced along the Inner Ring Road, which is free to use.
  const CCZ = [[51.5064,-.1524],[51.5051,-.1519],[51.5033,-.1512],[51.499,-.148],[51.4986,-.143],[51.497,-.1408],[51.4956,-.1421],[51.4946,-.142],[51.4937,-.14],[51.4924,-.1374],[51.491,-.1344],[51.4901,-.1326],[51.4892,-.1307],[51.4884,-.1289],[51.4875,-.1262],[51.4867,-.1232],[51.4859,-.1211],[51.4868,-.1166],[51.4869,-.1145],[51.4885,-.1111],[51.4897,-.1083],[51.4905,-.1066],[51.4912,-.1037],[51.4948,-.101],[51.4962,-.1014],[51.4961,-.0992],[51.4942,-.0925],[51.495,-.0845],[51.4963,-.0825],[51.5002,-.0786],[51.5024,-.0774],[51.5038,-.0765],[51.507,-.0744],[51.509,-.0735],[51.5097,-.0758],[51.5116,-.0758],[51.514,-.0745],[51.5151,-.0737],[51.5169,-.0731],[51.5193,-.0745],[51.5215,-.0757],[51.5228,-.0774],[51.5245,-.08],[51.5259,-.083],[51.5255,-.0876],[51.5275,-.0889],[51.5285,-.0927],[51.5296,-.0971],[51.5303,-.0997],[51.5309,-.1019],[51.5316,-.1048],[51.5317,-.1101],[51.5315,-.113],[51.5312,-.1164],[51.531,-.1199],[51.5305,-.1216],[51.528,-.1289],[51.5275,-.1305],[51.5263,-.1339],[51.5257,-.1357],[51.525,-.1385],[51.5241,-.1423],[51.5241,-.1448],[51.5232,-.1501],[51.523,-.1528],[51.5213,-.1626],[51.5206,-.1654],[51.5181,-.1675],[51.5143,-.1618],[51.5139,-.16],[51.514,-.1578],[51.5128,-.1567],[51.5111,-.156],[51.509,-.1548]];

  const rad = Math.PI / 180;
  function km(a, b) {
    const x = Math.sin((b.lat - a.lat) * rad / 2), y = Math.sin((b.lon - a.lon) * rad / 2);
    return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * y * y));
  }
  function bearing(a, b) {
    const d = (b.lon - a.lon) * rad, y = Math.sin(d) * Math.cos(b.lat * rad);
    const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(d);
    return (Math.atan2(y, x) / rad + 360) % 360;
  }
  const inLondon = p => p.lat > 51.28 && p.lat < 51.72 && p.lon > -0.56 && p.lon < 0.33;
  const inHireArea = p => p.lat > 51.454 && p.lat < 51.552 && p.lon > -0.236 && p.lon < 0.002;
  // Inside the zone and clear of the ring road itself.
  function inZone(p) {
    if (!inside(p, CCZ)) return false;
    let m = Infinity;
    for (let i = 0; i < CCZ.length; i++) {
      const a = CCZ[i ? i - 1 : CCZ.length - 1], b = CCZ[i], ax = (a[1] - p.lon) * 69200, ay = (a[0] - p.lat) * 110500, dx = (b[1] - a[1]) * 69200, dy = (b[0] - a[0]) * 110500, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      m = Math.min(m, Math.hypot(ax + t * dx, ay + t * dy));
    }
    return m > 70;
  }
  function zoneKm(path) { let t = 0, was = null; path.forEach(q => { const p = { lat: q[0], lon: q[1] }, z = inZone(p); if (was && z && was.z) t += km(was.p, p); was = { p, z }; }); return t; }
  function inside(p, poly) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = poly[i], [c, d] = poly[j];
      if (b > p.lon !== d > p.lon && p.lat < (c - a) * (p.lon - b) / (d - b) + a) hit = !hit;
    }
    return hit;
  }
  // Metres from a point to the nearest part of a path.
  function toPath(p, path) {
    if (!path || !path.length) return Infinity;
    const kx = 111320 * Math.cos(p.lat * rad), ky = 110540;
    let best = Infinity;
    for (let i = 0; i < Math.max(1, path.length - 1); i++) {
      const a = path[i], b = path[i + 1] || a;
      const ax = (a[1] - p.lon) * kx, ay = (a[0] - p.lat) * ky, bx = (b[1] - p.lon) * kx, by = (b[0] - p.lat) * ky;
      const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
    return best;
  }

  // ---- UK time, whatever the phone's own time zone ----
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  function uk(d) {
    const o = {};
    fmt.formatToParts(d).forEach(x => { o[x.type] = x.value; });
    return { y: o.year, mo: o.month, d: o.day, h: o.hour, mi: o.minute, wd: o.weekday, date: `${o.year}-${o.month}-${o.day}`, mins: +o.hour * 60 + +o.minute };
  }
  function fromUk(s) { // 'YYYY-MM-DDTHH:MM' as UK wall time -> Date
    if (/Z$|[+-]\d\d:?\d\d$/.test(s)) return new Date(s);
    const g = new Date(s.slice(0, 16) + ':00Z'), u = uk(g);
    return new Date(g - (Date.UTC(+u.y, u.mo - 1, +u.d, +u.h, +u.mi) - g));
  }
  const workday = u => !/Sat|Sun/.test(u.wd) && !HOLIDAYS.includes(u.date);
  function isPeak(d, fromZone, toZone) {
    const u = uk(d);
    if (!workday(u)) return false;
    if (u.mins >= 390 && u.mins < 570) return true;
    return u.mins >= 960 && u.mins < 1140 && !(fromZone > 1 && toZone === 1);
  }
  function congestionOn(d) {
    const u = uk(d);
    if (+u.mo === 12 && +u.d >= 25 || +u.mo === 1 && +u.d === 1) return false;
    return workday(u) ? u.mins >= 420 && u.mins < 1080 : u.mins >= 720 && u.mins < 1080;
  }

  // Walking speed for every estimate: typical unless the person has typed or measured their own.
  const pace = { kmh: 4.8, own: false };
  function setPace(v) { const ok = v >= 1.5 && v <= 9; pace.kmh = ok ? v : 4.8; pace.own = ok; }
  // ---- Legs ----
  const pt = p => ({ name: p.name, lat: p.lat, lon: p.lon, crs: p.crs, zone: p.zone });
  function leg(mode, a, b, mins, dist, extra) {
    return Object.assign({ mode, from: pt(a), to: pt(b), mins: Math.max(1, Math.round(mins)), km: dist, path: [[a.lat, a.lon], [b.lat, b.lon]], alerts: [], steps: [] }, extra);
  }
  function directLeg(mode, a, b) {
    const d = km(a, b);
    if (mode === 'walk') return leg('walk', a, b, d * 1.25 / pace.kmh * 60, d * 1.25);
    if (mode === 'cycle' || mode === 'hire') return leg(mode, a, b, d * 1.25 / 15 * 60 + 2, d * 1.25);
    const r = d * 1.32, city = inLondon(a) && inLondon(b);
    const v = city ? Math.min(32, 14 + r * .8) : Math.min(88, 26 + r * .7);
    return leg(mode, a, b, r / v * 60 + 4, r);
  }

  // ---- Offline Tube, DLR, Overground, Elizabeth line and tram network ----
  const SPEED = { tube: [33, .75], elizabeth: [58, .9], overground: [38, .8], dlr: [32, .6], tram: [28, .6] };
  function makeNet(tube) {
    const st = {}, adj = {}, link = (a, b, w, line) => { (adj[a] = adj[a] || []).push([b, w, line]); };
    for (const id in tube.stations) { const [name, lat, lon, zone] = tube.stations[id]; st[id] = { id, name, lat, lon, zone, lines: [] }; }
    for (const ln in tube.lines) {
      const L = tube.lines[ln], [v, dwell] = SPEED[L.mode], seen = new Set();
      L.routes.forEach(r => r.forEach((id, i) => {
        if (!st[id].lines.includes(ln)) st[id].lines.push(ln);
        if (!i) return;
        const p = r[i - 1], key = [p, id].sort().join();
        if (seen.has(key)) return;
        seen.add(key);
        const w = km(st[p], st[id]) * 1.12 / v * 60 + dwell;
        link(p + '|' + ln, id + '|' + ln, w, ln); link(id + '|' + ln, p + '|' + ln, w, ln);
      }));
    }
    const ids = Object.keys(st);
    ids.forEach(a => {
      st[a].lines.forEach(x => st[a].lines.forEach(y => { if (x !== y) link(a + '|' + x, a + '|' + y, 5, null); }));
      ids.forEach(b => {
        const d = a !== b && Math.abs(st[a].lat - st[b].lat) < .005 ? km(st[a], st[b]) : 9;
        if (d < .4) st[a].lines.forEach(x => st[b].lines.forEach(y => { if (x !== y) link(a + '|' + x, b + '|' + y, 4 + d * 1.25 / pace.kmh * 60, null); }));
      });
    });
    return { st, adj, lines: tube.lines };
  }
  function near(net, p, max, n) {
    return Object.values(net.st).map(s => [s, km(p, s)]).filter(x => x[1] <= max).sort((a, b) => a[1] - b[1]).slice(0, n);
  }
  function tubeLegs(net, a, b, o) {
    o = o || {};
    const blocked = o.blocked || [], allow = o.lines, walkMax = o.maxWalk || 2;
    const acc = o.access || 'walk', reach = acc === 'walk' ? walkMax : 6;
    const S = near(net, a, reach, 7), T = near(net, b, walkMax, 7);
    if (!S.length || !T.length) return null;
    const ok = l => !blocked.includes(l) && (!allow || allow.includes(l));
    const dist = {}, prev = {}, open = new Map(), done = new Set();
    S.forEach(([s]) => s.lines.filter(ok).forEach(l => {
      const k = s.id + '|' + l, w = directLeg(acc, a, s).mins + (acc === 'walk' ? 0 : 3) + 4;
      if (!(dist[k] <= w)) { dist[k] = w; open.set(k, w); }
    }));
    const end = {}; T.forEach(([s]) => { end[s.id] = directLeg('walk', s, b).mins + 1; });
    let best = Infinity, last = null;
    while (open.size) {
      let k, d = Infinity;
      for (const [x, y] of open) if (y < d) { d = y; k = x; }
      open.delete(k); done.add(k);
      if (d >= best) break;
      const id = k.split('|')[0];
      if (end[id] !== undefined && prev[k] && d + end[id] < best) { best = d + end[id]; last = k; }
      for (const [n, w, l] of net.adj[k] || []) {
        if (done.has(n) || !ok(n.split('|')[1])) continue;
        if (!(dist[n] <= d + w)) { dist[n] = d + w; prev[n] = [k, l]; open.set(n, d + w); }
      }
    }
    if (!last) return null;
    const chain = []; for (let k = last; k; k = prev[k] && prev[k][0]) chain.unshift(k);
    const runs = [];
    chain.forEach(k => {
      const [id, ln] = k.split('|'), r = runs[runs.length - 1];
      if (r && r.ln === ln) r.ids.push(id); else runs.push({ ln, ids: [id] });
    });
    const rides = runs.filter(r => r.ids.length > 1);
    if (!rides.length) return null;
    const out = [], first = net.st[rides[0].ids[0]];
    out.push(directLeg(acc, a, first));
    rides.forEach((r, i) => {
      const L = net.lines[r.ln], A = net.st[r.ids[0]], B = net.st[r.ids[r.ids.length - 1]];
      const mins = dist[r.ids[r.ids.length - 1] + '|' + r.ln] - dist[r.ids[0] + '|' + r.ln];
      if (i) {
        const P = out[out.length - 1].to, d = km(P, A);
        if (d > .02) out.push(directLeg('walk', P, A));
      }
      out.push(leg(L.mode, A, B, mins, 0, {
        line: r.ln, lineName: L.name, color: L.color, stops: r.ids.slice(1).map(x => net.st[x].name), wait: i ? 5 : 4, route: r.ln, halts: r.ids.map(x => ({ name: net.st[x].name, ids: [x], lat: net.st[x].lat, lon: net.st[x].lon })),
        path: r.ids.map(x => [net.st[x].lat, net.st[x].lon])
      }));
      const lg = out[out.length - 1];
      lg.km = lg.path.slice(1).reduce((t, p, j) => t + km({ lat: lg.path[j][0], lon: lg.path[j][1] }, { lat: p[0], lon: p[1] }), 0);
    });
    out.push(directLeg('walk', net.st[rides[rides.length - 1].ids.slice(-1)[0]], b));
    return out.filter(l => l.km > .03);
  }

  // ---- Offline trains: which station, roughly how long. Never a timetable. ----
  const HUBS = 'KGX EUS PAD LST WAT VIC STP MAN LIV LDS SHF YRK NCL EDB GLC BHM NOT LEI DBY BRI BTH EXD PLY SOU BTN CDF SWA NRW CBG OXF RDG PNZ INV ABD PRE CAR HUL DON MKC COV WVH PBO'.split(' ');
  const TERMINI = [[25, 'KGX'], [100, 'LST'], [150, 'STP'], [200, 'VIC'], [243, 'WAT'], [300, 'PAD'], [338, 'EUS'], [361, 'KGX']];
  function railEnd(rail, p, other) {
    if (inLondon(p) && !inLondon(other)) {
      const b = bearing({ lat: 51.51, lon: -.12 }, other), c = TERMINI.find(t => b < t[0])[1];
      return rail.find(s => s.crs === c);
    }
    const hub = rail.filter(s => HUBS.includes(s.crs)).map(s => [km(p, s), s]).sort((a, b) => a[0] - b[0])[0];
    if (hub && hub[0] < 7) return hub[1];
    return rail.map(s => [km(p, s), s]).sort((a, b) => a[0] - b[0])[0][1];
  }
  function trainLeg(a, b) {
    const d = km(a, b) * 1.2, v = d < 40 ? 55 : d < 120 ? 85 : 125;
    return leg('train', a, b, d / v * 60 + 6, d, { wait: 10, estimate: true });
  }

  // ---- Prices ----
  const money = (amt, kind, note, low, high) => ({ amt: Math.round(amt * 100) / 100, kind, note, low, high });
  function tubeFare(legs, when) {
    const z = legs.flatMap(l => [l.from.zone, l.to.zone]).filter(Boolean).map(x => String(x).split(/[+/]/).map(Number));
    if (!z.length) return money(3.6, 'est', 'Pay as you go, approximate');
    const flat = z.flat(), hi = Math.max(...z.map(x => Math.min(...x))), lo = Math.min(...z.map(x => Math.max(...x)));
    // Lines through the centre are charged as zone 1 journeys.
    const centre = Math.min(...flat) === 1 && z.some(x => x.every(y => y === 1)) || legs.some(l => (l.path || []).some(p => inside({ lat: p[0], lon: p[1] }, CCZ)));
    const f = z[0][0], t = Math.min(...z[z.length - 1]), pk = isPeak(when, f, t) ? 0 : 1;
    if (centre) return money(PRICES.tubeZ1[Math.min(6, Math.max(1, hi))][pk], 'set', `Zones 1${hi > 1 ? '–' + hi : ''}, ${pk ? 'off-peak' : 'peak'} pay as you go`);
    return money(PRICES.tubeOuter[Math.min(5, Math.max(1, hi - lo + 1))][pk], 'est', `Avoids zone 1, ${pk ? 'off-peak' : 'peak'} pay as you go`);
  }
  function trainFare(l, prefs) {
    const k = prefs.railcard ? 2 / 3 : 1, d = l.km;
    const low = Math.max(3.2, d * .11) * k, high = Math.max(6, d * .44) * k, mid = Math.max(4.5, d * .24) * k;
    return money(mid, 'est', prefs.railcard ? 'Typical range with a railcard' : 'Typical range, advance to walk-up', low, high);
  }
  function taxiFare(l) {
    const lon = inLondon(l.from), m = lon ? Math.max(6, 4.6 + 2.85 * l.km) : Math.max(5, 3.5 + 1.7 * l.km);
    return money(m, 'est', lon ? 'Black cab range; apps vary with demand' : 'Typical local taxi', m * .8, m * 1.35);
  }
  function driveCost(l, prefs, when) {
    const parts = [], fuel = l.km * .621 * prefs.fuel / 100;
    parts.push(['Fuel or charge', fuel]);
    if (prefs.parking > 0) parts.push(['Parking', +prefs.parking]);
    const zone = (l.path || []).length > 2 ? zoneKm(l.path) > .15 || inZone(l.from) || inZone(l.to) : inside(l.from, CCZ) || inside(l.to, CCZ);
    if (zone && congestionOn(when)) parts.push(['Congestion Charge', PRICES.congestion]);
    if (prefs.ulez && (inLondon(l.from) || inLondon(l.to))) parts.push(['ULEZ', PRICES.ulez]);
    const c = money(parts.reduce((t, p) => t + p[1], 0), 'est', parts.map(p => `${p[0]} £${p[1].toFixed(2)}`).join(', '));
    c.parts = parts; return c;
  }
  function price(r, prefs) {
    const when = r.dep || new Date(), tfl = r.legs.filter(l => TFL.includes(l.mode));
    let bus = false, fareUsed = false;
    r.legs.forEach(l => {
      if (l.mode === 'walk') l.cost = money(0, 'free', 'Free');
      else if (l.mode === 'cycle') l.cost = money(0, 'free', 'Free on your own bike');
      else if (l.mode === 'drive') l.cost = driveCost(l, prefs, when);
      else if (l.mode === 'taxi') l.cost = taxiFare(l);
      else if (l.mode === 'hire') {
        const lime = PRICES.limeUnlock + PRICES.limeMin * l.mins, dock = inHireArea(l.from) && inHireArea(l.to);
        l.cost = dock ? money(PRICES.santander * Math.ceil(l.mins / 30), 'set', `Santander Cycles. Lime would be about £${lime.toFixed(2)}`) : money(lime, 'est', 'Lime pay as you go; check a bike is near');
      } else if (r.tflFare != null) {
        l.cost = fareUsed ? money(0, 'set', 'Included in the fare above') : money(r.tflFare, 'live', 'TfL pay as you go fare');
        fareUsed = true;
      } else if (TFL.includes(l.mode) && l.mode !== 'tram') {
        l.cost = l === tfl.filter(x => x.mode !== 'tram')[0] ? tubeFare(tfl, when) : money(0, 'set', 'Included in the fare above');
      } else if (l.mode === 'bus' || l.mode === 'tram') {
        const lon = inLondon(l.from);
        l.cost = lon && bus ? money(0, 'set', 'Free with Hopper within an hour') : lon ? money(PRICES.bus, 'set', 'Flat fare') : money(PRICES.busOutside, 'est', 'Up to £3 under the England cap');
        if (lon) bus = true;
      } else if (l.mode === 'train') l.cost = trainFare(l, prefs);
      else l.cost = money(l.mode === 'ferry' ? 6 : 12, 'est', 'Check with the operator');
    });
    const sum = f => r.legs.reduce((t, l) => t + f(l.cost), 0);
    r.cost = sum(c => c.amt); r.low = sum(c => c.low == null ? c.amt : c.low); r.high = sum(c => c.high == null ? c.amt : c.high);
    r.costKind = r.legs.some(l => l.cost.kind === 'est') ? 'est' : r.legs.some(l => l.cost.kind === 'live') ? 'live' : 'set';
    return r;
  }

  // ---- Whole routes ----
  const RIDE = l => l.mode !== 'walk';
  function finish(legs, when, arriveBy, extra) {
    const mins = legs.reduce((t, l) => t + l.mins + (l.wait || 0), 0);
    const dep = arriveBy ? new Date(+when - mins * 6e4) : new Date(+when), r = Object.assign({ legs, mins, dep, arr: new Date(+dep + mins * 6e4), src: 'offline' }, extra);
    let t = +dep;
    legs.forEach(l => { t += (l.wait || 0) * 6e4; l.dep = new Date(t); t += l.mins * 6e4; l.arr = new Date(t); });
    return r;
  }
  function summarise(r) {
    r.changes = Math.max(0, r.legs.filter(l => !['walk', 'cycle', 'hire', 'drive', 'taxi'].includes(l.mode)).length - 1);
    r.walkKm = r.legs.filter(l => l.mode === 'walk').reduce((t, l) => t + l.km, 0);
    r.km = r.legs.reduce((t, l) => t + (l.km || 0), 0);
    r.modes = [...new Set(r.legs.filter(l => RIDE(l) || r.legs.length === 1 || l.mins >= 4).map(l => l.mode))];
    r.sig = r.legs.filter(l => RIDE(l) || r.legs.length === 1).map(l => l.mode + (l.line || '')).join('>');
    return r;
  }
  function offline(net, rail, a, b, prefs, when, arriveBy, blocked) {
    const M = prefs.modes, d = km(a, b), out = [], add = l => { if (l && l.length) out.push(finish(l, when, arriveBy)); };
    blocked = [...new Set([...(blocked || []), ...prefs.avoid])];
    if (M.walk && d < 7) add([directLeg('walk', a, b)]);
    if (M.cycle && d < 30) add([directLeg('cycle', a, b)]);
    if (M.hire && d < 14 && inLondon(a) && inLondon(b)) add([directLeg('hire', a, b)]);
    if (M.drive) add([directLeg('drive', a, b)]);
    if (M.taxi && d < 60) add([directLeg('taxi', a, b)]);
    if (M.tube && net && inLondon(a) && inLondon(b)) {
      const o = { blocked, maxWalk: prefs.maxWalk || 2 }, best = tubeLegs(net, a, b, o);
      add(best);
      if (best) {
        const used = best.filter(l => l.line).map(l => l.line);
        add(tubeLegs(net, a, b, Object.assign({}, o, { blocked: [...blocked, used[0]] })));
        if (used.length > 1) add(tubeLegs(net, a, b, Object.assign({}, o, { blocked: [...blocked, used[used.length - 1]] })));
      }
      if (M.cycle) add(tubeLegs(net, a, b, Object.assign({}, o, { access: 'cycle' })));
    }
    if (M.train && d > 15 && !(inLondon(a) && inLondon(b))) {
      const A = railEnd(rail, a, b), B = railEnd(rail, b, a);
      if (A.crs !== B.crs) {
        const get = (p, q, how) => {
          const w = km(p, q);
          if (w < .1) return [];
          if (how) return [directLeg(how, p, q)];
          if (w <= Math.min(1.5, prefs.maxWalk || 2)) return [directLeg('walk', p, q)];
          const t = M.tube && net && inLondon(p) && inLondon(q) && tubeLegs(net, p, q, { blocked, maxWalk: prefs.maxWalk });
          return t || [directLeg(M.taxi ? 'taxi' : 'walk', p, q)];
        };
        const T = trainLeg(A, B);
        add([...get(a, A), T, ...get(B, b)]);
        if (M.cycle && km(a, A) < 12 && km(a, A) > .6) add([directLeg('cycle', a, A), trainLeg(A, B), ...get(B, b)]);
        if (M.drive && km(a, A) > 3 && !inLondon(a)) add([directLeg('drive', a, A), trainLeg(A, B), ...get(B, b)]);
      }
    }
    return out;
  }
  function custom(net, stops, modes, prefs, when, arriveBy, blocked) {
    const legs = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i], b = stops[i + 1], m = modes[i];
      if (m === 'tube') {
        const t = tubeLegs(net, a, b, { blocked: [...(blocked || []), ...prefs.avoid], maxWalk: 5 });
        if (!t) return { error: `No Tube route from ${a.name} to ${b.name}. Pick another way for that part.` };
        legs.push(...t);
      } else if (m === 'train') legs.push(trainLeg(a, b));
      else if (m === 'bus') legs.push(Object.assign(directLeg('taxi', a, b), { mode: 'bus', wait: 6, estimate: true, mins: Math.max(3, Math.round(km(a, b) * 1.35 / 13 * 60)) }));
      else legs.push(directLeg(m, a, b));
    }
    return finish(legs, when, arriveBy);
  }

  // ---- Disruption and rating ----
  const STRIKE = /\bstrikes?\b|industrial action|walk-?out|trade union/i;
  function severity(code) {
    if ([10, 14, 18, 19].includes(code)) return 0;
    if ([1, 2, 4, 16, 20].includes(code)) return 3;
    if ([3, 5, 6, 8, 11, 12].includes(code)) return 2;
    return 1;
  }
  function disrupt(r, status, avoid) {
    r.level = 0; r.strike = false; r.why = [];
    r.legs.forEach(l => {
      l.level = l.cancelled ? 3 : l.alertLevel || 0;
      const s = status && status[l.line || l.mode === 'bus' && l.route && 'bus-' + l.route];
      // TfL's own planner already routes around planned part closures, so those are a caution, not a block.
      const lv = s && (r.source === 'TfL' && !s.strike && /part closure|planned closure/i.test(s.text) ? 1 : s.level);
      if (lv && s.bus && l.halts && /not serv|miss|not stop|closed stop/i.test(s.reason)) { // your own stop is on the list of stops being missed
        const n = x => ' ' + (String(x).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ') + ' ').replace(/ station /g, ' ').trim() + ' ', list = n(s.reason), h = [l.halts[0], l.halts[l.halts.length - 1]].find(h => n(h.name).length > 7 && list.includes(n(h.name)));
        l.missed = h ? h.name : ''; if (h) l.level = 2;
      }
      if (lv) { l.level = Math.max(l.level, lv); l.lineStatus = s; r.why.push(`${s.name}: ${s.text}`); if (s.strike) r.strike = true; } else l.lineStatus = null;
      if (l.line && avoid && avoid.includes(l.line)) { l.level = 3; r.why.push(`${l.lineName}: you chose to avoid it`); }
      if (l.cancelled) r.why.push(`${l.lineName || 'Service'} cancelled`);
      if ((l.alerts || []).some(a => STRIKE.test(a))) { r.strike = true; l.level = Math.max(l.level, 2); }
      if (l.alerts && l.alerts.length && l.level && !l.lineStatus) r.why.push(l.alerts[0].slice(0, 140));
      r.level = Math.max(r.level, l.level);
    });
    return r;
  }
  const W = { fastest: [.68, .08, .08, .16], cheapest: [.2, .56, .08, .16], balanced: [.42, .24, .16, .18], easiest: [.26, .08, .48, .18] };
  function rate(routes, prefs, arriveBy, when) {
    if (!routes.length) return routes;
    // Judge speed door to door from the time asked for, so waiting an hour for a quick train is not "fastest".
    routes.forEach(r => { r.total = Math.max(r.mins, Math.round((arriveBy ? arriveBy - r.dep : when ? r.arr - when : 0) / 6e4)); });
    const good = routes.filter(r => r.level < 3), pool = good.length ? good : routes;
    const t0 = Math.min(...pool.map(r => r.total)), c0 = Math.min(...pool.map(r => r.cost)), w = W[prefs.priority] || W.balanced;
    routes.forEach(r => {
      const parts = {
        time: Math.min(1, t0 / r.total), price: Math.min(1, (c0 + 4) / (r.cost + 4)),
        ease: Math.max(0, 1 - r.changes * .22 - Math.max(0, r.walkKm - .4) * .22), reliable: [1, .65, .25, 0][r.level]
      };
      let s = w[0] * parts.time + w[1] * parts.price + w[2] * parts.ease + w[3] * parts.reliable;
      if (r.level === 3) s *= .4; else if (r.strike) s *= .7;
      if (arriveBy && r.arr > +arriveBy + 6e4) s *= .6;
      if (r.dep < Date.now() - 3e5 && arriveBy) { s *= .6; r.tooLate = true; } else r.tooLate = false;
      r.parts = parts; r.rating = Math.round(s * 100) / 10; r.tags = [];
    });
    routes.sort((a, b) => b.rating - a.rating);
    if (pool.length) {
      const by = f => pool.reduce((a, b) => f(b) < f(a) ? b : a);
      routes[0].tags.push('Best match'); by(r => r.total).tags.push('Fastest');
      const c = by(r => r.cost + r.total / 1e4); c.tags.push('Cheapest');
    }
    return routes;
  }
  function filter(routes, p) {
    const why = r => p.maxMins && (r.total || r.mins) > p.maxMins || p.maxCost && r.cost > p.maxCost || p.maxKm && r.km > p.maxKm || r.walkKm > p.maxWalk + .05 && r.sig !== 'walk' || r.changes > p.maxChanges;
    // Drives that still cut through the charge zone, though neither end is in it.
    const zoned = r => p.noZone && r.legs.some(l => l.mode === 'drive' && !inZone(l.from) && !inZone(l.to) && (l.path || []).length > 2 && zoneKm(l.path) > .15);
    return routes.filter(r => !why(r) && !zoned(r));
  }
  const GROUP = { dlr: 'tube', overground: 'tube', elizabeth: 'tube', tram: 'tube', ferry: 'bus', coach: 'bus' };
  function allowed(r, p) { return r.legs.every(l => l.mode === 'walk' && (r.sig !== 'walk' || p.modes.walk) || p.modes[GROUP[l.mode] || l.mode] !== false); }
  function zones(r, net) { // live legs come without fare zones
    r.legs.forEach(l => { if (TFL.includes(l.mode)) [l.from, l.to].forEach(p => { if (!p.zone) { const s = near(net, p, .5, 1)[0]; if (s) p.zone = s[0].zone; } }); });
  }
  function rank(routes, o) { // routes -> { list, hidden }
    const seen = {}, kept = [];
    routes.forEach(r => { summarise(r); r.total = 0; if (o.when && !o.arriveBy) r.total = Math.max(r.mins, Math.round((r.arr - o.when) / 6e4)); if (o.net) zones(r, o.net); disrupt(r, o.status, o.prefs.avoid); price(r, o.prefs); });
    routes.filter(r => allowed(r, o.prefs)).sort((a, b) => (a.src === 'offline') - (b.src === 'offline') || (a.total || a.mins) - (b.total || b.mins) || a.mins - b.mins).forEach(r => {
      const bike = r.legs.find(l => l.mode === 'cycle');
      if (bike && r.legs.length > 1 && bike.mins < 4) return; // not worth unlocking a bike for
      // Offline, two lines sharing the same track and stops are one choice.
      const key = r.src === 'offline' ? r.legs.filter(RIDE).map(l => l.mode + l.from.name + l.to.name).join() : r.sig;
      if (!seen[key]) { seen[key] = r; r.also = []; kept.push(r); }
      else if (r.src === seen[key].src) { const l = r.legs.find(x => x.line || x.halts); if (l) seen[key].also.push(+l.dep); } // same route, another departure
    });
    const list = filter(kept, o.prefs);
    return { list: rate(list, o.prefs, o.arriveBy, o.when), hidden: kept.length - list.length };
  }

  root.Engine = { pace, setPace, CCZ, inZone, zoneKm, PRICES, DEFAULTS, TFL, km, inLondon, inHireArea, toPath, uk, fromUk, isPeak, congestionOn, makeNet, tubeLegs, directLeg, trainLeg, offline, custom, finish, summarise, price, severity, STRIKE, disrupt, rate, rank };
})(typeof window === 'undefined' ? globalThis : window);
