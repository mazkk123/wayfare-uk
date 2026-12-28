#!/bin/sh
# Rebuilds data/tube.json from TfL's open data. Run from the project folder: sh tools/build-tube.sh
set -e
T=$(mktemp -d)
for l in bakerloo central circle district hammersmith-city jubilee metropolitan northern piccadilly victoria waterloo-city dlr elizabeth lioness mildmay windrush weaver suffragette liberty tram; do
  curl -sf "https://api.tfl.gov.uk/Line/$l/Route/Sequence/all?serviceTypes=Regular" -o "$T/$l.json" || echo "missed $l"; sleep 1
done
node tools/build-tube.js "$T" data/tube.json
