# Album: Hollow Wood, Low Tide
prompt: Create a 7 song unplugged alternative-grunge album using only acoustic guitar, upright bass, and drums.
model: claude-fable-5-2

Seven songs played sitting down: two acoustic guitars, an upright bass, and a drum kit in one room,
with nothing plugged in. The riffs are the heavy, sour kind - chords a third or a half step apart,
low strings tuned down - but the weight has to come from wood, gut and hands, so the quiet parts are
truly quiet and the loud parts are everybody leaning in at once.

"Dry Socket" opens with one picked guitar and sets the pattern of hushed verses and slammed
choruses. "Moth in the Porch Light" slows to a crawl on brushes and hands the tune to the upright
bass. "Rust Belt Hymn" pushes forward on a syncopated strum and a chorus that sags through A flat.
"Under the Floorboards" belongs to the bass, which plays whole verses with only the drums beside it.
"Splinter" is the peak - the fastest riff, the hardest hits, the wildest solo. "Grey Water" is the
long exhale afterwards, slow and wide in G minor. "Last Chair Stacked" closes in open D, lets a
little light in, and slows its last riff down until only one chord is left ringing.

## Artwork
background #3a221a
rect x=0 y=0 width=100 height=100 color=#3a221a
rect x=0 y=78 width=100 height=22 color=#963c22
circle x=50 y=62 radius=44 color=#d68430
circle x=50 y=62 radius=36 color=#e8a046
circle x=50 y=52 radius=19 color=#f0deb4
circle x=50 y=52 radius=16 color=#963c22
circle x=50 y=52 radius=13 color=#18100e
rect x=40 y=-5 width=20 height=40 color=#5c3422
rect x=34 y=84 width=32 height=6 color=#18100e
line x1=42.5 y1=0 x2=42.5 y2=87 width=1.1 color=#f0deb4
line x1=45.5 y1=0 x2=45.5 y2=87 width=0.98 color=#f0deb4
line x1=48.5 y1=0 x2=48.5 y2=87 width=0.86 color=#f0deb4
line x1=51.5 y1=0 x2=51.5 y2=87 width=0.74 color=#f0deb4
line x1=54.5 y1=0 x2=54.5 y2=87 width=0.62 color=#f0deb4
line x1=57.5 y1=0 x2=57.5 y2=87 width=0.5 color=#f0deb4
circle x=84 y=14 radius=5 color=#f0deb4 opacity=0.9


# Song: Dry Socket
genre: Acoustic Grunge
bpm: 100
beatsPerBar: 4
stepsPerBeat: 2

The opener sets the room: one acoustic guitar picking a murky E minor figure, then the upright bass
and the kit lean in. Quiet, circling verses give way to choruses where the second guitar slams low
power chords a third and a half step apart. A restless solo runs over the verse, a stripped verse of
bass and lead alone clears the air, and a double chorus collapses back to the single picked guitar.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:     Em | G | A5 | C
rhythm @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord2
bass @E1:   root -  - -  - -  - -

## verse
chords:     Em | G | A5 | C | Em | G | A5 | C B5
rhythm @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord2
bass @E1:   root -  . root  fifth -  root .
lead:       E4 -  G4 E4  B3 -  .  .
          | D4 -  G4 -   B3 -  -  .
          | E4 -  G4 E4  A3 -  .  .
          | G4 -  E4 -   C4 -  D4 .
          | E4 -  G4 E4  B3 -  D4 E4
          | G4 -  -  B4  G4 -  -  .
          | A4 -  G4 E4  E4 -  D4 .
          | E4 -  -  D4  B3 -  -  -
drums:      kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last: kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## chorus
chords:      E5 | C5 | G5 | Bb5 A5 | E5 | C5 | G5 | Bb5 A5
rhythm @E2:  chord+octave .  chord+octave chord+octave  . chord+octave  chord+octave chord+octave
bass @E1:    root root  root root  root root  fifth root
lead:        B4  -  B4  -   E5 -  D5 B4
           | G4  -  -   G4  C5 -  B4 G4
           | D5  -  D5  -   B4 -  G4 -
           | F4  -  Bb4 -   A4 -  E4 -
           | B4  -  B4  -   E5 -  G5 E5
           | G5  -  -   E5  C5 -  -  .
           | D5  -  B4  D5  G4 -  -  A4
           | Bb4 -  -   F4  A4 -  -  -
drums:       kick+openHihat hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.first: kick+crash     hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.last:  kick+crash     hihat  snare+hihat     hihat  snare          snare+highTom  midTom          lowTom

## solo
chords:      Em | G | A5 | C | Em | G | A5 | C B5
rhythm @E3:  chord .  chord chord  . chord  chord .
bass @E1:    root -  root root  fifth -  root fifth
lead:        E5 D5  B4 D5  E5 -   G5 E5
           | D5 -   B4 G4  B4 D5  G5 -
           | A4 B4  D5 E5  E5 -   D5 B4
           | C5 -   E5 G5  E5 -   D5 C5
           | B4 E5  G5 E5  B5 -   A5 G5
           | G5 -   D5 B4  D5 -   B4 G4
           | A4 -   E5 -   A5 -   G5 E5
           | E5 -   D5 C5  B4 -   -  -
drums:       kick+ride  ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.first: kick+crash ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.last:  kick+crash hihat  snare+hihat hihat  snare     snare+highTom  midTom     lowTom

## outro
chords:      Em | G | A5 | Em
rhythm @E3:  chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord2
rhythm.last: chord  -       -      -       -      -       -      -
bass @E1:    root -  - -  - -  - -

## Form
intro  soft
verse  soft   rest drums
verse  medium
chorus loud
verse  medium
chorus loud
solo   loud
verse  soft   rest rhythm drums
chorus loud
chorus loud
outro  soft


# Song: Moth in the Porch Light
genre: Acoustic Grunge
bpm: 76
beatsPerBar: 4
stepsPerBeat: 2

A slow, brooding turn after the opener, in D minor at a crawl. Brushes and a patient upright bass
sit under a moaning, narrow guitar tune that keeps falling toward a bitter A major. The choruses
drop to low D and hit hard, with a sour E flat on the second pass. In the middle the upright bass
steps forward and takes the tune itself, before a last chorus and a hushed two-guitar ending.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:     Dm | F | Bb | A
rhythm @D3: chord1 chord2  chord3 chord4  chord3 chord2  chord1 chord2
bass @E1:   root -  - -  - -  - -

## verse
chords:     Dm | F | Bb | A | Dm | F | Bb | A
rhythm @D3: chord1 chord2  chord3 chord4  chord3 chord2  chord1 chord2
bass @E1:   root -  - -  fifth -  root -
lead:       A4 -  -   F4  D4  -  -  .
          | A4 -  -   G4  F4  -  .  .
          | D4 -  F4  -   Bb4 -  A4 G4
          | E4 -  -   -   C#4 -  .  .
          | A4 -  -   F4  D4  -  F4 A4
          | C5 -  -   A4  F4  -  -  .
          | D5 -  Bb4 -   F4  -  G4 F4
          | E4 -  -   -   A3  -  -  .
drums:      kick+hihat hihat  brushSnare+hihat hihat  kick+hihat kick+hihat  brushSnare+hihat hihat
drums.last: kick+hihat hihat  brushSnare+hihat hihat  brushSnare brushSnare  lowTom           lowTom

## chorus
chords:     D5 | Bb5 | G5 | A5 | D5 | Bb5 | Eb5 | A5
rhythm @D2: chord+octave -  chord+octave .  chord+octave -  chord+octave chord+octave
bass @E1:   root -  root root  root -  fifth root
lead:       D5  -  -   C5  A4  -  -  A4
          | Bb4 -  -   A4  F4  -  -  .
          | G4  -  Bb4 -   D5  -  -  C5
          | A4  -  -   -   E4  -  .  .
          | D5  -  -   C5  A4  -  D5 F5
          | F5  -  -   D5  Bb4 -  -  .
          | G4  -  Bb4 -   Eb5 -  -  D5
          | C#5 -  -   -   A4  -  -  -
drums:      kick+crash     hihat  snare+hihat hihat  kick+hihat     kick+hihat     snare+hihat hihat
          | kick+openHihat hihat  snare+hihat hihat  kick+openHihat kick+hihat     snare+hihat hihat
drums.last: kick+crash     hihat  snare+hihat hihat  snare          snare+highTom  midTom      lowTom

## solo
chords:     Dm | F | Bb | A | Dm | F | Bb | A
rhythm @D3: chord1 chord2  chord3 chord4  chord3 chord2  chord1 chord2
bass:       D3  -  F3  A3  D3 -  A2  .
          | F2  -  A2  C3  F3 -  C3  .
          | Bb2 -  D3  F3  D3 -  Bb2 .
          | A2  -  C#3 E3  A2 -  .   .
          | D3  -  F3  A3  A3 -  G3  F3
          | F3  -  C3  A2  F2 -  A2  C3
          | Bb2 -  D3  -   F3 -  D3  Bb2
          | A2  -  E3  -   A2 -  -   .
drums:      kick+hihat hihat  rim+hihat hihat  kick+hihat hihat       rim+hihat hihat
drums.last: kick+hihat hihat  rim+hihat hihat  brushSnare brushSnare  lowTom    lowTom

## outro
chords:      Dm | Bb | A | Dm
rhythm @D3:  chord1 chord2  chord3 chord4  chord3 chord2  chord1 chord2
rhythm.last: chord  -       -      -       -      -       -      -
bass @E1:    root -  - -  - -  - -
lead:        A4 -  -   F4  D4  -  - .
           | F4 -  -   D4  Bb3 -  - .
           | A3 -  C#4 -   E4  -  - -
           | D4 -  -   -   -   -  - -

## Form
intro  soft
verse  soft
chorus loud
verse  medium
chorus loud
intro  soft
solo   medium
chorus loud
outro  soft


# Song: Rust Belt Hymn
genre: Alternative Rock
bpm: 116
beatsPerBar: 4
stepsPerBeat: 2

The pace picks up: a pushing, syncopated strum on A, C and D that the whole band locks into. The
verses pick octaves under a clipped pentatonic tune, and the choruses heave from F down through a
sour A flat to G. After a climbing solo the drums thin to a ride and a rim click for a slow D minor
bridge, a verse returns without the rhythm guitar, and two full choruses drive it home on the
opening riff.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:      A5 | A5 | C5 | D5
rhythm @E2:  chord+octave .  chord+octave chord+octave  . chord+octave  . chord+octave
bass @E1:    root .  root root  . root  . root
drums:       kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.first: kick+crash hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last:  kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## verse
chords:     A5 | A5 | C5 | D5 | A5 | A5 | F5 | E5
rhythm @E3: root fifth  octave fifth  root fifth  octave fifth
bass @E1:   root -  root .  root -  fifth root
lead:       A4 -  C5 A4   .  .   G4 A4
          | E4 -  .  .    A4 G4  E4 .
          | G4 -  E4 G4   C5 -   .  .
          | A4 -  -  F4   D4 -   .  .
          | A4 -  C5 A4   .  .   G4 A4
          | E5 -  -  D5   C5 A4  -  .
          | C5 -  -  A4   F4 -   A4 -
          | B4 -  -  G#4  E4 -   -  .
drums:      kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last: kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## chorus
chords:      F5 | C5 | Ab5 | G5 | F5 | C5 | Ab5 | G5
rhythm @E2:  chord+octave chord+octave  . chord+octave  chord+octave .  chord+octave chord+octave
bass @E1:    root root  root root  root root  root fifth
lead:        C5  -  C5  -    F5  -  E5  C5
           | E5  -  -   C5   G4  -  -   .
           | Eb5 -  Eb5 -    C5  -  Ab4 -
           | D5  -  -   B4   G4  -  .   .
           | C5  -  C5  -    F5  -  G5  A5
           | G5  -  -   E5   C5  -  -   .
           | Eb5 -  C5  Eb5  Ab5 -  G5  Eb5
           | D5  -  -   -    G4  -  -   -
drums:       kick+openHihat hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.first: kick+crash     hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.last:  kick+crash     hihat  snare+hihat     hihat  snare          snare+highTom  midTom          lowTom

## solo
chords:      A5 | A5 | C5 | D5 | A5 | A5 | F5 | E5
rhythm @E2:  chord+octave .  chord+octave chord+octave  . chord+octave  . chord+octave
bass @E1:    root .  root root  . root  fifth root
lead:        A4  C5  D5 E5  E5 -   G5 E5
           | A5  -   G5 E5  E5 D5  C5 A4
           | G4  C5  E5 G5  G5 -   E5 C5
           | D5  -   F5 D5  A4 -   D5 F5
           | E5  -   A5 -   E5 -   C5 A4
           | C5  D5  E5 G5  A5 -   -  .
           | F5  -   C5 A4  C5 F5  A5 -
           | G#5 -   E5 B4  E5 -   -  .
drums:       kick+ride  ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.first: kick+crash ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.last:  kick+crash hihat  snare+hihat hihat  snare     snare+highTom  midTom     lowTom

## bridge
chords:     Dm | Dm | F | F | Dm | Dm | E | E
rhythm @E3: chord -  - -  chord -  - -
bass @E1:   root -  - -  - -  - -
lead:       D4 -  - -    F4 -  E4 D4
          | A3 -  - -    .  .  D4 E4
          | F4 -  - -    A4 -  G4 F4
          | C4 -  - -    .  .  .  .
          | D4 -  - -    F4 -  A4 -
          | D5 -  - C5   A4 -  -  .
          | B4 -  - G#4  E4 -  -  -
          | E4 -  - -    -  -  .  .
drums:      kick+ride .  ride .  rim+ride .      ride   .
drums.last: kick+ride .  ride .  snare    snare  lowTom lowTom

## outro
chords:      A5 | C5 | D5 | A5
rhythm @E2:  chord+octave .  chord+octave chord+octave  . chord+octave  . chord+octave
rhythm.last: chord+octave -  -            -             - -             - -
bass @E1:    root .  root root  . root  . root
bass.last:   root -  -    -     - -     - -
lead:        A4 -  C5 A4  .  .  G4 A4
           | G4 -  E4 G4  C5 -  .  .
           | A4 -  -  F4  D4 -  .  .
           | A4 -  -  -   -  -  -  -
drums:       kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last:  kick+crash .      .           .      .          .           .           .

## Form
intro  soft   rest bass drums
verse  soft   rest drums
verse  medium
chorus loud
intro  medium
verse  medium
chorus loud
solo   loud
bridge soft
verse  soft   rest rhythm
chorus loud
chorus loud
outro  medium


# Song: Under the Floorboards
genre: Acoustic Grunge
bpm: 84
beatsPerBar: 4
stepsPerBeat: 2

The upright bass owns this one. It opens alone in B minor, then carries a whole verse with only the
drums and a rim click for company before the guitars creep in with the tune. The chorus climbs G, A,
B and breaks on a hard F sharp. The bass-and-drums verse returns as a hush before the solo, and the
song ends the way it began: the bass walking its line down to a last low B.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:   Bm | Bm | G | F#
bass @E1: root -  . root  third -  fifth .
drums:    hihat .  hihat .  hihat .  hihat hihat

## lowVerse
chords:     Bm | Bm | G | F# | Bm | Bm | G | F#
bass:       B2  -  .  B2   D3  -  F#3 .
          | B2  -  .  A2   F#2 -  A2  .
          | G2  -  .  G2   B2  -  D3  .
          | F#2 -  .  F#2  A#2 -  C#3 .
          | B2  -  .  B2   D3  -  F#3 A3
          | B3  -  A3 F#3  D3  -  B2  .
          | G2  -  B2 D3   G3  -  D3  B2
          | F#2 -  -  -    C#3 -  F#2 .
drums:      kick+hihat hihat  rim+hihat hihat  kick+hihat kick+hihat  rim+hihat hihat
drums.last: kick+hihat hihat  rim+hihat hihat  snare      snare       lowTom    lowTom

## verse
chords:     Bm | Bm | G | F# | Bm | Bm | G | F#
rhythm @E3: chord1 chord3  chord2 chord3  chord1 chord3  chord2 chord3
bass @E1:   root -  . root  fifth -  root .
lead:       F#4 -  -  D4   B3  -  .  .
          | D4  -  E4 D4   B3  -  .  F#4
          | G4  -  -  D4   B3  -  D4 .
          | C#4 -  -  A#3  F#3 -  .  .
          | F#4 -  -  D4   B3  -  D4 F#4
          | B4  -  -  A4   F#4 -  -  .
          | G4  -  B4 -    D5  -  B4 G4
          | F#4 -  -  -    C#4 -  -  .
drums:      kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last: kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## chorus
chords:      G5 | A5 | B5 | B5 | G5 | A5 | D5 | F#5
rhythm @E2:  chord+octave chord+octave  . chord+octave  chord+octave .  chord+octave chord+octave
bass @E1:    root root  root root  root -  fifth root
lead:        D5  -  D5 -    G4  -  B4  D5
           | E5  -  -  C#5  A4  -  -   .
           | F#5 -  -  E5   D5  -  B4  -
           | B4  -  -  -    .   .  B4  D5
           | D5  -  D5 -    G5  -  F#5 D5
           | E5  -  -  C#5  A4  -  C#5 E5
           | F#5 -  -  D5   A4  -  D5  -
           | C#5 -  -  -    F#4 -  -   -
drums:       kick+openHihat hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.first: kick+crash     hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.last:  kick+crash     hihat  snare+hihat     hihat  snare          snare+highTom  midTom          lowTom

## solo
chords:      Bm | Bm | G | F# | Bm | Bm | G | F#
rhythm @E3:  chord .  chord chord  . chord  chord chord
bass @E1:    root -  root root  fifth -  root fifth
lead:        B4  D5  F#5 D5   B4  -  A4  F#4
           | B4  -   D5  E5   F#5 -  -   .
           | G5  -   D5  B4   D5  -  G5  B5
           | A#5 -   F#5 C#5  F#5 -  -   .
           | F#5 E5  D5  B4   D5  -  B4  A4
           | B4  -   F#4 B4   D5  -  F#5 -
           | G5  -   -   D5   B4  -  G4  B4
           | C#5 -   A#4 -    F#4 -  -   .
drums:       kick+ride  ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.first: kick+crash ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.last:  kick+crash hihat  snare+hihat hihat  snare     snare+highTom  midTom     lowTom

## outro
chords:     Bm | G | F# | Bm
rhythm @E3: chord -  - -  - -  - -
bass:       B2  -  . B2  D3  -  F#3 .
          | G2  -  . G2  B2  -  D3  .
          | F#2 -  - -   C#3 -  F#2 -
          | B1  -  - -   -   -  -   -

## Form
intro    soft
lowVerse medium
verse    medium
chorus   loud
verse    medium
chorus   loud
lowVerse soft
solo     loud
chorus   loud
outro    soft


# Song: Splinter
genre: Acoustic Grunge
bpm: 128
beatsPerBar: 4
stepsPerBeat: 2

The loudest and fastest song here, and the peak of the set. A chugging low E riff with a half-step
lurch to F starts on one guitar and is then hammered by everyone. The first verse runs on bass,
drums and lead alone, the choruses pile up from A through C and slide down B to B flat, and a quiet
major-key bridge only winds the spring for the fastest solo of the night. It ends on the riff,
struck once and left to ring.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:      E5 | E5 | G5 | F5
rhythm @E2:  chord root  octave root  fifth root  octave root
bass @E1:    root root  root root  root root  root root
drums:       kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.first: kick+crash hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last:  kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## verse
chords:     E5 | E5 | G5 | F5 | E5 | E5 | G5 | F5
rhythm @E2: chord root  octave root  fifth root  octave root
bass @E1:   root -  root root  . root  fifth root
lead:       E4 -  E4 G4  E4 -  .  .
          | B3 -  D4 E4  .  .  D4 B3
          | D4 -  G4 -   G4 -  B4 -
          | A4 -  -  F4  C4 -  .  .
          | E4 -  E4 G4  B4 -  .  .
          | B4 -  A4 G4  E4 -  D4 E4
          | G4 -  B4 -   D5 -  B4 G4
          | F4 -  -  A4  C5 -  -  .
drums:      kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat kick+hihat
drums.last: kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## chorus
chords:     A5 | C5 | E5 | E5 | A5 | C5 | B5 | Bb5
rhythm @E2: chord+octave chord+octave  chord+octave .  chord+octave chord+octave  . chord+octave
bass @E1:   root root  root root  root root  root root
lead:       E5  -  E5 -    A4  -  C5 E5
          | G5  -  -  E5   C5  -  -  .
          | B4  -  E5 -    B4  -  G4 B4
          | E5  -  -  -    .   .  E5 G5
          | A5  -  -  G5   E5  -  C5 E5
          | G5  -  -  E5   G5  -  -  .
          | F#5 -  -  D#5  B4  -  -  .
          | F5  -  -  D5   Bb4 -  -  -
drums:      kick+crash     hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
          | kick+openHihat hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.last: kick+crash     hihat  snare+hihat     hihat  snare          snare+highTom  midTom          lowTom

## bridge
chords:     C | C | Am | Am | C | C | B | B
rhythm @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord2
bass @E1:   root -  - -  fifth -  - -
lead:       E4  -  -  G4   C5  -  -   .
          | C5  -  G4 -    E4  -  .   .
          | E4  -  -  A4   C5  -  -   .
          | A4  -  G4 -    E4  -  .   .
          | E4  -  G4 -    C5  -  E5  -
          | G5  -  -  E5   C5  -  -   .
          | F#5 -  -  D#5  B4  -  -   .
          | B4  -  -  -    D#5 -  F#5 -
drums:      kick+ride ride  ride     ride  rim+ride ride   ride         ride
drums.last: kick+ride ride  rim+ride ride  snare    snare  snare+lowTom lowTom

## solo
chords:      E5 | E5 | G5 | F5 | E5 | E5 | G5 | F5
rhythm @E2:  chord+octave .  chord+octave chord+octave  . chord+octave  chord+octave chord+octave
bass @E1:    root root  root root  root root  fifth root
lead:        E5 G5  E5 D5  B4 -   D5 E5
           | E5 -   G5 A5  B5 -   A5 G5
           | G5 -   D5 B4  D5 G5  B5 -
           | A5 -   F5 C5  F5 -   A5 C6
           | B5 -   G5 E5  E5 D5  B4 D5
           | E5 -   B4 G4  B4 -   E5 G5
           | G5 B5  G5 D5  G5 -   D5 B4
           | C5 -   A4 F4  F4 -   -  .
drums:       kick+ride  ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.first: kick+crash ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.last:  kick+crash hihat  snare+hihat hihat  snare     snare+highTom  midTom     lowTom

## outro
chords:      E5 | E5 | G5 | F5 | E5 | E5 | E5 | E5
rhythm @E2:  chord        root  octave root  fifth root  octave root
rhythm.last: chord+octave -     -      -     -     -     -      -
bass @E1:    root root  root root  root root  root root
bass.last:   root -     -    -     -    -     -    -
lead:        E4 -  E4 G4  E4 -  .  .
           | B3 -  D4 E4  .  .  D4 B3
           | D4 -  G4 -   G4 -  B4 -
           | A4 -  -  F4  C4 -  .  .
           | E4 -  E4 G4  B4 -  .  .
           | B4 -  A4 G4  E4 -  D4 E4
           | E4 -  -  -   B3 -  -  -
           | E4 -  -  -   -  -  -  -
drums:       kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.first: kick+crash hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last:  kick+crash .      .           .      .          .           .           .

## Form
intro  soft   rest bass drums
intro  loud
verse  medium rest rhythm
verse  medium
chorus loud
intro  loud
verse  medium
chorus loud
bridge soft
solo   loud
verse  soft   rest drums
chorus loud
chorus loud
outro  loud


# Song: Grey Water
genre: Acoustic Grunge
bpm: 72
beatsPerBar: 4
stepsPerBeat: 2

The comedown after the peak, and the slowest song of the set, in G minor. A single guitar lets each
chord hang before brushes, a ride cymbal and long bass notes settle under a low, drifting tune. The
choruses swell on heavy, widely spaced power chords, with an A flat that darkens the second half. A
spare solo climbs out of the murk, and the long ending thins to held notes until the last G minor
chord.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:     Gm | Eb | Cm | D
rhythm @E3: chord -  - chord2  chord3 -  chord2 -

## verse
chords:     Gm | Eb | Cm | D | Gm | Eb | Cm | D
rhythm @E3: chord -  - chord2  chord3 -  chord2 -
bass @E1:   root -  - -  - -  fifth -
lead:       D4  -  -   -   Bb3 -  G3 -
          | G3  -  Bb3 -   Eb4 -  -  .
          | Eb4 -  -   D4  C4  -  -  .
          | D4  -  -   -   F#3 -  A3 -
          | D4  -  -   G4  Bb4 -  -  A4
          | G4  -  -   -   Eb4 -  .  .
          | C4  -  Eb4 -   G4  -  -  F4
          | F#4 -  -   -   D4  -  -  .
drums:      kick+ride ride  brushSnare+ride ride  ride       kick+ride   brushSnare+ride ride
drums.last: kick+ride ride  brushSnare+ride ride  brushSnare brushSnare  lowTom          lowTom

## chorus
chords:     G5 | Bb5 | Eb5 | D5 | G5 | Bb5 | Ab5 | D5
rhythm @E2: chord+octave -  - chord+octave  chord+octave -  chord+octave -
bass @E1:   root -  - root  root -  fifth -
lead:       D5  -  -   Bb4  G4  -  -   .
          | F4  -  Bb4 -    D5  -  -   .
          | Eb5 -  -   D5   Bb4 -  -   G4
          | A4  -  -   -    D4  -  .   .
          | D5  -  -   Bb4  G4  -  Bb4 D5
          | F5  -  -   D5   Bb4 -  -   .
          | Eb5 -  -   C5   Ab4 -  -   .
          | D5  -  -   -    A4  -  -   -
drums:      kick+crash     hihat  snare+hihat hihat  kick+hihat     kick+hihat     snare+hihat hihat
          | kick+openHihat hihat  snare+hihat hihat  kick+openHihat kick+hihat     snare+hihat hihat
drums.last: kick+crash     hihat  snare+hihat hihat  snare          snare+highTom  midTom      lowTom

## solo
chords:     Gm | Eb | Cm | D | Gm | Eb | Cm | D
rhythm @E3: chord -  chord -  chord -  chord chord
bass @E1:   root -  - root  fifth -  root -
lead:       G4  Bb4  D5  -    Bb4 -  G4  -
          | Bb4 -    Eb5 G5   Eb5 -  -   .
          | G5  -    Eb5 C5   Eb5 -  D5  C5
          | D5  -    A4  F#4  A4  -  -   .
          | D5  -    G5  -    Bb5 -  A5  G5
          | G5  -    -   Eb5  Bb4 -  -   .
          | C5  Eb5  G5  -    Eb5 -  C5  -
          | D5  -    -   C5   A4  -  F#4 -
drums:      kick+ride  ride   snare+ride  ride   kick+ride kick+ride  snare+ride ride
drums.last: kick+hihat hihat  snare+hihat hihat  snare     snare      lowTom     lowTom

## outro
chords:      Gm | Eb | Cm | D | Gm | Eb | D | Gm
rhythm @E3:  chord -  - chord2  chord3 -  chord2 -
rhythm.last: chord -  - -       -      -  -      -
bass @E1:    root -  - -  - -  - -
lead:        D4  -  -   -   Bb3 -  G3 -
           | G3  -  Bb3 -   Eb4 -  -  .
           | Eb4 -  -   D4  C4  -  -  .
           | D4  -  -   -   -   -  .  .
           | D4  -  -   -   Bb3 -  -  -
           | G3  -  -   -   Eb4 -  -  -
           | D4  -  -   -   F#4 -  -  -
           | G4  -  -   -   -   -  -  -
drums:       kick      .  brushSnare .  . kick  brushSnare .
drums.last:  kick+ride .  .          .  . .     .          .

## Form
intro  soft
verse  soft
chorus loud
verse  medium
chorus loud
solo   medium
chorus loud
outro  soft


# Song: Last Chair Stacked
genre: Alternative Rock
bpm: 92
beatsPerBar: 4
stepsPerBeat: 2

The closer lets some light in. Open D, C and G chords are strummed wide over an easy backbeat, with
a tune that finally rises instead of sinking. The choruses still carry the weight of the set - B
flat and C heaved up to a low D - and a drumless E minor bridge gathers breath for a last, singing
solo and a double chorus. Then the verse riff comes round once more and slows, note by note, into a
final D that is left to ring.

## Voices
lead:   acousticGuitar 0.9
rhythm: acousticGuitar 0.5
bass:   uprightBass 0.65

## Drums
drums:  0.75

## intro
chords:     D | C | G | D
rhythm @D3: chord -  chord chord  . chord  chord chord
bass @E1:   root -  . root  fifth -  root .

## verse
chords:     D | C | G | D | D | C | G | D
rhythm @D3: chord -  chord chord  . chord  chord chord
bass @E1:   root -  . root  fifth -  root .
lead:       F#4 -  A4 -    D4  -  .   .
          | E4  -  G4 -    C4  -  .   D4
          | D4  -  G4 -    B4  -  A4  G4
          | F#4 -  -  -    D4  -  .   .
          | A4  -  -  F#4  D4  -  F#4 A4
          | C5  -  -  G4   E4  -  -   .
          | B4  -  -  A4   G4  -  D4  -
          | D4  -  -  E4   F#4 -  -   .
drums:      kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
drums.last: kick+hihat hihat  snare+hihat hihat  snare      snare       lowTom      lowTom

## chorus
chords:      Bb5 | C5 | D5 | D5 | Bb5 | C5 | D5 | D5
rhythm @D2:  chord+octave chord+octave  . chord+octave  chord+octave chord+octave  . chord+octave
bass @E1:    root root  root root  root root  fifth root
lead:        D5  -  D5 -    F5  -  D5 Bb4
           | E5  -  -  C5   G4  -  C5 E5
           | F#5 -  -  E5   D5  -  A4 -
           | D5  -  -  -    .   .  A4 D5
           | F5  -  F5 -    Bb5 -  A5 F5
           | G5  -  -  E5   C5  -  E5 G5
           | A5  -  -  F#5  D5  -  -  .
           | D5  -  -  -    A4  -  -  -
drums:       kick+openHihat hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.first: kick+crash     hihat  snare+openHihat hihat  kick+openHihat kick+hihat     snare+openHihat hihat
drums.last:  kick+crash     hihat  snare+hihat     hihat  snare          snare+highTom  midTom          lowTom

## bridge
chords:     Em | G | Em | A | Em | G | A | A
rhythm @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord2
bass @E1:   root -  - -  fifth -  - -
lead:       B3  -  E4  -   G4  -  -  .
          | B4  -  -   A4  G4  -  D4 -
          | E4  -  G4  -   B4  -  -  .
          | C#5 -  -   B4  A4  -  E4 -
          | E5  -  -   D5  B4  -  G4 -
          | D5  -  -   B4  G4  -  -  .
          | A4  -  C#5 -   E5  -  -  -
          | E5  -  -   -   C#5 -  A4 -

## solo
chords:      D | C | G | D | D | C | G | D
rhythm @D3:  chord .  chord chord  . chord  chord chord
bass @E1:    root -  root root  fifth -  root fifth
lead:        D5  F#5  A5  -    F#5 -   D5 A4
           | C5  E5   G5  -    E5  -   C5 G4
           | B4  D5   G5  -    D5  -   B4 G4
           | A4  -    D5  F#5  A5  -   -  .
           | A5  -    F#5 D5   F#5 -   A5 -
           | G5  -    E5  C5   E5  -   G5 -
           | G5  -    D5  B4   G4  B4  D5 G5
           | F#5 -    -   D5   D5  -   -  .
drums:       kick+ride  ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.first: kick+crash ride   snare+ride  ride   kick+ride kick+ride      snare+ride ride
drums.last:  kick+crash hihat  snare+hihat hihat  snare     snare+highTom  midTom     lowTom

## outro
chords:     D | C | G | D | D | C | G | D
rhythm @D3: chord        -  chord chord  .     chord  chord chord
          | chord        -  chord chord  .     chord  chord chord
          | chord        -  chord chord  .     chord  chord chord
          | chord        -  chord chord  .     chord  chord chord
          | chord        -  -     -      chord -      -     -
          | chord        -  -     -      chord -      -     -
          | chord        -  -     -      -     -      -     -
          | chord+octave -  -     -      -     -      -     -
bass @E1:   root -  . root  fifth -  root .
          | root -  . root  fifth -  root .
          | root -  . root  fifth -  root .
          | root -  . root  fifth -  root .
          | root -  - -     fifth -  -    -
          | root -  - -     fifth -  -    -
          | root -  - -     -     -  -    -
          | root -  - -     -     -  -    -
lead:       F#4 -  A4 -  D4 -  . .
          | E4  -  G4 -  C4 -  . .
          | D4  -  -  -  G4 -  - -
          | F#4 -  -  -  -  -  - .
          | F#4 -  -  -  A4 -  - -
          | E4  -  -  -  G4 -  - -
          | D4  -  -  -  -  -  - -
          | D4  -  -  -  -  -  - -
drums:      kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
          | kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
          | kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
          | kick+hihat hihat  snare+hihat hihat  kick+hihat kick+hihat  snare+hihat hihat
          | kick+ride  .      .           .      snare      .           .           .
          | kick       .      .           .      snare      .           .           .
          | kick       .      .           .      .          .           .           .
          | kick+crash .      .           .      .          .           .           .

## Form
intro  soft   rest bass
verse  medium
chorus loud
verse  medium
chorus loud
bridge soft
solo   loud
chorus loud
chorus loud
outro  medium
