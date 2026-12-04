# Download the celesta's recordings (urls.txt - Macsat-Rd's "Celesta" pack on Freesound, CC0: one octave, A4 to G#5, each
# a "Medium" take but E's, which is "fort") - their MP3 previews (the originals need a Freesound login), each converted to
# a 44.1 kHz mono WAV named for its note (the pack names only its letter - its A, A#, and B sound below its C), as analyze.mjs reads them: dl/Celesta_C5_.wav, and so on
cd $(dirname $0); mkdir -p dl
NOTES="C5 C#5 D5 D#5 E5 F5 F#5 G5 G#5 A4 A#4 B4"
for u in $(cat urls.txt); do
    set -- $NOTES; NOTE=$1; NOTES="${NOTES#* }"
    [ -f "dl/Celesta_${NOTE}_.wav" ] && continue
    curl -sfL -A 'Mozilla/5.0' -o dl/take.mp3 "$u" && afconvert -f WAVE -d LEI16@44100 -c 1 dl/take.mp3 "dl/Celesta_${NOTE}_.wav"
done
rm -f dl/take.mp3; ls dl | wc -l
