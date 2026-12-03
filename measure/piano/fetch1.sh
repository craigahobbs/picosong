#!/bin/sh
# Download one recording (its site path) and convert it to a mono float WAV
p="$1"
f=$(basename "$p")
u=$(echo "$p" | sed "s/ /%20/g")
curl -sL -m 300 -A "Mozilla/5.0" "https://theremin.music.uiowa.edu/$u" -o "$f" && afconvert -f WAVE -d LEF32@44100 -c 1 "$f" "${f%.aiff}.wav" && rm "$f"
