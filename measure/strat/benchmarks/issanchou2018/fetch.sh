#!/bin/sh
# Issanchou's measured displacements (her thesis's companion sounds, 2017 - its electric bass on its frets, and a plain G3 on a bench) - the Internet Archive's copies of
# lam.jussieu.fr/Membres/Issanchou/sons_phd/ (the live server doesn't answer) - into ../../cache/issanchou2018/, checked
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="$HERE/../../cache/issanchou2018"
mkdir -p "$OUT"
fetch() {
    if [ ! -f "$OUT/$2.wav" ]; then
        curl -sSfL -o "$OUT/$2.wav.tmp" "https://web.archive.org/web/$1id_/https://www.lam.jussieu.fr/Membres/Issanchou/sons_phd/$2_44p1.wav"
        mv "$OUT/$2.wav.tmp" "$OUT/$2.wav"
    fi
    echo "$3  $OUT/$2.wav" | shasum -a 256 -c -
}
# The measurements
fetch 20240504152245 expe_caseA_vert 5508eff4838b108896fad1feb399535ec78c79d34458819f8e7442229047ea4e
fetch 20240504152243 expe_caseB_vert ff4a04f64afcfcf0032e12984575bae4c53e7b1d3ec8624bea9a13f7f657a7a7
fetch 20240504152244 expe_caseC_vert 2ee768a8eb7cf285a4a49411246494e6d1daa54eeb9d91df2a673443a29693b4
# Issanchou's own simulations of them (rigid frets, converged - 8 to 16 MHz): the model class's reference
fetch 20240504152249 num_caseA 97c8e1d541535a8aa913b634f968aa8c51f94af981e7364ca516854e4c750f6b
fetch 20240504152158 num_caseB 4da5d9984875673925724381bf38cd08fcd06e48e589b0e6501b20677a22badd
fetch 20240504152207 num_caseC 83db06c2a622bf7e548a0d1c223dcb086d148eb2f6f15ade8610f82e0e756ea5
# The plain G3 on a rigid bench, plucked at its middle, with no obstacle (JSV 2017, Fig. 12) - issanchou2017-glide
fetch 20240504152310 expe_no_obst 8429fd4a82a0b6aa26e3bee78166827f78b370b6346e6d8df64031390e3708b9
