# Write the winds' and the brass's data (lib/instruments/<name>.js) from their measured notes (<dir>/notes.json)
set -e
node wdata.js flute flute 59 97 "a flute" "blown without vibrato"
node wdata.js clarinet clarinet 50 91 "a B-flat clarinet" "played without vibrato"
node wdata.js oboe oboe 58 92 "an oboe" "played without vibrato"
node wdata.js bassoon bassoon 34 74 "a bassoon" "played without vibrato"
node wdata.js trumpet trumpet 52 87 "a B-flat trumpet" "played without vibrato"
node wdata.js trombone trombone 40 72 "a tenor trombone" "played without vibrato"
TITLE="French horn" node wdata.js horn frenchHorn 34 77 "a French horn" "played without vibrato"
node wdata.js tuba tuba 24 60 "a tuba" "played without vibrato"
