// node test/engine.test.js
const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
require('../js/engine.js');
const E = Engine, rail = JSON.parse(fs.readFileSync(root + '/data/rail.json')).map(s => ({ name: s[0], crs: s[1], lat: s[2], lon: s[3] })), net = E.makeNet(JSON.parse(fs.readFileSync(root + '/data/tube.json')));
const KX = { name: 'Kings Cross', lat: 51.5308, lon: -.1238 }, CS = { name: 'Cutty Sark', lat: 51.4828, lon: -.0096 }, MAN = { name: 'Manchester', lat: 53.4794, lon: -2.2453 };
const at = E.fromUk('2027-01-12T10:00'), P = E.DEFAULTS, go = (a, b, st, p) => E.rank(E.offline(net, rail, a, b, p || P, at, false, []), { prefs: p || P, status: st || null, when: at, net }).list;
assert.equal(E.fromUk('2026-07-01T09:00').toISOString(), '2026-07-01T08:00:00.000Z', 'summer time');
assert(E.isPeak(E.fromUk('2027-01-12T08:00'), 2, 1)); assert(!E.isPeak(E.fromUk('2027-01-12T17:00'), 3, 1)); assert(!E.isPeak(E.fromUk('2026-12-28T08:00'), 2, 1), 'bank holiday');
const r = go(KX, CS), tube = r.find(x => x.sig.includes('dlr')); assert(tube && tube.cost === 3.1, 'zones 1-2 off-peak fare');
const line = tube.legs.find(l => l.line).line, strike = go(KX, CS, { [line]: { level: 2, strike: true, name: line, text: 'Strike', reason: 'strike action' } });
assert(strike.find(x => x.sig === tube.sig).rating < tube.rating - 1, 'strike pushes a route down');
const shut = E.tubeLegs(net, KX, CS, { blocked: [line], maxWalk: 2 }); assert(shut && !shut.some(l => l.line === line), 'closed line avoided');
const m = go(KX, MAN).find(x => x.modes.includes('train')).legs.find(l => l.mode === 'train'); assert.equal(m.from.crs + m.to.crs, 'EUSMAN');
assert(go(KX, CS, null, Object.assign({}, P, { maxCost: 5 })).every(x => x.cost <= 5), 'budget filter');
const CG = { name: 'Covent Garden', lat: 51.5129, lon: -.1243 }, charged = (a, b, t) => E.price(E.summarise(E.finish([E.directLeg('drive', a, b)], E.fromUk(t))), P).legs[0].cost.parts.some(p => /Congestion/.test(p[0]));
assert(charged(CS, CG, '2027-01-12T10:00'), 'charged in the zone'); assert(!charged(CS, CG, '2027-01-12T20:00'), 'not in the evening'); assert(!charged(KX, CS, '2027-01-12T10:00'), 'not outside the zone');
assert(E.STRIKE.test('due to strike action') && !E.STRIKE.test('signal failure'));
console.log('all engine tests pass');
// Stop tracking
require('../js/track.js');
{
  const T0 = Date.now(), l = E.tubeLegs(net, KX, { name: 'Stockwell', lat: 51.4723, lon: -.1230 }, { maxWalk: 1 }).find(x => x.line); l.dep = new Date(T0); l.arr = new Date(T0 + l.mins * 6e4);
  Track.prepare(l); const H = l.halts, n = H.length - 1; assert(n > 3 && H.every((h, i) => !i || h.s > H[i - 1].s && h.at > H[i - 1].at), 'stops in order');
  const base = { now: T0, on: T0 };
  let x = Track.locate(l, Object.assign({}, base, { pos: { lat: H[2].lat, lon: H[2].lon, acc: 20, at: T0 } })); assert(x.src === 'gps' && x.i === 2 && x.here && x.left === n - 2, 'GPS at a stop');
  const preds = H.map((h, i) => ({ vehicleId: '7', naptanId: h.ids[0], stationName: h.name, expectedArrival: new Date(T0 + (i - 1.5) * 12e4).toISOString() })).slice(2);
  x = Track.locate(l, Object.assign({}, base, { veh: Track.follow(l, preds, '7') })); assert(x.src === 'vehicle' && x.i === 1 && x.eta === T0 + (n - 1.5) * 12e4, 'live vehicle between stops 1 and 2');
  x = Track.locate(l, { now: H[3].at + 1000, on: T0 }); assert(x.src === 'time' && x.i === 3, 'timetable');
  x = Track.locate(l, Object.assign({}, base, { last: 2 })); assert(x.i === 2, 'never goes backwards');
  const wrong = H.map((h, i) => ({ vehicleId: '9', naptanId: h.ids[0], stationName: h.name, expectedArrival: new Date(T0 + (n - i + 1) * 6e4).toISOString() })); assert.equal(Track.departures(l, wrong).length, 0, 'opposite direction ignored');
  const branch = [0, 1].map(i => ({ vehicleId: '5', naptanId: H[i].ids[0], stationName: H[i].name, expectedArrival: new Date(T0 + (i + 1) * 6e4).toISOString() })); assert.equal(Track.departures(l, branch).length, 1);
  assert.equal(Track.departures(l, branch.concat({ vehicleId: '5', naptanId: 'x', stationName: 'Elsewhere', expectedArrival: new Date(T0 + 3e5).toISOString() })).length, 0, 'other branch ignored');
  console.log('stop tracking tests pass');
}

// Directions and crowds
require('../js/nav.js');
{
  const N = Nav, st = (type, modifier, name, distance, x) => ({ name, distance, maneuver: Object.assign({ type, modifier, bearing_after: 90 }, x) }), k = 1 / 69.2; // about 1 km east-west per k degrees here
  const n = N.parse({ distance: 1100, duration: 800, geometry: { coordinates: [[0, 51.5], [.00720, 51.5], [.00720, 51.5054]] }, legs: [{ steps: [st('depart', '', 'High Street', 300), st('new name', 'straight', 'Low Street', 200), st('turn', 'left', 'Mill Lane', 600), st('arrive', '', '', 0)] }] });
  assert.deepEqual(n.steps.map(s => s.text), ['Head east on High Street', 'Turn left onto Mill Lane', 'You have arrived']);
  let a = N.at(n, { lat: 51.5, lon: .0066 }, 0); assert(a.i === 1 && a.to > 30 && a.to < 60 && a.d < 5 && Math.abs(a.dir - 90) < 1, 'before the turn');
  let c = N.cue(n, a, 'walk', 1, null); assert(/^In \d+ metres, turn left onto Mill Lane$/.test(c.text)); assert.equal(N.cue(n, a, 'walk', 1, c), null, 'said once');
  a = N.at(n, { lat: 51.502, lon: .0072 }, a.s); assert(a.i === 2 && a.left < 450, 'after the turn'); assert(N.at(n, { lat: 51.51, lon: 0 }, 0).d > 500, 'off the path');
  assert.equal(N.far(1609, 'drive', true), '1 mile'); assert.equal(N.far(120, 'walk'), '120 m');
  const T0 = +at, A = { name: 'A', lat: 51.5, lon: 0 }, B = { name: 'B', lat: 51.5, lon: .0144 }, walk = () => Object.assign(E.directLeg('walk', A, B), { path: [[51.5, 0], [51.5, .0144]], km: 1 }), spot = b => [{ name: 'Mid', lat: 51.5, lon: .0072, b }];
  const make = () => E.finish([walk()], new Date(T0), null, { src: 'live' }), r = make(), base = r.mins;
  N.apply(r, spot(.95), [], { when: T0 }); assert(r.mins > base && r.slow === r.mins - base && r.slowBy === 'Mid', 'crowd slows a walk');
  N.apply(r, spot(.2), [], { when: T0 }); assert(r.mins === base && r.slow === 0, 'and clears again');
  N.apply(r, spot(.95), [], { when: T0, arriveBy: new Date(T0) }); assert(+r.arr === r.plan.arr && +r.dep < r.plan.dep, 'arrive by: leave earlier');
  const d = E.finish([Object.assign(E.directLeg('drive', A, B), { path: [[51.5, 0], [51.5, .0144]] })], new Date(T0), null, { src: 'live' }), dm = d.mins;
  N.apply(d, [], [{ lat: 51.5, lon: .005, severity: 'Serious', text: 'A1', detail: '' }], { when: T0 }); assert.equal(d.mins, dm + 6, 'incident on a drive');
  console.log('directions and crowd tests pass');
}

// Closed roads, the charge zone and bus diversions
{
  const w = { path: [[51.5, 0], [51.5, .02]], roads: [{ s: 0, e: 1390, n: ['high street', 'a1'] }] }, d = (x, k) => Object.assign({ lat: 51.5, lon: .01, names: ['a1'], pts: [], dir: '', closed: true, severity: 'Minimal' }, x, k);
  assert(Nav.meets(d(), w) > 600, 'closure on the way'); assert.equal(Nav.meets(d({ dir: 'west' }), w), -1, 'other carriageway'); assert(Nav.meets(d({ dir: 'east' }), w) > 0);
  assert.equal(Nav.meets(d({ names: ['mill lane'] }), w), -1, 'only crossing it'); assert.equal(Nav.meets(d({ lat: 51.51 }), w), -1); assert.equal(Nav.meets(d(), w, 900) >= 900, false, 'already passed');
  assert(E.inZone({ lat: 51.511, lon: -.12 }) && !E.inZone({ lat: 51.5226, lon: -.1571 }) && !E.inZone({ lat: 51.5055, lon: -.0754 }), 'ring road is free');
  const drive = p => { const l = E.directLeg('drive', { name: 'N', lat: 51.545, lon: -.103 }, { name: 'S', lat: 51.478, lon: -.11 }); l.path = p; return E.finish([l], at, null, { src: 'live' }); }, thru = [[51.545, -.103], [51.525, -.105], [51.515, -.105], [51.505, -.105], [51.478, -.11]];
  const rk = z => E.rank([drive(thru)], { prefs: Object.assign({}, P, { noZone: z }), when: at, net }); assert.equal(rk(false).list.length, 1); assert(/Congestion/.test(rk(false).list[0].legs[0].cost.note)); assert.equal(rk(true).list.length, 0); assert.equal(rk(true).hidden, 1);
  const bus = { mode: 'bus', route: '22', from: { name: 'A' }, to: { name: 'B' }, km: 2, mins: 9, path: [], halts: [{ name: 'Sloane Square Station' }, { name: 'Putney Bridge' }] }, st = { 'bus-22': { bus: true, name: 'Bus 22', level: 1, text: 'on diversion', reason: 'Road closed. STOPS NOT SERVED from Hyde Park to Sloane Square Station.' } };
  let q = E.disrupt({ legs: [bus] }, st, []); assert(q.level === 2 && bus.missed === 'Sloane Square Station', 'your stop is missed'); bus.halts[0].name = 'Elsewhere Road'; q = E.disrupt({ legs: [bus] }, st, []); assert(q.level === 1 && !bus.missed);
  console.log('closure, zone and diversion tests pass');
}

// Walking pace
{
  const run = (v, n, o) => { let w = null, lat = 51.5, at = 0; for (let i = 0; i < n; i++) { w = Nav.stride(w, Object.assign({ lat, lon: 0, acc: 8, at }, o)); lat += v * 5 / 111195; at += 5000; } return w; };
  const w = run(1.4, 120); assert(Math.abs(w.m / w.s - 1.4) < .05 && Nav.counts(w), 'steady walk'); assert(!Nav.counts(run(8, 120)), 'a bus is not a walk'); assert(!Nav.counts(run(1.4, 120, { acc: 90 })), 'poor signal'); assert(!Nav.counts(run(0, 200)), 'standing still');
  assert.equal(Nav.paceOf([]), null); assert(!Nav.paceOf([{ m: 400, s: 300 }]).ready); const p = Nav.paceOf([{ m: 700, s: 500 }, { m: 500, s: 400 }]); assert(p.ready && Math.abs(p.kmh - 4.8) < .01);
  const A = { lat: 51.5, lon: 0 }, B = { lat: 51.52, lon: 0 }, was = E.directLeg('walk', A, B).mins; E.setPace(2.4); assert(Math.abs(E.directLeg('walk', A, B).mins - was * 2) <= 1);
  const mk = () => { const t = +at, L = (mode, a, m, x) => Object.assign({ mode, mins: m, km: 1, wait: 0, path: [], from: A, to: B, dep: new Date(t + a * 6e4), arr: new Date(t + (a + m) * 6e4) }, x); return { dep: new Date(t), arr: new Date(t + 40 * 6e4), legs: [L('walk', 0, 10, { nominal: 4.8 }), L('tube', 10, 20), L('walk', 30, 10, { nominal: 4.8 })] }; };
  let r = Nav.apply(mk(), [], [], { when: +at - 36e5 }); assert.equal((at - r.dep) / 6e4, 10, 'leave earlier'); assert.equal((r.arr - at) / 6e4, 50);
  E.setPace(6); r = Nav.apply(mk(), [], [], { when: +at }); assert.equal((r.dep - at) / 6e4, 2, 'leave later'); assert.equal((r.arr - at) / 6e4, 38); assert.equal(r.mins, 36);
  E.setPace(0); assert.equal(E.pace.kmh, 4.8); r = Nav.apply(mk(), [], [], { when: +at }); assert.equal(r.mins, 40);
  console.log('walking pace tests pass');
}
