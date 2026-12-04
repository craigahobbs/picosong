# Download the pan flute's recordings (urls.txt - timohanes' "Pan pipe" notes on Freesound, CC0: G4 to C6, a diatonic
# pan pipe's long tones, with vibrato, at one dynamic) - their MP3 previews (the originals need a Freesound login), each
# converted to a 44.1 kHz mono float WAV named for its note (the uploads name them an octave and a row low - "G1" is G4)
cd $(dirname $0); mkdir -p dl
NOTES="G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 C6"
for u in $(cat urls.txt); do
    set -- $NOTES; NOTE=$1; NOTES="${NOTES#* }"
    [ -f "dl/PanPipe_${NOTE}.wav" ] && continue
    curl -sfL -A 'Mozilla/5.0' -o dl/take.mp3 "$u" && afconvert -f WAVE -d LEF32@44100 -c 1 dl/take.mp3 "dl/PanPipe_${NOTE}.wav"
done
rm -f dl/take.mp3; ls dl | wc -l
