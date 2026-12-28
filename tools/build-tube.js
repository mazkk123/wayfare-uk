const fs = require('fs'), [, , dir, out] = process.argv;
const L = { bakerloo: ['Bakerloo line', '#a45a2a'], central: ['Central line', '#da291c'], circle: ['Circle line', '#ffcd00'], district: ['District line', '#007a33'], 'hammersmith-city': ['Hammersmith & City line', '#e89cae'], jubilee: ['Jubilee line', '#7c878e'], metropolitan: ['Metropolitan line', '#840b55'], northern: ['Northern line', '#17181a'], piccadilly: ['Piccadilly line', '#10069f'], victoria: ['Victoria line', '#00a3e0'], 'waterloo-city': ['Waterloo & City line', '#6eceb2'], dlr: ['DLR', '#00afaa'], elizabeth: ['Elizabeth line', '#773dbd'], lioness: ['Lioness line', '#f1b41c'], mildmay: ['Mildmay line', '#437ec1'], windrush: ['Windrush line', '#ef4d5e'], weaver: ['Weaver line', '#972861'], suffragette: ['Suffragette line', '#39b97a'], liberty: ['Liberty line', '#676767'], tram: ['London Tram', '#5fb526'] };
const mode = id => ({ dlr: 'dlr', elizabeth: 'elizabeth', tram: 'tram' })[id] || (/lioness|mildmay|windrush|weaver|suffragette|liberty/.test(id) ? 'overground' : 'tube');
const stations = {}, lines = {};
const clean = s => s.replace(/ (Underground|DLR|Rail|Tram) (Station|Stop)$| Tram Stop$|-Underground$/i, '').replace(/ \((London|for Maritime Greenwich|Berks|Dist&Picc Line|H&C Line)\)/g, '').trim();
for (const id in L) {
  const f = `${dir}/${id}.json`; if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f)), routes = [], seen = new Set();
  j.stopPointSequences.forEach(s => {
    const r = s.stopPoint.map(p => { const k = p.stationId || p.id; stations[k] = stations[k] || [clean(p.name), +p.lat.toFixed(5), +p.lon.toFixed(5), p.zone || '']; return k; }).filter((x, i, a) => x !== a[i - 1]);
    const key = r.join(), rev = [...r].reverse().join();
    if (r.length > 1 && !seen.has(key) && !seen.has(rev)) { seen.add(key); routes.push(r); }
  });
  lines[id] = { name: L[id][0], color: L[id][1], mode: mode(id), routes };
}
fs.writeFileSync(out, JSON.stringify({ lines, stations }));
console.log(Object.keys(stations).length, 'stations', Object.entries(lines).map(x => x[0] + ':' + x[1].routes.length + '/' + new Set(x[1].routes.flat()).size).join(' '));
