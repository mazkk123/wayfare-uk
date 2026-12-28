// Which stop are you at? Uses GPS first, then the live position of your bus or train (TfL), then the timetable.
(function (root) {
  const E = root.Engine, RIDE = ['tube', 'dlr', 'overground', 'elizabeth', 'tram', 'bus', 'train', 'coach', 'ferry'];
  const norm = s => String(s || '').toLowerCase().replace(/ (underground|dlr|rail|tram) (station|stop)\b| (station|stop)$|\(.*?\)|[^a-z0-9]/g, '');
  const same = (h, id, name) => (id && h.ids && h.ids.includes(id)) || norm(h.name) === norm(name);

  function measure(path) { const c = [0]; for (let i = 1; i < path.length; i++) c.push(c[i - 1] + E.km({ lat: path[i - 1][0], lon: path[i - 1][1] }, { lat: path[i][0], lon: path[i][1] }) * 1000); return c; }
  // Nearest point on the path at or beyond `min` metres along it: { s: metres along, d: metres away }
  function project(p, path, cum, min) {
    const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110540; let best = { s: 0, d: Infinity };
    for (let i = 0; i < path.length - 1; i++) {
      if (cum[i + 1] < (min || 0)) continue;
      const ax = (path[i][1] - p.lon) * kx, ay = (path[i][0] - p.lat) * ky, dx = (path[i + 1][1] - path[i][1]) * kx, dy = (path[i + 1][0] - path[i][0]) * ky, q = dx * dx + dy * dy;
      const t = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy), s = cum[i] + t * (cum[i + 1] - cum[i]);
      if (d < best.d - 1 && s >= (min || 0) - 1) best = { s, d };
    }
    return best;
  }
  function pointAt(path, cum, s) {
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const f = cum[i] > cum[i - 1] ? Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1]))) : 0;
    return { lat: path[i - 1][0] + f * (path[i][0] - path[i - 1][0]), lon: path[i - 1][1] + f * (path[i][1] - path[i - 1][1]) };
  }
  // Fills in where each stop is along the leg, and when it is due.
  function prepare(l, known) { // known: [{ ids, name, lat, lon }] for stops that came without positions
    const H = l.halts, cum = measure(l.path), end = cum[cum.length - 1] || 1; let s = 0;
    H.forEach((h, i) => {
      if (h.lat == null && known) {
        const c = known.filter(k => same(h, k.ids[0], k.name) || k.ids.some(x => (h.ids || []).includes(x))).map(k => [E.toPath(k, l.path), k]).sort((a, b) => a[0] - b[0])[0];
        if (c && c[0] < 300) { h.lat = c[1].lat; h.lon = c[1].lon; }
      }
      if (!i) h.s = 0; else if (i === H.length - 1) h.s = end;
      else if (h.lat != null) { const p = project(h, l.path, cum, s); if (p.d < 1200) { h.s = p.s; s = p.s; } else h.s = null; } else h.s = null;
    });
    for (let i = 1; i < H.length - 1; i++) if (H[i].s == null) { let j = i; while (H[j].s == null) j++; H[i].s = H[i - 1].s + (H[j].s - H[i - 1].s) / (j - i + 1); }
    H.forEach(h => { if (h.at == null) h.at = +l.dep + (+l.arr - l.dep) * h.s / end; h.at = +new Date(h.at); if (h.lat == null) Object.assign(h, pointAt(l.path, cum, h.s)); });
    l.ready = true; return l;
  }
  // Vehicles that will call at the boarding stop and then at a later stop on this leg, soonest first.
  function departures(l, preds) {
    const by = {}, off = {}, n = l.halts.length - 1;
    preds.forEach(p => { const i = l.halts.findIndex(h => same(h, p.naptanId, p.stationName)); if (i < 0) off[p.vehicleId] = Math.max(off[p.vehicleId] || 0, +new Date(p.expectedArrival)); else { const v = by[p.vehicleId] = by[p.vehicleId] || { id: p.vehicleId, to: p.towards || p.destinationName || '', at: {}, where: p.currentLocation || '' }; const t = +new Date(p.expectedArrival); if (!v.at[i] || t < v.at[i]) v.at[i] = t; } });
    return Object.values(by).filter(v => v.at[0] && Object.keys(v.at).some(i => +i && v.at[i] > v.at[0]))
      // Another branch: it calls somewhere else after leaving our stops, without reaching where we get off.
      .filter(v => v.at[n] || !(off[v.id] > Math.max(...Object.values(v.at)))).sort((a, b) => a.at[0] - b.at[0]);
  }
  function follow(l, preds, id) { // predictions for one vehicle -> { stop index: time }
    const at = {}; let where = '';
    preds.filter(p => p.vehicleId === id).forEach(p => { const i = l.halts.findIndex(h => same(h, p.naptanId, p.stationName)), t = +new Date(p.expectedArrival); if (i >= 0 && (!at[i] || t < at[i])) at[i] = t; where = p.currentLocation || where; });
    return Object.keys(at).length ? { at, where, seen: Date.now() } : null;
  }
  // -> { i: last stop reached, here: standing at it, left: stops to go, eta, src }
  function locate(l, o) {
    const H = l.halts, cum = l.cum || measure(l.path), n = H.length - 1, now = o.now, from = o.last || 0, tol = l.mode === 'bus' ? 200 : 700;
    let s = null, src = 'time', eta = null;
    if (o.pos && now - o.pos.at < 45e3 && o.pos.acc < 300) { const p = project(o.pos, l.path, cum, Math.max(0, H[from].s - 150)); if (p.d < tol + o.pos.acc) { s = p.s; src = 'gps'; } }
    const veh = o.veh && now - o.veh.seen < 150e3 ? o.veh : null;
    if (veh && veh.at[n]) eta = veh.at[n];
    if (s == null && veh) {
      const next = Object.keys(veh.at).map(Number).filter(i => i > from - 1 && veh.at[i] > now - 15e3).sort((a, b) => a - b)[0];
      if (next != null) { src = 'vehicle'; const a = H[Math.max(0, next - 1)], b = H[next], seg = Math.max(3e4, b.at - a.at); s = b.s - (b.s - a.s) * Math.max(0, Math.min(1, (veh.at[next] - now) / seg)); }
    }
    const shift = o.on ? o.on - H[0].at : 0, t = now - (o.timed ? 0 : shift);
    if (s == null) { let i = 0; while (i < n && H[i + 1].at <= t) i++; s = i === n ? H[n].s : H[i].s + (H[i + 1].s - H[i].s) * Math.max(0, Math.min(1, (t - H[i].at) / Math.max(1, H[i + 1].at - H[i].at))); }
    let i = from; while (i < n && H[i + 1].s <= s + 80) i++;
    const here = Math.abs(H[i].s - s) < (l.mode === 'bus' ? 70 : 180);
    if (eta == null) { const a = H[Math.min(i, n - 1)], b = H[Math.min(i + 1, n)], f = b.s > a.s ? Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))) : 1; eta = i >= n ? now : now + (H[n].at - (a.at + f * (b.at - a.at))); }
    return { i, here, left: n - i, eta, src, s, point: pointAt(l.path, cum, s) };
  }
  root.Track = { RIDE, rides: l => RIDE.includes(l.mode) && l.halts && l.halts.length > 1, prepare, departures, follow, locate, measure, project, norm };
})(typeof window === 'undefined' ? globalThis : window);
