# Song Markdown

[picosong](https://github.com/craigahobbs/picosong#readme) plays songs that are written in Song Markdown - a song's
chords bar by bar, the parts that its instruments and its drums play, and its arrangement, as a songwriter thinks of
it. It's what an AI model writes with the [song-writing skill](../SKILL.md), and what the library reads
(`parseSongMarkdown`) and writes (`songMarkdownString`, `albumMarkdownString`).

Song Markdown is a text of the song model ([Song](../model/#var.vName='Song') - see [the models](#the-models) below) - a
song's JSON is another, of the same song.

## The song file

A song file is written in Song Markdown - a "# Song:" heading, a few "key: value" lines, its description, and
then its subsections, each a "##" heading. A name (of a voice, or of a section) has no spaces, and none of
`: | @ . + #`.

``` markdown
# Song: <title>
genre: <genre>
bpm: <beats per minute, 40-240>
beatsPerBar: <2-7>
stepsPerBeat: <1-6 - 2 for eighth notes, 3 for triplets (swing), 4 for sixteenth notes>
prompt: <the request that the song is written from, word for word>
model: <the name of the model that wrote it>

<the description - a paragraph or two>

## Voices
<voice>: <instrument> <volume, 0-1>

## Drums
<drum voice>: <volume, 0-1>

## <section>
chords: <chord chart>
<voice>: <bars>
<voice> @<low>: <bars>
<voice>.first: <bar>
<voice>.last: <bar>

## Form
<section> [soft|medium|loud] [rest <voice> ...]

## Artwork
background #rrggbb
<shape> ...
```

## How a song plays

A song is a step sequence. A beat is "stepsPerBeat" steps, and a bar is "beatsPerBar" beats - at "bpm" beats
per minute. Its instrument voices ("## Voices") each have an instrument and a volume, and its drum voices
("## Drums") each have a volume.

- A **section** ("## verse") has its chords, bar by bar - it's as many bars long as it has bars of chords - and
  a line for each voice that plays in it. A voice that has no line in a section rests for the section. The
  "## Voices" and the "## Drums" come before the sections.
- The **chords** line is a chord chart - its bars are separated by "|", and a bar's chords by spaces: one chord
  for the whole bar, two for its halves, or one for each beat. A bar that has no chords (a bar of drums alone) is
  ".". A chord is its root, its quality, and maybe a bass note - `C`, `Cm`, `C7`, `Cmaj7`, `Cm7`, `Cm7b5`, `Cdim`,
  `Cdim7`, `Caug`, `Csus2`, `Csus4`, `C5` (a power chord), `C6`, `Cm6`, `C9`, `Cmaj9`, `Cm9`, `Cadd9`, and
  `D/F#`. E.g. `chords: Am | F | C G | E7`.
- A **part** is a voice's line - its bars, separated by "|". If it has fewer bars than its section, they repeat,
  in order, to fill the section - so a bass line, a strum, a riff, or a drum groove is written once, and a melody
  has a bar for each of the section's bars. A part's next bars go on the lines after it, each starting with "|" -
  write a bar on each line. A part can have a first bar and a last bar (e.g. `drums.last:`) - the section's first
  and last bar, where they aren't the bars that repeat (a crash, a fill, a chord that's held). They are played in
  place of the section's first and last bar each time the section is played. Their low note is the part's - only the
  part's own line says it.
- A **bar** is its steps - beatsPerBar x stepsPerBeat tokens, separated by spaces (two spaces between its beats
  make them easy to count). A **step** is `.` (a rest), `-` (hold the notes of the step before it for another
  step), or what sounds at it - the notes that start at it, or a drum voice's drum sounds that are hit at it -
  joined with "+" (e.g. `kick+hihat`). A hold carries over a bar line - a bar that starts with `-` holds the
  notes that the bar before ended with - but not from one section into the next. A hold can be joined with notes, too:
  `-+E4` plays E4 over the notes that it holds, and they ring on together - all of them, until a step that has no `-`
  (a note that's played again starts again).
- A **note** is a pitch - a note name, a sharp ("#") or a flat ("b") if it has one, and an octave from 0 to 8,
  e.g. `C4` (middle C), `F#3`, `Bb2`, or the chord `C4+E4+G4` - or a note of the chord that's played at its
  beat: `root`, `third`, `fifth`, `sixth`, `seventh`, `octave`, `bass`, `chord` (all of the chord's notes), and
  `chord1` to `chord4` (the notes of `chord`, one at a time). A bar of notes of the chord follows the section's
  chords by itself, so it's in harmony with every one of them. A part that has notes of the chord has its
  register - its "low", after "@" (e.g. `guitar @C3:`) - the lowest note that a chord's root is played at. E.g.
  with the chord A minor (A, C, E) and the low C3, `root` is A3, `chord` is C3, E3, and A3, and `chord1` is C3. `bass`
  is the chord's bass note (the F# of `D/F#`), the first one at or above the low. A step can have both - e.g.
  `chord+E5`.
- The **form** ("## Form") is the sections to play, in order, a line for each - a section is played again each
  time it's named. A line can have how loud the section is played (`soft`, `medium`, or `loud` - it's loud, if
  it has none) and, after "rest", the voices that rest in it - so a section can be played quietly by a few
  voices, and then loudly by them all. A song is as long as its form.
- A voice plays its instrument's notes - see the instruments below. A note that's far outside of an
  instrument's range sounds poor.
- A song is played with a little expression - a guitar's chord is strummed (down on the beat, and up off it),
  and a hi-hat, a ride, a shaker, and a tambourine are louder on the beat than between the beats.
- The **limits**: a song has at most 8 voices, 8 drum voices, 20 sections, and 80 form lines. A section has at
  most 32 bars, a step at most 8 notes (4 drum sounds), and an artwork at most 40 shapes. A title is at most 100
  characters, a genre 50, a description 3000, and an album's notes 4000 - and an album has at most 16 songs.

## An example song

A song of a bass, a guitar, a flute, and the drums - a four-bar verse that plays three times, and a one-bar
ending. The bass, the guitar, and the drums each have one bar, which repeats - the bass's and the guitar's are
notes of the chord, so they follow the verse's chords (its last bar has two), under the flute's tune, and the
drums' last bar is a fill. The verse is played softly by the bass and the guitar alone, then by everyone, and
then loudly.

``` markdown
# Song: First Light
genre: Folk
bpm: 96
beatsPerBar: 4
stepsPerBeat: 2

A quiet folk tune for the first light of the day - it starts soft, and builds.

## Voices
bass:   uprightBass 0.6
guitar: acousticGuitar 0.5
lead:   flute 0.8

## Drums
drums:  0.7

## verse
chords:     C | G | Am | F G
bass @E1:   root -  - .  fifth -  root .
guitar @C3: chord .  chord chord  . chord  chord chord
lead:       E5 -  G5 -   E5 D5  C5 -
          | D5 -  -  B4  D5 -   -  .
          | C5 -  E5 -   C5 B4  A4 -
          | A4 -  -  C5  B4 -   -  .
drums:      kick hihat  snare hihat  kick  hihat  snare  hihat
drums.last: kick hihat  snare hihat  snare snare  lowTom lowTom

## ending
chords:     C
bass:       C2 -  - -  - -  - -
guitar @C3: chord+octave -  - -  - -  - -
lead:       C5 -  - -  - -  - .
drums:      kick+crash .  . .  . .  . .

## Form
verse  soft   rest lead drums
verse  medium
verse  loud
ending
```

## An album

An album file is its "# Album:" heading, its "prompt:" and "model:", its notes (the text under its heading), its
"## Artwork", and then its songs, each starting with its own "# Song:" heading:

``` markdown
# Album: <title>
prompt: <the request that the album is written from, word for word>
model: <the name of the model that wrote it>

<the album's notes>

## Artwork
...

# Song: <the first song's title>
...

# Song: <the second song's title>
...
```

## The artwork

A song's artwork, and an album's, is a square picture made of a few simple, flat-colored shapes, like a classic
record sleeve or a minimalist poster - its "## Artwork":

- Choose one strong, simple image that suits the music's title, mood, and genre - a sun over hills, a moon on
  water, a road to the horizon, a city skyline, rings, stripes, or an abstract pattern
- Choose a palette of 3 to 5 colors that suits the mood - the background, and colors that stand out from it. Be
  bold: even a dark, moody picture has a bright color in it.
- Draw 5 to 20 shapes. Draw the large shapes first - the sky, the ground, the sun - and the small details last.
- Fill the whole square - large shapes that reach its edges, with the subject big in its middle. Leave no half
  of the square empty.
- Do not draw letters or words

The picture is 100 units wide and 100 high - (0, 0) is its top-left corner. The "## Artwork" has a background
line, and then a line for each shape, in the order they're drawn (a shape covers the shapes before it): a
"circle" (x=, y=, radius=), a "rect" (x=, y=, width=, height=), a "line" (x1=, y1=, x2=, y2=, width=), or a
"polygon" (its 3 to 12 corners, each "x,y"). A color is "#rrggbb", and every shape has its color= and can have
an opacity= (from 0 to 1). For example - a sun over the sea:

``` markdown
## Artwork
background #fabe6e
circle x=50 y=46 radius=20 color=#fff0c8
rect x=0 y=58 width=100 height=42 color=#1e4678
line x1=38 y1=68 x2=62 y2=68 width=2 color=#fff0c8
polygon color=#141e3c 0,100 22,74 44,100
```

## The instruments

An instrument voice's instrument - each instrument's range, whether its notes sound for as long as they're
held (or fade as they're held), the most notes that its player plays at a step ("Notes" - a step has at most 8),
how often its player breathes ("Breath" - a phrase is at most that many seconds without a rest), and what it is:

| Instrument | Group | Range | Held notes | Notes | Breath | Sound |
| --- | --- | --- | --- | --- | --- | --- |
| piano | Keyboards | A0 - C8 | fade |  |  | a grand piano \- chords, bass lines, and melodies |
| honkyTonkPiano | Keyboards | A0 - C8 | fade |  |  | an out\-of\-tune saloon piano \- ragtime, honky\-tonk, and old rock and roll |
| electricPiano | Keyboards | E1 - C7 | fade |  |  | a warm, bell\-like electric piano \- soul, jazz, and soft pop chords |
| clavinet | Keyboards | F1 - E6 | fade |  |  | a sharp, funky keyboard \- short, syncopated sixteenth\-note riffs |
| organ | Keyboards | C2 - C7 | sound |  |  | a drawbar organ \- held chords, stabs, and gospel and rock leads |
| pipeOrgan | Keyboards | C1 - C7 | sound |  |  | a church organ \- grand held chords, hymns, and baroque counterpoint |
| harpsichord | Keyboards | F1 - F6 | fade |  |  | a bright, plucked baroque keyboard \- running lines and broken chords |
| accordion | Keyboards | F2 - A6 | sound |  |  | a reedy squeezebox \- polka, tango, Cajun, Celtic, and Latin melodies and chords |
| celesta | Keyboards | C3 - C8 | fade |  |  | a soft, bell\-like keyboard \- delicate, magical high melodies |
| musicBox | Keyboards | C4 - C8 | fade |  |  | a tinkling music box \- lullabies and fragile high melodies |
| guitar | Guitars and plucked strings | E2 - B5 | fade | 6 |  | a nylon\-string classical guitar \- bossa nova, flamenco, and gentle fingerpicking |
| acousticGuitar | Guitars and plucked strings | D2 - C6 | fade | 6 |  | a steel\-string acoustic guitar \- strummed chords and fingerpicking in folk, country, and rock |
| electricGuitar | Guitars and plucked strings | D2 - E6 | fade | 6 |  | a clean electric guitar \- jangly chords, arpeggios, and twangy or jazzy leads |
| mutedGuitar | Guitars and plucked strings | D2 - E5 | fade | 6 |  | a palm\-muted electric guitar \- short, percussive funk scratches, reggae skanks, and chugging lines |
| overdriveGuitar | Guitars and plucked strings | D2 - E6 | sound | 6 |  | a crunchy overdriven guitar \- rock power chords, riffs, and singing leads |
| distortionGuitar | Guitars and plucked strings | B1 - E6 | sound | 6 |  | a heavy distorted guitar \- metal and hard rock riffs, power chords, and solos |
| steelGuitar | Guitars and plucked strings | B2 - E6 | sound | 6 |  | a crying pedal steel guitar \- country and Hawaiian fills and held, sliding melodies |
| banjo | Guitars and plucked strings | C3 - D6 | fade | 5 |  | a bright, twangy banjo \- fast bluegrass rolls and old\-time melodies |
| mandolin | Guitars and plucked strings | G3 - E6 | fade | 4 |  | a bright, doubled\-string mandolin \- bluegrass chops, Celtic and Italian melodies |
| ukulele | Guitars and plucked strings | G3 - E6 | fade | 4 |  | a small, sweet ukulele \- light strummed chords |
| harp | Guitars and plucked strings | C1 - G7 | fade |  |  | a concert harp \- arpeggios, glissando\-like runs, and gentle melodies |
| sitar | Guitars and plucked strings | C3 - C6 | fade |  |  | a buzzing sitar \- Indian melodies over a drone, and psychedelic color |
| bass | Basses | B0 - C4 | fade | 1 |  | an electric bass guitar \- the bass of most rock, pop, soul, and country |
| uprightBass | Basses | C1 - C4 | fade | 1 |  | a plucked double bass \- walking jazz lines, and the bass of bluegrass, rockabilly, and Latin music |
| slapBass | Basses | B0 - C4 | fade | 1 |  | a slapped and popped electric bass \- bright, percussive funk lines |
| synthBass | Basses | C1 - C4 | sound | 1 |  | a punchy synthesizer bass \- dance, synth\-pop, and funk bass lines |
| acidBass | Basses | C1 - C4 | sound | 1 |  | a squelchy, resonant synthesizer bass \- acid house and techno sixteenth\-note lines |
| subBass | Basses | A0 - G3 | sound | 1 |  | a deep, booming sine bass \- the long 808 bass notes of trap, hip hop, and dubstep |
| strings | Strings | C2 - C7 | sound |  |  | a string section \- held chords, sweeping melodies, and stabs |
| violin | Strings | G3 - E7 | sound | 2 |  | a solo violin or fiddle \- singing melodies, and fast folk and country tunes |
| cello | Strings | C2 - A5 | sound | 2 |  | a solo cello \- warm low melodies and bass lines |
| pizzicato | Strings | C2 - C6 | fade | 4 |  | plucked strings \- short, light bass notes and playful chords |
| brass | Brass | E2 - C6 | sound | 4 |  | a brass section \- punchy stabs, riffs, and fanfares |
| trumpet | Brass | E3 - C6 | sound | 1 | 12s | a solo trumpet \- bright melodies, fanfares, and jazz and mariachi leads |
| mutedTrumpet | Brass | E3 - C6 | sound | 1 | 12s | a muted trumpet \- a thin, intimate jazz lead |
| trombone | Brass | E2 - C5 | sound | 1 | 12s | a trombone \- warm low melodies, counter\-lines, and tailgate smears |
| frenchHorn | Brass | B1 - F5 | sound | 1 | 12s | a French horn \- noble, mellow melodies and held harmonies |
| tuba | Brass | D1 - F4 | sound | 1 | 12s | a tuba \- the oom\-pah bass of marches, polka, and New Orleans brass bands |
| saxophone | Woodwinds and reeds | A2 - E6 | sound | 1 | 12s | a saxophone \- soulful melodies, riffs, and jazz and rock and roll solos |
| flute | Woodwinds and reeds | C4 - C7 | sound | 1 | 12s | a flute \- airy, agile high melodies |
| panFlute | Woodwinds and reeds | G3 - G6 | sound | 1 | 12s | a breathy pan flute \- Andean and new age melodies |
| whistle | Woodwinds and reeds | C4 - D7 | sound | 1 | 12s | a tin whistle \- bright, pure Celtic and folk melodies |
| clarinet | Woodwinds and reeds | D3 - G6 | sound | 1 | 12s | a clarinet \- a woody, agile voice for jazz, klezmer, and classical melodies |
| oboe | Woodwinds and reeds | A3 - G6 | sound | 1 | 12s | an oboe \- a nasal, plaintive classical melody voice |
| bassoon | Woodwinds and reeds | A1 - E5 | sound | 1 | 12s | a bassoon \- a reedy, characterful low voice for bass lines and droll melodies |
| harmonica | Woodwinds and reeds | C3 - C7 | sound | 3 | 12s | a harmonica \- wailing blues, folk, and country melodies and fills |
| choir | Voices | E2 - C6 | sound |  |  | a choir singing \"aah\" \- held chords and wordless melodies |
| marimba | Mallets and bells | C2 - C7 | fade |  |  | a woody marimba \- bubbling patterns and Latin and African melodies |
| xylophone | Mallets and bells | F3 - C8 | fade |  |  | a dry, bright xylophone \- quick, playful melodies |
| vibraphone | Mallets and bells | F3 - F6 | fade |  |  | a ringing vibraphone \- cool jazz chords and melodies |
| glockenspiel | Mallets and bells | G5 - C8 | fade |  |  | a sparkling glockenspiel \- high melody doubling and twinkling figures |
| bell | Mallets and bells | C4 - F5 | fade |  |  | a chiming bell \- slow, ringing notes |
| steelDrum | Mallets and bells | C3 - E6 | fade |  |  | a Caribbean steel pan \- calypso and soca melodies |
| kalimba | Mallets and bells | C3 - E6 | fade |  |  | a plucked thumb piano \- gentle, interlocking African patterns |
| timpani | Mallets and bells | C2 - C4 | fade |  |  | orchestral kettle drums \- tuned low hits and rolls on the chord\'s root and fifth |
| synthLead | Synthesizers | C3 - C7 | sound |  |  | a bright sawtooth synthesizer lead \- melodies and riffs |
| synthSquare | Synthesizers | C2 - C7 | sound |  |  | a hollow square\-wave synthesizer \- chiptune melodies, arpeggios, and bass |
| synthSine | Synthesizers | C3 - C7 | sound |  |  | a pure, whistling sine lead \- G\-funk and lo\-fi melodies |
| superSaw | Synthesizers | C2 - C7 | sound |  |  | a huge stack of detuned sawtooths \- trance and EDM chords and leads |
| synthPluck | Synthesizers | C2 - C7 | fade |  |  | a short, plucked synthesizer \- arpeggios and syncopated chord stabs |
| synthPad | Synthesizers | C2 - C6 | sound |  |  | a soft, slow synthesizer pad \- held background chords |
| synthStrings | Synthesizers | C2 - C7 | sound |  |  | a lush synthesizer string ensemble \- disco, synth\-pop, and new wave chords |
| synthBrass | Synthesizers | C2 - C6 | sound |  |  | a punchy synthesizer brass \- 1980s stabs and fanfare riffs |

Write an instrument's part as its player plays it - a part that no player could play sounds like a machine.
How the instruments are played:

- **strings** is played by a section of bows - held chords of three or four notes whose notes move by step from chord to chord, swells over a bar or two, and melodies in octaves; short stabs, but not fast repeated chords
- **violin** is played with a bow, a phrase at a time - notes held ("-") where a singer would hold them, runs that move by step or by the chord's notes (a leap of more than an octave is rare), and a rest between phrases; a fiddle tune's eighth notes come in pairs, its long notes on the beat. At most two notes at a step - a double stop, a third to an octave apart, or a note with an open string (G3, D4, A4, E5) ringing under it.
- **cello** is played with a bow - singing lines that move by step and by small leaps, mostly from C3 to A4 (its top octave strains), long notes held across the bar line, and bass lines of the chord's root and fifth. At most two notes at a step - a double stop, a fifth or a sixth apart.
- **pizzicato** is played plucked - short notes that ring a moment, never held: walking or oom-pah bass notes, and light chords of two to four notes off the beat
- **brass** is played by a section of horns - punchy stabs and riffs, chords of three or four notes, a held chord at a phrase's end, and rests between phrases (the players breathe together)
- **trumpet** is played with a breath - fanfares and riffs of short, tongued notes, a held note at a phrase's end, its top notes (above G5) only at a climax, and briefly, and a rest every two to four bars (a trumpeter tires). One note at a time.
- **mutedTrumpet** is played with a breath - soft, sparse jazz phrases with space between them, and long notes at their ends. One note at a time.
- **trombone** is played with a breath and a slide - warm, unhurried lines (a fast run is hard on a slide), smears between notes, and a rest after each phrase. One note at a time.
- **frenchHorn** is played with a breath - noble, held melodies and harmony notes, calls that leap a fourth or a fifth, few fast notes, and a rest after each phrase. One note at a time.
- **tuba** is played with a breath - bass notes on the strong beats (the oom of an oom-pah), short and separate, with rests between them. One note at a time.
- **saxophone** is played with a breath and a reed - phrases of two to four bars, each ending in a rest (a player breathes), long notes held at a phrase's end, quick runs of scale and chord notes, and riffs that repeat. One note at a time.
- **flute** is played with a breath - airy phrases with a rest every two to four bars, quick runs and turns (a flute is agile), and long notes in its middle and top octaves (its lowest notes are soft). One note at a time.
- **panFlute** is played with a breath across its pipes - slow, simple melodies of long notes, steps and small leaps, and a rest after each phrase. One note at a time.
- **whistle** is played with a breath - lively folk tunes of quick notes, by step and in turns, and a breath between phrases. One note at a time.
- **clarinet** is played with a breath - smooth, agile lines with wide leaps, runs and arpeggios, and a rest every two to four bars. One note at a time.
- **oboe** is played with a breath - slow, singing melodies of long notes, few fast runs, and phrases that end in a rest. One note at a time.
- **bassoon** is played with a breath - bass lines, and droll, bouncing melodies of short notes, leaps, and rests. One note at a time.
- **harmonica** is played with a breath, blown and drawn - a harmonica is in one key, so its notes are the song's scale (a blues's flat third and flat seventh are its bent notes, held and wailed); phrases of a bar or two that answer the band, each ending in a held note (its vibrato swells on it) and a rest; short riffs that repeat; and a train rhythm's chug - chords of two or three neighboring notes, short and steady. Mostly from C4 to C6.

## The drums

The drum sounds of a drum voice's steps:

| Drum | Sound |
| --- | --- |
| kick | kick |
| kick808 | the long, deep kick of an 808 drum machine |
| snare | snare |
| brushSnare | a soft snare played with brushes |
| hihat | closed hi\-hat |
| openHihat | open hi\-hat |
| lowTom | low tom |
| midTom | mid tom |
| highTom | high tom |
| clap | clap |
| crash | crash cymbal |
| ride | ride cymbal |
| rideBell | the bell of the ride cymbal |
| rim | rim click |
| shaker | shaker |
| tambourine | tambourine |
| cowbell | cowbell |
| claves | claves |
| woodblock | woodblock |
| highConga | high conga |
| lowConga | low conga |
| highBongo | high bongo |
| lowBongo | low bongo |
| timbale | timbale |
| guiro | guiro scrape |
| triangle | triangle |

## The models

A song file is read as a song model, and an album file as an album model - a JSON song file is one:

- [Song](../model/#var.vName='Song') - a song
- [Album](../model/#var.vName='Album') - an album of songs
- [Artwork](../model/#var.vName='Artwork') - a song's or an album's artwork
- [All of the models' types](../model/)
