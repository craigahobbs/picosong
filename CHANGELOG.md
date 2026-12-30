# Changelog

## 1.0.12 (2026-12-30)

- [1993db6](https://github.com/craigahobbs/picosong/commit/1993db6) - the song-writing skill asks for songs that are true to a style's sound, and original in their subject, and it has a model learn how an artist that a request names plays before it writes. It's for any model, in any environment - it says not to search the computer, or install anything. It says more of how a song is written - picked chords that ring, a guitarist's chords, how loud a song's fullest step is, verses and choruses that grow, an album's songs that differ, and what a fade, a change of tempo, and a change of key are written as - and the two rules of a song file that models broke. The styles' guides are published as a page for each family \(style-guides/\), in place of one large JSON file

- [50ece8f](https://github.com/craigahobbs/picosong/commit/50ece8f) - a note that's played again while it's held starts again - a hold can be joined with notes \("-+E4" plays E4 over the notes that it holds, and they ring on together, as a picked chord does\), and a held note that the step plays again was played twice at once. No song has one yet - every song plays as it did

## 1.0.11 (2026-12-29)

- [8a26b20](https://github.com/craigahobbs/picosong/commit/8a26b20) - every instrument's notes are about as loud as the notes around them - there's one rule for all of them, in place of each kind of instrument's own: a note that's more than a decibel louder or softer than its neighbors, as it's heard, is moved to that. By a sound level meter, 14 of the 3,958 notes that were checked stand out by more than 3 dB, from 59 \(the mandolin's, the kalimba's, the cello's, and the acoustic guitar's, most of all\). A note's tone is as it was, and so are the songs' mixes. Its test checks every instrument's every note

## 1.0.10 (2026-12-29)

- [d23e56a](https://github.com/craigahobbs/picosong/commit/d23e56a) - the songs' mixes are as they were - the instruments that are louder at a song's volumes, now that every note is as loud \(the cello, the violin, the string section, the harmonica, the accordion, the whistle, the pan flute, the muted trumpet, and the pipe organ\), have a gain that's 0.6 to 1.6 dB lower

- [9e9e343](https://github.com/craigahobbs/picosong/commit/9e9e343) - the bowed strings, the winds, and the brass are measured together, by scripts in processes of their own, as the plucked instruments are - measuring all twelve takes 12 seconds, from 49

- [680835d](https://github.com/craigahobbs/picosong/commit/680835d) - the held instruments' measuring is faster, and its results are the same - a note's pitch is found four lags at a time, a median is found without sorting all of its values, and each frequency's noise band is computed once \(surveying the flute's and the viola's recordings takes 5.0 seconds, from 6.1\)

- [9207c8c](https://github.com/craigahobbs/picosong/commit/9207c8c) - every note of a held instrument is as loud, at any volume - a recorded note that swelled as it was played was measured as louder or softer than it is \(the clarinet's soft E5 was 5 dB louder than the notes around it, and the cello's soft E2 5 dB softer than its others\), and a note at a volume between two of the measured ones was softer than either, if its harmonics differ there \(the pipe organ's by as much as 10 dB, and the harmonica's by 4 dB\). A note's tone is as it was

- [0dbb9f6](https://github.com/craigahobbs/picosong/commit/0dbb9f6) - the winds' missed notes are their own, and a note that's made is as loud as the notes that it's made from - nine notes that are in the recordings had been missed, or read as one of their harmonics and dropped \(the flute's Eb5 and E5 at ff, the oboe's Bb4 at mf and ff, and the bassoon's Ab2 at mf and ff and E3 at each dynamic\), and are nearer their recordings, by the ear model's distance \(the bassoon's 8.1 to 5.1 dB, and the oboe's 10.4 to 8.0 dB\). The French horn's soft notes from Eb2 to Ab3, which are made from its louder ones, were 5 to 10 dB too quiet, and aren't; the pan flute, the whistle, the muted trumpet, the harmonica, and the pipe organ are more even from note to note, too. The saxophone's, the flute's, and the trumpet's recordings are fetched and measured by measure/heldRuns.js, as the others' are

## 1.0.9 (2026-12-29)

- [d47ce73](https://github.com/craigahobbs/picosong/commit/d47ce73) - the bowed strings' misread notes are their own - twelve notes of the cello's, the viola's, and the violin's recordings had been read as other notes \(an octave high, or a fourth\), so the library played another note in their place, or a neighbor - and a note that wasn't recorded at a dynamic is between the notes around it, not a copy of one: by the ear model's distance, the nineteen re-measured string notes that have recordings are 1.0 dB nearer them \(8.8 to 7.8 dB - the cello's Db2 at mf 7.8 dB nearer\), and a hidden note is 0.4 dB nearer its recording for the strings, and 0.5 dB for the winds and the brass. The flute's, the oboe's, the bassoon's, the saxophone's, and the tuba's missing notes are made so, too, and the whistle's and the pan flute's soft and loud notes follow the flute's. The strings' recordings are fetched and measured by a script \(measure/heldRuns.js\), as the winds' are

- [d02a66b](https://github.com/craigahobbs/picosong/commit/d02a66b) - all of the project's code is linted - make lint checks measure/, too, which it didn't: the scripts' one-letter names say what they are, their lines are within the limit, an array that nothing used is gone, and the tuning's fit, which was written twice, is one function - from the real recordings, they give the same measurements and the same data, byte for byte

## 1.0.8 (2026-12-29)

- [113ea49](https://github.com/craigahobbs/picosong/commit/113ea49) - the tuba's soft notes from C2 to B2 are their own - their recording had been read as one long note, so they were made from it, or from their neighbors - and the clarinet's F#6 at mf is its own, too: by the ear model's distance, the tuba's twelve notes are 4.6 dB nearer their recordings \(6.8 to 2.2 dB\), and the clarinet's is 7.6 dB nearer \(10.1 to 2.5 dB\)

- [85f0305](https://github.com/craigahobbs/picosong/commit/85f0305) - all of the project's code is JavaScript that's tested - the measuring scripts that were shell and Python \(eleven, which no test ran, and which make cover doesn't see\) are JavaScript: measure/plucked.js \(every plucked instrument's data from its recordings\), fetch.js and afconvert.js \(each instrument's download and its conversion\), setgain.js \(an instrument's gain, or a drum's\), winds/all.js, and render/render.js, whose page's code is a tested module, too. The trombone's ff recordings are fetched \(their page's links are broken, and they were passed over\). The tools' tests are in test/tools/, and the measuring scripts' in test/measure/

## 1.0.7 (2026-12-29)

- [be3cf89](https://github.com/craigahobbs/picosong/commit/be3cf89) - the plucked instruments' measuring is simpler, and its results are the same - the A-weighting is the library's \(lib/instruments/util.js\), and the data's documentation of its knocks is written once

- [d6ca868](https://github.com/craigahobbs/picosong/commit/d6ca868) - the knocks' fit is faster, and its results are the same - a fit that's already no better than the best one isn't finished, and a median is a typed array's sort: a knock's fit takes 19% less time

- [931aed4](https://github.com/craigahobbs/picosong/commit/931aed4) - the plucked instruments' notes are nearer their recordings - each of a knock's bands \(a hammer's, or a pluck's noise\) has its own level, slope, and fade, fitted so that the library's notes measure as their recordings do between their partials \(measure/knocks.js - it was one shape with one fade, moved by its level a tenth of a second in\); a partial's two fades are fitted as they're played, two sounds that add, each measured through its frame's window \(measure/fades.js\); and a note is as loud as its mf note by the A-weighted energy of its start, its knock's too \(scaled by its strongest partial, the piano's softest top notes were as much as 16 dB too loud\) - by the ear model's distance, 0.30 dB a note nearer than 1.0.6 over 939 notes \(707 nearer, 232 farther\), and 1.18 dB nearer than 1.0.5; the instruments' gains are set so that their notes are as loud as they were. measure/plucked.sh measures and writes every plucked instrument in a minute, and measure/pluckedScore.js compares the library's notes with their recordings

- [3edff08](https://github.com/craigahobbs/picosong/commit/3edff08) - a plucked note's tuning is fitted only if it isn't known - its largest spectrum was computed, and its fit thrown away, for every note that was measured at a known tuning: a recording's analysis takes 2% to 4% less time, and its results are the same

- [4d3df57](https://github.com/craigahobbs/picosong/commit/4d3df57) - the plucked instruments' measuring is simpler, and its results are the same - one line fit \(lineFit, whose points may have weights\) for the three that there were, the shared helpers for a note's frequency, a median, and a peak, and without what nothing used: piano/analyze.js \(its analysis.json was read by nothing - piano/model.js measures the piano\) and the fields that only it read

- [c5631f4](https://github.com/craigahobbs/picosong/commit/c5631f4) - the plucked instruments' measuring is faster, and its results are the same - a WAV's samples are read in a plain loop, a synthesized knock's fade is computed once for its bands, and the FFT reads each value once: a recording's analysis takes about 12% less time \(a single note's, 25%\), and a model's build 15%

- [866eda0](https://github.com/craigahobbs/picosong/commit/866eda0) - the plucked instruments' recordings are listed - the guitar's, both basses', the electric guitar's, the harp's, the harpsichord's, the banjo's, and the piano's urls.txt - and afconvert.sh converts what fetchall.py downloads: from an empty folder, they give the kept measurements again, byte for byte \(piano/fetch1.sh, which fetched one recording that it was given, is gone\)

- [777e6d5](https://github.com/craigahobbs/picosong/commit/777e6d5) - the runScript test runs its script without colors - in a terminal, the test runner asks its tests' processes for colors \(FORCE_COLOR\), the script's printed numbers were colored, and the test failed there \(it passed where there's no terminal\)

## 1.0.6 (2026-12-29)

- [e959212](https://github.com/craigahobbs/picosong/commit/e959212) - a partial's two fades are fitted to its level weighted by its loudness \(a tenth for each 30 dB below its peak\) - a fit that weighs a partial's long, quiet end as much misses a quick fall at its start - and every plucked instrument is measured again: each is nearer its recordings by the ear model's distance \(the piano 10.58/5.50/4.72 to 9.74/4.86/4.23 at pp/mf/ff, the sitar 6.70 to 5.91, the other ten -0.16 a note over 871 notes\); the notes' loudness is evened by both of a partial's sounds, as they're synthesized \(it was its first fade's only\); and the plucked instruments' gains are set so that their notes are as loud as the published library's \(the pizzicato's, too - by the same measure\)

- [de58684](https://github.com/craigahobbs/picosong/commit/de58684) - the piano is measured again, from its hammer's strike, and its measurements are kept \(measure/piano/raw.json - its model is built from them, and tested byte for byte\): its highest notes are tuned sharp, the top octave by as much as half a semitone, and were measured at their names' frequencies - their partials were missed, and were 20 to 40 dB too quiet - so a note whose tuning can't be fitted is measured at its own fundamental, and is the note that it's sharp of \(the mf recordings from G7 are each named a note high\); four recordings that are another's under a second name aren't used \(the ff Bb0 and B0 were a take of C1, and the mf F#7 was the ff's\), nor is the softest C8, a thump; every recorded pp note is in the model \(the kept model had a third of them\) - it's nearer the recordings by the ear model's distance at each dynamic

- [0a38df1](https://github.com/craigahobbs/picosong/commit/0a38df1) - the electric guitar, the electric bass, the harp, the harpsichord, and the banjo are measured again, from their pluck - their recordings, downloaded again, give their kept measurements byte for byte with the analysis that measured them, and the changed analysis's are nearer the recordings by the ear model's distance

- [cbb218d](https://github.com/craigahobbs/picosong/commit/cbb218d) - the viola's pizzicato was measured from recordings that play more than an octave low - its files are 96 kHz audio that say 44.1 kHz, and are written at their own speed first \(measure/rate.js; the pizzicato's gain is 4 dB higher, so that its notes are as loud as they were\); a plucked note is measured from its pluck - a quarter of its peak - not from the gate's opening before it, a partial that fades from its first frame starts above it \(6 dB at most\), and a run's take that's mostly not its note is left out - each is nearer the recordings by the ear model's distance \(the guitar, the double bass, and the pizzicato are measured again\); a plucked note is as long as its sounds are - its samples are the same, without the silence after them

- [3d583c5](https://github.com/craigahobbs/picosong/commit/3d583c5) - a weak take - a note's recording whose strongest partial is more than 12 dB below its neighbors' at its dynamic - is left out of a plucked instrument's model, and its note is between the notes around it: played as loud as its neighbors, its knock was far too loud \(the pizzicato's pp G3 to A3 and F#4, the double bass's pp F#3, and the harp's notes from D7\); the guitar's misread ff notes are those that the model leaves out

- [8f1019c](https://github.com/craigahobbs/picosong/commit/8f1019c) - the plucked instruments' knock is as loud as its recordings' - its level is the line's value at middle C \(it was the notes' mean less 60 times the slope\), fitted and matched a tenth of a second into the note, where a synthesized note's start isn't measured as a knock; the banjo's and the electric guitar's hand corrections are gone, and each pizzicato instrument's knock is its own

## 1.0.5 (2026-12-28)

- [348427f](https://github.com/craigahobbs/picosong/commit/348427f) - make cover covers tools/ and measure/, too - the measuring scripts that were copied for each instrument are shared ones, and their tests write each instrument's data again, byte for byte

- [f5c9aeb](https://github.com/craigahobbs/picosong/commit/f5c9aeb) - remove c8 - make cover uses Node's built-in test coverage \(javascript-build\); "c8 ignore" comments are "node:coverage ignore", and the tests' changes for Node's coverage

- [903f615](https://github.com/craigahobbs/picosong/commit/903f615) - the project follows Responsible Maintenance - the README's badge and CLAUDE.md's section; CLAUDE.md reads the build skill for dependencies, optimizing, simplifying, and releases too

- [911b775](https://github.com/craigahobbs/picosong/commit/911b775) - simple-esm-lint 1.0

## 1.0.4 (2026-12-15)

- [acd0d27](https://github.com/craigahobbs/picosong/commit/acd0d27) - picosong 1.0.4: the package is linted with simple-lint - the eslint dev dependencies are removed

- [43a49f5](https://github.com/craigahobbs/picosong/commit/43a49f5) - lint with simple-lint - the makefile stub no longer downloads eslint.config.js, and the eslint dev dependencies are replaced with simple-esm-lint

- [a25e6c9](https://github.com/craigahobbs/picosong/commit/a25e6c9) - The README's instruments are in chunks, and its section titles are title case

- [9be88c5](https://github.com/craigahobbs/picosong/commit/9be88c5) - picosong 1.0.3: a playback that starts later has no gap, and songs are assumed valid

- [05fc869](https://github.com/craigahobbs/picosong/commit/05fc869) - The README is Song Markdown first, and its examples are whole

- [e628155](https://github.com/craigahobbs/picosong/commit/e628155) - A function that takes a song assumes that it's valid - validateSong is for a song from outside

- [16b5991](https://github.com/craigahobbs/picosong/commit/16b5991) - A playback that starts later schedules its first seconds - the next song has no gap

- [9a66d66](https://github.com/craigahobbs/picosong/commit/9a66d66) - The measuring pipelines' scripts are .js - the package is a module

- [01b0a15](https://github.com/craigahobbs/picosong/commit/01b0a15) - picosong 1.0.2: songs render in Firefox

- [1b6bbd9](https://github.com/craigahobbs/picosong/commit/1b6bbd9) - A rendering in Firefox - its offline context can't be suspended

- [f1b5fe8](https://github.com/craigahobbs/picosong/commit/f1b5fe8) - The synthesizer's notes - MarkdownUp no longer has the synthesizer it was ported from

- [fcfd26c](https://github.com/craigahobbs/picosong/commit/fcfd26c) - The README's package badges

- [afec88b](https://github.com/craigahobbs/picosong/commit/afec88b) - picosong 1.0.1: the README's links to the song format's documentation

- [e44f15c](https://github.com/craigahobbs/picosong/commit/e44f15c) - The song format's documentation is picosong's - Song Markdown's guide, and the models

- [c5ee0a8](https://github.com/craigahobbs/picosong/commit/c5ee0a8) - The instruments' modules aren't in the API documentation

- [5a2cf68](https://github.com/craigahobbs/picosong/commit/5a2cf68) - The tests are test/ - the library's are the only ones

- [e6e993d](https://github.com/craigahobbs/picosong/commit/e6e993d) - The package's repository

- [e5d62ac](https://github.com/craigahobbs/picosong/commit/e5d62ac) - The application moves out - picosong is the library alone

- [f66819c](https://github.com/craigahobbs/picosong/commit/f66819c) - The song-writing skill is picosong's - version 1.0.0

- [be6d6e2](https://github.com/craigahobbs/picosong/commit/be6d6e2) - The library is picosong - the package renamed, ahead of the split

- [8b430fe](https://github.com/craigahobbs/picosong/commit/8b430fe) - A real pan flute - measured

- [6cc0d20](https://github.com/craigahobbs/picosong/commit/6cc0d20) - The celesta's taps - its loud taps no longer sound like static

- [c0c6ee1](https://github.com/craigahobbs/picosong/commit/c0c6ee1) - A real celesta - measured

- [5b8e35f](https://github.com/craigahobbs/picosong/commit/5b8e35f) - Faster song playback - a song's notes are synthesized half as often, and twice as fast

- [e478bf5](https://github.com/craigahobbs/picosong/commit/e478bf5) - The guitars' attacks - the electric guitar's pick no longer claps, and the guitar's misread ff notes no longer ting

- [7063d1a](https://github.com/craigahobbs/picosong/commit/7063d1a) - The saxophone's vibrato moves its tone half as much - its slow songs' long notes warbled

- [07b98c5](https://github.com/craigahobbs/picosong/commit/07b98c5) - A steadier saxophone vibrato, and a flute's note that sags as its breath settles

- [1c1d95c](https://github.com/craigahobbs/picosong/commit/1c1d95c) - The saxophone, the flute, and the fiddle played by players - their notes vary, their vibratos drift, and they bend in

- [392e7cd](https://github.com/craigahobbs/picosong/commit/392e7cd) - The harmonica played by a player - each note a little early or late, louder or softer, and bending in more or less

- [137197b](https://github.com/craigahobbs/picosong/commit/137197b) - The vibraphone solos lead - It's Your Favorite's and Cinnamon Rolls' vibraphones are as loud as their saxophone

- [a73a771](https://github.com/craigahobbs/picosong/commit/a73a771) - A more natural harmonica - a player's vibrato, a reed's scoop into each note, real low notes, and a part as a player plays it

- [3067aac](https://github.com/craigahobbs/picosong/commit/3067aac) - A loaded song's notice of one part that a player couldn't play asks the model to revise it

- [1d46849](https://github.com/craigahobbs/picosong/commit/1d46849) - A player's limits, checked as a song loads - and the winds and the brass played as their players play them

- [acb3be1](https://github.com/craigahobbs/picosong/commit/acb3be1) - The Plunk Originals played as players play them - glockenspiels in range, and wind melodies that breathe

- [8578d97](https://github.com/craigahobbs/picosong/commit/8578d97) - The skill says how the bowed strings are played - a part is written as its player plays it

- [b21331b](https://github.com/craigahobbs/picosong/commit/b21331b) - The fiddle's vibrato drifts, as a player's hand does - moderate, a little late, and never quite the same

- [ac0dd0b](https://github.com/craigahobbs/picosong/commit/ac0dd0b) - A smoother fiddle - the violin's vibrato narrow and slow to start - and "The Rain Crow" is the song's title

- [3c72b41](https://github.com/craigahobbs/picosong/commit/3c72b41) - The cello without its buzzy notes - A3 to D#4 on the D string, its bad takes evened, and its high notes' fundamentals

- [427221b](https://github.com/craigahobbs/picosong/commit/427221b) - An album whose file is published can be shared - its share link loads it into the opener's library

- [bcce8d1](https://github.com/craigahobbs/picosong/commit/bcce8d1) - An album's website is read-only and plays as Plunk does - and no Stop button

- [1260115](https://github.com/craigahobbs/picosong/commit/1260115) - An album's Play shows the Now Playing view

- [d55586b](https://github.com/craigahobbs/picosong/commit/d55586b) - The player keeps its place - a page that's loaded again has its song, paused at its time, and its queue

- [3d45c79](https://github.com/craigahobbs/picosong/commit/3d45c79) - The queue is the Now Playing view's - the library and the album view don't say what's up next

- [24ff8ef](https://github.com/craigahobbs/picosong/commit/24ff8ef) - The banjo without the door knock - its knock 16 dB quieter, and its damped notes ringing as the others do

- [4d176a7](https://github.com/craigahobbs/picosong/commit/4d176a7) - Now Playing - the playing song, its controls and its description, Up next, and Recently played

- [a507cee](https://github.com/craigahobbs/picosong/commit/a507cee) - The albums' toolbar stays put - the library's actions at its right, and the originals' intro removed

- [990c760](https://github.com/craigahobbs/picosong/commit/990c760) - An original's Song Markdown has one toolbar - Open Album and Cancel

- [c6ff499](https://github.com/craigahobbs/picosong/commit/c6ff499) - The albums' toolbar is one line - Play All, Shuffle, Load, the layout, the genre, and the order

- [fd1907c](https://github.com/craigahobbs/picosong/commit/fd1907c) - Albums as cards or details, filtered by genre, in order of their titles

- [c533e7a](https://github.com/craigahobbs/picosong/commit/c533e7a) - Song Markdown is highlighted - the song format tab's code blocks, and an original's file, with a way back

- [1bd7951](https://github.com/craigahobbs/picosong/commit/1bd7951) - Cranberry Jam Nebula and Gravy Guzzler Overdrive - their organs an octave higher, so they don't hum

- [f9a6178](https://github.com/craigahobbs/picosong/commit/f9a6178) - Midnight Porch Blues - its organ an octave higher, so it doesn't hum

- [dbd7b1a](https://github.com/craigahobbs/picosong/commit/dbd7b1a) - Plunk Originals - albums written with the skill, in Song Markdown, a tab of the library

- [12fc4bd](https://github.com/craigahobbs/picosong/commit/12fc4bd) - Faster synthesis without a JIT - the hits', the knock's, and the held noise's loops split at their ramps and knees

- [99c2261](https://github.com/craigahobbs/picosong/commit/99c2261) - The glockenspiel's and the bell's ranges are their recordings' - and the review's last findings

- [f616f0c](https://github.com/craigahobbs/picosong/commit/f616f0c) - Loading - a full storage, and JSON after a Song Markdown heading

- [fb4840d](https://github.com/craigahobbs/picosong/commit/fb4840d) - Review - correctness fixes, consolidation, and unused code removed

- [b3b074c](https://github.com/craigahobbs/picosong/commit/b3b074c) - The song format tab is about Song Markdown

- [63c03d4](https://github.com/craigahobbs/picosong/commit/63c03d4) - Merge song-playback-library - Plunk is a song playback library, and Song Markdown is the reply

- [b076f83](https://github.com/craigahobbs/picosong/commit/b076f83) - Song Markdown - a song format that models write reliably

- [cf80121](https://github.com/craigahobbs/picosong/commit/cf80121) - A cheaper reverb - one room, its width made of it

- [0758b3c](https://github.com/craigahobbs/picosong/commit/0758b3c) - The instrument definitions, settled

- [dced5a5](https://github.com/craigahobbs/picosong/commit/dced5a5) - The electric bass, the harp, and the harpsichord are their models

- [2338d4f](https://github.com/craigahobbs/picosong/commit/2338d4f) - The instruments are modules of one interface, in lib/instruments/

- [c316468](https://github.com/craigahobbs/picosong/commit/c316468) - An instrument's data is loaded when a song needs it

- [6e4a55e](https://github.com/craigahobbs/picosong/commit/6e4a55e) - The clavinet is the synthesized one again

- [3d3afa0](https://github.com/craigahobbs/picosong/commit/3d3afa0) - The slap bass calibrated to its low register, and the brass section louder

- [a0c5a01](https://github.com/craigahobbs/picosong/commit/a0c5a01) - A real music box - measured

- [be0bc49](https://github.com/craigahobbs/picosong/commit/be0bc49) - A real steel drum - computed

- [503fee0](https://github.com/craigahobbs/picosong/commit/503fee0) - The steel guitar's pick, and a rounder tone

- [13fb376](https://github.com/craigahobbs/picosong/commit/13fb376) - A real sitar - measured

- [5bc9654](https://github.com/craigahobbs/picosong/commit/5bc9654) - A real muted trumpet - measured

- [6fe6766](https://github.com/craigahobbs/picosong/commit/6fe6766) - A real whistle - measured

- [f41cb40](https://github.com/craigahobbs/picosong/commit/f41cb40) - A real clavinet - computed

- [bebf28f](https://github.com/craigahobbs/picosong/commit/bebf28f) - A real slap bass - the measured electric bass, its tone open

- [969a978](https://github.com/craigahobbs/picosong/commit/969a978) - A real steel guitar - the measured electric guitar under a bar

- [97b3865](https://github.com/craigahobbs/picosong/commit/97b3865) - A real guiro and real timbales - measured

- [eddd154](https://github.com/craigahobbs/picosong/commit/eddd154) - The measuring pipelines - measure/

- [9e4877c](https://github.com/craigahobbs/picosong/commit/9e4877c) - Real pizzicato strings - measured

- [ec21430](https://github.com/craigahobbs/picosong/commit/ec21430) - A real accordion - the harmonica's measured reeds, three to a note, musette-tuned

- [716a7c6](https://github.com/craigahobbs/picosong/commit/716a7c6) - A real pipe organ - measured

- [f59f923](https://github.com/craigahobbs/picosong/commit/f59f923) - The mallets and drums without false noise - each hit's tones subtracted before its noise is measured

- [eb5daaa](https://github.com/craigahobbs/picosong/commit/eb5daaa) - A Rhodes electric piano - computed

- [5aa35b7](https://github.com/craigahobbs/picosong/commit/5aa35b7) - Real mallets - a marimba, xylophone, vibraphone, glockenspiel, bell, kalimba, and timpani, measured

- [5033194](https://github.com/craigahobbs/picosong/commit/5033194) - A real harp - measured

- [a89c42c](https://github.com/craigahobbs/picosong/commit/a89c42c) - A real harpsichord - measured

- [4e40c3f](https://github.com/craigahobbs/picosong/commit/4e40c3f) - The acoustic guitar's and the honky-tonk piano's attacks are softer - no clicks

- [76d636d](https://github.com/craigahobbs/picosong/commit/76d636d) - A real clap, cowbell, claves, woodblock, congas, and bongos - measured

- [a2bda7a](https://github.com/craigahobbs/picosong/commit/a2bda7a) - The mandolin's attack is softer - no clicks

- [f4fba7b](https://github.com/craigahobbs/picosong/commit/f4fba7b) - A real banjo and ukulele - measured

- [6799b6d](https://github.com/craigahobbs/picosong/commit/6799b6d) - Rendering doesn't hold up the page

- [b246f48](https://github.com/craigahobbs/picosong/commit/b246f48) - A real French horn, oboe, and bassoon - measured

- [baaaf80](https://github.com/craigahobbs/picosong/commit/baaaf80) - A real clarinet and tuba - measured

- [f734dd0](https://github.com/craigahobbs/picosong/commit/f734dd0) - A real trombone and brass section - measured

- [9c968d8](https://github.com/craigahobbs/picosong/commit/9c968d8) - A real trumpet - measured

- [44c3484](https://github.com/craigahobbs/picosong/commit/44c3484) - A real flute - measured

- [61ca4e4](https://github.com/craigahobbs/picosong/commit/61ca4e4) - A real saxophone - an alto, measured

- [59a3b0c](https://github.com/craigahobbs/picosong/commit/59a3b0c) - Real overdriven and distortion guitars - the Gretsch through the amplifier

- [ed29903](https://github.com/craigahobbs/picosong/commit/ed29903) - A real electric guitar - a Gretsch, measured - and a palm-muted one

- [14e4244](https://github.com/craigahobbs/picosong/commit/14e4244) - A real tonewheel organ - drawbars, key click, and a Leslie

- [be70865](https://github.com/craigahobbs/picosong/commit/be70865) - A real electric bass - a Jazz bass, measured

- [1170c5f](https://github.com/craigahobbs/picosong/commit/1170c5f) - No beeps in a guitar's high notes, and no measured partial that grows

- [2ed1686](https://github.com/craigahobbs/picosong/commit/2ed1686) - A real string section - cellos, violas, and violins, four players to a note

- [d8d8b62](https://github.com/craigahobbs/picosong/commit/d8d8b62) - A mandolin from the measured guitar - shorter, brighter strings, in pairs

- [0644d0d](https://github.com/craigahobbs/picosong/commit/0644d0d) - A real shaker, tambourine, and triangle - measured, as the drum kit is

- [eadacc0](https://github.com/craigahobbs/picosong/commit/eadacc0) - A choir of four singers - synthesized from a voice's acoustics

- [b4869cc](https://github.com/craigahobbs/picosong/commit/b4869cc) - A real harmonica - measured, with its player's vibrato

- [fc3ca07](https://github.com/craigahobbs/picosong/commit/fc3ca07) - A real violin - measured, held as it's bowed, as the cello is

- [2951887](https://github.com/craigahobbs/picosong/commit/2951887) - A real cello - measured, held as it's bowed

- [26069d0](https://github.com/craigahobbs/picosong/commit/26069d0) - A real drum kit - measured, as the instruments are

- [a056425](https://github.com/craigahobbs/picosong/commit/a056425) - A real upright bass, and no clicks at a measured note's start

- [d69d421](https://github.com/craigahobbs/picosong/commit/d69d421) - A real guitar - measured, as the piano is

- [9e7d558](https://github.com/craigahobbs/picosong/commit/9e7d558) - A real piano, and the songs are stereo, in a room

- [75b4286](https://github.com/craigahobbs/picosong/commit/75b4286) - Album notes show three lines, a song's prompt is hidden, the voice is louder

- [8614cf1](https://github.com/craigahobbs/picosong/commit/8614cf1) - Review: fix the bugs it found, remove unused code, split the tests

- [d10982c](https://github.com/craigahobbs/picosong/commit/d10982c) - Plunk is a song playback library, and the application is built on it

- [653fdad](https://github.com/craigahobbs/picosong/commit/653fdad) - Ask a model for a file, if it can create one

- [709de2e](https://github.com/craigahobbs/picosong/commit/709de2e) - Add a loaded song to "My Songs", and say where it is

- [2910d25](https://github.com/craigahobbs/picosong/commit/2910d25) - Write songs by copy and paste, not with Ollama

- [6c1ddd7](https://github.com/craigahobbs/picosong/commit/6c1ddd7) - Plunk - a jukebox that writes its own songs
