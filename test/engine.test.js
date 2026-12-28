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
