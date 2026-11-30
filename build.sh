#!/bin/sh
set -eu
mkdir -p public
cp index.html pasajeros.html conductor.html *.webmanifest icon*.png icon.svg sw.js live.js navigation.mjs trip.js rides.css public/
