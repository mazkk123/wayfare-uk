// Turn-by-turn guidance, and how much crowds and road trouble slow a route. No network calls here.
(function (root) {
  const E = root.Engine, T = root.Track;

  // ---- Turn by turn ----
  const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], FACE = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  // One OSRM route -> { path, km, secs, steps: [{ s: metres along, text, turn, name }] }. Steps that need no action are left out.
  function parse(x, light) {
    const path = x.geometry.coordinates.map(p => [p[1], p[0]]), len = T.measure(path).pop() || 1, all = x.legs[0].steps, sum = all.reduce((t, s) => t + s.distance, 0) || 1, steps = [], roads = [];
    let d = 0;
    all.forEach(s => {
      const m = s.maneuver, t = m.type, mod = m.modifier || 'straight', name = s.name || s.ref || '', on = name ? ' onto ' + name : '', side = /left/.test(mod) ? 'left' : 'right', at = d / sum * len; d += s.distance; roads.push({ s: at, e: d / sum * len, n: names(s.name, s.ref) });
      let text = '', turn = mod;
      if (t === 'depart') { text = 'Head ' + FACE[Math.round((m.bearing_after || 0) / 45) % 8] + (name ? ' on ' + name : ''); turn = 'straight'; }
      else if (t === 'arrive') { text = 'You have arrived'; turn = 'arrive'; }
      else if (t === 'roundabout' || t === 'rotary') { text = m.exit ? `At the roundabout, take the ${ORD[m.exit] || m.exit + 'th'} exit${on}` : 'Enter the roundabout'; turn = 'roundabout'; }
      else if (/^exit /.test(t)) return;
      else if (mod === 'uturn') text = 'Make a U-turn' + on;
      else if (t === 'on ramp') text = 'Take the slip road' + on;
      else if (t === 'off ramp') text = `Take the exit on the ${side}${on}`;
      else if (t === 'merge') text = 'Merge' + on;
      else if (mod === 'straight') return;
      else if (t === 'fork') text = `Keep ${side}${on}`;
      else text = /slight/.test(mod) ? `Bear ${side}${on}` : /sharp/.test(mod) ? `Turn sharp ${side}${on}` : `Turn ${side}${on}`;
      steps.push({ s: Math.round(t === 'arrive' ? len : at), text, turn, name });
    });
    // On foot or by bike, skip the wobbles where a mapped pavement crosses a side road.
    if (light) for (let i = steps.length - 2; i > 0; i--) {
      const a = steps[i], b = steps[i + 1], op = (/left/.test(a.turn) && /right/.test(b.turn)) || (/right/.test(a.turn) && /left/.test(b.turn));
      if (!a.name && (/slight/.test(a.turn) || /^Keep/.test(a.text))) steps.splice(i, 1);
      else if (op && !a.name && !b.name && b.s - a.s < 15) steps.splice(i, 2);
    }
    return { path, km: x.distance / 1000, secs: x.duration, len: Math.round(len), steps, roads };
  }
  const names = (...x) => x.join(';').toLowerCase().split(/[;/]/).map(n => n.replace(/[^a-z0-9 ]/g, '').trim()).filter(Boolean);
  // The same shape from a Valhalla route, which can plan around closed roads.
  const VT = { 9: 'slight right', 10: 'right', 11: 'sharp right', 12: 'uturn', 13: 'uturn', 14: 'sharp left', 15: 'left', 16: 'slight left', 18: 'slight right', 19: 'slight left', 20: 'slight right', 21: 'slight left', 23: 'slight right', 24: 'slight left', 25: 'slight right', 37: 'slight right', 38: 'slight left' };
  function parseV(trip, decode) {
    const path = [], steps = [], roads = []; let km = 0;
    trip.legs.forEach((g, gi) => {
      const p = decode(g.shape, 6), off = path.length; path.push(...p); const c = T.measure(path);
      g.maneuvers.forEach(m => {
        const at = c[off + m.begin_shape_index], n = names(...(m.street_names || [])), name = (m.street_names || []).find(x => !/^[ABM]\d/.test(x)) || (m.street_names || [])[0] || '', on = name ? ' onto ' + name : '', turn = VT[m.type], side = /left/.test(turn) ? 'left' : 'right';
        roads.push({ s: at, e: c[Math.min(c.length - 1, off + m.end_shape_index)], n });
        let text = '';
        if (m.type <= 3) { if (gi) return; text = 'Head ' + FACE[Math.round((m.bearing_after || 0) / 45) % 8] + (name ? ' on ' + name : ''); }
        else if (m.type <= 6) { if (gi < trip.legs.length - 1) return; text = 'You have arrived'; }
        else if (m.type === 26) text = m.roundabout_exit_count ? `At the roundabout, take the ${ORD[m.roundabout_exit_count] || m.roundabout_exit_count + 'th'} exit${on}` : 'Enter the roundabout';
        else if (!turn) return;
        else text = turn === 'uturn' ? 'Make a U-turn' + on : m.type === 18 || m.type === 19 ? 'Take the slip road' + on : m.type === 20 || m.type === 21 ? `Take the exit on the ${side}${on}` : m.type === 25 || m.type > 36 ? 'Merge' + on : m.type === 23 || m.type === 24 ? `Keep ${side}${on}` : /slight/.test(turn) ? `Bear ${side}${on}` : /sharp/.test(turn) ? `Turn sharp ${side}${on}` : `Turn ${side}${on}`;
        steps.push({ s: Math.round(at), text, turn: m.type <= 3 ? 'straight' : m.type <= 6 ? 'arrive' : m.type === 26 ? 'roundabout' : turn, name });
      });
      km += g.summary.length;
    });
    const len = T.measure(path).pop(); return { path, km, secs: trip.summary.time, len: Math.round(len), steps, roads };
  }
  // ---- Closures and incidents ----
  const HEADING = { north: 0, east: 90, south: 180, west: 270 };
  // Where a guided way runs along a road with trouble on it: metres along, or -1. Crossing that road, or driving it the other way, does not count.
  function meets(d, w, from) {
    const c = cum(w), pts = d.pts && d.pts.length ? d.pts : [d];
    for (const q of pts) {
      const p = T.project(q, w.path, c, from || 0); if (p.d > (d.pts && d.pts.length ? 18 : 40)) continue;
      const near = (w.roads || []).filter(r => r.e > p.s - 45 && r.s < p.s + 45 && r.e - r.s > 12), named = near.filter(r => r.n.length);
      if (d.names && d.names.length && named.length && !named.some(r => r.n.some(n => d.names.includes(n)))) continue;
      if (d.dir) { let k = c.findIndex(x => x > p.s + 1); if (k < 1) k = w.path.length - 1; const a = w.path[k - 1], b = w.path[k], go = Math.atan2((b[1] - a[1]) * .62, b[0] - a[0]) * 180 / Math.PI, off = Math.abs(((go - HEADING[d.dir]) % 360 + 540) % 360 - 180); if (off > 100) continue; }
      return p.s;
    }
    return -1;
  }
  const live = (d, when) => (!d.start || d.start <= +when) && (!d.end || d.end >= +when);
  const cums = new WeakMap(), cum = n => { if (!cums.has(n)) cums.set(n, T.measure(n.path)); return cums.get(n); };
  // Where you are on the guided path: next step i, metres to it, metres left, metres off the path, direction of travel.
  function at(n, pos, last) {
    let p = pos ? T.project(pos, n.path, cum(n), Math.max(0, (last || 0) - 40)) : { s: last || 0, d: 0 };
    if (pos && p.d > 60) { const any = T.project(pos, n.path, cum(n), 0); if (any.d < p.d - 20) p = any; }
    let i = n.steps.findIndex((x, k) => k && x.s > p.s + 4); if (i < 0) i = n.steps.length - 1;
    const c = cum(n); let k = c.findIndex(x => x > p.s + 2); if (k < 1) k = n.path.length - 1;
    const a = n.path[k - 1], b = n.path[k], dir = Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI;
    return { s: p.s, d: p.d, i, to: Math.max(0, n.steps[i].s - p.s), left: Math.max(0, n.len - p.s), dir: (dir + 360) % 360 };
  }
  // Miles and yards on the road, as UK signs show; metres on foot or by bike.
  function far(m, mode, spoken) {
    if (mode === 'drive') { const y = m * 1.0936; if (y < 700) { const v = Math.max(10, y < 100 ? Math.round(y / 10) * 10 : Math.round(y / 50) * 50); return v + (spoken ? ' yards' : ' yd'); } const v = m / 1609; return (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)) + (spoken ? v.toFixed(1) === '1.0' ? ' mile' : ' miles' : ' mi'); }
    if (m < 950) return Math.max(5, m < 50 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10) + (spoken ? ' metres' : ' m');
    return (m / 1000).toFixed(1).replace(/\.0$/, '') + (spoken ? ' kilometres' : ' km');
  }
  // What to say now, once for the warning and once at the turn. said: { i, n } from the last call.
  function cue(n, a, mode, speed, said) {
    const st = n.steps[a.i], v = speed || 0, now = mode === 'drive' ? Math.max(35, v * 4) : mode === 'walk' ? 14 : 28, soon = mode === 'drive' ? Math.max(200, v * 18) : mode === 'walk' ? 50 : 110, was = said && said.i === a.i ? said.n : 0;
    if (a.to <= now) return was < 2 ? { i: a.i, n: 2, text: st.text } : null;
    if (a.to <= soon) return was < 1 ? { i: a.i, n: 1, text: `In ${far(a.to, mode, true)}, ${st.text[0].toLowerCase() + st.text.slice(1)}` } : null;
    return null;
  }

  // ---- Crowds: TfL counts how full each Tube station is against its own busiest time (1 = busiest) ----
  const LABEL = b => b < .3 ? 'quiet' : b < .55 ? 'moderate' : b < .8 ? 'busy' : 'very busy';
  // Extra minutes on foot past busy stations. Pavements are not measured, so station crowding stands in for the streets around it.
  function walkCrowd(path, km, spots) {
    let extra = 0, top = null;
    const near = spots.filter(s => E.toPath(s, path) < 320); if (!near.length) return { mins: 0, top: null, near };
    const c = T.measure(path), scale = km * 1000 / (c[c.length - 1] || 1);
    for (let i = 1; i < path.length; i++) {
      const n = Math.max(1, Math.ceil((c[i] - c[i - 1]) / 40)), len = (c[i] - c[i - 1]) / n * scale;
      for (let k = 0; k < n; k++) {
        const f = (k + .5) / n, p = { lat: path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, lon: path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f }; let b = 0, w = null;
        near.forEach(s => { const m = E.km(p, s) * 1000, v = s.b * Math.max(0, Math.min(1, 1 - (m - 120) / 200)); if (v > b) { b = v; w = s; } });
        if (b > .45) { const loss = Math.min(.4, (b - .45) * .75), t = len / (E.pace.kmh * 1000 / 60) * (1 / (1 - loss) - 1); extra += t; if (!top || w.b > top.b) top = w; }
      }
    }
    return { mins: extra, top, near };
  }
  const queue = b => b >= .85 ? 3 : b >= .65 ? 1 : 0;
  const JAM = { Moderate: 2, Serious: 6, Severe: 12 };
  // Roadworks and incidents lying on a drive, in minutes.
  function roadDelay(w, roads, from) {
    const on = (roads || []).filter(d => JAM[d.severity] && !d.closed && !/no reported delays|flowing well/i.test(d.detail) && (w.roads ? meets(d, w, from) >= 0 : E.toPath(d, w.path) < 35));
    return { mins: Math.min(25, on.reduce((t, d) => t + JAM[d.severity], 0)), what: on.sort((a, b) => JAM[b.severity] - JAM[a.severity])[0], all: on };
  }
  const STREET = ['walk', 'cycle', 'hire', 'drive', 'taxi'], TRAINS = ['tube', 'dlr', 'overground', 'elizabeth'];
  // Adds crowd and road delays to a route's times. Safe to run again with newer readings: it starts from the planned times.
  function apply(r, spots, roads, o) {
    const first = !r.plan; if (first) { r.plan = { dep: +r.dep, arr: +r.arr }; r.legs.forEach(l => { l.plan = { dep: +l.dep, arr: +l.arr, mins: l.mins, wait: l.wait || 0 }; }); }
    const seen = []; let ride = r.legs.findIndex(l => !STREET.includes(l.mode)), pre = 0, total = 0, fix = 0, tail = 0;
    r.legs.forEach((l, i) => {
      l.crowd = null; l.extra = 0; l.tight = false; l.queue = 0;
      l.fix = l.mode === 'walk' && l.nominal ? Math.max(1 - l.plan.mins, Math.round(l.plan.mins * (l.nominal / E.pace.kmh - 1))) : 0; // your pace, not the planner's
      if (l.fix) { fix++; if (ride < 0 || i < ride) pre += l.fix; if (l.fix < 0 && i > 0 && i === r.legs.length - 1) tail = l.fix; }
      if (l.mode === 'walk') {
        // Between two like-for-like streets, take the quieter one.
        if (l.alts) { const best = l.alts.map(a => [a.km / E.pace.kmh * 60 + walkCrowd(a.path, a.km, spots).mins, a]).sort((a, b) => a[0] - b[0])[0][1]; l.quieter = best !== l.alts[0]; l.nav = best; l.path = best.path; l.km = best.km; l.plan.mins = Math.max(1, Math.round(best.km / E.pace.kmh * 60)); }
        const c = walkCrowd(l.path, l.km, spots); l.extra = Math.round(c.mins); if (c.top) l.crowd = c.top; seen.push(...c.near.filter(s => E.km(s, l.from) < .25 || E.km(s, l.to) < .25 || s === c.top));
      } else if (TRAINS.includes(l.mode)) {
        const s = spots.filter(x => E.km(x, l.from) < .2).sort((a, b) => E.km(a, l.from) - E.km(b, l.from))[0];
        if (s) { l.queue = queue(s.b); seen.push(s); if (l.queue) l.crowd = s; }
      } else if (l.mode === 'drive' || l.mode === 'taxi') { const j = roadDelay(l.nav || l, roads); l.extra = j.mins; l.jam = j.what ? { text: j.what.text, mins: j.mins } : null; }
      total += l.extra + l.queue; if (ride < 0 || i < ride) pre += l.extra; else if (i === ride) pre += l.queue;
    });
    r.crowds = [...new Set(seen)].sort((a, b) => b.b - a.b).slice(0, 4).map(s => ({ name: s.name, b: s.b }));
    r.slow = total; r.slowBy = r.legs.map(l => l.jam ? l.jam.text : l.crowd && l.crowd.name).filter(Boolean)[0] || '';
    // Leave earlier for a slow walk to the station if there is time, otherwise it pushes everything back.
    const lead = pre < 0 ? (ride >= 0 ? pre * 6e4 : 0) : ride >= 0 || o.arriveBy ? Math.min(pre * 6e4, o.arriveBy ? Infinity : Math.max(0, r.plan.dep - o.when)) : 0;
    let t = r.plan.dep - lead;
    r.legs.forEach((l, i) => {
      const p = l.plan;
      if (STREET.includes(l.mode)) { l.wait = i ? p.wait : 0; l.mins = p.mins + l.extra + l.fix; t += l.wait * 6e4; l.dep = new Date(t); }
      else {
        const ready = t + l.queue * 6e4; let go = Math.max(ready, p.dep);
        if (ready > p.dep + 3e4 && l.mode === 'train') { l.tight = true; go = p.dep; } // a timetabled train will not wait
        l.wait = i ? Math.max(0, Math.round((go - t) / 6e4)) : 0; l.mins = p.mins; l.dep = new Date(go); t = go;
      }
      t += l.mins * 6e4; l.arr = new Date(t);
    });
    r.arr = total || fix ? new Date(Math.max(t, r.plan.arr + tail * 6e4)) : new Date(r.plan.arr); r.dep = new Date(r.plan.dep - lead);
    if (o.arriveBy && +r.arr > r.plan.arr && !r.legs.some(l => l.mode === 'train')) { const b = r.arr - r.plan.arr; r.arr = new Date(r.plan.arr); r.dep = new Date(r.dep - b); r.legs.forEach(l => { l.dep = new Date(l.dep - b); l.arr = new Date(l.arr - b); }); }
    r.mins = Math.round((r.arr - r.dep) / 6e4);
    return r;
  }
  // ---- Your walking pace, from your own walks ----
  // Adds one position to a walk. Short pauses such as crossings count, long stops and gaps in tracking do not.
  function stride(w, f) { // f: { lat, lon, acc, at } with at in milliseconds
    if (!w) w = { m: 0, s: 0, a: null, last: 0 };
    if (f.acc > 30) return w;
    const gap = (f.at - w.last) / 1000; w.last = f.at;
    if (!w.a || gap > 45) { w.a = f; return w; }
    const d = E.km(w.a, f) * 1000, t = (f.at - w.a.at) / 1000; if (t <= 0) return w;
    if (d < Math.max(15, f.acc)) { if (t > 90) w.a = f; return w; }
    if (d / t <= 2.7) { w.m += d; w.s += t; } // anything faster is a bus, a bike or a GPS jump
    w.a = f; return w;
  }
  const counts = w => !!w && w.m >= 250 && w.s >= 120 && w.m / w.s * 3.6 >= 1.5;
  function paceOf(walks) { // null until there is enough to go on
    const l = (walks || []).slice(0, 20), m = l.reduce((t, w) => t + w.m, 0), s = l.reduce((t, w) => t + w.s, 0);
    return !l.length ? null : { n: l.length, kmh: m / s * 3.6, km: m / l.length / 1000, mins: s / l.length / 60, ready: l.length >= 2 && m >= 1000 };
  }
  root.Nav = { stride, counts, paceOf, parse, parseV, meets, live, at, far, cue, apply, walkCrowd, roadDelay, label: LABEL, TRAINS, STREET };
})(typeof window === 'undefined' ? globalThis : window);
