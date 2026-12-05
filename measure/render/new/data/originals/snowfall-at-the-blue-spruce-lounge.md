# Album: Snowfall at the Blue Spruce Lounge
prompt: Create a Christmas jazz album - late-50's pre-bop - sax, piano, standup bass, drums
model: claude-fable-5-2

One quartet, one room, one night - December the twenty-fourth, with the snow coming down past the
neon and nobody in a hurry to go home. A tenor saxophone, a piano, a standup bass, and a drum kit
with a strap of sleigh bells hung on the hi-hat stand: that is the whole band, and they play the
season the way they play everything else - swinging, a little blue, and warm at the edges.

"Tinsel on the Ride Cymbal" opens the set at a bright, easy swing, the piano ringing like bells
before the saxophone strolls in with the tune. "Three Flakes to the Bar" is a minor-key waltz for
the snow outside the window, turning to major for a moment as if a door had opened onto a lit room.
"Twelve Bars Before Midnight" is the fast one - a blues, taken at a run, with the bass given a
chorus to itself and the drums four bars to say their piece. "Last Candle, Last Call" closes the
night: a slow ballad, the saxophone and the piano alone at first, and one long last chord while the
chairs go up on the tables.

## Artwork
background #0e1a3a
rect x=0 y=0 width=100 height=62 color=#13265a
circle x=72 y=24 radius=15 color=#f6e7b0
circle x=66 y=20 radius=13 color=#13265a
circle x=14 y=12 radius=1 color=#ffffff
circle x=30 y=26 radius=1 color=#ffffff
circle x=44 y=9 radius=1 color=#ffffff
circle x=90 y=48 radius=1 color=#ffffff
circle x=8 y=40 radius=1 color=#ffffff
circle x=54 y=38 radius=1 color=#ffffff
polygon color=#e9eef7 0,70 28,58 60,68 100,56 100,100 0,100
polygon color=#c9d6ea 0,84 40,74 100,86 100,100 0,100
polygon color=#0f5a48 34,30 50,54 18,54
polygon color=#0f5a48 34,42 54,68 14,68
polygon color=#0f5a48 34,54 58,82 10,82
rect x=31 y=82 width=6 height=8 color=#5a3320
polygon color=#f2b632 34,22 36,28 42,28 37,32 39,38 34,34 29,38 31,32 26,28 32,28
circle x=27 y=62 radius=2 color=#d8323c
circle x=42 y=74 radius=2 color=#f2b632
circle x=22 y=76 radius=2 color=#f2b632
circle x=38 y=50 radius=1 color=#d8323c


# Song: Tinsel on the Ride Cymbal
genre: Swing Jazz
bpm: 148
beatsPerBar: 4
stepsPerBeat: 3

The opener - a bright, medium-up swinger in F that sets the quartet's sound. The piano rings a high,
bell-like figure over sleigh bells, and then the saxophone strolls in with a bouncing, three-note
tune over a walking bass and a ride cymbal. The first chorus is played without the piano's chords,
the bridge stretches out into long notes, and then the saxophone takes two solo choruses that climb
to the top of the horn. The piano answers with a chorus of its own, the drums take four bars alone,
and the tune comes back loud, with a tag and a last run up the keys.

## Voices
sax:        saxophone 0.9
pianoRight: piano 0.75
piano:      piano 0.4
bass:       uprightBass 0.6

## Drums
drums:      0.75
sleigh:     0.4

## intro
chords:     Fmaj7 D7 | Gm7 C7 | Fmaj7 D7 | Gm7 C7
pianoRight: C6 . A5   C6 . .  C6 . A5   C6  . .
          | D6 . Bb5  D6 . .  C6 . Bb5  G5  . .
          | C6 . A5   C6 . .  C6 . A5   F#5 . .
          | G5 . Bb5  D6 . .  E6 . .    .   . .
piano @C3:  chord . .  . . chord  chord . .  . . .
bass:       F2 - -  A2  - -  D2 - -  F#2 - -
          | G2 - -  Bb2 - -  C3 - -  E2  - -
          | F2 - -  A2  - -  D2 - -  F#2 - -
          | G2 - -  D2  - -  C2 - -  E2  - -
drums:      kick+ride . .  ride+hihat . ride   ride . .      ride+hihat . ride
drums.last: ride      . .  snare      . snare  .    . snare  lowTom     . kick
sleigh:     tambourine . .  tambourine . tambourine  tambourine . .  tambourine . tambourine

## headA
chords:     Fmaj7 | Dm7 | Gm7 | C7 | Am7 D7 | Gm7 C7 | Fmaj7 D7 | Gm7 C7
sax:        A4  - C5   .  . D5  C5  - -    A4  - .
          | F4  - A4   .  . C5  A4  - -    -   - .
          | Bb4 - D5   .  . F5  D5  - -    Bb4 - .
          | G4  - Bb4  .  . C5  E5  - -    -   . .
          | E5  - C5   A4 - .   F#4 - A4   C5  - .
          | D5  - Bb4  G4 - .   E4  - G4   Bb4 - .
          | A4  - -    -  . C5  A4  - F#4  -   - .
          | G4  - -    -  . .   .   . .    .   . .
piano @C3:  chord - .  .     . chord  - . .      . . .
          | .     . .  chord . .      . . chord  - . .
bass:       F2 - -  A2  - -  C3 - -  A2  - -
          | D2 - -  F2  - -  A2 - -  Ab2 - -
          | G2 - -  Bb2 - -  D3 - -  Db3 - -
          | C3 - -  Bb2 - -  G2 - -  Ab2 - -
          | A2 - -  E2  - -  D2 - -  F#2 - -
          | G2 - -  Bb2 - -  C3 - -  E2  - -
          | F2 - -  A2  - -  D2 - -  F#2 - -
          | G2 - -  D2  - -  C2 - -  E2  - -
drums:      kick+ride . .  ride+hihat . ride   ride . .      ride+hihat . ride
drums.last: ride      . .  snare      . snare  .    . snare  lowTom     . kick

## bridge
chords:     Cm7 | F7 | Bbmaj7 | Bbmaj7 | Dm7 | G7 | Gm7 | C7
sax:        G5  - -    -  - Eb5  -   - -   C5 - .
          | Eb5 - -    -  . C5   A4  - -   -  . .
          | D5  - F5   -  - D5   Bb4 - -   -  - .
          | .   . .    A4 - Bb4  D5  - F5  -  - .
          | A5  - -    -  - F5   -   - -   D5 - .
          | F5  - -    -  . D5   B4  - -   -  . .
          | D5  - Bb4  G4 - Bb4  D5  - F5  -  - .
          | E5  - -    -  - -    .   . .   .  . .
piano @C3:  chord - -  - - .  . . chord  - . .
bass:       C2  - -  Eb2 - -  G2 - -  Gb2 - -
          | F2  - -  A2  - -  C3 - -  A2  - -
          | Bb2 - -  D3  - -  F3 - -  D3  - -
          | Bb2 - -  F2  - -  D2 - -  Eb2 - -
          | D2  - -  F2  - -  A2 - -  Ab2 - -
          | G2  - -  B2  - -  D3 - -  Ab2 - -
          | G2  - -  Bb2 - -  D3 - -  Db3 - -
          | C3  - -  Bb2 - -  G2 - -  E2  - -
drums:      ride . .  ride+hihat . ride  ride  . .      ride+rim . ride
drums.last: ride . .  ride+hihat . ride  snare . snare  snare    . kick

## saxSolo1
chords:    Fmaj7 | Dm7 | Gm7 | C7 | Am7 D7 | Gm7 C7 | Fmaj7 D7 | Gm7 C7
sax:       .   . .    A4 - C5   E5  - D5   C5 - A4
         | F4  - A4   D5 - -    -   . .    .  . C5
         | D5  - Bb4  G4 - Bb4  D5  - F5   -  - D5
         | E5  - -    -  . C5   Bb4 - G4   E4 - .
         | .   . E5   -  - C5   D5  - C5   A4 - F#4
         | G4  - Bb4  D5 - .    .   . E5   G5 - -
         | F5  - C5   A4 - .    A5  - F#5  D5 - C5
         | Bb4 - -    -  - .    .   . .    .  . .
piano @C3: chord - .  .     . chord  - . .      . . .
         | .     . .  chord . .      . . chord  - . .
bass:      F2 - -  A2  - -  C3 - -  A2  - -
         | D2 - -  F2  - -  A2 - -  Ab2 - -
         | G2 - -  Bb2 - -  D3 - -  Db3 - -
         | C3 - -  Bb2 - -  G2 - -  Ab2 - -
         | A2 - -  E2  - -  D2 - -  F#2 - -
         | G2 - -  Bb2 - -  C3 - -  E2  - -
         | F2 - -  A2  - -  D2 - -  F#2 - -
         | G2 - -  D2  - -  C2 - -  E2  - -
drums:     kick+ride . .  ride+hihat . ride  ride . .      ride+hihat . ride
         | ride      . .  ride+hihat . ride  ride . snare  ride+hihat . ride

## saxSolo2
chords:      Fmaj7 | Dm7 | Gm7 | C7 | Am7 D7 | Gm7 C7 | Fmaj7 D7 | Gm7 C7
sax:         C5  - E5   F5 - A5  -   - -    .   . G5
           | F5  - D5   A4 - F5  -   - D5   -   . .
           | .   . G5   -  - F5  D5  - Bb4  D5  - F5
           | G5  - Bb5  -  - G5  E5  - C5   .   . .
           | C6  - -    A5 - E5  D6  - -    C6  - A5
           | Bb5 - G5   D5 - .   Bb5 - G5   E5  - .
           | F5  - -    -  . A4  C5  - A4   F#4 - .
           | G4  - -    .  . .   .   . .    .   . .
piano @C3:   chord - .      . . chord  - . .      chord . .
           | .     . chord  - . .      . . chord  -     . .
bass:        F2 - -  A2  - -  C3 - -  A2  - -
           | D2 - -  F2  - -  A2 - -  Ab2 - -
           | G2 - -  Bb2 - -  D3 - -  Db3 - -
           | C3 - -  Bb2 - -  G2 - -  Ab2 - -
           | A2 - -  E2  - -  D2 - -  F#2 - -
           | G2 - -  Bb2 - -  C3 - -  E2  - -
           | F2 - -  A2  - -  D2 - -  F#2 - -
           | G2 - -  D2  - -  C2 - -  E2  - -
drums:       kick+ride  . .  ride+hihat . ride   ride . .      ride+hihat . ride
           | ride       . .  ride+hihat . ride   ride . snare  ride+hihat . kick
drums.first: kick+crash . .  ride+hihat . ride   ride . .      ride+hihat . ride
drums.last:  ride       . .  snare      . snare  .    . snare  lowTom     . kick

## pianoSoloA
chords:     Fmaj7 | Dm7 | Gm7 | C7 | Am7 D7 | Gm7 C7 | Fmaj7 D7 | Gm7 C7
pianoRight: A5     . G5  F5 . E5  C5     . A4   .  . .
          | .      . F5  E5 . D5  A4     . .    D5 . .
          | Bb5    . A5  G5 . F5  D5     . Bb4  .  . .
          | .      . G5  E5 . C5  Bb4    . .    C5 . .
          | E5+A5  . .   .  . C5  D5+F#5 . .    .  . A4
          | Bb4    . D5  G5 . .   .      . E5   C5 . Bb4
          | A4     . C5  F5 . A5  F#5    . D5   C5 . A4
          | G4+Bb4 . .   .  . .   E4+Bb4 . .    .  . .
piano @C3:  chord . .  . . .  .     . .  . . .
          | .     . .  . . .  chord . .  . . .
bass:       F2 - -  A2  - -  C3 - -  A2  - -
          | D2 - -  F2  - -  A2 - -  Ab2 - -
          | G2 - -  Bb2 - -  D3 - -  Db3 - -
          | C3 - -  Bb2 - -  G2 - -  Ab2 - -
          | A2 - -  E2  - -  D2 - -  F#2 - -
          | G2 - -  Bb2 - -  C3 - -  E2  - -
          | F2 - -  A2  - -  D2 - -  F#2 - -
          | G2 - -  D2  - -  C2 - -  E2  - -
drums:      ride . .  ride+hihat . ride  ride . .  ride+hihat . ride

## pianoSoloB
chords:     Cm7 | F7 | Bbmaj7 | Bbmaj7 | Dm7 | G7 | Gm7 | C7
pianoRight: G5     . .   Eb5 . G5   Bb5   . .    .   . G5
          | A5     . F5  Eb5 . C5   A4    . .    .   . .
          | .      . D5  F5  . A5   Bb5   . .    A5  . F5
          | D5     . .   .   . F5   D5    . Bb4  .   . .
          | A5     . .   F5  . A5   C6    . .    .   . A5
          | B5     . G5  F5  . D5   B4    . .    .   . .
          | .      . D5  G5  . Bb5  D6    . .    Bb5 . G5
          | E5+Bb5 . .   .   . .    E5+C6 . .    .   . .
piano @C3:  chord . .  . . .  .     . .  . . .
          | .     . .  . . .  chord . .  . . .
bass:       C2  - -  Eb2 - -  G2 - -  Gb2 - -
          | F2  - -  A2  - -  C3 - -  A2  - -
          | Bb2 - -  D3  - -  F3 - -  D3  - -
          | Bb2 - -  F2  - -  D2 - -  Eb2 - -
          | D2  - -  F2  - -  A2 - -  Ab2 - -
          | G2  - -  B2  - -  D3 - -  Ab2 - -
          | G2  - -  Bb2 - -  D3 - -  Db3 - -
          | C3  - -  Bb2 - -  G2 - -  E2  - -
drums:      ride . .  ride+hihat . ride  ride . .  ride+rim . ride

## break
chords: C7 | C7 | C7 | C7
drums:  kick    . .        snare   . snare   .      . snare   snare      . .
      | highTom . highTom  midTom  . midTom  lowTom . lowTom  kick       . .
      | snare   . .        snare   . snare   kick   . snare   .          . snare
      | snare   . snare    highTom . midTom  lowTom . lowTom  kick+crash . .

## tag
chords:     Gm7 C7 | Am7 D7 | Gm7 C7 | Fmaj7
sax:        D5 - Bb4  G4 - .   E4  - G4  Bb4 - .
          | E5 - C5   A4 - .   F#4 - A4  C5  - .
          | D5 - Bb4  G4 - .   E5  - G5  Bb5 - .
          | A5 - -    -  - F5  -   - -   .   . .
piano @C3:  chord . .  . . chord  chord . .  . . .
bass:       G2 - -  Bb2 - -  C3 - -  E2  - -
          | A2 - -  E2  - -  D2 - -  F#2 - -
          | G2 - -  Bb2 - -  C3 - -  E2  - -
          | F2 - -  C2  - -  F2 - -  .   . .
drums:      kick+ride . .  ride+hihat . ride  ride  . .  ride+hihat . ride
drums.last: kick+ride . .  ride+hihat . .     snare . .  .          . .
sleigh:     tambourine . .  tambourine . tambourine  tambourine . .  tambourine . tambourine

## ending
chords:     Fmaj9 | Fmaj9
sax:        E5 - -  - - -  - - -  - - -
          | -  - -  - - -  - - -  . . .
pianoRight: F4 . A4  C5 . E5  G5 . A5  C6 . .
          | F6 - -   -  - -   -  - -   -  - -
piano @C3:  chord - -  - - -  - - -  - - -
          | -     - -  - - -  - - -  - - -
bass:       F2 - -  - - -  - - -  - - -
          | -  - -  - - -  - - -  - - -
drums:      kick+crash . .  . . .  . . .  . . .
          | .          . .  . . .  . . .  . . .
sleigh:     tambourine . .  tambourine . .  tambourine . .  tambourine . .
          | tambourine . .  .          . .  .          . .  .          . .

## Form
intro      medium
headA      soft   rest piano
headA      medium
bridge     medium
headA      loud
saxSolo1   medium
saxSolo2   loud
pianoSoloA medium
pianoSoloB medium
break      loud
headA      loud
bridge     medium
headA      loud
tag        loud
ending     medium


# Song: Three Flakes to the Bar
genre: Jazz Waltz
bpm: 138
beatsPerBar: 3
stepsPerBeat: 3

The second tune turns down the lights - a lilting jazz waltz in D minor, for the snow falling past
the window. The piano drops single high notes like flakes over a two-chord vamp, and the saxophone
floats the tune over the bar lines in long, tied notes. The middle section turns to F major and
brightens, as if a door had opened onto a warm room, before the minor tune returns. The saxophone
solos over the minor chords, the piano over the major ones, and the song settles onto a rocking
two-chord vamp and a held minor ninth.

## Voices
sax:        saxophone 0.85
pianoRight: piano 0.7
piano:      piano 0.4
bass:       uprightBass 0.6

## Drums
drums:      0.7
sleigh:     0.35

## intro
chords:     Dm7 | Dm7 | Em7b5 | A7 | Dm7 | Dm7 | Em7b5 | A7
pianoRight: .   . .  A5  . .  D6  . .
          | F6  . .  .   . .  D6  . .
          | .   . .  G5  . .  Bb5 . .
          | C#6 . .  .   . .  A5  . .
          | .   . .  A5  . .  D6  . .
          | F6  . .  E6  . .  D6  . .
          | .   . .  Bb5 . .  G5  . .
          | E5  . .  .   . .  .   . .
piano @C3:  . . .  chord - .  . . .
bass @D2:   root - -  . . .  fifth - -
drums:      kick . .  hihat . .  hihat . .
sleigh:     tambourine . .  . . .  . . .

## headA
chords:     Dm7    | Dm7    | Gm7 | Gm7
          | Em7b5  | A7     | Dm7 | Dm7
          | Bbmaj7 | Bbmaj7 | Gm7 | Gm7
          | Em7b5  | A7     | Dm7 | A7
sax:        A4  - -  -  - -  D5  - -
          | F5  - -  -  - -  E5  - D5
          | Bb4 - -  -  - -  -   - -
          | -   - -  .  . .  G4  - Bb4
          | D5  - -  -  - -  E5  - -
          | C#5 - -  -  - -  A4  - -
          | D5  - -  -  - -  -   - -
          | -   - -  .  . .  .   . .
          | D5  - -  -  - -  F5  - -
          | A5  - -  -  - -  G5  - F5
          | D5  - -  -  - -  -   - -
          | -   - -  .  . .  Bb4 - D5
          | G5  - -  -  - -  E5  - -
          | C#5 - -  E5 - -  G5  - -
          | F5  - -  -  - -  -   - -
          | E5  - -  -  - .  .   . .
piano @C3:  . . .  chord - .  .     . .
          | . . .  chord - .  chord - .
bass @D2:   root - -  .     . .  fifth - -
          | root - -  third - -  fifth - -
drums:      kick . .  ride+hihat . ride   ride       . .
          | kick . .  ride+hihat . .      ride+hihat . ride
drums.last: kick . .  snare      . snare  snare      . .

## bridge
chords:     Fmaj7 | Fmaj7 | Gm7    | C7
          | Am7   | D7    | Gm7    | C7
          | Fmaj7 | Fmaj7 | Bbmaj7 | Bbmaj7
          | Gm7   | Gm7   | Em7b5  | A7
sax:        C5  - -  A4  - -  C5 - -
          | E5  - -  -   - -  C5 - -
          | D5  - -  Bb4 - -  D5 - -
          | E5  - -  -   - -  G5 - -
          | E5  - -  C5  - -  E5 - -
          | F#5 - -  -   - -  A5 - -
          | G5  - -  -   - .  F5 - D5
          | E5  - -  -   - -  .  . .
          | A5  - -  -   - -  G5 - F5
          | E5  - -  C5  - -  A4 - -
          | D5  - -  -   - -  F5 - -
          | A5  - -  -   - -  -  - -
          | G5  - -  F5  - -  D5 - -
          | Bb4 - -  -   - -  -  - -
          | Bb4 - .  D5  - -  E5 - -
          | C#5 - -  -   - -  .  . .
piano @C3:  chord - -  .     . .  chord - .
          | .     . .  chord - .  .     . .
bass @D2:   root - -  third - -  fifth - -
          | root - -  fifth - -  third - -
drums:      kick . .  ride+hihat . ride   ride       . ride
          | kick . .  ride+hihat . ride   ride+hihat . .
drums.last: kick . .  snare      . snare  snare      . snare

## saxSolo
chords:     Dm7    | Dm7    | Gm7 | Gm7
          | Em7b5  | A7     | Dm7 | Dm7
          | Bbmaj7 | Bbmaj7 | Gm7 | Gm7
          | Em7b5  | A7     | Dm7 | A7
sax:        .   . .    D5  - F5   A5 - -
          | -   - G5   F5  - D5   A4 - -
          | Bb4 - D5   G5  - -    -  - F5
          | D5  - -    Bb4 - -    .  . .
          | .   . E5   G5  - Bb5  -  - G5
          | E5  - C#5  A4  - C#5  E5 - G5
          | F5  - -    -   - D5   -  - -
          | .   . .    .   . .    A4 - D5
          | F5  - -    D5  - F5   A5 - -
          | -   - F5   D5  - Bb4  D5 - -
          | G5  - Bb5  -   - G5   D5 - -
          | .   . .    Bb4 - D5   F5 - G5
          | Bb5 - -    -   - G5   E5 - D5
          | C#5 - E5   G5  - -    E5 - C#5
          | D5  - -    -   - -    -  - -
          | .   . .    .   . .    .  . .
piano @C3:  . . .      chord - .  .     . .
          | . . chord  -     . .  chord - .
bass @D2:   root - -  third - -  fifth - -
          | root - -  fifth - -  third - -
drums:      kick . .  ride+hihat . ride   ride       . .
          | kick . .  ride+hihat . .      ride+hihat . ride
drums.last: kick . .  snare      . snare  snare      . .

## pianoSolo
chords:     Fmaj7 | Fmaj7 | Gm7    | C7
          | Am7   | D7    | Gm7    | C7
          | Fmaj7 | Fmaj7 | Bbmaj7 | Bbmaj7
          | Gm7   | Gm7   | Em7b5  | A7
pianoRight: A5    . .   C6  . A5   F5    . .
          | E5    . .   .   . C5   E5    . G5
          | Bb5   . .   G5  . .    D5    . F5
          | E5    . .   G5  . Bb5  C6    . .
          | .     . .   E5  . G5   A5    . C6
          | D6    . .   C6  . A5   F#5   . .
          | G5    . .   .   . Bb5  D6    . Bb5
          | G5    . .   E5  . .    .     . .
          | F5+A5 . .   .   . .    E5+G5 . .
          | C5+F5 . .   .   . .    A4+C5 . .
          | D5    . F5  A5  . .    Bb5   . .
          | D6    . .   .   . A5   F5    . D5
          | Bb4   . D5  G5  . .    F5    . D5
          | Bb4   . .   G4  . .    .     . .
          | E5    . G5  Bb5 . .    D6    . .
          | C#6   . .   A5  . E5   C#5   . .
piano @C3:  chord - -  . . .  . . .
bass @D2:   root - -  third - -  fifth - -
          | root - -  fifth - -  third - -
drums:      kick . .  ride+hihat . ride   ride  . .
drums.last: kick . .  snare      . snare  snare . snare

## tag
chords:    Dm7 | Gm7 | Dm7 | Gm7 | Dm7 | Gm7 | Dm7 | Gm7
sax:       A4  - -  -  - -  D5 - -
         | F5  - -  -  - -  D5 - -
         | A4  - -  -  - -  D5 - -
         | Bb4 - -  -  - -  -  - -
         | A4  - -  -  - -  D5 - -
         | F5  - -  -  - -  G5 - -
         | A5  - -  -  - -  -  - .
         | G5  - -  F5 - -  D5 - -
piano @C3: . . .  chord - .  chord - .
bass @D2:  root - -  . . .  fifth - -
drums:     kick . .  ride+hihat . ride  ride . .
sleigh:    tambourine . .  . . .  . . .

## ending
chords:     Dm9 | Dm9
sax:        E5 - -  - - -  - - -
          | -  - -  - - -  - - .
pianoRight: D5 . F5  A5 . C6  E6 . .
          | .  . .   .  . .   .  . .
piano @C3:  chord - -  - - -  - - -
          | -     - -  - - -  - - -
bass:       D2 - -  - - -  - - -
          | -  - -  - - -  - - -
drums:      kick+ride . .  . . .  . . .
          | .         . .  . . .  . . .
sleigh:     tambourine . .  tambourine . .  tambourine . .
          | tambourine . .  .          . .  .          . .

## Form
intro     soft
headA     soft   rest piano
headA     medium
bridge    loud
headA     medium
saxSolo   loud
pianoSolo medium
headA     medium
tag       soft
ending    soft


# Song: Twelve Bars Before Midnight
genre: Hard Bop Blues
bpm: 178
beatsPerBar: 4
stepsPerBeat: 3

The peak of the set - a fast twelve-bar blues in B flat, with the clock running down on Christmas
Eve. The drums count it in alone, and the saxophone states a climbing riff over just the bass and
the drums before the piano joins for the second chorus. The saxophone takes two choruses, each
higher than the last, and the piano takes one. Then the band drops away for a chorus of bass alone
with a ticking hi-hat, the saxophone and the drums trade four bars each, and the riff comes back
twice, loud, to stop short on its last note.

## Voices
sax:        saxophone 0.9
pianoRight: piano 0.75
piano:      piano 0.4
bass:       uprightBass 0.65

## Drums
drums:      0.8

## intro
chords: Bb7 | Bb7 | Bb7 | F7
drums:  ride  . .      ride+hihat . ride   ride  . .      ride+hihat . ride
      | ride  . .      ride+hihat . ride   ride  . snare  ride+hihat . ride
      | ride  . .      ride+hihat . ride   ride  . .      ride+hihat . ride
      | snare . snare  .          . snare  snare . snare  kick       . .

## head
chords:      Bb7 | Eb7   | Bb7    | Fm7 Bb7
           | Eb7 | Edim7 | Bb7    | Dm7 G7
           | Cm7 | F7    | Bb7 G7 | Cm7 F7
sax:         .   . Bb4  D5  - F5   Ab5 - -    F5  - D5
           | Db5 - Bb4  G4  - .    .   . .    .   . .
           | .   . Bb4  D5  - F5   Ab5 - -    F5  - D5
           | C5  - Ab4  F4  - .    Ab4 - -    .   . .
           | .   . Eb5  G5  - Bb5  Db6 - -    Bb5 - G5
           | E5  - G5   Bb5 - .    .   . .    .   . .
           | .   . Bb4  D5  - F5   Ab5 - -    F5  - D5
           | F5  - D5   A4  - .    B4  - D5   F5  - .
           | Eb5 - -    .   . C5   Eb5 - G5   -   - Eb5
           | C5  - A4   F4  - A4   C5  - Eb5  -   - .
           | D5  - Bb4  -   . .    B4  - D5   -   . .
           | Eb5 - C5   -   . .    A4  - F4   -   . .
piano @C3:   . . chord  . . .      . . .  chord . .
           | . . .      . . chord  . . .  .     . .
bass:        Bb2 - -  D3  - -  F3  - -  D3  - -
           | Eb3 - -  Db3 - -  Bb2 - -  A2  - -
           | Bb2 - -  C3  - -  D3  - -  E3  - -
           | F3  - -  Eb3 - -  D3  - -  Bb2 - -
           | Eb3 - -  Bb2 - -  G2  - -  Eb2 - -
           | E2  - -  G2  - -  Bb2 - -  A2  - -
           | Bb2 - -  D3  - -  F3  - -  Eb3 - -
           | D3  - -  A2  - -  G2  - -  B2  - -
           | C3  - -  Eb3 - -  G3  - -  Gb3 - -
           | F3  - -  Eb3 - -  C3  - -  A2  - -
           | Bb2 - -  D3  - -  G2  - -  B2  - -
           | C3  - -  Eb3 - -  F2  - -  A2  - -
drums:       ride       . .  ride+hihat . ride   ride  . .      ride+hihat . ride
           | ride       . .  ride+hihat . ride   ride  . snare  ride+hihat . kick
drums.first: kick+crash . .  ride+hihat . ride   ride  . .      ride+hihat . ride
drums.last:  ride       . .  snare      . snare  snare . .      snare      . kick

## saxSolo1
chords:    Bb7 | Eb7   | Bb7    | Fm7 Bb7
         | Eb7 | Edim7 | Bb7    | Dm7 G7
         | Cm7 | F7    | Bb7 G7 | Cm7 F7
sax:       F5  - D5   Bb4 - D5   F5  - Ab5  -   - F5
         | G5  - Eb5  Db5 - Bb4  G4  - .    .   . .
         | .   . D5   F5  - Ab5  Bb5 - Ab5  F5  - D5
         | C5  - Eb5  F5  - Ab5  -   - F5   D5  - Bb4
         | G4  - Bb4  Db5 - Eb5  G5  - -    .   . Eb5
         | E5  - G5   Bb5 - Db6  -   - Bb5  G5  - E5
         | F5  - -    -   . D5   Bb4 - .    .   . .
         | .   . A4   D5  - F5   G5  - F5   D5  - B4
         | C5  - Eb5  G5  - Bb5  -   - G5   Eb5 - C5
         | A4  - C5   Eb5 - F5   A5  - -    .   . F5
         | D5  - Bb4  F4  - .    G4  - B4   D5  - .
         | Eb5 - C5   G4  - .    .   . .    .   . .
piano @C3: . . chord  . . .      . . .  chord . .
         | . . .      . . chord  . . .  .     . .
bass:      Bb2 - -  D3  - -  F3  - -  D3  - -
         | Eb3 - -  Db3 - -  Bb2 - -  A2  - -
         | Bb2 - -  C3  - -  D3  - -  E3  - -
         | F3  - -  Eb3 - -  D3  - -  Bb2 - -
         | Eb3 - -  Bb2 - -  G2  - -  Eb2 - -
         | E2  - -  G2  - -  Bb2 - -  A2  - -
         | Bb2 - -  D3  - -  F3  - -  Eb3 - -
         | D3  - -  A2  - -  G2  - -  B2  - -
         | C3  - -  Eb3 - -  G3  - -  Gb3 - -
         | F3  - -  Eb3 - -  C3  - -  A2  - -
         | Bb2 - -  D3  - -  G2  - -  B2  - -
         | C3  - -  Eb3 - -  F2  - -  A2  - -
drums:     ride . .  ride+hihat . ride  ride . .      ride+hihat . ride
         | ride . .  ride+hihat . ride  ride . snare  ride+hihat . kick

## saxSolo2
chords:      Bb7 | Eb7   | Bb7    | Fm7 Bb7
           | Eb7 | Edim7 | Bb7    | Dm7 G7
           | Cm7 | F7    | Bb7 G7 | Cm7 F7
sax:         .   . .    Bb5 - -    Ab5 - F5   D5  - F5
           | G5  - Bb5  -   - G5   Eb5 - Db5  Bb4 - .
           | D6  - -    Bb5 - Ab5  F5  - D5   Bb4 - D5
           | F5  - Ab5  C6  - -    Bb5 - Ab5  F5  - D5
           | Eb5 - -    .   . G5   Bb5 - Db6  -   - Bb5
           | Db6 - Bb5  G5  - E5   Db5 - E5   G5  - .
           | F5  - D5   F5  - D5   F5  - D5   Bb4 - .
           | A5  - F5   D5  - .    B5  - G5   F5  - D5
           | Eb5 - -    -   - G5   -   - -    C6  - -
           | -   - A5   F5  - Eb5  C5  - A4   F4  - .
           | Bb4 - D5   F5  - .    B4  - D5   G5  - .
           | Eb5 - -    -   . .    .   . .    .   . .
piano @C3:   chord . .      . . chord  .     . .  chord . .
           | .     . chord  . . .      chord . .  .     . .
bass:        Bb2 - -  D3  - -  F3  - -  D3  - -
           | Eb3 - -  Db3 - -  Bb2 - -  A2  - -
           | Bb2 - -  C3  - -  D3  - -  E3  - -
           | F3  - -  Eb3 - -  D3  - -  Bb2 - -
           | Eb3 - -  Bb2 - -  G2  - -  Eb2 - -
           | E2  - -  G2  - -  Bb2 - -  A2  - -
           | Bb2 - -  D3  - -  F3  - -  Eb3 - -
           | D3  - -  A2  - -  G2  - -  B2  - -
           | C3  - -  Eb3 - -  G3  - -  Gb3 - -
           | F3  - -  Eb3 - -  C3  - -  A2  - -
           | Bb2 - -  D3  - -  G2  - -  B2  - -
           | C3  - -  Eb3 - -  F2  - -  A2  - -
drums:       ride       . .  ride+hihat . ride   ride  . snare  ride+hihat . ride
           | ride       . .  ride+hihat . ride   ride  . snare  ride+hihat . kick
drums.first: kick+crash . .  ride+hihat . ride   ride  . .      ride+hihat . ride
drums.last:  ride       . .  snare      . snare  snare . .      snare      . kick

## pianoSolo
chords:     Bb7 | Eb7   | Bb7    | Fm7 Bb7
          | Eb7 | Edim7 | Bb7    | Dm7 G7
          | Cm7 | F7    | Bb7 G7 | Cm7 F7
pianoRight: D5     . F5   Ab5 . Bb5  .      . Ab5  F5  . .
          | G5     . Eb5  Db5 . .    .      . Bb4  Db5 . Eb5
          | F5     . D5   Bb4 . .    D5+Ab5 . .    .   . .
          | .      . C5   Eb5 . F5   Ab5    . F5   D5  . .
          | Bb5    . G5   Eb5 . G5   Bb5    . Db6  .   . .
          | .      . Db6  Bb5 . G5   E5     . G5   Bb5 . .
          | F5     . .    D5  . F5   Bb5    . .    .   . Ab5
          | F5     . D5   A4  . .    G5     . F5   D5  . B4
          | C5     . Eb5  G5  . .    .      . Bb5  G5  . Eb5
          | C5     . .    A5  . F5   Eb5    . C5   A4  . .
          | D5+Bb5 . .    .   . .    B4+G5  . .    .   . .
          | Eb5+G5 . .    .   . .    Eb5+A5 . .    .   . .
piano @C3:  chord . .  . . .  .     . .  . . .
          | .     . .  . . .  chord . .  . . .
bass:       Bb2 - -  D3  - -  F3  - -  D3  - -
          | Eb3 - -  Db3 - -  Bb2 - -  A2  - -
          | Bb2 - -  C3  - -  D3  - -  E3  - -
          | F3  - -  Eb3 - -  D3  - -  Bb2 - -
          | Eb3 - -  Bb2 - -  G2  - -  Eb2 - -
          | E2  - -  G2  - -  Bb2 - -  A2  - -
          | Bb2 - -  D3  - -  F3  - -  Eb3 - -
          | D3  - -  A2  - -  G2  - -  B2  - -
          | C3  - -  Eb3 - -  G3  - -  Gb3 - -
          | F3  - -  Eb3 - -  C3  - -  A2  - -
          | Bb2 - -  D3  - -  G2  - -  B2  - -
          | C3  - -  Eb3 - -  F2  - -  A2  - -
drums:      ride . .  ride+hihat . ride  ride  . .  ride+hihat . ride
drums.last: ride . .  ride+hihat . ride  snare . .  .          . .

## bassWalk
chords:     Bb7 | Eb7   | Bb7    | Fm7 Bb7
          | Eb7 | Edim7 | Bb7    | Dm7 G7
          | Cm7 | F7    | Bb7 G7 | Cm7 F7
bass:       Bb2 - -    D3  - F3   Ab3 - -    F3  - D3
          | Eb3 - -    G3  - Bb3  -   - G3   Eb3 - .
          | Bb2 - D3   F3  - -    D3  - Bb2  Ab2 - .
          | F2  - Ab2  C3  - -    Bb2 - D3   F3  - .
          | Eb3 - -    Db3 - Bb2  G2  - Bb2  Eb3 - -
          | E3  - -    G3  - Bb3  -   - G3   E3  - .
          | F3  - D3   Bb2 - -    .   . .    Bb2 - D3
          | D3  - F3   A3  - -    G3  - F3   D3  - B2
          | C3  - -    Eb3 - G3   Bb3 - -    G3  - .
          | F3  - Eb3  C3  - A2   F2  - -    A2  - C3
          | Bb2 - -    D3  - .    G2  - -    B2  - .
          | C3  - -    Eb3 - .    F2  - -    A2  - .
piano @C3:  . . .  chord . .  . . .  . . .
          | . . .  .     . .  . . .  . . .
drums:      . . .  hihat . .  .     . .      hihat . .
drums.last: . . .  hihat . .  snare . snare  snare . snare

## foursA
chords:      Bb7 | Eb7 | Bb7 | Fm7 Bb7
sax:         Bb5 - -   Ab5 - F5   D5  - F5   Ab5 - .
           | G5  - -   Eb5 - Db5  Bb4 - Db5  Eb5 - .
           | F5  - D5  Bb4 - D5   F5  - Ab5  Bb5 - -
           | C6  - -   Ab5 - F5   D5  - -    .   . .
piano @C3:   chord . .      . . chord  .     . .  chord . .
           | .     . chord  . . .      chord . .  .     . .
bass:        Bb2 - -  D3  - -  F3  - -  D3  - -
           | Eb3 - -  Db3 - -  Bb2 - -  A2  - -
           | Bb2 - -  C3  - -  D3  - -  E3  - -
           | F3  - -  Eb3 - -  D3  - -  Bb2 - -
drums:       ride       . .  ride+hihat . ride  ride . .  ride+hihat . ride
drums.first: kick+crash . .  ride+hihat . ride  ride . .  ride+hihat . ride

## drumFour
chords: Eb7 | Edim7 | Bb7 | Dm7 G7
drums:  snare   . snare    .      . snare    kick   . .       snare      . snare
      | highTom . highTom  midTom . .        lowTom . lowTom  kick       . .
      | snare   . .        kick   . snare    .      . snare   kick       . .
      | snare   . snare    snare  . highTom  midTom . lowTom  kick+crash . .

## foursB
chords:     Cm7 | F7 | Bb7 G7 | Cm7 F7
sax:        G5 - Eb5  C5  - Eb5  G5 - Bb5  -   - G5
          | A5 - F5   Eb5 - C5   A4 - C5   Eb5 - .
          | D5 - F5   Bb5 - .    D5 - G5   B5  - .
          | C6 - -    -   - G5   A5 - -    F5  - .
piano @C3:  chord . .      . . chord  .     . .  chord . .
          | .     . chord  . . .      chord . .  .     . .
bass:       C3  - -  Eb3 - -  G3 - -  Gb3 - -
          | F3  - -  Eb3 - -  C3 - -  A2  - -
          | Bb2 - -  D3  - -  G2 - -  B2  - -
          | C3  - -  Eb3 - -  F2 - -  A2  - -
drums:      ride . .  ride+hihat . ride   ride  . .  ride+hihat . ride
drums.last: ride . .  snare      . snare  snare . .  snare      . kick

## ending
chords:    Bb7 | Bb9
sax:       .   . Bb4  D5 - F5  Ab5 - -  F5 - D5
         | Bb4 - -    -  - -   -   - -  .  . .
piano @C3: chord . .  . . .  . . .  . . .
         | chord - -  - - -  - - -  - - -
bass:      Bb2 - -  D3 - -  F3 - -  A2 - -
         | Bb1 - -  -  - -  -  - -  -  - -
drums:     kick+crash . .  ride+hihat . ride  ride . .  snare . snare
         | kick+crash . .  .          . .     .    . .  .     . .

## Form
intro     medium
head      medium rest piano
head      loud
saxSolo1  medium
saxSolo2  loud
pianoSolo medium
bassWalk  soft
foursA    loud
drumFour  loud
foursB    loud
head      loud
head      loud
ending    loud


# Song: Last Candle, Last Call
genre: Jazz Ballad
bpm: 66
beatsPerBar: 4
stepsPerBeat: 3

The closer - a slow ballad in E flat, for the end of the night. The piano opens alone, tolling a few
high notes like a far-off church bell, and the saxophone plays the tune for the first time with only
the piano beside it. The bass and the brushes slip in for the second time through, and the bridge
leans on a wistful minor chord before it finds its way home. The piano takes a half-chorus in a
gentle double time, the saxophone returns for the bridge and the last eight bars, and the night ends
on one long chord with a ninth on top and a last run up the keys.

## Voices
sax:        saxophone 0.85
pianoRight: piano 0.7
piano:      piano 0.45
bass:       uprightBass 0.55

## Drums
drums:      0.7

## intro
chords:     Ebmaj7 | Abm6 | Ebmaj7 | Bb7
pianoRight: .  . .  Bb5 . .  G5  . .  Eb5 . .
          | .  . .  B5  . .  Ab5 . .  F5  . .
          | .  . .  Bb5 . .  D6  . .  G5  . .
          | F5 . .  D5  . .  Ab4 . .  .   . .
piano @C3:  chord - -  - - -  - - -  - - -

## headA
chords:     Ebmaj7 | Cm7 | Fm7 | Bb7 | Gm7 C7 | Fm7 Bb7 | Ebmaj7 Cm7 | Fm7 Bb7
sax:        G4  - -  Bb4 - -  D5  - -  -  - -
          | Eb5 - -  -   - -  C5  - -  G4 - -
          | Ab4 - .  C5  - -  Eb5 - -  -  - -
          | D5  - -  -   - -  -   - -  .  . .
          | D5  - -  Bb4 - -  E5  - -  -  - C5
          | C5  - -  Ab4 - -  D5  - -  -  - Bb4
          | Bb4 - -  -   - .  G4  - -  -  - -
          | F4  - -  -   - -  .   . .  .  . .
pianoRight: . . .  .  . .    .   . .    .  . .
          | . . .  .  . .    .   . .    .  . .
          | . . .  .  . .    .   . .    .  . .
          | . . .  .  . .    F5  . Ab5  D6 . Bb5
          | . . .  .  . .    .   . .    .  . .
          | . . .  .  . .    .   . .    .  . .
          | . . .  .  . .    .   . .    .  . .
          | . . .  C5 . Eb5  Ab5 . F5   D5 . .
piano @C3:  chord - -  - - -  chord - -  - - -
bass:       Eb2 - -  - - -  Bb2 - -  -   - -
          | C2  - -  - - -  G2  - -  -   - -
          | F2  - -  - - -  C3  - -  -   - -
          | Bb1 - -  - - -  F2  - -  Ab2 - -
          | G2  - -  - - -  C2  - -  -   - -
          | F2  - -  - - -  Bb1 - -  -   - -
          | Eb2 - -  - - -  C2  - -  -   - -
          | F2  - -  - - -  Bb1 - -  -   - -
drums:      brushSnare . .  brushSnare . .  brushSnare . .  brushSnare . hihat

## bridge
chords:    Abmaj7 | Abm6 | Gm7 | C7 | Fm7 | Abm6 | Fm7 | Bb7
sax:       C5  - -  Eb5 - -  G5  - -  -  - -
         | F5  - -  -   - -  Eb5 - -  B4 - -
         | Bb4 - .  D5  - -  F5  - -  -  - -
         | E5  - -  -   - -  C5  - -  .  . .
         | Ab4 - -  C5  - -  Eb5 - -  -  - -
         | F5  - -  -   - -  Eb5 - -  F5 - -
         | Ab5 - -  -   - .  F5  - -  C5 - -
         | D5  - -  -   - -  -   - -  .  . .
piano @C3: chord - -  - - -  . . chord  - - -
bass:      Ab2 - -  - - -  Eb2 - -  -  - -
         | Ab2 - -  - - -  F2  - -  -  - -
         | G2  - -  - - -  D2  - -  -  - -
         | C2  - -  - - -  G2  - -  E2 - -
         | F2  - -  - - -  C2  - -  -  - -
         | Ab1 - -  - - -  Eb2 - -  -  - -
         | F2  - -  - - -  C3  - -  -  - -
         | Bb2 - -  - - -  Bb1 - -  -  - -
drums:     brushSnare . .  brushSnare . hihat  brushSnare . .  brushSnare . hihat

## pianoSolo
chords:     Ebmaj7 | Cm7 | Fm7 | Bb7 | Gm7 C7 | Fm7 Bb7 | Ebmaj7 Cm7 | Fm7 Bb7
pianoRight: G5  . Bb5  D6  . .    Bb5    . G5   Eb5 . .
          | .   . Eb5  G5  . Bb5  C6     . .    G5  . Eb5
          | Ab5 . C6   Eb6 . .    C6     . Ab5  F5  . .
          | .   . D5   F5  . Ab5  Bb5    . .    .   . .
          | D6  . Bb5  G5  . F5   E5     . G5   Bb5 . C6
          | Ab5 . F5   C5  . Eb5  D5     . F5   Ab5 . .
          | G5  . .    Bb5 . G5   Eb5    . .    C5  . Eb5
          | F5  . .    .   . .    D5+Ab5 . .    .   . .
piano @C3:  chord - -  - - -  chord - -  - - -
bass:       Eb2 - -  - - -  Bb2 - -  -   - -
          | C2  - -  - - -  G2  - -  -   - -
          | F2  - -  - - -  C3  - -  -   - -
          | Bb1 - -  - - -  F2  - -  Ab2 - -
          | G2  - -  - - -  C2  - -  -   - -
          | F2  - -  - - -  Bb1 - -  -   - -
          | Eb2 - -  - - -  C2  - -  -   - -
          | F2  - -  - - -  Bb1 - -  -   - -
drums:      brushSnare . hihat  brushSnare . hihat  brushSnare . hihat  brushSnare . hihat

## ending
chords:     Ebmaj9 | Ebmaj9
sax:        G4 - -  Bb4 - -  D5 - -  F5 - -
          | -  - -  -   - -  -  - -  -  - .
pianoRight: .   . .   .   . .   .  . .  . . .
          | Eb5 . G5  Bb5 . D6  F6 . .  . . .
piano @C3:  chord - -  - - -  - - -  - - -
          | -     - -  - - -  - - -  - - -
bass:       Eb2 - -  - - -  - - -  - - -
          | -   - -  - - -  - - -  - - -
drums:      brushSnare . .  brushSnare . .  brushSnare . .  brushSnare . .
          | ride       . .  .          . .  .          . .  .          . .

## Form
intro     soft
headA     soft   rest bass drums
headA     medium
bridge    medium
headA     loud
pianoSolo medium
bridge    loud
headA     medium
ending    soft
