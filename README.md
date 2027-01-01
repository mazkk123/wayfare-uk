# Wayfare UK
Installable journey planner. Plain HTML, CSS and JavaScript: no build step, no keys.

**Live app:** https://mazkk123.github.io/wayfare-uk/ (GitHub Pages, from `main`). On iPhone open it in Safari, tap Share, then Add to Home Screen.

**Run locally:** `npx serve .` **Test:** `node test/engine.test.js`

- `js/engine.js` offline planner, fares (`PRICES` at the top), ratings. `js/live.js` live services. `js/track.js` current stop: GPS, then TfL vehicle positions, then timetable. `js/nav.js` turn-by-turn guidance, your measured walking pace (`stride`, `paceOf`) and delay estimates: TfL live Tube station crowding stands in for crowds on nearby streets (`walkCrowd`), TfL road incidents add to drives (`roadDelay`), and closures (`meets`) or the Congestion Charge zone send them another way (`drive` in `js/live.js`, using Valhalla exclusions). `js/app.js` interface: full-screen map, draggable sheet, search, route list, follow mode.
- `tools/build-tube.sh` refreshes the saved Tube network. Bump `V` in `sw.js` after changing files.

Sources: TfL Open Data, postcodes.io, Transitous, routing.openstreetmap.de, valhalla1.openstreetmap.de, OpenStreetMap (ODbL), uk-railway-stations (ODbL). The timetable, routing and map tile servers are free community services for light, non-commercial use: move to paid equivalents before launching to the public.
