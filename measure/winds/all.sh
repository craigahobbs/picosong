# Download, find, and survey the winds' notes -> <dir>/notes.json (then node wdata.js writes their data)
cd $(dirname $0)
set -e
for spec in "trombone MIStenortrombone NONE" "tuba MIStuba NONE" "horn MISFrenchhorn NONE" "clarinet MISBbclarinet silence" "oboe MISoboe NONE" "bassoon MISbassoon NONE"; do
    set -- $spec
    echo "=== $1"
    sh fetch.sh $1 $2 "$3"
    node ../runs.js winds/$1 pitches $1/ref/*.wav
    node ../heldSurvey.js winds/$1 $1/ref/*.wav
done
echo ALL DONE
