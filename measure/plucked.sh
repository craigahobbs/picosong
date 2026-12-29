#!/bin/bash
# The plucked instruments' data, from their recordings (each folder's ref/ - see README.md) - measured, modeled, and written into their
# modules. The folders' steps are run together.
# usage: plucked.sh          - every step
#        plucked.sh knocks   - from the knocks' fit (the models are kept)
#        plucked.sh write    - only the modules (no recording is read)
set -e
cd "$(dirname "$0")"
FOLDERS="piano guitar bass eguitar ebass harp harpsi banjo pizz/cello pizz/viola pizz/violin"
together() { local pids="" pid; for folder in $FOLDERS; do "$1" "$folder" & pids="$pids $!"; done; for pid in $pids; do wait "$pid"; done; }

measure() { if [ "$1" = piano ]; then node piano/measure.js; else node pluckedAnalyze.js "$1"; fi > /dev/null; }
model() { node gmodel.js "$1"; }
knocks() { if [ "$1" != eguitar ]; then node knocks.js "$1" > /dev/null; fi; }

if [ -z "$1" ]; then
    rm -f pizz/*/raw.all.json
    together measure
    node pizz/filter.js cello viola violin
    for folder in banjo harp harpsi; do node dynamics.js $folder; done
    together model
fi
if [ "$1" != write ]; then
    # (the other folders' knocks may be moved by the electric guitar's)
    node knocks.js eguitar > /dev/null
    together knocks
fi
for script in piano/glib.js guitar/glib.js bass/glib.js eguitar/glib2.js banjo/blib.js pizz/pdata.js; do node $script > /dev/null; done
for folder in ebass harp harpsi; do node pluckedModel.js $folder > /dev/null; done
# (its knocks are the banjo's)
node sitar/sdata.js > /dev/null
