# usage: sh fetch.sh <dir> <page> <vibrato tag to skip, as a grep pattern>
# Download an Iowa instrument's no-vibrato runs (aiff), and convert them to float mono WAVs in <dir>/ref
set -e
DIR=$1; PAGE=$2; SKIP=$3
mkdir -p $DIR/dl $DIR/ref
curl -s "https://theremin.music.uiowa.edu/$PAGE.html" -o $DIR/page.html
grep -o 'href="sound files/[^"]*\.aiff"' $DIR/page.html | sed 's/^href="//; s/"$//' | grep -v -E "$SKIP" > $DIR/list.txt
while read -r path; do
    name=$(basename "$path" | tr -d ' ')
    [ -f "$DIR/dl/$name" ] || curl -sfL -o "$DIR/dl/$name" "https://theremin.music.uiowa.edu/$(echo "$path" | sed 's/ /%20/g')" || echo "fail $path"
    afconvert -f WAVE -d LEF32@44100 -c 1 "$DIR/dl/$name" "$DIR/ref/${name%.aiff}.wav"
done < $DIR/list.txt
ls $DIR/ref | wc -l
