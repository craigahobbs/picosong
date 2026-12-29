# Convert a folder's downloaded recordings (dl/) to 44.1 kHz mono 32-bit float WAVs, with macOS's afconvert, in its ref/ -
# or in another of its folders (the viola's pizzicato's are converted in dl/, for rate.js) - named as the kept measurements
# name them: a banjo's file by its note, without its sharp's sign ("Banjo_Common - A#4_10.wav" is As4_10.wav), and a
# pizzicato's without its ".mono".
# usage: sh afconvert.sh <folder> [dl]
set -e
mkdir -p "$1/${2:-ref}"
for f in "$1"/dl/*; do
    to="$1/${2:-ref}/$(basename "${f%.*}" | sed -E 's/^Banjo_Common - //; s/#/s/; s/^(.*\.pizz\..*)\.mono$/\1/').wav"
    [ "$f" = "$to" ] || afconvert -f WAVE -d LEF32@44100 -c 1 "$f" "$to"
done
ls "$1/${2:-ref}" | wc -l
