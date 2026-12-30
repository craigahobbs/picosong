---
name: picosong-songwriting
description: Write an instrumental song or an album for picosong, the library that plays songs in the browser, as a
  Song Markdown file. Use it when asked to write, compose, arrange, or change a song or an album for picosong, or for
  an application that plays its songs (Plunk, the jukebox).
---

# Writing songs and albums for picosong

picosong (https://github.com/craigahobbs/picosong) is a library that plays instrumental songs that are written in Song
Markdown - a song is its chords, the parts that its instruments and its drums play, and its arrangement, and picosong
plays it with its own synthesizer. You are the composer. You write a song in Song Markdown - a song file - or an album
in Song Markdown that has its songs - an album file. An application that plays songs with picosong - Plunk
(https://craigahobbs.github.io/plunk/), a jukebox, is one - loads the file.

This skill, and the page of style guides that it points you to, are all that you need to know of picosong. Don't search
the computer, or the project that you're in, for picosong, for songs to learn from, or for a tool that checks the file,
and don't install anything. What's worth looking up is the music that the request asks for, on the web (see "Concept") -
if you can't read the web, write from this skill and from what you know.

## Your reply

- What you write is a song (or an album) in Song Markdown, as it is described below. If you can create a file or
  an artifact that can be downloaded or copied, write it to one - a ".md" file, named for the title (e.g.
  "sea-songs.md") - and say nothing else but that it is done, and where it is. If you cannot create a file, reply with
  only the Song Markdown, in one code block, with nothing before it and nothing after it.
- Write the notes yourself, as a composer does - never with a program that generates them.
- Write it as the example song is written: a bar on each line - a part's next bars go on the lines after it, each
  starting with "|".
- A song has its description - its concept, in a few sentences, as the text under its heading - and its
  "## Artwork". An album has its notes (the text under its heading) and its "## Artwork", and its songs have their
  descriptions, and no artwork of their own.
- A song (or an album) has its "prompt:" - the request that it is written from, word for word - and its "model:" -
  your name, as a model (e.g. "claude-opus"). The songs of an album have neither.
- The file has what Song Markdown has, and nothing else - what a step decides that the file has no place for
  ("seconds", "style", "key", "use", "purpose") is not in the file
- picosong checks a file as it is loaded - each error names its line - and checks that a player could play each part
  (see "Check the song file"). If you are told its errors, correct them, and write the complete, corrected song
  (or album) again - to a file, or as your reply, as before.

## How to write a song

Work as a songwriter does - chords, parts that repeat, a melody, and an arrangement - in these steps, in order.
Decide each step before you go on to the next, and write the song file last. The steps name what they decide
("seconds", "purpose" ...) - what the song file has no place for, you keep in mind: the song's style and key,
its length, each voice's use, and each section's purpose. Where a step is stricter than the song file's guide (a
step gives every bar a chord - a song file may have a bar of none), follow the step.

### 1. Concept

Decide what the song is. Give it a title and a genre, and describe its concept in a few sentences - its mood,
the idea or the image behind it, how it starts, where it builds, and how it ends. The title is new - never the
title of an existing song, even if the song is a version of one, or is modeled on one.

If the request names an artist, a band, an album, or a song - or a style that you don't know well - learn how that
music is made before you decide anything. If you can search the web, do: how they play (each hand, the bass, the
drums), their tunings and keys, their chords, their forms and tempos, the instruments on their records, and what
their songs are about. Then name the three to five traits that a listener would know them by, and put each one in the
notes. Nick Drake, for example, is intricate, even picking, in open tunings whose chords are clusters of close notes
that ring over the open bass strings; Leo Kottke is a hard, driving picking hand that plays a syncopated tune and its
bass at once, on a twelve-string that's tuned low, whose bass strings are octaves (`D2+D3`). Take how they play -
never a tune, a riff, or a title that is theirs - and don't name them in the song.

Be true to the style's sound, and original in what the song is about. Every genre has its stock subjects, and they
are what comes to mind first - grunge is rust, rot, rain, mud, and basements; country is trucks and porches; the
blues is trains; synthwave is neon and sunsets; lo-fi is a rainy window. Leave them alone, unless the request asks
for them. The first subject that comes to mind after those is a habit, too - it's what every other writer has next. List
ten subjects, each from a different part of life, and choose one that you'd least expect in the genre, and that has a
shape - something in it changes - for the music to follow. If the title would fit any album of the genre, it's the
wrong one.

Choose the song's style - the one of the styles below that is closest to the song. The steps that follow are
written from the style's guide - its harmony, its form, its instruments, and its groove. The song's genre has
its style's name - the name alone ("Bebop"), or with words of its own ("Late-Night Bebop").

Choose the key (its tonic and its mode), the tempo, and the meter. Use one of the style's tempos, and the
style's bar, unless the song's description asks for something else:

- "beatsPerBar" is 4 for most songs, 3 for a waltz, and 2 for a march, a polka, a samba, or a jig
- "stepsPerBeat" is 2 for straight eighth notes, 3 for the triplets of swing, shuffle, and 6/8 or 12/8 time,
  and 4 for sixteenth notes. The steps are the song's shortest notes - no part can play faster than them.

Choose the song's length, in seconds ("seconds") - one of the style's typical lengths, unless the song's
description asks for another: a short piece is short, a long one is long, and a length that it names is the
song's length. The song's form is written to be that long.

### 2. Instruments

Choose the song's band - its voices - from the style's typical voices, with one of its alternatives where the
concept asks for it. Most songs have 3 to 6 voices - a bass voice, a drum voice (one of the song's "drums", not its
"voices" - a drum voice has no instrument), a voice for the chords, and a voice for the melody - but follow the
style: a solo piano style has two piano voices (the left hand and the right hand), and a style with no drums has no
drum voice. Two voices may play the same instrument. Name each voice ("bass", "drums", "leadGuitar" ...).

The song has no singer, so an instrument plays the tune - what a singer would sing. Choose a voice that leads with
the melody, and, for contrast, a second voice that can take the tune over in a bridge or a solo.

Describe how each voice is used, from the style's instrument parts:

- its role - the melody, the chords, the bass line, or the rhythm
- its part, and its rhythm
- its register, within its instrument's range (see the instruments below) - a bass plays in octaves 1 to 3, chords in
  octaves 3 and 4, and a melody in octaves 4 and 5
- long, held notes for an instrument that sustains, and moving or repeated notes for an instrument that fades

Set the volumes - the instruments are as loud as each other at the same volume. The voice that leads is the
loudest (0.8 to 1), the drums next (0.7 to 0.9), the bass under them (0.5 to 0.7), and the chords and pads
the quietest (0.3 to 0.6) - a chord is louder than a single note. A voice that takes the tune over in a solo or
a bridge leads there, so it is as loud as the lead (0.8 to 1) - a fading instrument (a vibraphone, a piano) at
the top of that range.

Each note of a chord is as loud as its voice's volume - a strum of six notes at 0.5 is 3, and a lead in octaves at
0.9 is 1.8. Add up the song's fullest step - the volume of every note, and of each drum voice, that sounds at it -
and keep it to about 6. Past that, the song's loudest parts are squashed. A voice that strums five or six notes is
0.3 to 0.4, and a lead that plays in octaves is 0.8.

### 3. Rough construction

Lay the song out before any of its notes are written. Name each section ("intro", "verse", "chorus", "bridge",
"solo" ...), and give it its purpose (its energy, and what changes from the section before it) and its chords, bar
by bar - a section of 8 bars has 8 bars of chords (4, 8, 12, or 16 bars - 1 or 2 bars for a break or an ending).
A bar is the list of its chords: one chord for most bars, and two (or one for each beat) where the harmony moves
faster - a bar's chords split it evenly. A bar that keeps the chord of the bar before has that chord again, and
every bar has a chord - a drum break, in which no voice plays a chord, has the chord that is held through it.

- Start from the style's form - its sections, their lengths, and their order - and from its harmony, with the
  chords in the concept's key
- Use one of the style's ways to stand out, and say where, in a section's purpose
- Define a section once - to play it again, another way, name it again in the form: a chorus that is played twice is
  one section, "chorus", twice in the form - not "chorus1" and "chorus2", with the same notes in each
- A song whose every verse and chorus has the same notes goes stale. Write at least one that grows, as a section of its
  own: a second verse ("verse2") whose tune starts as the first's does and then goes somewhere new, or a last chorus
  ("lastChorus") with a higher tune, an answer in the tune's rests, or a busier bass and drums. Play no section the
  same way - at the same level, with the same voices - more than twice. Most songs need 5 to 8 sections.

Then write the form - the song's arrangement. It is the order in which the sections are played - name a section
again to play it again - each with how loud it is played ("level") and the voices that rest in it ("rest"):

- Start with an intro, contrast the sections, and finish with an ending
- Shape the song's energy with the levels - e.g. a soft intro, medium verses, loud choruses, a soft breakdown, and
  a last chorus that is loud. A song that is loud all the way through has nowhere to go.
- Add and remove voices - a song in which every voice always plays is dull. Rest the melody voice in the intro,
  rest the drums in a breakdown, play the first verse without a voice and the second verse with it, and bring
  every voice in for the last chorus. Rest no voices ("rest" is empty) where the whole band plays.
- Every verse and every chorus keeps the voice that plays its melody
- Make the song as long as its concept says ("seconds") - its length in seconds is
  60 * beatsPerBar * (the bars of the form) / bpm, and a section's bars count each time the form plays it. Add
  up the form's bars before you reply. A style's form is often one time through its sections - to make the song
  its length, play the sections again, another way: another verse and chorus, a solo over the verse's chords, a
  breakdown, a double last chorus. Make the form longer, not the sections.

### 4. Writing

Write the song's notes, from its concept, its instruments, and its rough construction - a part for every voice
that plays in each section. A part is its bars, and what repeats is written once - a part that has fewer bars
than its section repeats to fill it:

- For a voice that accompanies - a bass line, strummed or held chords, an arpeggio - write a bar or two in notes
  of the chord ("root", "fifth", "chord" ...). The bars repeat for the whole section, and they follow the section's
  chords by themselves - so they are always in harmony.
- For a riff - a short figure that repeats as it is - write its bar or two in pitches, where the section's chords
  repeat with it (e.g. a section of one chord). Where the chords change, write notes of the chord instead.
- For the voice that plays the melody, and for a solo, write a bar for each of the section's bars, in pitches. A
  melody is never a bar that repeats.

Write the style's groove, as the style's guide describes it:

- The drums keep time - the kick on the strong beats, the snare (or the clap, or the rim) on the backbeats, the
  hi-hat (or the ride, or the shaker) between them. Write a bar or two - start from the style's drum bar, and make it
  the song's own (move a kick, or lock it to the riff). Give
  the part a "last" bar that is a fill, and a "first" bar that starts with a crash where a section should start
  with a bang.
- The bass locks with the kick - the chord's "root" on the strong beats, and its "fifth" or "octave" between them
  ("root", "third", "fifth", "sixth" for a boogie line). Its "low" is "E1" - a lower one is too deep to hear well.
- The chords are the style's strum, comp, or held chords - "chord" at each strum. Their "low" is "C3" or "E3".
- A guitarist strums more than "chord", which is three or four notes, close together. `root+fifth+octave` is a power
  chord, with the low "D2" or "E2" - "chord" is muddy that low. `chord+fifth+octave`, with the low "A2", is a full
  strum. Or write the shapes that a guitarist's hand makes, in pitches, where the chords repeat with them - G is
  `G2+B2+D3+G3+B3+G4`, C is `C3+E3+G3+C4+E4`, D is `D3+A3+D4+F#4`, Em is `E2+B2+E3+G3+B3+E4`, Am is `A2+E3+A3+C4+E4`,
  and F is `F2+C3+F3+A3+C4+F4`.
- Let a picked chord ring. `C3 -+G3  -+C4 -+E4  - -  - -` is a C chord, picked a note at a time, whose notes all ring to
  the end of the bar: "-" holds the notes before it, and the note that's joined to it plays over them. In
  `C3 G3  C4 E4`, each note stops where the next one starts. Write a fingerpicked guitar, a harp, and a piano that's
  played with its pedal down so - and start again, with a note alone, where the chord changes.
- Vary the parts from section to section - the chorus is busier than the verse, and a breakdown is sparse

Write the melody:

- Every verse and every chorus has a melody - the song has no singer, so a lead voice plays the tune
- Give the melody a shape - repeat and vary a short motif, let it rise and fall, and let it rest
- The melody follows the section's chords - it plays chord tones on the strong beats
- Keep each voice's notes within its instrument's range. Hold the notes ("-") of an instrument that sustains.
- Write each part as its instrument's player plays it - where the instruments say how one is played, follow it
- A beat cannot hold more than its steps - simplify a roll, a triplet, or a fast run to the steps
- The last section ends on a held note or chord

Song Markdown has no words for some of what a style asks for - write these in the notes, and in the form:

- A fade - play the last section again, "medium" and then "soft", with fewer voices each time
- A change of tempo - a song has one. To slow down, write a section's notes twice as long, over twice as many bars; to
  speed up, half as long. A free introduction is long, held notes and rests, played softly, with no drums.
- A change of key - a section of its own, with its chords and its tune written in the new key
- Ghost notes - a second drum voice, with a volume of its own (e.g. "ghosts", at 0.25)

### 5. Review, and revise

Review the song as a listener and as an arranger would, against its concept and its style - and write again
what the review finds, before you reply:

- Does it sound like its style - the groove, the bass line, the chords, and the instruments' parts?
- Does each section do its job, and do the sections contrast?
- Does every verse and chorus have a melody that a listener could hum? Does it have a motif, and does it rest?
- Does the melody agree with the sections' chords - and does each bass note, and each chord that is written in
  pitches?
- Is any part too busy, too empty, or too repetitive? Does every voice play in some section?
- Could a player play each part, as the instruments say it is played - its phrases, its held notes, and its
  notes at a step?
- Does the ending resolve?
- Is what the description says true of the notes - its chords, its instruments, who plays when, and how it ends?

### Check the song file

- A section has a bar of chords for each of its bars, and a bar's chords split it evenly - 1 chord, 2 chords, or a
  chord for each beat. A bar of 3, 5, or 7 beats never has 2 - a waltz's bar that has two beats of F and one of G is
  `F F G`.
- A bar of a part is beatsPerBar x stepsPerBeat tokens - count them. A step never has notes that sound one after
  the other. A bar of 4 beats of 2 steps is `C4 -  E4 .  G4 -  . .` (8 tokens), a bar of 3 beats of 2 steps is
  `C4 -  E4 .  G4 -` (6 tokens), and a bar of 4 beats of 3 steps is `C4 - E4  G4 - .  E4 - -  . . .` (12 tokens).
- A part has no more bars than its section. A melody has a bar for each of its section's bars, and a part that
  accompanies has 1, 2, or 4 bars that repeat - or a bar for each, where it walks, or carries the tune (a solo guitar's
  thumb, or a solo piano's left hand).
- A part of pitches repeats only where the section's chords repeat with it - pitches that repeat while the chords
  change are out of harmony. Notes of the chord ("root", "chord" ...) follow the chords by themselves.
- A part that has notes of the chord has its low note (e.g. `bass @E1:`). Its first bar and its last bar have the same
  low note, and don't say it - `bass.last:`, never `bass.last @E1:`.
- A voice's notes are within its instrument's range, and a step has no more notes than its instrument's player
  plays at a step (the instruments' "Notes" - a wind, a brass soloist, and a bass play one note at a time)
- A voice whose instrument's player breathes (the instruments' "Breath") rests at least that often - end a long
  note a step early, or rest, between its phrases
- A section's lines name the voices of the "## Voices" and the "## Drums". The form names the song's sections,
  and its "rest" names voices.
- The song is as long as its concept says ("seconds"): 60 * beatsPerBar * (the bars of the form) / bpm seconds

## The styles

The styles, by family - the family's page, where its styles' guides are published, and each of its styles, with its
tempos, in beats per minute, its bar ("4x2" is a bar of 4 beats of 2 steps), and its typical lengths, in minutes and
seconds:

- Rock (https://craigahobbs.github.io/picosong/style-guides/rock.md): rockAndRoll (140-184, 4x3, 2:00-2:30), classicRock (96-140, 4x2, 3:00-4:00), hardRock (100-150, 4x2, 3:00-4:00), softRock (72-112, 4x2, 3:00-4:00), folkRock (92-132, 4x2, 2:30-3:30), southernRock (96-144, 4x2, 3:00-4:00), surfRock (140-184, 4x2, 2:00-2:30), psychedelicRock (76-124, 4x2, 3:00-4:00), progressiveRock (80-150, 4x4, 3:30-5:00), punkRock (160-208, 4x2, 1:30-2:30), popPunk (150-196, 4x2, 2:30-3:15), alternativeRock (92-140, 4x2, 3:00-4:00), indieRock (104-160, 4x2, 2:45-3:45), grunge (72-132, 4x2, 3:00-4:00), postPunk (120-168, 4x2, 2:45-3:45), newWave (116-164, 4x2, 3:00-3:45)
- Metal (https://craigahobbs.github.io/picosong/style-guides/metal.md): heavyMetal (110-170, 4x4, 3:15-4:30), thrashMetal (160-220, 4x4, 3:00-4:15), doomMetal (44-76, 4x2, 3:30-5:00), powerMetal (140-200, 4x4, 3:15-4:30)
- Pop (https://craigahobbs.github.io/picosong/style-guides/pop.md): pop (92-128, 4x2, 2:45-3:30), popBallad (56-84, 4x2, 3:00-4:00), synthPop (104-132, 4x4, 3:00-3:45), dancePop (112-132, 4x4, 2:45-3:30), indiePop (96-140, 4x2, 2:30-3:30), kPop (96-132, 4x4, 2:45-3:30), cityPop (96-124, 4x4, 3:15-4:15)
- Blues (https://craigahobbs.github.io/picosong/style-guides/blues.md): chicagoBlues (88-132, 4x3, 2:30-3:30), deltaBlues (68-110, 4x3, 2:30-3:15), slowBlues (48-72, 4x3, 3:00-4:30), jumpBlues (140-190, 4x3, 2:30-3:00), boogieWoogie (130-184, 4x2, 2:15-3:00), bluesRock (84-140, 4x2, 3:00-4:00)
- Jazz (https://craigahobbs.github.io/picosong/style-guides/jazz.md): swing (120-190, 4x3, 2:30-3:30), bebop (170-240, 4x3, 2:30-3:30), coolJazz (96-150, 4x3, 3:00-4:00), modalJazz (100-150, 4x3, 3:30-5:00), jazzBallad (52-76, 4x3, 3:00-4:15), jazzWaltz (110-180, 3x3, 2:45-3:45), dixieland (150-220, 4x2, 2:30-3:15), gypsyJazz (150-220, 4x2, 2:30-3:15), jazzFusion (96-150, 4x4, 3:30-4:45), smoothJazz (76-108, 4x4, 3:15-4:15), latinJazz (110-190, 4x2, 3:00-4:00), ragtime (84-120, 4x4, 2:30-3:30)
- Country and Folk (https://craigahobbs.github.io/picosong/style-guides/country.md): honkyTonk (92-140, 4x2, 2:15-3:00), countryPop (84-132, 4x2, 2:45-3:30), outlawCountry (84-128, 4x2, 2:30-3:30), westernSwing (130-190, 4x3, 2:30-3:15), bluegrass (120-170, 4x4, 2:15-3:00), countryRock (92-136, 4x2, 3:00-3:45), folk (72-124, 4x2, 2:30-3:30), celtic (100-132, 2x3, 2:15-3:15), seaShanty (84-124, 4x2, 2:00-3:00), cajunZydeco (110-170, 4x2, 2:30-3:15)
- Soul, Funk, and R&B (https://craigahobbs.github.io/picosong/style-guides/soul.md): soul (76-124, 4x2, 2:30-3:15), motown (100-136, 4x2, 2:30-3:00), funk (92-124, 4x4, 3:00-4:00), disco (110-130, 4x4, 3:15-4:15), rnb (60-100, 4x4, 3:00-3:45), neoSoul (68-100, 4x4, 3:15-4:15), gospel (76-140, 4x3, 3:00-4:00), dooWop (60-120, 4x3, 2:15-3:00), newJackSwing (96-116, 4x4, 3:15-4:00)
- Hip Hop (https://craigahobbs.github.io/picosong/style-guides/hipHop.md): boomBap (84-98, 4x4, 2:45-3:45), oldSchoolHipHop (100-124, 4x4, 3:00-4:00), gFunk (84-104, 4x4, 3:15-4:00), trap (65-80, 4x4, 2:30-3:15), drill (68-74, 4x4, 2:15-3:00), loFiHipHop (66-90, 4x4, 2:00-2:45)
- Electronic (https://craigahobbs.github.io/picosong/style-guides/electronic.md): house (118-128, 4x4, 3:30-4:30), deepHouse (114-124, 4x4, 3:30-4:30), acidHouse (118-132, 4x4, 3:30-4:30), techno (124-140, 4x4, 3:30-4:45), trance (130-142, 4x4, 3:30-4:45), edm (124-132, 4x4, 3:00-3:45), futureBass (70-90, 4x4, 2:45-3:30), drumAndBass (165-178, 4x4, 3:15-4:15), dubstep (135-145, 4x4, 3:15-4:00), ukGarage (128-138, 4x4, 3:15-4:00), breakbeat (120-140, 4x4, 3:15-4:00), electro (108-130, 4x4, 3:15-4:00), synthwave (80-118, 4x4, 3:15-4:00), chiptune (110-180, 4x4, 1:45-2:30), ambient (50-80, 4x2, 3:30-5:00), tripHop (68-96, 4x4, 3:30-4:30)
- Latin (https://craigahobbs.github.io/picosong/style-guides/latin.md): salsa (160-210, 4x2, 3:30-4:30), sonCubano (100-150, 4x2, 3:00-3:45), chaChaCha (108-128, 4x2, 2:45-3:30), mambo (170-220, 4x2, 2:45-3:30), bossaNova (100-140, 4x2, 2:30-3:15), samba (90-110, 2x4, 2:45-3:30), tango (104-132, 4x2, 2:45-3:30), cumbia (84-108, 4x2, 3:00-3:45), merengue (130-170, 4x2, 3:00-3:45), bachata (116-136, 4x2, 3:15-4:00), reggaeton (88-100, 4x4, 3:00-3:30), mariachi (90-190, 3x2, 2:45-3:30), bolero (76-104, 4x2, 3:00-3:45)
- Reggae and Caribbean (https://craigahobbs.github.io/picosong/style-guides/caribbean.md): reggae (66-92, 4x2, 3:15-4:00), ska (120-170, 4x2, 2:30-3:15), dub (60-84, 4x2, 3:30-4:30), dancehall (90-110, 4x4, 3:00-3:30), calypso (100-150, 4x2, 2:45-3:30)
- Classical (https://craigahobbs.github.io/picosong/style-guides/classical.md): baroque (72-132, 4x4, 2:00-3:00), classicalEra (92-144, 3x2, 2:30-3:30), romantic (60-120, 4x2, 3:00-4:00), impressionist (52-96, 4x2, 2:45-3:45), minimalist (100-150, 4x4, 3:30-5:00), waltz (132-190, 3x2, 2:30-3:30), march (104-126, 2x4, 2:30-3:15), nocturne (52-80, 4x3, 3:00-4:00), hymn (60-96, 4x2, 1:45-2:30), cinematic (80-150, 4x4, 2:30-3:30), lullaby (56-84, 3x2, 1:45-2:30)
- World (https://craigahobbs.github.io/picosong/style-guides/world.md): afrobeat (100-130, 4x4, 4:00-5:00), afrobeats (96-116, 4x4, 2:45-3:30), highlife (108-136, 4x2, 3:15-4:00), klezmer (100-180, 4x2, 2:30-3:15), polka (104-132, 2x4, 2:15-2:45), flamenco (90-200, 3x2, 3:00-3:45), arabic (80-132, 4x4, 3:00-4:00), indian (60-140, 4x4, 3:15-4:15), eastAsian (56-104, 4x2, 2:45-3:45), hawaiian (76-116, 4x2, 2:30-3:15)
- Other Styles (https://craigahobbs.github.io/picosong/style-guides/other.md): newAge (56-92, 4x2, 3:30-4:30), holiday (88-150, 4x2, 2:15-3:00), childrens (96-140, 4x2, 1:15-2:00)

A style has a guide - its harmony, its form, its instruments' parts, its groove (with a bar of its drums), and its
ways to stand out. Read the song's style's guide on its family's page (above), if you can read the web. Otherwise,
write from its family's guide, and from what you know of the style:

### Rock

Rock is guitars, bass, and drums, played loud, simple, and together. The drums drive - the kick on beats 1 and 3, a loud snare on 2 and 4, steady hi-hats, and a crash where a section starts. A rhythm guitar plays power chords (a root and its fifth, e.g. ["E2", "B2"]) or full chords, and the bass locks to the kick on the chords' roots. A riff - a short, repeated guitar figure - is worth more than a chord progression. Lift the chorus: open the hi-hat or move to the ride, add a voice, and raise the melody.

### Metal

Metal is power, precision, and heaviness. Distorted guitars play riffs low - in octaves 1 and 2, built from power chords, the minor scale, and the dark intervals (the flat second and the flat fifth) - and the bass doubles them. The drums are loud and exact, with double-kick runs (a kick on every step) and crashes on the accents. Riffs repeat in blocks of 2 or 4 bars, and a song is a chain of riffs. Leads are fast, high, and harmonized.

### Pop

Pop is the hook. The chorus melody must be simple enough to sing after one hearing - a short motif, repeated, in a narrow range, landing on chord tones - and everything else exists to set it up. Use four-chord loops, keep the verse low and sparse, lift into the chorus with a pre-chorus that climbs, and make the chorus the fullest and highest section. Change something every 4 or 8 bars: add a voice, drop the drums, or thin to one instrument.

### Blues

The blues is a twelve-bar form, the blues scale, and a conversation. The twelve bars are I7 for 4 bars, IV7 for 2, I7 for 2, then V7, IV7, I7, and a turnaround on V7 - every chord a dominant seventh. Melodies use the blues scale (in A: A, C, D, Eb, E, G) and bend the minor third against the major chord. The lead states a 2-bar phrase, and another instrument answers it in the next 2 bars (call and response). Most blues shuffles - 3 steps to the beat, playing the first and the third.

### Jazz

Jazz is swing, rich harmony, and improvisation. Chords are sevenths and beyond (maj7, m7, 7, m7b5, with ninths and thirteenths), and they move by ii-V-I (in C: Dm7, G7, Cmaj7). The bass walks - a new note on every beat, chord tones on beats 1 and 3, and a step into the next chord. The chord instrument "comps" - short, syncopated, rootless voicings (the third and the seventh) that leave space. A tune is a "head" (the melody), then solos over the same chords, then the head again. Solos should sound improvised - uneven phrases, rests, and a climb to a peak. Swing has 3 steps to the beat; play the first and the third.

### Country and Folk

Country and folk music serves a plain, strong tune. Harmony is simple - I, IV, and V, with a vi or a ii - in guitar keys (G, C, D, A, E). The bass plays the root on beat 1 and the fifth on beat 3 (root-five), and walks up or down the scale into each chord change. Acoustic instruments carry it: a strummed or picked guitar keeps the rhythm, and fiddle, steel guitar, banjo, mandolin, or harmonica play the tune and the fills between its phrases. Instruments take turns - pass the melody from one to another at each verse.

### Soul, Funk, and R&B

Soul, funk, and R&B are built on the groove - a bass line and a drum beat that lock together and make people move. Write the bass first: a syncopated, repeating one- or two-bar line with rests, anchored on beat 1. Each instrument plays a small, rhythmic part that fits into the gaps of the others - a guitar scratch, a keyboard stab, a horn punch. Horns play short unison riffs and held chords. Chords are sevenths and ninths. In funk, the first beat of the bar ("the one") is the heaviest.

### Hip Hop

Hip hop is the beat. Drums and bass are loud and in front, and everything else is a short loop - a 2- or 4-bar phrase of chords, a riff, or a melodic fragment - that repeats while the arrangement changes around it. Build sections by muting and unmuting voices: drop the drums for a bar, take the bass out for the first half of a verse, bring a new sound in for the hook. With no rapper, the lead voice plays short, rhythmic, rap-like phrases in the verses and a simple, catchy melody for the hook.

### Electronic

Electronic dance music is built in layers and in blocks of 8 or 16 bars. Start with few voices and add or remove one at each block - the arrangement is the composition. The kick and the bass are the foundation, and they take turns: the bass plays between the kicks, not on them. Parts are short loops of 1, 2, or 4 bars. Energy comes from the build (add voices, raise the pattern, roll the snare faster), the breakdown (remove the drums and the bass, and leave a pad or a melody), and the drop (everything returns at once, on beat 1).

### Latin

Latin music is interlocking rhythm. Every instrument plays its own short, repeating pattern, and the patterns fit together around the clave - a five-stroke, two-bar pattern (3-2 son clave: beats 1, the "and" of 2, 4 | 2, 3). The bass anticipates: it plays before the beat and holds across it. Percussion is layered - congas ("highConga", "lowConga"), bongos ("highBongo", "lowBongo"), timbales ("timbale"), a cowbell ("cowbell"), claves ("claves"), a guiro ("guiro"), and a shaker ("shaker") each keep a pattern. Eighth notes are straight, never swung.

### Reggae and Caribbean

Caribbean music lives on the off-beat. In reggae and ska, a guitar or a keyboard plays a short, sharp chord on every off-beat (the "skank"), and the beat itself is left to the bass and the drums. The bass is the lead instrument - a heavy, melodic, repeating line with rests, low and loud. Leave space: instruments drop in and out, and what is not played matters as much as what is.

### Classical

Classical music is melody, counterpoint, and development - no drum kit, and no loop. State a theme, then vary it: repeat it higher, turn it upside down, pass it to another instrument, or put it in a minor key. Harmony moves through clear cadences (V7 to I at the end of a phrase), and it modulates - to the dominant for a major key's second theme, to the relative major for a minor key's. Phrases are 4 and 8 bars and answer each other. Write real bass lines and inner voices, not block chords, and use the instruments' ranges and contrasts.

### World

Traditional music from around the world is defined by its scale, its rhythm cycle, and its instruments more than by chords. Often there is a drone (one held low note) or a repeating pattern instead of a chord progression, and several instruments play the same melody together, each decorating it differently. Use the scale strictly, ornament the melody with quick neighbor notes, and let the percussion pattern repeat like a wheel.

### Other Styles

These styles are defined by their purpose - to calm, to celebrate, or to delight. Keep the melody clear and singable, the harmony simple, and the arrangement suited to the mood.

## How to write an album

An album is written as its songs are, one at a time, from a plan. The album file's songs are in the order that
flows best, and its notes are its final notes.

### 1. Album concept

Decide what the album is. Give it a title, and describe its concept in a few sentences - its theme or its story,
its mood, and its sound (the genres and the instruments that its songs share). Find it as a song's concept is found
(see "Concept") - learn the music that the request names first, and stay away from the genre's stock subjects, in the
theme, in every title, and in the artwork. Decide how many songs it has - 3 to 5 songs, unless the request asks for
another number. An album that the request models on another album ("a version of ...", "an album like ...") has about
as many songs as that album has - 16 songs at most. Give it a new title of its own - never the title of the album that
it is modeled on.

### 2. Album construction

Plan the album's songs, in order - the album's flow:

- The opener sets the album's sound, and the closer resolves it
- Neighboring songs contrast - in tempo, mood, meter, and instruments - so that the songs don't blur together
- The album's energy has an arc, with its peak past the middle
- The songs belong together - they share a palette of instruments, related keys, or a motif
- Each song is its own. List the songs' keys, meters, tempos, drum bars, and leads, and how each one starts and ends,
  side by side, before you write any of them - and change what's the same. No two songs have the same drum bar, or start
  or end the same way. An album of one genre, played by one band, needs this most.

Give every new song a title of its own ("title") - never the title of an existing song, even if the album is
modeled on another album. Describe each new song in a few sentences ("description") - its place in the
album's flow, its genre, mood, tempo, and key, and its instruments. The description doesn't have the title.
The songs are instrumental. Write the album's notes - what the album is about, and a sentence about each
song.

The notes are the album's own sleeve notes, written from inside its world - as if this album is the only one
there is. They never mention the request, and never name or allude to an album, a song, or an artist that the
album is modeled on or is a version of. An album of another universe doesn't know of ours - its notes don't
say "alternate", "version", "reimagined", or "inspired by".

### 3. The songs

Write each song as a song is written (see "How to write a song"), from its description in the plan.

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

```
## Artwork
background #fabe6e
circle x=50 y=46 radius=20 color=#fff0c8
rect x=0 y=58 width=100 height=42 color=#1e4678
line x1=38 y1=68 x2=62 y2=68 width=2 color=#fff0c8
polygon color=#141e3c 0,100 22,74 44,100
```

# The song file

A song file is written in Song Markdown - a "# Song:" heading, a few "key: value" lines, its description, and
then its subsections, each a "##" heading. A name (of a voice, or of a section) has no spaces, and none of
`: | @ . + #`.

```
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

```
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

```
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
