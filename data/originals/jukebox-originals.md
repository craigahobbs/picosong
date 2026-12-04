# Album: Jukebox Originals

Eight original songs in eight genres, written for the jukebox's instruments - a rock anthem, a
twelve-bar blues, a minuet, a swing tune, a dance track, a reggae groove, a bossa nova, and a funk
workout.

## Artwork
background #102a54
circle x=47 y=70 radius=44 color=#4da3ff opacity=0.16
circle x=47 y=70 radius=40 color=#102a54
circle x=47 y=70 radius=32 color=#4da3ff opacity=0.32
circle x=47 y=70 radius=28.5 color=#102a54
circle x=47 y=70 radius=20 color=#4da3ff opacity=0.6
circle x=47 y=70 radius=16.5 color=#102a54
circle x=47 y=70 radius=10 color=#ffd23f
rect x=53.5 y=16 width=3.5 height=54 color=#ffd23f
polygon color=#ffd23f 53.5,16 57,16 61,22 68,29 72,36 72.5,44 70,52 69,45 66,38 60,33 57,31.5
circle x=26 y=46 radius=2.2 color=#9fd0ff
circle x=33 y=37 radius=1.4 color=#9fd0ff
circle x=72 y=60 radius=1.8 color=#9fd0ff


# Song: Garage Door Anthem
genre: Rock
bpm: 132
beatsPerBar: 4
stepsPerBeat: 2

A loud, hopeful rock song for a band in a garage with the door rolled up. Two overdriven guitars
trade a riff in A minor over a driving bass and drums. The verses hold back, the choruses open up,
and after the bridge the chorus comes around twice before the last chord rings out.

## Voices
bass:   bass 0.5
guitar: overdriveGuitar 0.8
lead:   overdriveGuitar 0.9

## Drums
drums:  1

## bridge
chords:     Am | G | F | G | Am | G | F | G
bass @F1:   root -  -    -  root -     -    -
          | root -  -    -  root -     -    -
          | root -  -    -  root -     -    -
          | root -  root -  root root  root root
guitar @F2: root+fifth -  -          -  root+fifth -           -          -
          | root+fifth -  -          -  root+fifth -           -          -
          | root+fifth -  -          -  root+fifth -           -          -
          | root+fifth -  root+fifth -  root+fifth root+fifth  root+fifth root+fifth
lead:       A5 C6  A5 G5  E5 G5  A5 C6
          | B5 -   G5 -   D5 -   G5 B5
          | A5 -   F5 A5  C6 -   A5 F5
          | G5 -   B5 -   D5 G5  B5 -
          | C6 A5  C6 A5  G5 E5  G5 A5
          | B5 G5  B5 G5  D5 -   .  G5
          | A5 -   C6 -   A5 -   F5 -
          | G5 G5  B5 B5  D5 D5  G5 B5
drums:      kick .      lowTom .      kick  .      lowTom  lowTom
          | kick .      lowTom .      kick  .      midTom  midTom
          | kick .      lowTom .      kick  .      lowTom  lowTom
          | kick snare  kick   snare  snare snare  highTom highTom

## chorus
chords:     C | G | Am | F | C | G | Am | F
bass @F1:   root root  root root  root root  root root
guitar @F2: root+fifth root  root root+fifth  root root  root+fifth root
lead:       C5 -  C5 -  G4 -   E4 -
          | D4 -  G4 -  B4 -   -  -
          | C5 -  C5 -  A4 -   E4 -
          | F4 -  A4 -  C5 -   -  -
          | C5 -  C5 -  G4 -   E4 G4
          | B4 -  B4 -  G4 -   D4 -
          | A4 -  C5 -  A4 -   E4 -
          | F4 -  A4 -  C5 A4  F4 -
drums:      kick+crash hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat openHihat
          | kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat openHihat
          | kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat openHihat
          | kick+hihat hihat  snare+hihat kick+hihat  snare      snare  highTom     lowTom

## intro
chords:     A5 | F5 | C5 | G5
guitar @F2: root+fifth root  root root+fifth  root root  root+fifth root
drums:      hihat .  hihat .  hihat .  hihat .

## outro
chords:      C | G | F | C5
bass @F1:    root root  root root  root root  root root
bass.last:   root -     -    -     -    -     -    -
guitar @F2:  root+fifth         root  root root+fifth  root root  root+fifth root
guitar.last: root+fifth+seventh -     -    -           -    -     -          -
lead:        C5 -  C5 -  G4 -  E4 -
           | D4 -  G4 -  B4 -  -  -
           | C5 -  A4 -  F4 -  A4 -
           | C5 -  -  -  -  -  -  -
drums:       kick+crash hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat openHihat
           | kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat openHihat
           | kick+hihat hihat  snare+hihat kick+hihat  snare      snare  highTom     lowTom
           | kick+crash .      .           .           .          .      .           .

## riff
chords:     A5 | F5 | C5 | G5
bass @F1:   root root  root root  root root  root root
guitar @F2: root+fifth root  root root+fifth  root root  root+fifth root
drums:      kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat hihat
drums.last: kick+hihat hihat  snare+hihat kick+hihat  snare      snare  highTom     lowTom

## verse
chords:     Am | F | C | G | Am | F | C | G
bass @F1:   root root  root root  root root  root root
guitar @F2: root+fifth root  root root+fifth  root root  root+fifth root
lead:       A4 -  A4 C5  -  A4  G4 -
          | A4 -  -  G4  F4 -   -  -
          | G4 -  G4 E4  -  G4  C5 -
          | B4 -  -  G4  D4 -   -  -
          | A4 -  A4 C5  -  A4  G4 -
          | C5 -  -  A4  F4 -   A4 -
          | G4 -  E4 -   G4 -   C5 -
          | B4 -  B4 -   D4 -   -  -
drums:      kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat hihat
          | kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat hihat
          | kick+hihat hihat  snare+hihat kick+hihat  kick+hihat hihat  snare+hihat hihat
          | kick+hihat hihat  snare+hihat kick+hihat  snare      snare  highTom     lowTom

## Form
intro         rest bass lead
riff          rest lead
verse
chorus
riff          rest lead
verse
chorus
bridge
chorus
chorus
outro

## Artwork
background #1b1b22
rect x=15 y=25 width=70 height=62 color=#c23b3b
line x1=15 y1=41 x2=85 y2=41 width=2 color=#1b1b22
line x1=15 y1=56 x2=85 y2=56 width=2 color=#1b1b22
line x1=15 y1=71 x2=85 y2=71 width=2 color=#1b1b22
polygon color=#ffd23f 56,12 34,52 48,52 40,90 70,44 54,44


# Song: Midnight Porch Blues
genre: Blues
bpm: 84
beatsPerBar: 4
stepsPerBeat: 3

A slow twelve-bar blues for a warm night on the porch. An electric guitar sings the tune over a
shuffling bass and drums, while an organ holds the chords. The guitar takes a solo in the middle,
and the tune returns before the ending.

## Voices
bass:   bass 0.6
guitar: electricGuitar 0.85
organ:  organ 0.3

## Drums
cymbal: 0.6
drums:  0.75

## ending
chords: C7
bass:   C2 - -  - - -  - - -  - - -
guitar: C5 - -  - - -  - - -  - - -
organ:  C4+E4+G4+Bb4 - -  - - -  - - -  - - -
drums:  kick+crash . .  . . .  . . .  . . .

## headA
chords:    C7 | C7 | C7 | C7
         | F7 | F7 | C7 | C7
         | G7 | F7 | C7 | G7
bass:      C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | G2 . G2  B2 . B2  D3 . D3  B2 . B2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | G2 . G2  B2 . B2  D3 . D3  B2 . B2
guitar:    C5 - -  Bb4 - G4  F4  - Eb4  E4  - -
         | .  . .  .   . .   .   . G4   Bb4 - C5
         | C5 - -  Bb4 - G4  F4  - Eb4  E4  - -
         | C4 - -  .   . .   .   . .    Eb4 - E4
         | F4 - -  A4  - C5  A4  - F4   Eb4 - -
         | .  . .  .   . .   .   . F4   A4  - C5
         | C5 - -  Bb4 - G4  F4  - Eb4  E4  - -
         | C4 - -  .   . .   .   . .    .   . .
         | D4 - -  F4  - G4  B4  - G4   F4  - -
         | C5 - -  A4  - F4  Eb4 - F4   A4  - -
         | G4 - -  E4  - C4  Eb4 - E4   G4  - -
         | C5 - -  Bb4 - A4  Ab4 - -    G4  - -
organ @C4: chord2+chord4 - -  - - -  - - -  - - -
drums:     kick+hihat . hihat  snare+hihat . hihat  kick+hihat . hihat  snare+hihat . hihat

## headB
chords:    C7 | C7 | C7 | C7
         | F7 | F7 | C7 | C7
         | G7 | F7 | C7 | G7
bass:      C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | G2 . G2  B2 . B2  D3 . D3  B2 . B2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | G2 . G2  B2 . B2  D3 . D3  B2 . B2
guitar:    E4 - G4   -   - A4   G4  - -    .  . .
         | .  . .    Bb4 - C5   Bb4 - G4   -  - .
         | E4 - G4   -   - A4   G4  - -    .  . .
         | .  . .    C5  - Bb4  G4  - Eb4  C4 - -
         | A4 - C5   -   - A4   F4  - -    .  . .
         | .  . .    Eb4 - F4   A4  - C5   -  - .
         | E4 - G4   -   - A4   G4  - -    .  . .
         | .  . .    Bb4 - G4   E4  - C4   -  - .
         | B4 - -    D4  - F4   G4  - B4   -  - .
         | A4 - -    C5  - A4   F4  - Eb4  -  - .
         | C4 - Eb4  E4  - G4   A4  - G4   E4 - C4
         | D4 - -    G4  - B4   -   - G4   -  - .
organ @C4: chord2+chord4 - -  - - -  - - -  - - -
drums:     kick+hihat . hihat  snare+hihat . hihat  kick+hihat . hihat  snare+hihat . hihat

## solo
chords:    C7 | C7 | C7 | C7
         | F7 | F7 | C7 | C7
         | G7 | F7 | C7 | G7
bass:      C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | G2 . G2  B2 . B2  D3 . D3  B2 . B2
         | F2 . F2  A2 . A2  C3 . C3  A2 . A2
         | C2 . C2  E2 . E2  G2 . G2  A2 . G2
         | G2 . G2  B2 . B2  D3 . D3  B2 . B2
guitar:    C6  Bb5 G5  Bb5 G5 F5   G5  F5  Eb5  F5  Eb5 C5
         | Eb5 E5  G5  E5  G5 Bb5  G5  Bb5 C6   -   -   .
         | C6  -   C6  Bb5 -  C6   G5  -   Bb5  G5  -   F5
         | Eb5 -   E5  C5  -  -    .   .   .    G5  -   Bb5
         | C6  A5  F5  A5  F5 Eb5  F5  A5  C6   -   -   .
         | Eb5 -   F5  A5  -  C6   A5  -   F5   Eb5 -   F5
         | G5  -   G5  G5  -  G5   Bb5 -   G5   E5  -   C5
         | Eb5 E5  G5  C6  -  -    .   .   .    .   .   .
         | B5  -   D5  F5  -  G5   B5  -   G5   F5  -   D5
         | C6  -   A5  F5  -  A5   C6  -   A5   F5  -   Eb5
         | E5  G5  C6  E5  G5 C6   Bb5 -   G5   E5  -   C5
         | G5  -   B5  D5  -  F5   G5  -   -    B5  -   -
organ @C4: chord2+chord4 - -  - - -  - - -  - - -
cymbal:    ride . .  . . .  ride . .  . . .
drums:     kick+hihat . hihat  snare+hihat . hihat  kick+hihat . hihat  snare+hihat . hihat

## Form
headA         rest cymbal
headB         rest cymbal
solo
headA         rest cymbal
ending        rest cymbal

## Artwork
background #0f1b3d
circle x=72 y=26 radius=13 color=#f4e9c1
rect x=0 y=66 width=100 height=34 color=#27407a
line x1=10 y1=40 x2=90 y2=40 width=4 color=#f4e9c1
line x1=18 y1=40 x2=18 y2=66 width=3 color=#f4e9c1
line x1=82 y1=40 x2=82 y2=66 width=3 color=#f4e9c1


# Song: Clockwork Minuet
genre: Classical
bpm: 108
beatsPerBar: 3
stepsPerBeat: 2

A minuet in three-four time, as neat as a music box. A harpsichord carries the melody, and a flute
and strings join it. Each strain is played twice, as in any minuet, and the first two return to
close the dance.

## Voices
flute:   flute 1
keys:    harpsichord 0.65
melody:  harpsichord 1
strings: strings 0.5

## A
chords: C | G | C | G | Am | F | G | C
keys:   C3 -  E3+G3 -  E3+G3 -
      | D3 -  G3+B3 -  G3+B3 -
      | C3 -  E3+G3 -  E3+G3 -
      | D3 -  G3+B3 -  G3+B3 -
      | C3 -  E3+A3 -  E3+A3 -
      | F3 -  A3+C4 -  A3+C4 -
      | D3 -  G3+B3 -  G3+B3 -
      | C3 -  E3+G3 -  C3    -
melody: E4 -   G4 -   C5 -
      | B4 -   G4 -   D4 -
      | E4 G4  C5 G4  E4 G4
      | D4 -   -  -   G4 -
      | A4 -   C5 -   A4 -
      | F4 A4  C5 A4  F4 A4
      | G4 -   B4 -   D4 -
      | C4 -   -  -   .  .

## B
chords: G | C | D7 | G | Cmaj7 | F | G7 | C
keys:   D3 -  G3+B3  -  G3+B3  -
      | C3 -  E3+G3  -  E3+G3  -
      | D3 -  F#3+A3 -  F#3+A3 -
      | D3 -  G3+B3  -  G3+B3  -
      | E3 -  G3+C4  -  G3+C4  -
      | F3 -  A3+C4  -  A3+C4  -
      | D3 -  F3+B3  -  F3+B3  -
      | C3 -  E3+G3  -  C3     -
melody: D4  -   G4 -   B4 -
      | C5  -   G4 -   E4 -
      | F#4 -   A4 -   C5 -
      | B4  -   -  -   G4 -
      | C5  B4  C5 G4  E4 G4
      | A4  G4  A4 F4  C5 A4
      | G4  -   F4 -   D4 -
      | C4  -   -  -   .  .

## C
chords:      Am | E | Am | E | Dm | Am | E | Am
flute:       A5  -   C6  -   A5 -
           | G#5 -   B5  -   E5 -
           | A5  B5  C6  B5  A5 E5
           | G#5 -   -   -   E5 -
           | F5  -   A5  -   D5 -
           | E5  -   A5  -   C6 -
           | B5  -   G#5 -   E5 -
           | A5  -   -   -   -  -
keys:        C3 -  E3+A3  -  E3+A3  -
           | E3 -  G#3+B3 -  G#3+B3 -
           | C3 -  E3+A3  -  E3+A3  -
           | E3 -  G#3+B3 -  G#3+B3 -
           | D3 -  F3+A3  -  F3+A3  -
           | E3 -  A3+C4  -  A3+C4  -
           | E3 -  G#3+B3 -  G#3+B3 -
           | C3 -  E3+A3  -  C3     -
strings @D2: root -  - -  - -

## D
chords:      C | G | Am | E | F | Dm | E | Am
flute:       C6  -   G5 -   E5 -
           | D5  -   G5 -   B5 -
           | C6  -   A5 -   E5 -
           | G#5 -   B5 -   -  -
           | A5  C6  A5 F5  A5 C6
           | F5  A5  F5 D5  F5 A5
           | G#5 -   E5 -   B5 -
           | A5  -   -  -   -  -
keys:        C3 -  E3+G3  -  E3+G3  -
           | D3 -  G3+B3  -  G3+B3  -
           | C3 -  E3+A3  -  E3+A3  -
           | E3 -  G#3+B3 -  G#3+B3 -
           | F3 -  A3+C4  -  A3+C4  -
           | D3 -  F3+A3  -  F3+A3  -
           | E3 -  G#3+B3 -  G#3+B3 -
           | C3 -  E3+A3  -  C3     -
strings @D2: root -  - -  - -

## Form
A        rest flute strings
A        rest flute strings
B        rest flute strings
B        rest flute strings
C        rest melody
C        rest melody
D        rest melody
D        rest melody
A        rest flute strings
B        rest flute strings

## Artwork
background #f3ead7
circle x=50 y=50 radius=36 color=#7a5c2e
circle x=50 y=50 radius=30 color=#f9f4e8
line x1=50 y1=50 x2=50 y2=27 width=3 color=#3b2a12
line x1=50 y1=50 x2=66 y2=57 width=3 color=#3b2a12
circle x=50 y=50 radius=4 color=#b8860b


# Song: Blue Lamp Swing
genre: Jazz
bpm: 132
beatsPerBar: 4
stepsPerBeat: 3

An up-tempo swing tune for a small club with a blue lamp over the bandstand. A saxophone and a
vibraphone share the front line over a walking upright bass, a comping piano, and the ride cymbal.
The band plays the head, solos over the same chords, and ends together.

## Voices
bass:  uprightBass 0.6
piano: piano 0.45
sax:   saxophone 0.8
vibes: vibraphone 0.6

## Drums
drums: 0.7

## ending
chords:     Cmaj7 | Am7 | Dm6 | C6
bass:       C2 - -  E2 - -  G2 - -  E2 - -
          | A2 - -  E2 - -  C2 - -  E2 - -
          | D2 - -  F2 - -  G2 - -  B2 - -
          | C2 - -  -  - -  -  - -  -  - -
piano:      E3+B3    - .  . . E3+B3  -     . .  . . .
          | G3+C4    - .  . . G3+C4  -     . .  . . .
          | F3+C4    - .  . . .      F3+B3 - .  . . .
          | E3+A3+D4 - -  - - -      -     - -  - - -
sax:        E4 - G4  B4 - A4  G4 - -   -  - .
          | .  . .   C5 - A4  G4 - E4  -  - C4
          | D4 - F4  A4 - -   B4 - G4  F4 - D4
          | C5 - -   -  - -   -  - -   -  - -
drums:      ride       . .  ride+hihat . ride  ride . .  ride+hihat . ride
drums.last: kick+crash . .  .          . .     .    . .  .          . .

## headA
chords: C6 | Am7 | Dm7 | G7 | Cmaj7 | Am7 | Dm6 | C6
bass:   C2 - -  E2 - -  G2 - -  A2 - -
      | A2 - -  G2 - -  E2 - -  C2 - -
      | D2 - -  F2 - -  A2 - -  F2 - -
      | G2 - -  F2 - -  E2 - -  D2 - -
      | C2 - -  E2 - -  G2 - -  E2 - -
      | A2 - -  E2 - -  C2 - -  E2 - -
      | D2 - -  F2 - -  G2 - -  B2 - -
      | C2 - -  G2 - -  E2 - -  G2 - -
piano:  E3+B3 - .  . . E3+B3  -     . .  . . .
      | G3+C4 - .  . . G3+C4  -     . .  . . .
      | F3+C4 - .  . . F3+C4  -     . .  . . .
      | F3+B3 - .  . . F3+B3  -     . .  . . .
      | E3+B3 - .  . . E3+B3  -     . .  . . .
      | G3+C4 - .  . . G3+C4  -     . .  . . .
      | F3+C4 - .  . . .      F3+B3 - .  . . .
      | E3+A3 - .  . . E3+A3  -     . .  . . .
sax:    E4 - G4  B4 - A4  G4 - -   -  - .
      | .  . .   C5 - A4  G4 - E4  -  - -
      | F4 - A4  C5 - A4  F4 - -   -  - D4
      | F4 - -   D4 - B4  -  - -   -  . G4
      | E4 - G4  B4 - A4  G4 - -   -  - .
      | .  . .   C5 - A4  G4 - E4  -  - C4
      | D4 - F4  A4 - -   B4 - G4  F4 - D4
      | C4 - -   -  - .   .  . .   .  . .
drums:  ride . .  ride+hihat . ride  ride . .  ride+hihat . ride

## headB
chords: F7 | F9 | C7 | C9 | D7 | D9 | G7 | G7
bass:   F2 - -  A2  - -  C3  - -  A2  - -
      | F2 - -  G2  - -  A2  - -  C3  - -
      | C2 - -  E2  - -  G2  - -  E2  - -
      | C2 - -  D2  - -  E2  - -  G2  - -
      | D2 - -  F#2 - -  A2  - -  F#2 - -
      | D2 - -  E2  - -  F#2 - -  A2  - -
      | G2 - -  B2  - -  D3  - -  F3  - -
      | G2 - -  F2  - -  E2  - -  D2  - -
piano:  Eb3+A3 - .  . . Eb3+A3  - . .  . . .
      | Eb3+A3 - .  . . Eb3+A3  - . .  . . .
      | E3+Bb3 - .  . . E3+Bb3  - . .  . . .
      | E3+Bb3 - .  . . E3+Bb3  - . .  . . .
      | F#3+C4 - .  . . F#3+C4  - . .  . . .
      | F#3+C4 - .  . . F#3+C4  - . .  . . .
      | F3+B3  - .  . . F3+B3   - . .  . . .
      | F3+B3  - .  . . F3+B3   - . .  . . .
sax:    A4  - -  C5  - A4   F4  - -   -  - .
      | .   . .  F4  - A4   C5  - A4  F4 - -
      | G4  - -  Bb4 - G4   E4  - -   -  - .
      | .   . .  E4  - G4   Bb4 - G4  E4 - -
      | F#4 - -  A4  - F#4  D4  - -   -  - .
      | .   . .  D4  - F#4  A4  - C5  A4 - -
      | B4  - -  G4  - F4   D4  - -   F4 - G4
      | B4  - -  -   - .    G4  - -   F4 - D4
drums:  ride . .  ride+hihat . ride  ride . .  ride+hihat . ride

## intro
chords: C | Am | G7/D | C
bass:   C2 - -  E2 - -  G2 - -  E2 - -
      | A2 - -  E2 - -  C2 - -  E2 - -
      | D2 - -  F2 - -  G2 - -  B2 - -
      | C2 - -  G2 - -  E2 - -  G2 - -
drums:  ride . .  ride+hihat . ride  ride . .  ride+hihat . ride

## soloA
chords: C6 | Am7 | Dm7 | G7 | Cmaj7 | Am7 | Dm6 | C6
bass:   C2 - -  E2 - -  G2 - -  A2 - -
      | A2 - -  G2 - -  E2 - -  C2 - -
      | D2 - -  F2 - -  A2 - -  F2 - -
      | G2 - -  F2 - -  E2 - -  D2 - -
      | C2 - -  E2 - -  G2 - -  E2 - -
      | A2 - -  E2 - -  C2 - -  E2 - -
      | D2 - -  F2 - -  G2 - -  B2 - -
      | C2 - -  G2 - -  E2 - -  G2 - -
piano:  E3+B3 - .  . . E3+B3  -     . .  . . .
      | G3+C4 - .  . . G3+C4  -     . .  . . .
      | F3+C4 - .  . . F3+C4  -     . .  . . .
      | F3+B3 - .  . . F3+B3  -     . .  . . .
      | E3+B3 - .  . . E3+B3  -     . .  . . .
      | G3+C4 - .  . . G3+C4  -     . .  . . .
      | F3+C4 - .  . . .      F3+B3 - .  . . .
      | E3+A3 - .  . . E3+A3  -     . .  . . .
vibes:  E5 - G5  B5 - C6  B5 - A5  G5 - E5
      | C5 - E5  G5 - A5  C6 - A5  G5 - E5
      | D5 - F5  A5 - C6  A5 - F5  D5 - F5
      | G5 - B5  D5 - F5  E5 - D5  B5 - G5
      | C6 - .   G5 - E5  C6 - .   G5 - E5
      | A5 - C6  A5 - G5  E5 - .   .  . .
      | F5 - A5  C6 - A5  B5 - G5  F5 - D5
      | E5 - C5  -  . .   .  . .   G5 - A5
drums:  ride . .  ride+hihat . ride  ride . .  ride+hihat . ride

## soloB
chords: F7 | F9 | C7 | C9 | D7 | D9 | G7 | G7
bass:   F2 - -  A2  - -  C3  - -  A2  - -
      | F2 - -  G2  - -  A2  - -  C3  - -
      | C2 - -  E2  - -  G2  - -  E2  - -
      | C2 - -  D2  - -  E2  - -  G2  - -
      | D2 - -  F#2 - -  A2  - -  F#2 - -
      | D2 - -  E2  - -  F#2 - -  A2  - -
      | G2 - -  B2  - -  D3  - -  F3  - -
      | G2 - -  F2  - -  E2  - -  D2  - -
piano:  Eb3+A3 - .  . . Eb3+A3  - . .  . . .
      | Eb3+A3 - .  . . Eb3+A3  - . .  . . .
      | E3+Bb3 - .  . . E3+Bb3  - . .  . . .
      | E3+Bb3 - .  . . E3+Bb3  - . .  . . .
      | F#3+C4 - .  . . F#3+C4  - . .  . . .
      | F#3+C4 - .  . . F#3+C4  - . .  . . .
      | F3+B3  - .  . . F3+B3   - . .  . . .
      | F3+B3  - .  . . F3+B3   - . .  . . .
vibes:  C6  - A5   F5 - A5   C6  - A5  F5 - Eb5
      | F5  - .    .  . A5   C6  - .   .  . .
      | Bb5 - G5   E5 - G5   Bb5 - G5  E5 - C5
      | E5  - .    .  . G5   Bb5 - .   .  . .
      | A5  - F#5  D5 - F#5  A5  - C6  A5 - F#5
      | D5  - .    .  . F#5  A5  - .   .  . .
      | G5  - B5   D5 - F5   G5  - B5  -  . G5
      | F5  - .    D5 - .    B5  - .   G5 - .
drums:  ride . .  ride+hihat . ride  ride . .  ride+hihat . ride

## Form
intro         rest piano sax vibes
headA         rest vibes
headA         rest vibes
headB         rest vibes
headA         rest vibes
soloA         rest sax
soloA         rest sax
soloB         rest sax
soloA         rest sax
ending        rest vibes

## Artwork
background #14213d
circle x=50 y=56 radius=32 color=#fca311 opacity=0.25
polygon color=#fca311 36,24 64,24 76,50 24,50
line x1=50 y1=50 x2=50 y2=86 width=3 color=#e5e5e5
line x1=36 y1=87 x2=64 y2=87 width=4 color=#e5e5e5


# Song: Neon Circuit
genre: Electronic
bpm: 128
beatsPerBar: 4
stepsPerBeat: 4

A dance track for a city at night. A plucked synth arpeggio runs over a synth bass and a steady
beat, a pad swells underneath, and a lead synth plays the hook. It builds from a bare intro, falls
away to a break, and rises back into the hook.

## Voices
arp:    synthPluck 0.55
bass:   synthBass 0.65
lead:   synthLead 0.85
pad:    synthPad 0.45

## Drums
cymbal: 0.7
drums:  0.9
hats:   0.6

## break
chords:  Am | F | C | G | Am | F | C | G
arp @D4: chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1
lead:    E5 - - -   -  - A5 -  -  - C6 -  -  - B5 -
       | A5 - - -   -  - F5 -  -  - -  -  A5 - C6 -
       | G5 - - -   -  - E5 -  -  - G5 -  -  - C6 -
       | B5 - - -   -  - G5 -  -  - D5 -  -  - -  -
       | C6 - - B5  -  - A5 -  -  - E5 -  -  - A5 -
       | C6 - - A5  -  - F5 -  -  - -  -  F5 - A5 -
       | C6 - - G5  -  - E5 -  -  - G5 -  C6 - -  -
       | B5 - - -   D5 - -  -  G5 - -  -  B5 - -  -
pad @D3: root+third+fifth - - -  - - - -  - - - -  - - - -
       | chord            - - -  - - - -  - - - -  - - - -
       | chord            - - -  - - - -  - - - -  - - - -
       | chord            - - -  - - - -  - - - -  - - - -

## build
chords:   Am | F | C | G
arp @D4:  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1
bass @C2: . . root -  . . root -  . . root -  . . root -
drums:    kick . . .  kick . . .  kick . . .  kick . . .
hats:     hihat hihat . hihat  hihat hihat . hihat  hihat hihat . hihat  hihat hihat . hihat

## ending
chords: Am
pad:    A2+E3+A3+C4+E4 - - -  - - - -  - - - -  - - - -
drums:  kick+crash . . .  . . . .  . . . .  . . . .

## hook
chords:       Am | F | C | G
arp @D4:      chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1
bass @C2:     . . root -  . . root -  . . root -  . . root -
lead:         A5 - A5 -  . A5 - .  C6 - . A5  - . E5 -
            | F5 - F5 -  . F5 - .  A5 - . F5  - . C6 -
            | G5 - G5 -  . G5 - .  C6 - . G5  - . E5 -
            | G5 - G5 -  . G5 - .  B5 - . D5  - . G5 -
pad @D3:      chord            - - -  - - - -  - - - -  - - - -
pad.first:    root+third+fifth - - -  - - - -  - - - -  - - - -
cymbal:       .     . . .  . . . .  . . . .  . . . .
cymbal.first: crash . . .  . . . .  . . . .  . . . .
drums:        kick . openHihat .  kick+clap . openHihat .  kick . openHihat .  kick+clap . openHihat .
hats:         hihat hihat . hihat  hihat hihat . hihat  hihat hihat . hihat  hihat hihat . hihat

## intro
chords:   A5 | F5 | C5 | G5
bass @C2: . . root -  . . root -  . . root -  . . root -
drums:    kick . . .  kick . . .  kick . . .  kick . . .

## main
chords:   Am | F | C | G | Am | F | C | G
arp @D4:  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1
bass @C2: . . root -  . . root -  . . root -  . . root -
lead:     E5 - - -   -  - A5 -  -  - C6 -  -  - B5 -
        | A5 - - -   -  - F5 -  -  - -  -  A5 - C6 -
        | G5 - - -   -  - E5 -  -  - G5 -  -  - C6 -
        | B5 - - -   -  - G5 -  -  - D5 -  -  - -  -
        | C6 - - B5  -  - A5 -  -  - E5 -  -  - A5 -
        | C6 - - A5  -  - F5 -  -  - -  -  F5 - A5 -
        | C6 - - G5  -  - E5 -  -  - G5 -  C6 - -  -
        | B5 - - -   D5 - -  -  G5 - -  -  B5 - -  -
pad @D3:  root+third+fifth - - -  - - - -  - - - -  - - - -
        | chord            - - -  - - - -  - - - -  - - - -
        | chord            - - -  - - - -  - - - -  - - - -
        | chord            - - -  - - - -  - - - -  - - - -
drums:    kick . openHihat .  kick+clap . openHihat .  kick . openHihat .  kick+clap . openHihat .

## outro
chords:    Am | F | C | G
arp @D4:   chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1
pad @D3:   chord            - - -  - - - -  - - - -  - - - -
pad.first: root+third+fifth - - -  - - - -  - - - -  - - - -
drums:     kick . . .  kick . . .  kick . . .  kick . . .

## riser
chords:    Am | F | C | G
arp @D4:   chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1  chord2 chord1 chord3 chord1
pad @D3:   chord            - - -  - - - -  - - - -  - - - -
pad.first: root+third+fifth - - -  - - - -  - - - -  - - - -
drums:     snare .     .     .      .     .     .     .      snare .     .     .      .     .     .     .
         | snare .     .     .      snare .     .     .      snare .     .     .      snare .     .     .
         | snare .     snare .      snare .     snare .      snare .     snare .      snare .     snare .
         | snare snare snare snare  snare snare snare snare  snare snare snare snare  snare snare snare snare

## Form
intro         rest arp lead pad cymbal hats
build         rest lead pad cymbal
main          rest cymbal hats
hook
hook
main          rest cymbal hats
break         rest bass cymbal drums hats
riser         rest bass lead cymbal hats
hook
hook
main          rest cymbal hats
hook
hook
outro         rest bass lead cymbal hats
ending        rest arp bass lead cymbal hats

## Artwork
background #0b0c1a
line x1=10 y1=30 x2=50 y2=30 width=3 color=#00e5ff
line x1=50 y1=30 x2=50 y2=70 width=3 color=#00e5ff
line x1=50 y1=70 x2=90 y2=70 width=3 color=#00e5ff
line x1=10 y1=60 x2=30 y2=60 width=3 color=#ff2e88
line x1=30 y1=60 x2=30 y2=88 width=3 color=#ff2e88
circle x=50 y=30 radius=5 color=#00e5ff
circle x=30 y=60 radius=5 color=#ff2e88
circle x=90 y=70 radius=5 color=#f8f32b


# Song: Slow Tide
genre: Reggae
bpm: 76
beatsPerBar: 4
stepsPerBeat: 4

A laid-back reggae groove, as unhurried as the tide going out. A steel drum plays the tune over a
deep bass line, the chop of a muted guitar, an organ, and the drums. In the middle the band drops
into a dub section, and then the verse returns.

## Voices
bass:   bass 0.7
guitar: mutedGuitar 0.45
lead:   steelDrum 0.9
organ:  organ 0.25

## Drums
drums:  0.8

## bridge
chords:     Am | F | C | G
bass @C2:   root - . .  . . root third   fifth  - . third   - . root -
bass.first: root - . .  . . root chord2  chord1 - . chord2  - . root -
guitar @D4: . . chord .  . . chord .  . . chord .  . . chord .
lead:       A5 - - -  C6 - - -  A5 - - E5  - - - .
          | F5 - - -  A5 - - -  C6 - - A5  - - - .
          | G5 - - -  E5 - - -  G5 - - C6  - - - .
          | B5 - - -  G5 - - -  D5 - - -   . . . .
organ @D2:  root+fifth     - - -  - - - -  - - - -  - - - -
          | chord3+seventh - - -  - - - -  - - - -  - - - -
drums:      hihat . hihat .  hihat . hihat .  kick+rim . hihat .  hihat . hihat hihat

## dub
chords:   C | F | C | G
bass @C2: root - . .  . . root third  fifth - . third  - . root -
drums:    hihat . hihat .  hihat . hihat .  kick+rim . hihat .  hihat . hihat hihat

## intro
chords:     C | F | C | G
guitar @D4: . . chord .  . . chord .  . . chord .  . . chord .
drums:      hihat . hihat .  hihat . hihat .  kick+rim . hihat .  hihat . hihat hihat

## outro
chords:      C | F | C | C
bass @C2:    root - . .  . . root third  fifth - . third  - . root -
bass.last:   root - - -  - - -    -      -     - - -      - - -    -
guitar @C4:  .                        . chord2+chord3+chord4 .  . . chord2+chord3+chord4 .  . . chord2+chord3+chord4 .  . . chord2+chord3+chord4 .
guitar.last: root+third+fifth+seventh - -                    -  - - -                    -  - - -                    -  - - -                    -
drums:       hihat      . hihat .  hihat . hihat .  kick+rim . hihat .  hihat   .       hihat  hihat
           | hihat      . hihat .  hihat . hihat .  kick+rim . hihat .  hihat   .       hihat  hihat
           | hihat      . hihat .  hihat . hihat .  kick+rim . hihat .  highTom highTom midTom lowTom
           | kick+crash . .     .  .     . .     .  .        . .     .  .       .       .      .

## verse
chords:     C | F | C | G | C | F | C | G
bass @C2:   root - . .  . . root third  fifth - . third  - . root -
guitar @D4: . . chord .  . . chord .  . . chord .  . . chord .
lead:       . . . .  E5 - G5 -   - . A5 -  G5 -  - .
          | . . . .  A5 - C6 -   - . A5 -  F5 -  - .
          | . . . .  G5 - E5 -   - . D5 -  C5 -  - .
          | . . . .  D5 - G5 -   - . B5 -  -  .  . .
          | . . . .  E5 - G5 -   - . C6 -  A5 -  - .
          | . . . .  C6 - A5 -   - . F5 -  A5 -  - .
          | . . . .  G5 - -  E5  - - G5 -  -  E5 - -
          | . . . .  B5 - G5 -   - . D5 -  -  .  . .
organ @B2:  root+fifth  - - -  - - - -  - - - -  - - - -
          | chord1+root - - -  - - - -  - - - -  - - - -
drums:      hihat . hihat .  hihat . hihat .  kick+rim . hihat .  hihat . hihat hihat

## Form
intro         rest bass lead organ
verse
verse
bridge
bridge
dub           rest guitar lead organ
verse
outro         rest lead organ

## Artwork
background #ffd166
circle x=50 y=46 radius=20 color=#ef476f
rect x=0 y=62 width=100 height=38 color=#118ab2
rect x=0 y=76 width=100 height=24 color=#06d6a0 opacity=0.7
line x1=12 y1=69 x2=88 y2=69 width=2 color=#fff4d6


# Song: Verano Azul
genre: Bossa Nova
bpm: 126
beatsPerBar: 4
stepsPerBeat: 2

A bossa nova for a blue summer afternoon. A nylon-string guitar plays the gentle, syncopated chords,
an upright bass moves beneath it, and a flute carries the melody over soft drums.

## Voices
bass:   uprightBass 0.6
flute:  flute 0.8
guitar: guitar 0.6

## Drums
drums:  0.6

## A
chords:     Dm7 | G7 | Cmaj7 | A7 | Dm7 | G7 | Cmaj7 | A7
bass @C2:   root -  - .  fifth  -  - .
          | root -  - .  fifth  -  - .
          | root -  - .  fifth  -  - .
          | root -  - .  chord2 -  - .
flute:      A5  -  -  F5  -  -   A5 -
          | G5  -  -  -   -  F5  -  D5
          | E5  -  -  G5  -  -   B5 -
          | A5  -  -  -   -  G5  -  E5
          | F5  -  -  A5  -  -   C6 -
          | B5  -  -  -   -  G5  -  F5
          | E5  -  -  -   G5 -   -  E5
          | C#5 -  E5 -   G5 -   -  -
guitar @E3: . .  chord1+chord2+chord3 .  . chord1+chord2+chord3  . chord1+chord2+chord3
          | . .  chord1+chord3+chord4 .  . chord1+chord3+chord4  . chord1+chord3+chord4
          | . .  chord1+chord2+chord3 .  . chord1+chord2+chord3  . chord1+chord2+chord3
          | . .  chord1+chord2+chord4 .  . chord1+chord2+chord4  . chord1+chord2+chord4
drums:      kick+shaker+rim shaker  shaker     kick+shaker+rim  kick+shaker shaker      shaker+rim kick+shaker
          | kick+shaker     shaker  shaker+rim kick+shaker      kick+shaker shaker+rim  shaker     kick+shaker

## B
chords:     Am7 | D7 | Dm7 | G7 | Am7 | D7 | Dm7 | G7
bass @D2:   root -  - .  chord1 -  - .
          | root -  - .  fifth  -  - .
          | root -  - .  fifth  -  - .
          | root -  - .  fifth  -  - .
flute:      C6  -  -  A5   -  -   G5 -
          | F#5 -  -  -    -  A5  -  C6
          | A5  -  -  F5   -  -   D5 -
          | B5  -  -  -    -  .   G5 -
          | C6  -  C6 -    A5 -   G5 -
          | A5  -  -  F#5  -  -   D5 -
          | F5  -  -  A5   -  -   C6 -
          | B5  -  -  G5   -  -   -  -
guitar @F3: . .  chord1+chord3+chord4 .  . chord1+chord3+chord4  . chord1+chord3+chord4
          | . .  chord1+chord2+chord3 .  . chord1+chord2+chord3  . chord1+chord2+chord3
          | . .  chord1+chord2+chord3 .  . chord1+chord2+chord3  . chord1+chord2+chord3
          | . .  chord1+chord3+chord4 .  . chord1+chord3+chord4  . chord1+chord3+chord4
drums:      kick+shaker+rim shaker  shaker     kick+shaker+rim  kick+shaker shaker      shaker+rim kick+shaker
          | kick+shaker     shaker  shaker+rim kick+shaker      kick+shaker shaker+rim  shaker     kick+shaker

## ending
chords:      Cmaj7 | Cmaj7 | Cmaj7 | Cmaj7
bass @C2:    root -  - .  fifth -  - .
bass.last:   root -  - -  -     -  - -
flute:       E5 -  - G5  - -  B5 -
           | C6 -  - B5  - -  G5 -
           | E5 -  - G5  - -  B5 -
           | C6 -  - -   - -  -  -
guitar @C3:  .     .  third+fifth+seventh .  . third+fifth+seventh  . third+fifth+seventh
guitar.last: chord -  -                   -  - -                    - -
drums:       kick+shaker+rim shaker  shaker     kick+shaker+rim  kick+shaker shaker      shaker+rim kick+shaker
           | kick+shaker     shaker  shaker+rim kick+shaker      kick+shaker shaker+rim  shaker     kick+shaker
           | kick+shaker+rim shaker  shaker     kick+shaker+rim  kick+shaker shaker      shaker+rim kick+shaker
           | kick+openHihat  .       .          .                .           .           .          .

## intro
chords:    Dm7 | G7 | Cmaj7 | A7
bass @C2:  root -  - .  fifth  -  - .
bass.last: root -  - .  chord2 -  - .
guitar:    . .  F3+A3+C4  .  . F3+A3+C4   . F3+A3+C4
         | . .  F3+B3+D4  .  . F3+B3+D4   . F3+B3+D4
         | . .  E3+G3+B3  .  . E3+G3+B3   . E3+G3+B3
         | . .  E3+G3+C#4 .  . E3+G3+C#4  . E3+G3+C#4
drums:     kick+shaker+rim shaker  shaker     kick+shaker+rim  kick+shaker shaker      shaker+rim kick+shaker
         | kick+shaker     shaker  shaker+rim kick+shaker      kick+shaker shaker+rim  shaker     kick+shaker

## Form
intro         rest flute
A
A
B
A
intro         rest flute
A
B
A
ending

## Artwork
background #8ecae6
circle x=72 y=28 radius=12 color=#ffb703
rect x=0 y=60 width=100 height=40 color=#219ebc
polygon color=#f6e7c1 0,100 0,80 62,100
line x1=26 y1=84 x2=34 y2=46 width=3 color=#3a5a40
polygon color=#3a5a40 34,46 12,42 28,36 50,33 56,45


# Song: Pocket Change
genre: Funk
bpm: 104
beatsPerBar: 4
stepsPerBeat: 4

A funk workout built on a slap bass, tight drums, and percussion. A muted guitar and an electric
piano lock into the groove, the horns take the lead in a section of their own, and the band strips
down for a long break before the horns return.

## Voices
bass:       slapBass 0.75
guitar:     mutedGuitar 0.45
horns:      brass 0.5
keys:       electricPiano 0.6

## Drums
drums:      0.85
percussion: 0.7

## break
chords:     .
drums:      kick . hihat .  clap . hihat .  kick . kick .  clap . hihat hihat
percussion: cowbell . . .  cowbell . . .  cowbell . cowbell .  cowbell . . .

## horns
chords:     Em7 | Em7 | Em7 | Em7
bass:       E2 . . E2  . . D2 E2  . . G2 .  A2 .  G2 .
          | E2 . . E2  . . D2 E2  . . B2 .  A2 G2 E2 D2
guitar @D4: . . chord1+chord3+chord4 .  . . . chord1+chord3+chord4  . chord1+chord3+chord4 . .  . . chord1+chord3+chord4 .
horns:      B4 - - -  . . B4 -  A4 - B4 -  -  - .  .
          | .  . . .  . . .  .  G4 - A4 -  B4 - -  -
          | B4 - - -  . . B4 -  A4 - B4 -  D4 - E4 -
          | G4 - - -  . . .  .  .  . .  .  .  . .  .
drums:      kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  hihat hihat kick+hihat hihat  snare+hihat hihat openHihat .

## intro
chords: Em7 | Em7
bass:   E2 . . E2  . . D2 E2  . . G2 .  A2 .  G2 .
      | E2 . . E2  . . D2 E2  . . B2 .  A2 G2 E2 D2
drums:  kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  hihat hihat kick+hihat hihat  snare+hihat hihat openHihat .

## outro
chords:     Em7 | Em7 | Em7 | Em7
bass:       E2 . . E2  . . D2 E2  . . G2 .  A2 .  G2 .
          | E2 . . E2  . . D2 E2  . . B2 .  A2 G2 E2 D2
          | E2 . . E2  . . D2 E2  . . G2 .  A2 .  G2 .
          | E2 - - -   - - -  -   - - -  -  -  -  -  -
guitar @D4: . . chord1+chord3+chord4 .  . . . chord1+chord3+chord4  . chord1+chord3+chord4 . .  . . chord1+chord3+chord4 .
horns:      B4       - - -  . . B4 -  A4 - B4 -  -  - .  .
          | .        . . .  . . .  .  G4 - A4 -  B4 - -  -
          | B4       - - -  . . B4 -  A4 - B4 -  D4 - E4 -
          | E4+G4+B4 - - -  - - -  -  -  - -  -  -  - -  -
drums:      kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  hihat hihat kick+hihat hihat    snare+hihat hihat  openHihat .
          | kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  hihat hihat kick+hihat hihat    snare+hihat hihat  openHihat .
          | kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  snare snare highTom    highTom  midTom      midTom lowTom    lowTom
          | kick+crash .     .     .      .           .     .     .           .     .     .          .        .           .      .         .

## turn
chords: Am7 | A7 | Em7 | B7
bass:   A2 . . A2  . . G2 A2  . . C3  .  A2 . G2 .
      | A2 . . A2  . . G2 A2  . . E2  .  G2 . A2 B2
      | E2 . . E2  . . D2 E2  . . G2  .  A2 . G2 .
      | B2 . . B2  . . A2 B2  . . F#2 .  A2 . B2 .
guitar: . . C#4+G4+B4 .  . . . C#4+G4+B4  . C#4+G4+B4 . .  . . C#4+G4+B4 .
      | . . C#4+G4+B4 .  . . . C#4+G4+B4  . C#4+G4+B4 . .  . . C#4+G4+B4 .
      | . . D4+G4+B4  .  . . . D4+G4+B4   . D4+G4+B4  . .  . . D4+G4+B4  .
      | . . D#4+A4+B4 .  . . . D#4+A4+B4  . D#4+A4+B4 . .  . . D#4+A4+B4 .
horns:  C5 - -  -  .   . C5 -  B4 - A4 -  -  - . .
      | .  . .  .  .   . .  .  E4 - G4 -  A4 - - -
      | B4 - -  -  .   . B4 -  A4 - G4 -  E4 - - -
      | B4 - A4 -  F#4 - -  -  B4 - -  -  .  . . .
drums:  kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  hihat hihat kick+hihat hihat  snare+hihat hihat openHihat .

## verse
chords:     Em7 | Em7 | Em7 | Em7
bass:       E2 . . E2  . . D2 E2  . . G2 .  A2 .  G2 .
          | E2 . . E2  . . D2 E2  . . B2 .  A2 G2 E2 D2
keys:       E5 - G5 -  A5 - .  G5  -  . E5 -  .  . .  .
          | .  . .  .  B5 - A5 -   G5 - E5 -  D5 - E5 -
          | E5 - G5 -  A5 - .  B5  -  . A5 -  G5 - .  .
          | A5 - G5 -  E5 - .  .   .  . .  .  .  . .  .
drums:      kick+hihat hihat hihat hihat  snare+hihat hihat hihat kick+hihat  hihat hihat kick+hihat hihat  snare+hihat hihat openHihat .
percussion: highConga . . lowConga  . . highConga .  . highConga lowConga .  highConga . lowConga lowConga

## Form
intro        rest guitar horns keys percussion
intro        rest guitar horns keys percussion
verse        rest guitar horns
verse        rest guitar horns
horns        rest keys percussion
horns        rest keys percussion
turn         rest keys percussion
turn         rest keys percussion
verse        rest guitar horns
verse        rest guitar horns
break        rest bass guitar horns keys
break        rest bass guitar horns keys
break        rest bass guitar horns keys
break        rest bass guitar horns keys
horns        rest keys percussion
horns        rest keys percussion
turn         rest keys percussion
turn         rest keys percussion
outro        rest keys percussion

## Artwork
background #3d1f5c
circle x=38 y=58 radius=19 color=#ffc857
circle x=38 y=58 radius=13 color=#e9a23b
circle x=66 y=38 radius=14 color=#ffc857
circle x=66 y=38 radius=9 color=#e9a23b
circle x=78 y=72 radius=8 color=#ffe9a8
