# Album: A Small Room for Two Voices
prompt: Create a new album that is a collaboration of the Everly Brothers and Nirvana Unplugged - 7 songs and unplugged.
model: claude-opus-5-5

A Small Room for Two Voices is eight songs played close together in one low-ceilinged room:
steel-string guitars, an upright bass, brushes on a snare, a cello, a harmonica, a fiddle, and a
mandolin - and above them, two wordless voices that sing almost everything in tight, parallel
harmony, a third apart, like brothers who learned to breathe at the same time. Sweetness and bruise
sit side by side here; the waltz and the murder-ballad share a candle.

Two Lamps, One Window opens the door - a bright strummed folk-rock song where the twin voices first
find each other, with a harmonica out on the porch.

Drowned Carnation sinks the room into E minor: a cello sings low over fingerpicking, then the chorus
breaks open hard.

Paper Wasp Nest buzzes on a crooked acoustic riff, with a fiddle tune and a mandolin that won't sit
still.

Kitchen Radio Waltz is a breath of air - a sweet three-four for dancing in socks, the voices back in
harmony and a cello in the bridge.

Mile Marker Psalm is the long night drive: a harmonica tune over a low acoustic riff and a steady
train beat, and a mandolin that shimmers in the bridge.

The Lantern in the Pines, where that road ends, is the dark heart of the record, a slow twelve-eight
ballad whose fiddle refrain climbs harder every time.

The Rain Crow Calls Late is smoke season and no rain: a loping fiddle tune over a low drone, darker
in the chorus.

Candle for the Last Bus walks everyone home - the opening figure returns on cello, and the two
voices settle, at last, on G.

## Artwork
background #1a1e34
rect x=0 y=0 width=100 height=70 color=#28304e
rect x=0 y=70 width=100 height=30 color=#603828
rect x=0 y=70 width=100 height=3 color=#784832
circle x=34 y=46 radius=26 color=#ffbe5a opacity=0.25
circle x=66 y=46 radius=26 color=#ffbe5a opacity=0.25
rect x=28 y=48 width=12 height=30 color=#ece2ce
rect x=60 y=44 width=12 height=34 color=#ece2ce
polygon color=#ffb03c 34,30 38,40 34,47 30,40
polygon color=#ffb03c 66,26 70,36 66,43 62,36
polygon color=#fff0aa 34,36 36,41 34,46 32,41
polygon color=#fff0aa 66,32 68,37 66,42 64,37
rect x=14 y=80 width=72 height=6 color=#c83c3c
line x1=40 y1=40 x2=60 y2=38 width=1 color=#fff0aa opacity=0.6


# Song: Two Lamps, One Window
genre: Folk Rock
bpm: 108
beatsPerBar: 4
stepsPerBeat: 2

The opener sets the room: two wordless voices singing in close, parallel thirds over a strummed
steel-string guitar, an upright bass, and brushes. Folk rock in G major at a bright walking pace, it
starts with a harmonica figure alone with the strum, lets the twin voices carry the verses, and
lifts into a chorus with tambourine on the backbeat. A harmonica solo and a hushed bridge without
drums set up two final choruses, and it ends on a held G.

## Voices
guitar:    acousticGuitar 0.5
bass:      uprightBass 0.6
voices:    choir 0.85
harmonica: harmonica 0.8

## Drums
drums:     0.7

## intro
chords:     G | C | G | D
guitar @C3: chord .  chord chord  . chord  chord chord
bass @E1:   root -  . .  fifth -  . root
harmonica:  B4 -  D5 -   G5  -  -  -
          | E5 -  -  D5  C5  -  -  -
          | B4 -  -  A4  G4  -  B4 -
          | A4 -  -  -   F#4 -  -  .
drums:      kick shaker  brushSnare shaker  kick       kick        brushSnare shaker
drums.last: kick shaker  brushSnare shaker  brushSnare brushSnare  lowTom     lowTom

## verse
chords:     G | G | C | G | G | Em | C | D
guitar @C3: chord .  chord chord  . chord  chord chord
bass @E1:   root -  . .  fifth -  . root
voices:     B4+G4  -  -     A4+F#4  G4+B3  -  A4+F#4 -
          | B4+G4  -  D5+B4 -       B4+G4  -  .      .
          | C5+E4  -  -     B4+G4   G4+E4  -  E4+C4  -
          | D4+B3  -  G4+B3 -       -      -  .      .
          | B4+G4  -  -     A4+F#4  G4+B3  -  A4+F#4 -
          | B4+G4  -  D5+B4 -       E5+G4  -  D5+B4  B4+G4
          | E5+C5  -  -     D5+B4   C5+E4  -  G4+E4  -
          | A4+F#4 -  -     -       F#4+D4 -  .      .
drums:      kick shaker  brushSnare shaker  kick       kick        brushSnare shaker
drums.last: kick shaker  brushSnare shaker  brushSnare brushSnare  lowTom     lowTom

## chorus
chords:      C | D | G | Em | C | D | G | G
guitar @C3:  chord .  chord chord  chord chord  chord chord
bass @E1:    root -  fifth -  root -  fifth -
voices:      E5+C5  -  -     -       G5+E5  -  E5+C5  -
           | F#5+D5 -  -     E5+C5   D5+F#4 -  -      -
           | D5+B4  -  B4+G4 -       G4+B3  -  B4+G4  -
           | B4+G4  -  -     -       .      .  G4+E4  A4+F#4
           | E5+C5  -  -     -       G5+E5  -  E5+C5  -
           | F#5+D5 -  -     E5+C5   D5+F#4 -  A4+F#4 -
           | B4+G4  -  -     A4+F#4  G4+B3  -  -      -
           | G4+B3  -  -     -       -      -  .      .
drums:       kick+tambourine shaker  brushSnare+tambourine shaker  kick+tambourine kick        brushSnare+tambourine shaker
drums.first: kick+crash      shaker  brushSnare+tambourine shaker  kick+tambourine kick        brushSnare+tambourine shaker
drums.last:  kick            shaker  brushSnare            shaker  brushSnare      brushSnare  lowTom                lowTom

## solo
chords:     G | G | C | G | G | Em | C | D
guitar @C3: chord .  chord chord  . chord  chord chord
bass @E1:   root -  fifth -  root -  fifth -
harmonica:  G4  -  B4  D5  G5 -  -   -
          | G5  -  F#5 E5  D5 -  B4  -
          | C5  -  E5  G5  C6 -  -   -
          | B5  -  A5  G5  D5 -  -   -
          | .   .  B4  D5  G5 -  F#5 G5
          | E5  -  G5  -   B5 -  -   -
          | C6  -  B5  A5  G5 -  E5  -
          | F#5 -  -   -   D5 -  .   .
drums:      kick+tambourine shaker  brushSnare+tambourine shaker  kick+tambourine kick        brushSnare+tambourine shaker
drums.last: kick            shaker  brushSnare            shaker  brushSnare      brushSnare  lowTom                lowTom

## bridge
chords:     Em | C | G | D | Em | C | D | D
guitar @C3: chord -  - -  chord -  - -
bass @E1:   root -  - -  - -  - -
voices:     G4+E4  -  - -  B4+G4 -  -     -
          | C5+E4  -  - -  E5+C5 -  -     -
          | D5+B4  -  - -  B4+G4 -  -     -
          | A4+F#4 -  - -  .     .  .     .
          | B4+G4  -  - -  E5+G4 -  -     -
          | E5+C5  -  - -  G5+E5 -  -     -
          | F#5+D5 -  - -  -     -  E5+C5 -
          | D5+F#4 -  - -  -     -  .     .
drums:      kick .  . .  . .  . .

## ending
chords:     C | G
guitar @C3: chord        -  - -  - -  - -
          | chord+octave -  - -  - -  - -
bass @E1:   root -  - -  - -  - -
          | root -  - -  - -  - -
voices:     E5+C5 -  - -  - -  - -
          | D5+B4 -  - -  - -  - -
harmonica:  .  .  . .  . .  . .
          | G4 -  - -  - -  - -
drums:      kick+crash .  . .  . .  . .

## Form
intro  soft   rest voices
verse  medium rest drums harmonica
chorus loud   rest harmonica
verse  medium rest harmonica
chorus loud
solo   loud   rest voices
bridge soft   rest drums
chorus loud
chorus loud
ending

## Artwork
background #18283a
rect x=24 y=14 width=52 height=58 color=#2c3e54
rect x=28 y=18 width=20 height=24 color=#fac468
rect x=52 y=18 width=20 height=24 color=#fac468
rect x=28 y=46 width=20 height=22 color=#f4aa50
rect x=52 y=46 width=20 height=22 color=#f4aa50
rect x=0 y=76 width=100 height=24 color=#6e3e28
circle x=38 y=30 radius=5 color=#ffecbe
circle x=62 y=30 radius=5 color=#ffecbe
line x1=50 y1=14 x2=50 y2=72 width=4 color=#18283a
line x1=24 y1=44 x2=76 y2=44 width=4 color=#18283a


# Song: Drowned Carnation
genre: Grunge
bpm: 72
beatsPerBar: 4
stepsPerBeat: 2

A slow, bruised grunge song in E minor at a heavy crawl. A fingerpicked acoustic opens alone; then a
cello sings the low, worried verse tune over sparse brushes. The chorus slams open - a hard strum,
ride and snare, and a wordless choir behind the cello climbing high. A hushed bridge hands the tune
to the choir over a B7 that will not settle, before two last choruses and a quiet E minor ending.

## Voices
guitar: acousticGuitar 0.5
bass:   uprightBass 0.6
cello:  cello 0.85
pad:    choir 0.4
voices: choir 0.85

## Drums
drums:  0.75

## intro
chords:     Em | C | G | D
guitar @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord4

## verse
chords:     Em | C | G | D | Em | C | G | D
guitar @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord4
bass @E1:   root -  - -  . .  fifth -
cello:      E4  -  - D4  B3  -  -  -
          | C4  -  - B3  G3  -  -  -
          | B3  -  - -   D4  -  -  -
          | A3  -  - -   F#3 -  -  .
          | E4  -  - D4  B3  -  -  -
          | C4  -  - B3  G3  -  E4 -
          | D4  -  - -   B3  -  G3 -
          | F#3 -  - -   -   -  .  .
drums:      kick .  . .     brushSnare .  . .
          | kick .  . kick  brushSnare .  . .

## chorus
chords:      C | G | D | Em | C | G | D | D
guitar @E3:  chord .  chord chord  . chord  chord chord
bass @E1:    root -  root -  fifth -  root -
cello:       G4  -  - -  E4  -  -  -
           | D4  -  - -  B4  -  -  -
           | A4  -  - -  F#4 -  -  -
           | G4  -  - -  -   -  E4 -
           | G4  -  - -  E4  -  G4 -
           | B4  -  - -  D5  -  -  -
           | D5  -  - -  A4  -  -  -
           | F#4 -  - -  -   -  .  .
pad @C4:     chord -  - -  - -  - -
drums:       kick+ride  ride  snare+ride ride  kick+ride kick+ride  snare+ride ride
drums.first: kick+crash ride  snare+ride ride  kick+ride kick+ride  snare+ride ride
drums.last:  kick+ride  ride  snare      ride  snare     snare      lowTom     lowTom

## bridge
chords:     Am | C | Em | B7 | Am | C | Em | B7
guitar @E3: chord1 chord2  chord3 chord2  chord1 chord2  chord3 chord4
bass @E1:   root -  - -  - -  - -
voices:     A4  -  - -  C5  -  -  -
          | E5  -  - -  -   -  D5 -
          | B4  -  - -  G4  -  -  -
          | A4  -  - -  F#4 -  -  -
          | C5  -  - -  A4  -  -  -
          | G4  -  - -  E4  -  -  -
          | E4  -  - -  G4  -  -  -
          | D#4 -  - -  F#4 -  -  .
drums:      kick .  . .  . .  . .

## ending
chords:     C | Em
guitar @E3: chord        -  - -  - -  - -
          | chord+octave -  - -  - -  - -
bass @E1:   root -  - -  - -  - -
pad @C4:    chord -  - -  - -  - -
cello:      G4 -  - -  - -  - -
          | E4 -  - -  - -  - -
drums:      kick+crash .  . .  . .  . .
          | .          .  . .  . .  . .

## Form
intro  soft
verse  soft   rest drums pad
chorus loud
verse  medium rest pad
chorus loud
bridge soft   rest drums
chorus loud
chorus loud
ending soft

## Artwork
background #1e1a28
rect x=0 y=55 width=100 height=45 color=#163040
line x1=50 y1=34 x2=50 y2=100 width=3 color=#467850
circle x=50 y=30 radius=15 color=#c82846
circle x=44 y=26 radius=8 color=#e6506e
circle x=57 y=27 radius=8 color=#e6506e
circle x=50 y=36 radius=7 color=#a01834
rect x=0 y=55 width=100 height=4 color=#285068 opacity=0.6
polygon color=#467850 50,60 64,52 52,66
circle x=30 y=72 radius=2 color=#d2e6f0 opacity=0.5
circle x=70 y=82 radius=3 color=#d2e6f0 opacity=0.5


# Song: Paper Wasp Nest
genre: Folk Rock
bpm: 104
beatsPerBar: 4
stepsPerBeat: 2

A wiry, nervous folk-rock song in D, driven by a low acoustic riff with a sour flat third in it,
doubled by the upright bass like something buzzing in the walls. A fiddle plays the plain, open tune
of the verses and climbs in the chorus; between them the riff returns, and a mandolin takes a fast,
bright solo before two last choruses and a ringing D.

## Voices
guitar:   acousticGuitar 0.55
strum:    acousticGuitar 0.4
bass:     uprightBass 0.65
fiddle:   violin 0.85
mandolin: mandolin 0.8

## Drums
drums:    0.75

## riff
chords:      D5 | D5 | D5 | D5
guitar:      D3 .  D3 F3  G3 -  F3 D3
           | C3 -  A2 -   D3 -  -  .
bass:        D2 .  D2 F2  G2 -  F2 D2
           | C2 -  A1 -   D2 -  -  .
drums:       kick       hihat  snare hihat  kick  kick   snare  hihat
drums.first: kick+crash hihat  snare hihat  kick  kick   snare  hihat
drums.last:  kick       hihat  snare hihat  snare snare  midTom lowTom

## verse
chords:    D | C | G | D | D | C | G | A
strum @C3: chord .  chord chord  . chord  chord chord
bass @E1:  root -  . root  fifth -  . .
fiddle:    F#4 -  A4 -   D5  -  -   -
         | E5  -  -  D5  C5  -  -   -
         | B4  -  -  A4  G4  -  -   .
         | A4  -  -  -   F#4 -  .   .
         | F#4 -  A4 -   D5  -  F#5 -
         | G5  -  -  E5  C5  -  -   -
         | D5  -  -  B4  G4  -  B4  -
         | C#5 -  -  -   A4  -  -   .
drums:     kick hihat  snare hihat  kick hihat  snare hihat

## chorus
chords:      G | A | D | Bm | G | A | D | D
strum @C3:   chord .  chord chord  chord chord  chord chord
guitar @C3:  root -  . .  chord -  . .
bass @E1:    root -  root -  fifth -  root -
fiddle:      D5  -  - -    G5  -  -   -
           | E5  -  - -    C#5 -  A4  -
           | F#5 -  - -    D5  -  -   -
           | D5  -  - C#5  B4  -  -   .
           | D5  -  - -    G5  -  B5  -
           | A5  -  - G5   E5  -  C#5 -
           | D5  -  - -    A4  -  F#4 -
           | D5  -  - -    -   -  .   .
drums:       kick       openHihat  snare hihat  kick  kick   snare  openHihat
drums.first: kick+crash openHihat  snare hihat  kick  kick   snare  openHihat
drums.last:  kick       hihat      snare hihat  snare snare  midTom lowTom

## solo
chords:     D | C | G | D | D | C | G | A
strum @C3:  chord .  chord chord  . chord  chord chord
bass @E1:   root -  root -  fifth -  root -
mandolin:   D5  F#5  A5  F#5  D5 F#5  A5  D6
          | E6  D6   C6  G5   E5 G5   C6  G5
          | D6  B5   G5  B5   D6 B5   G5  D5
          | F#5 -    A5  -    D6 -    -   -
          | A5  A5   F#5 D5   A4 D5   F#5 A5
          | G5  E5   C5  E5   G5 -    E5  -
          | B5  A5   G5  D5   B4 D5   G5  B5
          | C#6 -    A5  -    E5 -    -   .
drums:      kick hihat  snare hihat  kick  kick   snare  hihat
drums.last: kick hihat  snare hihat  snare snare  midTom lowTom

## ending
chords: D5 | D
guitar: D3       .  D3 F3  G3 -  F3 D3
      | D3+A3+D4 -  -  -   -  -  -  -
bass:   D2 .  D2 F2  G2 -  F2 D2
      | D2 -  -  -   -  -  -  -
fiddle: .  .  . .  . .  . .
      | D5 -  - -  - -  - -
drums:  kick       hihat  snare hihat  kick kick  snare hihat
      | kick+crash .      .     .      .    .     .     .

## Form
riff   medium
verse  medium rest mandolin
chorus loud   rest mandolin
riff   medium
verse  medium
chorus loud
solo   loud   rest fiddle
riff   loud
chorus loud
chorus loud
ending

## Artwork
background #e8ce96
rect x=0 y=0 width=100 height=14 color=#c49654
line x1=50 y1=0 x2=50 y2=20 width=3 color=#5a3c1e
circle x=50 y=52 radius=32 color=#aa9678
circle x=50 y=52 radius=24 color=#c8b696
circle x=50 y=52 radius=16 color=#aa9678
circle x=50 y=72 radius=6 color=#3c2c1e
circle x=24 y=82 radius=4 color=#f0b41e
rect x=21 y=81 width=6 height=2 color=#1e1814
circle x=80 y=30 radius=4 color=#f0b41e
rect x=77 y=29 width=6 height=2 color=#1e1814
circle x=76 y=86 radius=3 color=#f0b41e


# Song: Kitchen Radio Waltz
genre: Folk
bpm: 76
beatsPerBar: 3
stepsPerBeat: 2

The album's breath of air: a sweet folk waltz in C major, an unhurried oom-pah-pah of upright bass
and acoustic guitar. The twin wordless voices return to sing a tune you could dance to in socks on a
linoleum floor; a cello plays the little introduction, takes over the tune in the bridge's turn to A
minor, and hums along under the choruses. It closes softly on C, with a triangle.

## Voices
guitar: acousticGuitar 0.45
bass:   uprightBass 0.55
voices: choir 0.85
cello:  cello 0.8

## Drums
drums:  0.7

## intro
chords:     C | Am | F | G
guitar @C3: . .  chord .  chord .
bass @E1:   root  -  . .  . .
          | fifth -  . .  . .
cello:      C4 -  - -  G3 -
          | A3 -  - -  C4 -
          | A3 -  - -  F3 -
          | B3 -  - -  D4 -

## verse
chords:     C | Am | F | G | C | Am | G | C
guitar @C3: . .  chord .  chord .
bass @E1:   root  -  . .  . .
          | fifth -  . .  . .
voices:     E4+C4 -  -     -  G4+E4 -
          | A4+C4 -  -     -  C5+A4 -
          | C5+A4 -  -     -  A4+F4 -
          | B4+G4 -  -     -  D5+B4 -
          | E5+C5 -  -     -  C5+E4 -
          | C5+A4 -  -     -  A4+C4 -
          | G4+B3 -  B4+G4 -  D5+B4 -
          | C5+E4 -  -     -  -     -
drums:      kick .  brushSnare .  brushSnare .

## chorus
chords:     F | G | C | Am | F | G | C | C
guitar @C3: chord .  chord chord  chord chord
bass @E1:   root -  . .  fifth .
          | root -  . .  third .
voices:     A4+F4 -  C5+A4 -  F5+A4 -
          | G5+B4 -  -     -  D5+B4 -
          | E5+C5 -  -     -  C5+E4 -
          | C5+A4 -  -     -  E5+C5 -
          | F5+A4 -  -     -  C5+A4 -
          | D5+B4 -  -     -  B4+G4 -
          | E5+C5 -  -     -  G4+E4 -
          | C5+E4 -  -     -  -     -
cello @C3:  third -  - -  - -
drums:      kick .  brushSnare .  brushSnare+triangle .

## bridge
chords:     Am | Em | F | C | Am | Em | D | G
guitar @C3: chord -  - -  - -
bass @E1:   root -  - -  - -
cello:      A3  -  C4 -  E4 -
          | G4  -  -  -  B3 -
          | A3  -  C4 -  F4 -
          | E4  -  -  -  -  -
          | E4  -  -  -  C4 -
          | B3  -  -  -  G3 -
          | F#3 -  A3 -  D4 -
          | D4  -  -  -  B3 -

## ending
chords:     G | C
guitar @C3: chord        -  - -  - -
          | chord+octave -  - -  - -
bass @E1:   root -  - -  - -
voices:     D5+B4 -  - -  B4+G4 -
          | C5+E4 -  - -  -     -
cello:      G3 -  - -  - -
          | C3 -  - -  - -
drums:      .        .  . .  . .
          | triangle .  . .  . .

## Form
intro  soft
verse  soft   rest drums
verse  medium
chorus loud
intro  soft
bridge soft
verse  medium
chorus loud
chorus loud
ending soft

## Artwork
background #f4e2c4
rect x=0 y=0 width=100 height=10 color=#dc5a46
rect x=0 y=10 width=100 height=6 color=#f4e2c4
rect x=0 y=16 width=100 height=6 color=#dc5a46
rect x=20 y=36 width=60 height=40 color=#3c7878
rect x=26 y=42 width=28 height=28 color=#f0c878
circle x=40 y=56 radius=9 color=#3c7878
circle x=40 y=56 radius=3 color=#f0c878
circle x=68 y=50 radius=5 color=#dc5a46
circle x=68 y=64 radius=5 color=#dc5a46
line x1=70 y1=36 x2=82 y2=20 width=2 color=#283c3c
rect x=0 y=76 width=100 height=24 color=#966446


# Song: Mile Marker Psalm
genre: Folk Rock
bpm: 100
beatsPerBar: 4
stepsPerBeat: 2

The long drive that leads into the album's darkest hour: a folk-rock song in B minor at a steady,
train-like pace. A low acoustic riff starts alone, then the upright bass doubles it. A harmonica
plays the lonesome verse tune over a shaker and brushes, and in the chorus it climbs while a
mandolin chops the backbeats and the wordless voices hum a chord behind it. In the bridge, the
mandolin takes over the tune with shimmering repeated notes that climb back into two last choruses,
and the song comes to rest on a held B minor.

## Voices
guitar:    acousticGuitar 0.5
bass:      uprightBass 0.6
harmonica: harmonica 0.85
mandolin:  mandolin 0.7
pad:       choir 0.4

## Drums
drums:     0.75

## intro
chords:     Bm | Bm | Bm | Bm
guitar:     B2 .  B2 D3  F#3 -  D3 B2
          | B2 .  B2 D3  F#3 -  A3 F#3
bass:       B1 .  B1 D2  F#2 -  D2 B1
          | B1 .  B1 D2  F#2 -  A2 F#2
drums:      kick shaker  .          shaker  kick   shaker  .      shaker
drums.last: kick shaker  brushSnare shaker  lowTom lowTom  midTom brushSnare

## verse
chords:     Bm | G | D | A | Bm | G | Em | F#
guitar @C3: chord .  chord chord  . chord  chord chord
bass @E1:   root -  . root  root -  fifth -
harmonica:  F#4 -  - -    B4  -  D5 -
          | D5  -  - B4   G4  -  -  .
          | A4  -  - -    F#4 -  A4 -
          | C#5 -  - B4   A4  -  -  .
          | F#4 -  - -    B4  -  D5 -
          | G5  -  - F#5  D5  -  B4 -
          | E5  -  - D5   B4  -  -  -
          | A#4 -  - -    C#5 -  -  .
drums:      kick shaker  brushSnare shaker  kick   shaker  brushSnare shaker
drums.last: kick shaker  brushSnare shaker  lowTom lowTom  midTom     brushSnare

## chorus
chords:       G | D | A | Bm | G | D | Em | F#
guitar @C3:   chord .  chord chord  chord chord  chord chord
bass @E1:     root -  root root  fifth -  root root
mandolin @G3: . .  chord .  . .  chord .
pad @B3:      chord -  - -  - -  - -
harmonica:    D5  -  - -    G5  -  -  -
            | F#5 -  - -    -   -  E5 D5
            | E5  -  - -    C#5 -  A4 -
            | B4  -  - -    -   -  .  .
            | D5  -  - -    G5  -  B5 -
            | A5  -  - -    F#5 -  -  -
            | G5  -  - F#5  E5  -  B4 -
            | C#5 -  - -    A#4 -  -  .
drums:        kick+tambourine shaker  brushSnare+tambourine shaker  kick   shaker  brushSnare+tambourine kick
drums.first:  kick+crash      shaker  brushSnare+tambourine shaker  kick   shaker  brushSnare+tambourine kick
drums.last:   kick            shaker  brushSnare            shaker  lowTom lowTom  midTom                brushSnare

## bridge
chords:     Em | Em | Bm | Bm | G | G | F# | F#
guitar @C3: chord -  - -  chord -  - -
bass @E1:   root -  - -  - -  - -
pad @B3:    chord -  - -  - -  - -
mandolin:   B4  B4   B4  B4   E5  E5   E5  E5
          | G5  G5   G5  G5   E5  E5   B4  B4
          | D5  D5   D5  D5   F#5 F#5  F#5 F#5
          | B5  B5   B5  B5   F#5 F#5  D5  D5
          | D5  D5   D5  D5   G5  G5   G5  G5
          | B5  B5   B5  B5   G5  G5   D5  D5
          | C#5 C#5  C#5 C#5  F#5 F#5  F#5 F#5
          | A#5 A#5  A#5 A#5  C#6 C#6  C#6 C#6
drums:      kick .       .    .       .    .     .          .
          | kick .       .    .       kick .     .          .
drums.last: kick shaker  kick shaker  kick kick  brushSnare brushSnare

## ending
chords:     G | Bm
guitar @C3: chord        -  - -  - -  - -
          | chord+octave -  - -  - -  - -
bass @E1:   root -  - -  - -  - -
pad @B3:    chord -  - -  - -  - -
harmonica:  D5 -  - -  - -  - -
          | B4 -  - -  - -  - -
drums:      kick+crash .  . .  . .  . .
          | .          .  . .  . .  . .

## Form
intro  soft   rest bass drums
verse  medium rest drums
chorus loud
intro  medium
verse  medium
chorus loud
bridge soft
chorus loud
chorus loud
ending soft

## Artwork
background #12162c
rect x=0 y=0 width=100 height=52 color=#362848
rect x=0 y=44 width=100 height=8 color=#c85c3c
rect x=0 y=52 width=100 height=48 color=#1c1e28
polygon color=#786e64 46,52 54,52 90,100 10,100
polygon color=#fad25a 49.5,58 50.5,58 51.5,70 48.5,70
polygon color=#fad25a 48,78 52,78 53.5,96 46.5,96
rect x=76 y=62 width=2 height=22 color=#e6e6dc
rect x=72 y=58 width=10 height=7 color=#46965a
circle x=24 y=18 radius=7 color=#fff0c8
circle x=70 y=12 radius=1 color=#ffffff
circle x=86 y=26 radius=1.2 color=#ffffff


# Song: The Lantern in the Pines
genre: Folk
bpm: 76
beatsPerBar: 4
stepsPerBeat: 3

The album's dark heart and its true peak: a murder-ballad in A minor in a slow, rolling
twelve-eight. A fingerpicked guitar circles like a lantern swinging; a fiddle tells the story,
plainly at first, then with a cello leaning in under it. The refrain rises harder each time, the
bridge hands the tune to the cello over a choir and pounding kick, and two last refrains burn out
into a soft, held A minor.

## Voices
guitar: acousticGuitar 0.5
bass:   uprightBass 0.6
fiddle: violin 0.85
cello:  cello 0.6
pad:    choir 0.4

## Drums
drums:  0.75

## intro
chords:     Am | Am | F | E
guitar @E3: chord1 chord2 chord3  chord4 chord3 chord2  chord1 chord2 chord3  chord4 chord3 chord2

## verse
chords:     Am | Am | F | E | Am | Am | F E | Am
guitar @E3: chord1 chord2 chord3  chord4 chord3 chord2  chord1 chord2 chord3  chord4 chord3 chord2
bass @E1:   root - -  - - -  fifth - -  - - -
cello @C3:  root - -  - - -  third - -  - - -
fiddle:     E4 - -  A4  - -  C5  - -  B4 - -
          | A4 - -  -   - -  -   - -  .  . .
          | C5 - -  A4  - -  F4  - -  A4 - -
          | B4 - -  G#4 - -  E4  - -  -  . .
          | E5 - -  D5  - -  C5  - -  B4 - -
          | C5 - -  -   - -  A4  - -  -  . .
          | A4 - -  G4  - -  G#4 - -  B4 - -
          | A4 - -  -   - -  -   - -  .  . .
drums:      kick   . .       brushSnare . .       kick    . .        brushSnare .     .
drums.last: lowTom . lowTom  midTom     . midTom  highTom . highTom  snare      snare snare

## refrain
chords:      Dm | Am | E | Am | Dm | Am | F E | Am
guitar @E3:  chord . .  chord . chord  chord . .  chord . chord
bass @E1:    root - -  . . root  fifth - -  . . fifth
cello @C3:   root - -  - - -  third - -  - - -
pad @A3:     chord - -  - - -  - - -  - - -
fiddle:      F5  - -  -  - -  D5 - -  A4  - -
           | E5  - -  -  - -  A5 - -  -   . .
           | G#5 - -  -  - -  E5 - -  B4  - -
           | C5  - -  -  - -  A4 - -  -   . .
           | A5  - -  -  - -  F5 - -  D5  - -
           | E5  - -  -  - -  C5 - -  E5  - -
           | F5  - -  C5 - -  B4 - -  G#4 - -
           | A4  - -  -  - -  -  - -  -   - -
drums:       kick       . hihat   snare  . hihat   kick    . kick     snare .     hihat
drums.first: kick+crash . hihat   snare  . hihat   kick    . kick     snare .     hihat
drums.last:  lowTom     . lowTom  midTom . midTom  highTom . highTom  snare snare snare

## bridge
chords:     F | C | G | Am | F | C | E | E
guitar @E3: chord . .  chord . chord  chord . .  chord . chord
bass @E1:   root - -  - - -  fifth - -  - - -
pad @A3:    chord - -  - - -  - - -  - - -
cello:      A3  - -  - - -  C4  - -  -  - -
          | E4  - -  - - -  G4  - -  -  - -
          | D4  - -  - - -  B3  - -  -  - -
          | C4  - -  - - -  E4  - -  -  - -
          | F4  - -  - - -  A4  - -  -  - -
          | G4  - -  - - -  E4  - -  -  - -
          | G#4 - -  - - -  B4  - -  -  - -
          | B4  - -  - - -  G#4 - -  E4 - -
drums:      kick   . .       .      . .       kick    . .        .     .     .
          | kick   . .       .      . .       kick    . .        kick  .     kick
drums.last: lowTom . lowTom  midTom . midTom  highTom . highTom  snare snare snare

## ending
chords:     E | Am
guitar @E3: chord        - -  - - -  - - -  - - -
          | chord+octave - -  - - -  - - -  - - -
bass @E1:   root - -  - - -  - - -  - - -
pad @A3:    chord - -  - - -  - - -  - - -
fiddle:     B4 - -  - - -  G#4 - -  - - -
          | A4 - -  - - -  -   - -  - - -

## Form
intro   soft
verse   soft   rest drums cello pad
refrain medium rest pad
verse   medium rest pad
refrain loud
bridge  loud
refrain loud
refrain loud
ending  soft

## Artwork
background #0e1a1e
polygon color=#16302c -5,100 15,20 35,100
polygon color=#1c3c34 60,100 84,10 108,100
polygon color=#122826 25,100 42,38 59,100
circle x=52 y=60 radius=20 color=#ffaa3c opacity=0.35
circle x=52 y=60 radius=11 color=#ffaa3c opacity=0.5
line x1=52 y1=40 x2=52 y2=52 width=1.5 color=#3c3228
rect x=47 y=52 width=10 height=3 color=#3c3228
rect x=48 y=55 width=8 height=10 color=#ffd26e
circle x=52 y=60 radius=2.5 color=#fffadc
rect x=47 y=65 width=10 height=2 color=#3c3228
circle x=82 y=16 radius=1.2 color=#dce6f0


# Song: The Rain Crow Calls Late
genre: Country Grunge
bpm: 92
beatsPerBar: 4
stepsPerBeat: 2

Second-to-last. A dry summer in a farm town, smoke from distant fires hanging over the fields,
everyone waiting on rain that hasn't come. Country-folk in D at a loping pace that never lets up. A
fiddle carries the tune in long, plain bowed lines, leaning on a flat seventh so it never resolves
too sweetly. Fingerpicked guitar, upright bass and brushes carry the verses; the chorus turns to B
minor over a low guitar drone, floor toms and a held cello. A solo, two last choruses, and it stops
on an open D with no third.

## Voices
guitar: acousticGuitar 0.5
drone:  acousticGuitar 0.45
bass:   uprightBass 0.6
fiddle: violin 0.85
cello:  cello 0.6

## Drums
drums:  0.7

## intro
chords:     D | C | G | A
guitar @C3: chord1 chord2  chord3 chord2  chord4 chord2  chord3 chord2
drone @D2:  root+fifth -  - -  - -  - -
bass @E1:   root -  - root  . .  fifth -
fiddle:     A4 -  - -  -  -  F#4 -
          | G4 -  - -  E4 -  -   -
          | D4 -  - -  G4 -  -   -
          | A4 -  - -  -  -  -   -
drums:      kick .  brushSnare .  kick       kick        brushSnare .
drums.last: kick .  brushSnare .  brushSnare brushSnare  lowTom     lowTom

## verse
chords:     D | C | G | D | D | C | G | A
guitar @C3: chord1 chord2  chord3 chord2  chord4 chord2  chord3 chord2
drone @D2:  root+fifth -  - -  - -  - -
bass @E1:   root -  - root  . .  fifth -
fiddle:     .   .  A4 -  D5 -  -  -
          | G4  -  -  -  E4 -  -  -
          | B4  -  -  -  G4 -  -  -
          | F#4 -  -  -  -  -  -  -
          | F#4 -  A4 -  -  -  C5 -
          | C5  -  -  -  G4 -  -  -
          | B4  -  -  -  D5 -  -  -
          | A4  -  -  -  -  -  -  -
drums:      kick .  brushSnare .  kick       kick        brushSnare .
drums.last: kick .  brushSnare .  brushSnare brushSnare  lowTom     lowTom

## chorus
chords:      Bm | G | D | A | Bm | G | Em | A
guitar @E3:  chord -  chord -  chord -  chord chord
drone @D2:   root+fifth -  - root+fifth  - -  root+fifth -
bass @E1:    root -  - root  fifth -  - -
cello @C2:   root -  - -  - -  - -
fiddle:      D5  -  -  -  -   -  B4 -
           | G4  -  -  -  B4  -  -  -
           | A4  -  -  -  F#4 -  -  -
           | E4  -  -  -  -   -  -  -
           | F#4 -  B4 -  D5  -  -  -
           | D5  -  -  -  -   -  B4 -
           | B4  -  -  -  G4  -  -  -
           | E4  -  -  -  -   -  -  -
drums:       kick+ride  ride  snare+ride ride  kick+lowTom ride    snare+ride lowTom
drums.first: kick+crash ride  snare+ride ride  kick+lowTom ride    snare+ride lowTom
drums.last:  kick       ride  snare      ride  lowTom      lowTom  midTom     lowTom

## solo
chords:     D | C | G | D | D | C | G | A
guitar @C3: chord -  chord -  chord -  chord chord
drone @D2:  root+fifth -  - -  - -  - -
bass @E1:   root -  - root  fifth -  - -
fiddle:     A4 -  C5 -  D5  -  -  -
          | E5 -  -  -  C5  -  G4 -
          | B4 -  -  -  D5  -  -  -
          | A4 -  -  -  F#4 -  -  -
          | A4 -  D5 -  F#5 -  -  -
          | E5 -  -  -  C5  -  -  -
          | D5 -  -  -  B4  -  G4 -
          | A4 -  -  -  E4  -  -  -
drums:      kick+ride ride  snare+ride ride  kick+lowTom ride    snare+ride lowTom
drums.last: kick      ride  snare      ride  lowTom      lowTom  midTom     lowTom

## ending
chords:     C | D5
guitar @C3: chord -  - -  - -  - -
drone @D2:  root+fifth -  - -  - -  - -
bass:       C2 -  - -  - -  - -
          | D2 -  - -  - -  - -
cello:      E3 -  - -  - -  - -
          | D3 -  - -  - -  - -
fiddle:     E4 -  - -  G4 -  - -
          | A4 -  - -  -  -  - -
drums:      kick+ride ride  snare+ride ride  kick+lowTom ride  snare+ride lowTom
          | kick+ride .     .          .     .           .     .          .

## Form
intro  medium
verse  medium rest drone
chorus loud
verse  medium
chorus loud
solo   loud
chorus loud
chorus loud
ending medium

## Artwork
background #d67a3c
rect x=0 y=0 width=100 height=30 color=#786468
circle x=20 y=30 radius=16 color=#786468
circle x=62 y=28 radius=20 color=#786468
circle x=76 y=50 radius=9 color=#f05a32
polygon color=#462e22 0,64 40,58 100,62 100,100 0,100
rect x=34 y=50 width=4 height=34 color=#1e1614
line x1=0 y1=70 x2=100 y2=66 width=1.5 color=#1e1614
polygon color=#141012 30,50 36,42 42,44 46,40 44,46 40,50


# Song: Candle for the Last Bus
genre: Folk
bpm: 84
beatsPerBar: 4
stepsPerBeat: 2

The closer, and the way home: a gentle folk song in G, back in the opener's key, at an easy
late-night pace. A cello plays the album's first little figure over a fingerpicked guitar, then the
twin voices sing a lullaby of a tune in close harmony. Brushes and a shaker come in softly, the
cello takes the bridge, one last full chorus swells, and the cello's figure returns before the
voices settle on G.

## Voices
guitar: acousticGuitar 0.45
bass:   uprightBass 0.55
voices: choir 0.85
cello:  cello 0.75

## Drums
drums:  0.7

## intro
chords:     G | Em | C | D
guitar @E3: chord1 chord3  chord2 chord3  chord1 chord3  chord2 chord4
cello:      B3 -  - A3  G3  -  A3 -
          | B3 -  - -   G3  -  -  -
          | C4 -  - B3  G3  -  E3 -
          | A3 -  - -   F#3 -  -  .

## verse
chords:     G | Em | C | G | G | Em | Am | D
guitar @E3: chord1 chord3  chord2 chord3  chord1 chord3  chord2 chord4
bass @E1:   root -  - -  fifth -  - -
voices:     B4+G4  -  -     A4+F#4  G4+B3  -  -      -
          | G4+E4  -  -     -       E4+G3  -  .      .
          | E4+C4  -  G4+E4 -       C5+E4  -  -      -
          | B4+G4  -  -     -       -      -  .      .
          | B4+G4  -  -     A4+F#4  G4+B3  -  A4+F#4 -
          | B4+G4  -  -     -       E5+G4  -  -      -
          | C5+A4  -  -     B4+G4   A4+C4  -  -      -
          | F#4+D4 -  -     -       A4+F#4 -  -      .
drums:      kick .  brushSnare .  kick .  brushSnare shaker

## chorus
chords:     C | G | D | Em | C | G | D | G
guitar @E3: chord .  chord chord  . chord  chord .
bass @E1:   root -  - root  fifth -  - -
voices:     E5+C5  -  - -  C5+E4  -  -      -
          | D5+B4  -  - -  B4+G4  -  -      -
          | A4+F#4 -  - -  F#4+D4 -  A4+F#4 -
          | G4+E4  -  - -  -      -  .      .
          | E5+C5  -  - -  G5+E5  -  -      -
          | D5+B4  -  - -  B4+G4  -  -      -
          | A4+F#4 -  - -  F#4+D4 -  -      -
          | G4+B3  -  - -  -      -  .      .
cello @C3:  third -  - -  fifth -  - -
drums:      kick shaker  brushSnare shaker  kick shaker  brushSnare shaker

## bridge
chords:     Em | Bm | C | G | Em | Bm | Am | D
guitar @E3: chord1 chord3  chord2 chord3  chord1 chord3  chord2 chord4
bass @E1:   root -  - -  - -  - -
cello:      G3  -  - -  B3  -  - -
          | D4  -  - -  B3  -  - -
          | C4  -  - -  E4  -  - -
          | G4  -  - -  D4  -  - -
          | E4  -  - -  G4  -  - -
          | F#4 -  - -  D4  -  - -
          | E4  -  - -  C4  -  - -
          | D4  -  - -  F#4 -  - .

## ending
chords:     C | G
guitar @E3: chord        -  - -  - -  - -
          | chord+octave -  - -  - -  - -
bass @E1:   root -  - -  - -  - -
cello @C3:  third -  - -  - -  - -
          | root  -  - -  - -  - -
voices:     E5+C5 -  - -  - -  - -
          | B4+G4 -  - -  - -  - -

## Form
intro  soft
verse  soft   rest drums
chorus medium rest drums cello
verse  medium
chorus medium
bridge soft
chorus loud
intro  soft
ending soft

## Artwork
background #101630
rect x=0 y=62 width=100 height=38 color=#222c50
circle x=78 y=20 radius=8 color=#faecc8
circle x=82 y=17 radius=7 color=#101630
circle x=46 y=42 radius=22 color=#ffbe50 opacity=0.3
rect x=40 y=44 width=12 height=34 color=#f0e8d6
rect x=40 y=74 width=12 height=4 color=#d2c8b4
line x1=46 y1=44 x2=46 y2=40 width=1 color=#1e1e1e
polygon color=#ffb43c 46,24 50,34 46,40 42,34
polygon color=#ffeca0 46,30 48,35 46,39 44,35
rect x=20 y=78 width=52 height=5 color=#784632
