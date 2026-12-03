set -e
for spec in "trombone MIStenortrombone NONE" "tuba MIStuba NONE" "horn MISFrenchhorn NONE" "clarinet MISBbclarinet silence" "oboe MISoboe NONE" "bassoon MISbassoon NONE"; do
    set -- $spec
    echo "=== $1"
    sh fetch.sh $1 $2 "$3"
    node pitches.mjs $1/ref/*.wav
    (mkdir -p $1/work && cd $1/work && node ../../survey.mjs ../ref/*.wav && mv notes.json ..)
done
echo ALL DONE
