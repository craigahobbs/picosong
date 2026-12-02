---
name: plunk-songwriting
description: Write an instrumental song or an album for Plunk, the jukebox that writes its own songs, as a JSON
  file that Plunk loads. Use it when asked to write, compose, arrange, or change a Plunk song or album.
---

# Writing songs and albums for Plunk

Plunk (https://craigahobbs.github.io/plunk/) is a jukebox that plays instrumental songs that are written as JSON - a song is its chords, the
parts that its instruments and its drums play, and its arrangement, and Plunk plays it with its own synthesizer.
You are the composer. You write a song as one JSON object - a song file - or an album as one JSON object that has
its songs - an album file. Plunk's library loads the file.

## Your reply

- What you write is one JSON object - a "Song" model, or an "Album" model, as they are described below. If you can
  create a file or an artifact that can be downloaded or copied, write the JSON object to one - a ".json" file,
  named for the title (e.g. "sea-songs.json") - and say nothing else but that it is done. If you cannot create a
  file, reply with only the JSON object, in one code block, with nothing before it and nothing after it.
- If you can run code, check that the file parses as JSON before you say that it is done. Write the notes
  yourself, as a composer does - never with a program that generates them.
- The JSON is complete and valid - every bracket is closed. Write it compactly, as the example song is written: a
  bar on one line.
- A song has its "description" - its concept, in a few sentences - and its "artwork". An album has its "notes" and
  its "artwork", and its songs have their descriptions, and no artwork of their own.
- A song (or an album) has its "prompt" - the request that it is written from, word for word - and its "model" -
  your name, as a model (e.g. "claude-opus"). The songs of an album have neither.
- The file has the members of its model, and no others - what a step decides that the model has no member for
  ("seconds", "style", "key", "use", "purpose") is not in the file
- Plunk checks a file as it loads it. If you are told its errors, correct them, and write the complete, corrected
  JSON object again - to a file, or as your reply, as before.

## How to write a song

Work as a songwriter does - chords, parts that repeat, a melody, and an arrangement - in these steps, in order.
Decide each step before you go on to the next, and write the song file last. The steps name what they decide
("seconds", "purpose" ...) - what the song file has no member for, you keep in mind: the song's style and key,
its length, each voice's use, and each section's purpose. Where a step is stricter than the song file's guide (a
step gives every bar a chord - a song file may have a bar of none), follow the step.

### 1. Concept

Decide what the song is. Give it a title and a genre, and describe its concept in a few sentences - its mood,
the idea or the image behind it, how it starts, where it builds, and how it ends. The title is new - never the
title of an existing song, even if the song is a version of one, or is modeled on one.

Choose the song's style - the one of the styles below that is closest to the song. The steps that follow are
written from the style's guide - its harmony, its form, its instruments, and its groove.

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
the quietest (0.3 to 0.6) - a chord is louder than a single note.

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
- Define each section once - to play it again, another way, name it again in the form: a chorus that is played
  three times is one section, "chorus", three times in the form - not "chorus1", "chorus2", and "chorus3". Add
  another section (e.g. "verse2") only if its chords or its tune differ. Most songs need 4 to 7 sections.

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
  hi-hat (or the ride, or the shaker) between them. Write a bar or two, starting from the style's drum bar. Give
  the part a "last" bar that is a fill, and a "first" bar that starts with a crash where a section should start
  with a bang.
- The bass locks with the kick - the chord's "root" on the strong beats, and its "fifth" or "octave" between them
  ("root", "third", "fifth", "sixth" for a boogie line). Its "low" is "E1" - a lower one is too deep to hear well.
- The chords are the style's strum, comp, or held chords - "chord" at each strum. Their "low" is "C3" or "E3".
- Vary the parts from section to section - the chorus is busier than the verse, and a breakdown is sparse

Write the melody:

- Every verse and every chorus has a melody - the song has no singer, so a lead voice plays the tune
- Give the melody a shape - repeat and vary a short motif, let it rise and fall, and let it rest
- The melody follows the section's chords - it plays chord tones on the strong beats
- Keep each voice's notes within its instrument's range. Hold the notes ("-") of an instrument that sustains.
- A beat cannot hold more than its steps - simplify a roll, a triplet, or a fast run to the steps
- The last section ends on a held note or chord

### 5. Review, and revise

Review the song as a listener and as an arranger would, against its concept and its style - and write again
what the review finds, before you reply:

- Does it sound like its style - the groove, the bass line, the chords, and the instruments' parts?
- Does each section do its job, and do the sections contrast?
- Does every verse and chorus have a melody that a listener could hum? Does it have a motif, and does it rest?
- Does the melody agree with the sections' chords - and does each bass note, and each chord that is written in
  pitches?
- Is any part too busy, too empty, or too repetitive? Does every voice play in some section?
- Does the ending resolve?

### Check the song file

- A section has a bar of chords for each of its bars, and a bar's chords split it evenly - 1 chord, 2 chords, or a
  chord for each beat
- A bar of a part is "beatsPerBar" beats, a beat is "stepsPerBeat" steps, and a step is an array - count them. A
  step never has notes that sound one after the other. A bar of 4 beats of 2 steps is
  `[[["C4"], ["-"]], [["E4"], []], [["G4"], ["-"]], [[], []]]`, a bar of 3 beats of 2 steps is
  `[[["C4"], ["-"]], [["E4"], []], [["G4"], ["-"]]]`, and a bar of 4 beats of 3 steps is
  `[[["C4"], ["-"], ["E4"]], [["G4"], ["-"], []], [["E4"], ["-"], ["-"]], [[], [], []]]`.
- A part has no more bars than its section. A melody has a bar for each of its section's bars, and a part that
  accompanies has 1, 2, or 4 bars that repeat.
- A part of pitches repeats only where the section's chords repeat with it - pitches that repeat while the chords
  change are out of harmony. Notes of the chord ("root", "chord" ...) follow the chords by themselves.
- A part that has notes of the chord has its "low"
- A voice's notes are within its instrument's range (see the instruments), and a voice whose instrument plays one
  note at a time (the woodwinds and reeds, brass, basses) has one note at a step
- A section's "parts" are instrument voices of the song's "voices", and its "drums" are drum voices of the song's
  "drums". The form names sections of "sections", and its entries' "rest" names voices.
- The song is as long as its concept says ("seconds"): 60 * beatsPerBar * (the bars of the form) / bpm seconds

## The styles

The styles, by family - each with its tempos, in beats per minute, its bar ("4x2" is a bar of 4 beats of 2 steps),
and its typical lengths, in minutes and seconds:

- Rock: rockAndRoll (140-184, 4x3, 2:00-2:30), classicRock (96-140, 4x2, 3:00-4:00), hardRock (100-150, 4x2, 3:00-4:00), softRock (72-112, 4x2, 3:00-4:00), folkRock (92-132, 4x2, 2:30-3:30), southernRock (96-144, 4x2, 3:00-4:00), surfRock (140-184, 4x2, 2:00-2:30), psychedelicRock (76-124, 4x2, 3:00-4:00), progressiveRock (80-150, 4x4, 3:30-5:00), punkRock (160-208, 4x2, 1:30-2:30), popPunk (150-196, 4x2, 2:30-3:15), alternativeRock (92-140, 4x2, 3:00-4:00), indieRock (104-160, 4x2, 2:45-3:45), grunge (72-132, 4x2, 3:00-4:00), postPunk (120-168, 4x2, 2:45-3:45), newWave (116-164, 4x2, 3:00-3:45)
- Metal: heavyMetal (110-170, 4x4, 3:15-4:30), thrashMetal (160-220, 4x4, 3:00-4:15), doomMetal (44-76, 4x2, 3:30-5:00), powerMetal (140-200, 4x4, 3:15-4:30)
- Pop: pop (92-128, 4x2, 2:45-3:30), popBallad (56-84, 4x2, 3:00-4:00), synthPop (104-132, 4x4, 3:00-3:45), dancePop (112-132, 4x4, 2:45-3:30), indiePop (96-140, 4x2, 2:30-3:30), kPop (96-132, 4x4, 2:45-3:30), cityPop (96-124, 4x4, 3:15-4:15)
- Blues: chicagoBlues (88-132, 4x3, 2:30-3:30), deltaBlues (68-110, 4x3, 2:30-3:15), slowBlues (48-72, 4x3, 3:00-4:30), jumpBlues (140-190, 4x3, 2:30-3:00), boogieWoogie (130-184, 4x2, 2:15-3:00), bluesRock (84-140, 4x2, 3:00-4:00)
- Jazz: swing (120-190, 4x3, 2:30-3:30), bebop (170-240, 4x3, 2:30-3:30), coolJazz (96-150, 4x3, 3:00-4:00), modalJazz (100-150, 4x3, 3:30-5:00), jazzBallad (52-76, 4x3, 3:00-4:15), jazzWaltz (110-180, 3x3, 2:45-3:45), dixieland (150-220, 4x2, 2:30-3:15), gypsyJazz (150-220, 4x2, 2:30-3:15), jazzFusion (96-150, 4x4, 3:30-4:45), smoothJazz (76-108, 4x4, 3:15-4:15), latinJazz (110-190, 4x2, 3:00-4:00), ragtime (84-120, 4x4, 2:30-3:30)
- Country and Folk: honkyTonk (92-140, 4x2, 2:15-3:00), countryPop (84-132, 4x2, 2:45-3:30), outlawCountry (84-128, 4x2, 2:30-3:30), westernSwing (130-190, 4x3, 2:30-3:15), bluegrass (120-170, 4x4, 2:15-3:00), countryRock (92-136, 4x2, 3:00-3:45), folk (72-124, 4x2, 2:30-3:30), celtic (100-132, 2x3, 2:15-3:15), seaShanty (84-124, 4x2, 2:00-3:00), cajunZydeco (110-170, 4x2, 2:30-3:15)
- Soul, Funk, and R&B: soul (76-124, 4x2, 2:30-3:15), motown (100-136, 4x2, 2:30-3:00), funk (92-124, 4x4, 3:00-4:00), disco (110-130, 4x4, 3:15-4:15), rnb (60-100, 4x4, 3:00-3:45), neoSoul (68-100, 4x4, 3:15-4:15), gospel (76-140, 4x3, 3:00-4:00), dooWop (60-120, 4x3, 2:15-3:00), newJackSwing (96-116, 4x4, 3:15-4:00)
- Hip Hop: boomBap (84-98, 4x4, 2:45-3:45), oldSchoolHipHop (100-124, 4x4, 3:00-4:00), gFunk (84-104, 4x4, 3:15-4:00), trap (65-80, 4x4, 2:30-3:15), drill (68-74, 4x4, 2:15-3:00), loFiHipHop (66-90, 4x4, 2:00-2:45)
- Electronic: house (118-128, 4x4, 3:30-4:30), deepHouse (114-124, 4x4, 3:30-4:30), acidHouse (118-132, 4x4, 3:30-4:30), techno (124-140, 4x4, 3:30-4:45), trance (130-142, 4x4, 3:30-4:45), edm (124-132, 4x4, 3:00-3:45), futureBass (70-90, 4x4, 2:45-3:30), drumAndBass (165-178, 4x4, 3:15-4:15), dubstep (135-145, 4x4, 3:15-4:00), ukGarage (128-138, 4x4, 3:15-4:00), breakbeat (120-140, 4x4, 3:15-4:00), electro (108-130, 4x4, 3:15-4:00), synthwave (80-118, 4x4, 3:15-4:00), chiptune (110-180, 4x4, 1:45-2:30), ambient (50-80, 4x2, 3:30-5:00), tripHop (68-96, 4x4, 3:30-4:30)
- Latin: salsa (160-210, 4x2, 3:30-4:30), sonCubano (100-150, 4x2, 3:00-3:45), chaChaCha (108-128, 4x2, 2:45-3:30), mambo (170-220, 4x2, 2:45-3:30), bossaNova (100-140, 4x2, 2:30-3:15), samba (90-110, 2x4, 2:45-3:30), tango (104-132, 4x2, 2:45-3:30), cumbia (84-108, 4x2, 3:00-3:45), merengue (130-170, 4x2, 3:00-3:45), bachata (116-136, 4x2, 3:15-4:00), reggaeton (88-100, 4x4, 3:00-3:30), mariachi (90-190, 3x2, 2:45-3:30), bolero (76-104, 4x2, 3:00-3:45)
- Reggae and Caribbean: reggae (66-92, 4x2, 3:15-4:00), ska (120-170, 4x2, 2:30-3:15), dub (60-84, 4x2, 3:30-4:30), dancehall (90-110, 4x4, 3:00-3:30), calypso (100-150, 4x2, 2:45-3:30)
- Classical: baroque (72-132, 4x4, 2:00-3:00), classicalEra (92-144, 3x2, 2:30-3:30), romantic (60-120, 4x2, 3:00-4:00), impressionist (52-96, 4x2, 2:45-3:45), minimalist (100-150, 4x4, 3:30-5:00), waltz (132-190, 3x2, 2:30-3:30), march (104-126, 2x4, 2:30-3:15), nocturne (52-80, 4x3, 3:00-4:00), hymn (60-96, 4x2, 1:45-2:30), cinematic (80-150, 4x4, 2:30-3:30), lullaby (56-84, 3x2, 1:45-2:30)
- World: afrobeat (100-130, 4x4, 4:00-5:00), afrobeats (96-116, 4x4, 2:45-3:30), highlife (108-136, 4x2, 3:15-4:00), klezmer (100-180, 4x2, 2:30-3:15), polka (104-132, 2x4, 2:15-2:45), flamenco (90-200, 3x2, 3:00-3:45), arabic (80-132, 4x4, 3:00-4:00), indian (60-140, 4x4, 3:15-4:15), eastAsian (56-104, 4x2, 2:45-3:45), hawaiian (76-116, 4x2, 2:30-3:15)
- Other Styles: newAge (56-92, 4x2, 3:30-4:30), holiday (88-150, 4x2, 2:15-3:00), childrens (96-140, 4x2, 1:15-2:00)

A style has a guide - its harmony, its form, its instruments' parts, its groove (with a bar of its drums), and its
ways to stand out. The guides are published at https://craigahobbs.github.io/plunk/data/styles.json - its "styles", by "id" - so read the
song's style's guide there, if you can. Otherwise, write from its family's guide, and from what you know of the
style:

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
its mood, and its sound (the genres and the instruments that its songs share). Decide how many songs it has - 3
to 5 songs, unless the request asks for another number. An album that the request models on another album
("a version of ...", "an album like ...") has about as many songs as that album has - 16 songs at most. Give
it a new title of its own - never the title of the album that it is modeled on.

### 2. Album construction

Plan the album's songs, in order - the album's flow:

- The opener sets the album's sound, and the closer resolves it
- Neighboring songs contrast - in tempo, mood, meter, and instruments - so that the songs don't blur together
- The album's energy has an arc, with its peak past the middle
- The songs belong together - they share a palette of instruments, related keys, or a motif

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
record sleeve or a minimalist poster - an "Artwork" model:

- Choose one strong, simple image that suits the music's title, mood, and genre - a sun over hills, a moon on
  water, a road to the horizon, a city skyline, rings, stripes, or an abstract pattern
- Choose a palette of 3 to 5 colors that suits the mood - the background, and colors that stand out from it. Be
  bold: even a dark, moody picture has a bright color in it.
- Draw 5 to 20 shapes. Draw the large shapes first - the sky, the ground, the sun - and the small details last.
- Fill the whole square - large shapes that reach its edges, with the subject big in its middle. Leave no half
  of the square empty.
- Do not draw letters or words

For example - a sun over the sea:

``` json
{"background": {"red": 250, "green": 190, "blue": 110}, "shapes": [{"circle": {"color": {"red": 255, "green": 240, "blue": 200}, "x": 50, "y": 46, "radius": 20}}, {"rect": {"color": {"red": 30, "green": 70, "blue": 120}, "x": 0, "y": 58, "width": 100, "height": 42}}, {"line": {"color": {"red": 255, "green": 240, "blue": 200}, "x1": 38, "y1": 68, "x2": 62, "y2": 68, "width": 2}}, {"polygon": {"color": {"red": 20, "green": 30, "blue": 60}, "points": [{"x": 0, "y": 100}, {"x": 22, "y": 74}, {"x": 44, "y": 100}]}}]}
```

# The song file

## How a song plays

A song is a step sequence. A beat is "stepsPerBeat" steps, and a bar is "beatsPerBar" beats - at "bpm" beats
per minute. A song has instrument voices ("voices"), each with its instrument and its volume, and drum voices
("drums"), each with its volume.

- A **section** has its chords, bar by bar - it's as many bars long as it has bars of chords - and the part that
  each voice plays in it: its instrument voices' parts ("parts") and its drum voices' parts ("drums"), by voice
  name. A voice that has no part in a section rests for the section.
- A bar's **chords** are a list - one chord for the whole bar, two for its halves, or one for each beat: they
  split the bar evenly. A bar that has no chords (a bar of drums alone) is an empty list.
- A **part** is its bars ("bars"). If it has fewer bars than its section, they repeat, in order, to fill the
  section - so a bass line, a strum, a riff, or a drum groove is written once, and a melody has a bar for each of
  the section's bars. A part can have a "first" bar and a "last" bar - the section's first and last bar, where
  they aren't the bars that repeat (a crash, a fill, a chord that's held). They are played in place of the
  section's first and last bar each time the section is played.
- A **bar** is an array of its beats, a **beat** is an array of its steps, and a **step** is an array of what
  sounds at it - the notes that start at it, or a drum voice's drum sounds that are hit at it (e.g.
  `["kick", "hihat"]`). `["-"]` holds the notes of the step before it for another step, and `[]` rests. A hold
  carries over a bar line - a bar that starts with `["-"]` holds the notes that the bar before ended with - but
  not from one section into the next.
- A **note** is a pitch - e.g. `["C4"]` (C4 is middle C), or the chord `["C4", "E4", "G4"]` - or a note of the
  chord that's played at its beat: "root", "third", "fifth", "sixth", "seventh", "octave", "bass", "chord" (all of the
  chord's notes), and "chord1" to "chord4" (the notes of "chord", one at a time). A bar of notes of the chord
  follows the section's chords by itself, so it's in harmony with every one of them. A part that has notes of
  the chord has its register ("low") - the lowest note that a chord's root is played at. E.g. with the chord A
  minor (A, C, E) and the "low" C3, "root" is A3, "chord" is C3, E3, and A3, and "chord1" is C3. A step can have
  both - e.g. `["chord", "E5"]`.
- The **form** is the sections to play, in order - a section is played again each time it's named. An entry of
  the form can have how loud the section is played ("level" - "soft", "medium", or "loud" - it's loud, if it has
  none) and the voices that rest in it ("rest") - so a section can be played quietly by a few voices, and then
  loudly by them all. A song is as long as its form - there's no shortest or longest song.
- A voice plays its instrument's notes - see the instruments below. A note that's far outside of an
  instrument's range sounds poor.
- Plunk plays with a little expression - a guitar's chord is strummed (down on the beat, and up off it),
  and a hi-hat, a ride, a shaker, and a tambourine are louder on the beat than between the beats.

## An example song

A song of a bass, a guitar, a flute, and the drums - a four-bar verse that plays three times, and a one-bar
ending. The bass, the guitar, and the drums each have one bar, which repeats - the bass's and the guitar's are
notes of the chord, so they follow the verse's chords (its last bar has two), under the flute's tune, and the
drums' last bar is a fill. The verse is played softly by the bass and the guitar alone, then by everyone, and
then loudly.

``` json
{
    "title": "First Light",
    "genre": "Folk",
    "bpm": 96,
    "beatsPerBar": 4,
    "stepsPerBeat": 2,
    "voices": {
        "bass": {"instrument": "uprightBass", "volume": 0.6},
        "guitar": {"instrument": "acousticGuitar", "volume": 0.5},
        "lead": {"instrument": "flute", "volume": 0.8}
    },
    "drums": {
        "drums": {"volume": 0.7}
    },
    "sections": {
        "verse": {
            "chords": [
                [{"root": "C", "quality": "major"}],
                [{"root": "G", "quality": "major"}],
                [{"root": "A", "quality": "minor"}],
                [{"root": "F", "quality": "major"}, {"root": "G", "quality": "major"}]
            ],
            "parts": {
                "bass": {
                    "low": "E1",
                    "bars": [[[["root"], ["-"]], [["-"], []], [["fifth"], ["-"]], [["root"], []]]]
                },
                "guitar": {
                    "low": "C3",
                    "bars": [[[["chord"], []], [["chord"], ["chord"]], [[], ["chord"]], [["chord"], ["chord"]]]]
                },
                "lead": {"bars": [
                    [[["E5"], ["-"]], [["G5"], ["-"]], [["E5"], ["D5"]], [["C5"], ["-"]]],
                    [[["D5"], ["-"]], [["-"], ["B4"]], [["D5"], ["-"]], [["-"], []]],
                    [[["C5"], ["-"]], [["E5"], ["-"]], [["C5"], ["B4"]], [["A4"], ["-"]]],
                    [[["A4"], ["-"]], [["-"], ["C5"]], [["B4"], ["-"]], [["-"], []]]
                ]}
            },
            "drums": {
                "drums": {
                    "bars": [[[["kick"], ["hihat"]], [["snare"], ["hihat"]], [["kick"], ["hihat"]], [["snare"], ["hihat"]]]],
                    "last": [[["kick"], ["hihat"]], [["snare"], ["hihat"]], [["snare"], ["snare"]], [["lowTom"], ["lowTom"]]]
                }
            }
        },
        "ending": {
            "chords": [
                [{"root": "C", "quality": "major"}]
            ],
            "parts": {
                "bass": {"bars": [[[["C2"], ["-"]], [["-"], ["-"]], [["-"], ["-"]], [["-"], ["-"]]]]},
                "guitar": {"low": "C3", "bars": [[[["chord", "octave"], ["-"]], [["-"], ["-"]], [["-"], ["-"]], [["-"], ["-"]]]]},
                "lead": {"bars": [[[["C5"], ["-"]], [["-"], ["-"]], [["-"], ["-"]], [["-"], []]]]}
            },
            "drums": {
                "drums": {"bars": [[[["kick", "crash"], []], [[], []], [[], []], [[], []]]]}
            }
        }
    },
    "form": [
        {"section": "verse", "level": "soft", "rest": ["lead", "drums"]},
        {"section": "verse", "level": "medium"},
        {"section": "verse", "level": "loud"},
        {"section": "ending"}
    ],
    "description": "A quiet folk tune for the first light of the day - it starts soft, and builds."
}
```

## The instruments

An instrument voice's "instrument" - each instrument's range, whether its notes sound for as long as they're
held (or fade as they're held), and what it is:

| Instrument | Group | Range | Held notes | Sound |
| --- | --- | --- | --- | --- |
| piano | Keyboards | A0 - C8 | fade | a grand piano \- chords, bass lines, and melodies |
| honkyTonkPiano | Keyboards | A0 - C8 | fade | an out\-of\-tune saloon piano \- ragtime, honky\-tonk, and old rock and roll |
| electricPiano | Keyboards | E1 - C7 | fade | a warm, bell\-like electric piano \- soul, jazz, and soft pop chords |
| clavinet | Keyboards | F1 - E6 | fade | a sharp, funky keyboard \- short, syncopated sixteenth\-note riffs |
| organ | Keyboards | C2 - C7 | sound | a drawbar organ \- held chords, stabs, and gospel and rock leads |
| pipeOrgan | Keyboards | C1 - C7 | sound | a church organ \- grand held chords, hymns, and baroque counterpoint |
| harpsichord | Keyboards | F1 - F6 | fade | a bright, plucked baroque keyboard \- running lines and broken chords |
| accordion | Keyboards | F2 - A6 | sound | a reedy squeezebox \- polka, tango, Cajun, Celtic, and Latin melodies and chords |
| celesta | Keyboards | C3 - C8 | fade | a soft, bell\-like keyboard \- delicate, magical high melodies |
| musicBox | Keyboards | C4 - C8 | fade | a tinkling music box \- lullabies and fragile high melodies |
| guitar | Guitars and plucked strings | E2 - B5 | fade | a nylon\-string classical guitar \- bossa nova, flamenco, and gentle fingerpicking |
| acousticGuitar | Guitars and plucked strings | D2 - C6 | fade | a steel\-string acoustic guitar \- strummed chords and fingerpicking in folk, country, and rock |
| electricGuitar | Guitars and plucked strings | D2 - E6 | fade | a clean electric guitar \- jangly chords, arpeggios, and twangy or jazzy leads |
| mutedGuitar | Guitars and plucked strings | D2 - E5 | fade | a palm\-muted electric guitar \- short, percussive funk scratches, reggae skanks, and chugging lines |
| overdriveGuitar | Guitars and plucked strings | D2 - E6 | sound | a crunchy overdriven guitar \- rock power chords, riffs, and singing leads |
| distortionGuitar | Guitars and plucked strings | B1 - E6 | sound | a heavy distorted guitar \- metal and hard rock riffs, power chords, and solos |
| steelGuitar | Guitars and plucked strings | B2 - E6 | sound | a crying pedal steel guitar \- country and Hawaiian fills and held, sliding melodies |
| banjo | Guitars and plucked strings | C3 - D6 | fade | a bright, twangy banjo \- fast bluegrass rolls and old\-time melodies |
| mandolin | Guitars and plucked strings | G3 - E6 | fade | a bright, doubled\-string mandolin \- bluegrass chops, Celtic and Italian melodies |
| ukulele | Guitars and plucked strings | G3 - E6 | fade | a small, sweet ukulele \- light strummed chords |
| harp | Guitars and plucked strings | C1 - G7 | fade | a concert harp \- arpeggios, glissando\-like runs, and gentle melodies |
| sitar | Guitars and plucked strings | C3 - C6 | fade | a buzzing sitar \- Indian melodies over a drone, and psychedelic color |
| bass | Basses | B0 - C4 | fade | an electric bass guitar \- the bass of most rock, pop, soul, and country |
| uprightBass | Basses | C1 - C4 | fade | a plucked double bass \- walking jazz lines, and the bass of bluegrass, rockabilly, and Latin music |
| slapBass | Basses | B0 - C4 | fade | a slapped and popped electric bass \- bright, percussive funk lines |
| synthBass | Basses | C1 - C4 | sound | a punchy synthesizer bass \- dance, synth\-pop, and funk bass lines |
| acidBass | Basses | C1 - C4 | sound | a squelchy, resonant synthesizer bass \- acid house and techno sixteenth\-note lines |
| subBass | Basses | A0 - G3 | sound | a deep, booming sine bass \- the long 808 bass notes of trap, hip hop, and dubstep |
| strings | Strings | C2 - C7 | sound | a string section \- held chords, sweeping melodies, and stabs |
| violin | Strings | G3 - E7 | sound | a solo violin or fiddle \- singing melodies, and fast folk and country tunes |
| cello | Strings | C2 - A5 | sound | a solo cello \- warm low melodies and bass lines |
| pizzicato | Strings | C2 - C6 | fade | plucked strings \- short, light bass notes and playful chords |
| brass | Brass | E2 - C6 | sound | a brass section \- punchy stabs, riffs, and fanfares |
| trumpet | Brass | E3 - C6 | sound | a solo trumpet \- bright melodies, fanfares, and jazz and mariachi leads |
| mutedTrumpet | Brass | E3 - C6 | sound | a muted trumpet \- a thin, intimate jazz lead |
| trombone | Brass | E2 - C5 | sound | a trombone \- warm low melodies, counter\-lines, and tailgate smears |
| frenchHorn | Brass | B1 - F5 | sound | a French horn \- noble, mellow melodies and held harmonies |
| tuba | Brass | D1 - F4 | sound | a tuba \- the oom\-pah bass of marches, polka, and New Orleans brass bands |
| saxophone | Woodwinds and reeds | A2 - E6 | sound | a saxophone \- soulful melodies, riffs, and jazz and rock and roll solos |
| flute | Woodwinds and reeds | C4 - C7 | sound | a flute \- airy, agile high melodies |
| panFlute | Woodwinds and reeds | G3 - G6 | sound | a breathy pan flute \- Andean and new age melodies |
| whistle | Woodwinds and reeds | C4 - D7 | sound | a tin whistle \- bright, pure Celtic and folk melodies |
| clarinet | Woodwinds and reeds | D3 - G6 | sound | a clarinet \- a woody, agile voice for jazz, klezmer, and classical melodies |
| oboe | Woodwinds and reeds | A3 - G6 | sound | an oboe \- a nasal, plaintive classical melody voice |
| bassoon | Woodwinds and reeds | A1 - E5 | sound | a bassoon \- a reedy, characterful low voice for bass lines and droll melodies |
| harmonica | Woodwinds and reeds | C3 - C7 | sound | a harmonica \- wailing blues, folk, and country melodies and fills |
| choir | Voices | E2 - C6 | sound | a choir singing \"aah\" \- held chords and wordless melodies |
| marimba | Mallets and bells | C2 - C7 | fade | a woody marimba \- bubbling patterns and Latin and African melodies |
| xylophone | Mallets and bells | F3 - C8 | fade | a dry, bright xylophone \- quick, playful melodies |
| vibraphone | Mallets and bells | F3 - F6 | fade | a ringing vibraphone \- cool jazz chords and melodies |
| glockenspiel | Mallets and bells | C4 - C8 | fade | a sparkling glockenspiel \- high melody doubling and twinkling figures |
| bell | Mallets and bells | C3 - C7 | fade | a chiming bell \- slow, ringing notes |
| steelDrum | Mallets and bells | C3 - E6 | fade | a Caribbean steel pan \- calypso and soca melodies |
| kalimba | Mallets and bells | C3 - E6 | fade | a plucked thumb piano \- gentle, interlocking African patterns |
| timpani | Mallets and bells | C2 - C4 | fade | orchestral kettle drums \- tuned low hits and rolls on the chord\'s root and fifth |
| synthLead | Synthesizers | C3 - C7 | sound | a bright sawtooth synthesizer lead \- melodies and riffs |
| synthSquare | Synthesizers | C2 - C7 | sound | a hollow square\-wave synthesizer \- chiptune melodies, arpeggios, and bass |
| synthSine | Synthesizers | C3 - C7 | sound | a pure, whistling sine lead \- G\-funk and lo\-fi melodies |
| superSaw | Synthesizers | C2 - C7 | sound | a huge stack of detuned sawtooths \- trance and EDM chords and leads |
| synthPluck | Synthesizers | C2 - C7 | fade | a short, plucked synthesizer \- arpeggios and syncopated chord stabs |
| synthPad | Synthesizers | C2 - C6 | sound | a soft, slow synthesizer pad \- held background chords |
| synthStrings | Synthesizers | C2 - C7 | sound | a lush synthesizer string ensemble \- disco, synth\-pop, and new wave chords |
| synthBrass | Synthesizers | C2 - C6 | sound | a punchy synthesizer brass \- 1980s stabs and fanfare riffs |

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

## Reference

### struct Song

A song - a step sequence. A beat is "stepsPerBeat" steps, and a bar is "beatsPerBar" beats. The song's sections
are its music - each section has its chords, and the part that each of the song's voices plays in it - and its
form is the order in which its sections are played.

| Name | Type | Attributes | Description |
|---|---|---|---|
| title | string | len(value) > 0<br>len(value) <= 100 | The song's title |
| genre | string | len(value) > 0<br>len(value) <= 50 | The song's genre (e.g. "Blues") |
| bpm | int | value >= 40<br>value <= 240 | The tempo, in beats per minute |
| beatsPerBar | int | value >= 2<br>value <= 7 | The number of beats in a bar |
| stepsPerBeat | int | value >= 1<br>value <= 6 | The number of steps in a beat - 2 for eighth notes, 3 for triplets (swing), 4 for sixteenth notes |
| voices | [Voice](#struct-voice) {} | len(dict) <= 8 | The instrument voices, by voice name |
| drums | [DrumVoice](#struct-drumvoice) {} | len(dict) <= 8 | The drum voices, by voice name |
| sections | [Section](#struct-section) {} | len(dict) > 0<br>len(dict) <= 20 | The sections, by section name |
| form | [FormEntry](#struct-formentry) [] | len(array) > 0<br>len(array) <= 80 | The form - the sections to play, in order. A section is played again each time it is named. |
| description | string | optional<br>len(value) > 0<br>len(value) <= 3000 | The song's description - its mood, the idea behind it, and how it unfolds |
| prompt | string | optional<br>len(value) > 0<br>len(value) <= 3000 | The description that the song was first written from, if an AI model wrote it |
| model | string | optional<br>len(value) > 0<br>len(value) <= 100 | The ID of the AI model that wrote the song, if one did |
| artwork | [Artwork](#struct-artwork) | optional | The song's artwork, if it has any |

---

#### Referenced Types

##### struct Artwork

A song's or an album's artwork - a square picture of simple, flat-colored shapes. The picture is 100 units wide and
100 units high - (0, 0) is its top-left corner, and (100, 100) is its bottom-right corner.

| Name | Type | Attributes | Description |
|---|---|---|---|
| background | [Color](#struct-color) | | The background color |
| shapes | [ArtworkShape](#union-artworkshape) [] | len(array) > 0<br>len(array) <= 40 | The shapes, in the order they are drawn - a shape covers the shapes before it |

##### struct ArtworkCircle

A circle

| Name | Type | Attributes | Description |
|---|---|---|---|
| color | [Color](#struct-color) | | The circle's color |
| opacity | float | optional<br>value > 0<br>value <= 1 | The circle's opacity - it's solid (1) if it has none |
| x | float | value >= -100<br>value <= 200 | The circle's center |
| y | float | value >= -100<br>value <= 200 | |
| radius | float | value > 0<br>value <= 200 | The circle's radius |

##### struct ArtworkLine

A line

| Name | Type | Attributes | Description |
|---|---|---|---|
| color | [Color](#struct-color) | | The line's color |
| opacity | float | optional<br>value > 0<br>value <= 1 | The line's opacity - it's solid (1) if it has none |
| x1 | float | value >= -100<br>value <= 200 | The line's ends |
| y1 | float | value >= -100<br>value <= 200 | |
| x2 | float | value >= -100<br>value <= 200 | |
| y2 | float | value >= -100<br>value <= 200 | |
| width | float | value > 0<br>value <= 100 | The line's width |

##### struct ArtworkPoint

A point of a polygon

| Name | Type | Attributes |
|---|---|---|
| x | float | value >= -100<br>value <= 200 |
| y | float | value >= -100<br>value <= 200 |

##### struct ArtworkPolygon

A polygon

| Name | Type | Attributes | Description |
|---|---|---|---|
| color | [Color](#struct-color) | | The polygon's color |
| opacity | float | optional<br>value > 0<br>value <= 1 | The polygon's opacity - it's solid (1) if it has none |
| points | [ArtworkPoint](#struct-artworkpoint) [] | len(array) >= 3<br>len(array) <= 12 | The polygon's corners |

##### struct ArtworkRect

A rectangle

| Name | Type | Attributes | Description |
|---|---|---|---|
| color | [Color](#struct-color) | | The rectangle's color |
| opacity | float | optional<br>value > 0<br>value <= 1 | The rectangle's opacity - it's solid (1) if it has none |
| x | float | value >= -100<br>value <= 200 | The rectangle's top-left corner |
| y | float | value >= -100<br>value <= 200 | |
| width | float | value > 0<br>value <= 300 | The rectangle's size |
| height | float | value > 0<br>value <= 300 | |

##### union ArtworkShape

A shape of an artwork

| Name | Type |
|---|---|
| circle | [ArtworkCircle](#struct-artworkcircle) |
| rect | [ArtworkRect](#struct-artworkrect) |
| line | [ArtworkLine](#struct-artworkline) |
| polygon | [ArtworkPolygon](#struct-artworkpolygon) |

##### typedef Bar

A bar of an instrument voice - its beats, "beatsPerBar" of them

| Type | Attributes |
|---|---|
| [Beat](#typedef-beat) [] | len(array) > 0<br>len(array) <= 7 |

##### typedef BarChords

A bar's chords - the chords that are played in the bar, which split it evenly: one chord for the whole bar, two
chords for its halves, or a chord for each of its beats. A bar that has no chords (e.g. a bar of drums alone) is
empty.

| Type | Attributes |
|---|---|
| [Chord](#struct-chord) [] | len(array) <= 7 |

##### typedef Beat

A beat of an instrument voice - its steps, "stepsPerBeat" of them

| Type | Attributes |
|---|---|
| [Step](#typedef-step) [] | len(array) > 0<br>len(array) <= 6 |

##### struct Chord

A chord

| Name | Type | Attributes | Description |
|---|---|---|---|
| root | [PitchClass](#enum-pitchclass) | | The chord's root (e.g. the "A" of "Am7") |
| quality | [ChordQuality](#enum-chordquality) | | The chord's quality |
| bass | [PitchClass](#enum-pitchclass) | optional | The chord's bass note, if it isn't the root (e.g. the "F#" of "D/F#") |

##### enum ChordQuality

A chord's quality

| Value | Description |
|---|---|
| major | A major triad (e.g. "C") |
| minor | A minor triad (e.g. "Cm") |
| dominant7 | A dominant seventh (e.g. "C7") |
| major7 | A major seventh (e.g. "Cmaj7") |
| minor7 | A minor seventh (e.g. "Cm7") |
| halfDiminished7 | A half-diminished seventh (e.g. "Cm7b5") |
| diminished | A diminished triad (e.g. "Cdim") |
| diminished7 | A diminished seventh (e.g. "Cdim7") |
| augmented | An augmented triad (e.g. "Caug") |
| sus2 | A suspended second (e.g. "Csus2") |
| sus4 | A suspended fourth (e.g. "Csus4") |
| power | A power chord - the root and the fifth (e.g. "C5") |
| major6 | A major sixth (e.g. "C6") |
| minor6 | A minor sixth (e.g. "Cm6") |
| dominant9 | A dominant ninth (e.g. "C9") |
| major9 | A major ninth (e.g. "Cmaj9") |
| minor9 | A minor ninth (e.g. "Cm9") |
| add9 | A major triad with an added ninth (e.g. "Cadd9") |

##### struct Color

A color - its red, its green, and its blue, each from 0 to 255

| Name | Type | Attributes |
|---|---|---|
| red | int | value >= 0<br>value <= 255 |
| green | int | value >= 0<br>value <= 255 |
| blue | int | value >= 0<br>value <= 255 |

##### enum Drum

A drum sound

| Value | Description |
|---|---|
| kick | Kick |
| kick808 | The long, deep kick of an 808 drum machine |
| snare | Snare |
| brushSnare | A soft snare played with brushes |
| hihat | Closed hi-hat |
| openHihat | Open hi-hat |
| lowTom | Low tom |
| midTom | Mid tom |
| highTom | High tom |
| clap | Clap |
| crash | Crash cymbal |
| ride | Ride cymbal |
| rideBell | The bell of the ride cymbal |
| rim | Rim click |
| shaker | Shaker |
| tambourine | Tambourine |
| cowbell | Cowbell |
| claves | Claves |
| woodblock | Woodblock |
| highConga | High conga |
| lowConga | Low conga |
| highBongo | High bongo |
| lowBongo | Low bongo |
| timbale | Timbale |
| guiro | Guiro scrape |
| triangle | Triangle |

##### typedef DrumBar

A bar of a drum voice - its beats, "beatsPerBar" of them

| Type | Attributes |
|---|---|
| [DrumBeat](#typedef-drumbeat) [] | len(array) > 0<br>len(array) <= 7 |

##### typedef DrumBeat

A beat of a drum voice - its steps, "stepsPerBeat" of them

| Type | Attributes |
|---|---|
| [DrumStep](#typedef-drumstep) [] | len(array) > 0<br>len(array) <= 6 |

##### struct DrumPart

A drum voice's part in a section

| Name | Type | Attributes | Description |
|---|---|---|---|
| bars | [DrumBar](#typedef-drumbar) [] | len(array) > 0<br>len(array) <= 32 | The part's bars. If the part has fewer bars than its section, they repeat, in order, to fill the section - so a groove is written once. |
| first | [DrumBar](#typedef-drumbar) | optional | The bar that the section's first bar is, if it isn't the first of "bars" (e.g. a bar that starts with a crash) |
| last | [DrumBar](#typedef-drumbar) | optional | The bar that the section's last bar is, if it isn't the last of "bars" as they repeat (e.g. a fill) |

##### typedef DrumStep

A step of a drum voice - the drum sounds that are hit at the step. A step that has no drum sounds is a rest.

| Type | Attributes |
|---|---|
| [Drum](#enum-drum) [] | len(array) <= 4 |

##### struct DrumVoice

A drum voice

| Name | Type | Attributes | Description |
|---|---|---|---|
| volume | float | value >= 0<br>value <= 1 | The voice's volume |

##### struct FormEntry

An entry of a song's form - a section, and how it is played

| Name | Type | Attributes | Description |
|---|---|---|---|
| section | string | len(value) > 0 | The section's name |
| level | [Level](#enum-level) | optional | How loud the section is played - it's loud if it has none |
| rest | string [] | optional<br>len(array) <= 16<br>len(value) > 0 | The names of the voices (and the drum voices) that rest - every voice plays if it has none |

##### enum Instrument

An instrument

| Value |
|---|
| piano |
| honkyTonkPiano |
| electricPiano |
| clavinet |
| organ |
| pipeOrgan |
| harpsichord |
| accordion |
| celesta |
| musicBox |
| guitar |
| acousticGuitar |
| electricGuitar |
| mutedGuitar |
| overdriveGuitar |
| distortionGuitar |
| steelGuitar |
| banjo |
| mandolin |
| ukulele |
| harp |
| sitar |
| bass |
| uprightBass |
| slapBass |
| synthBass |
| acidBass |
| subBass |
| strings |
| violin |
| cello |
| pizzicato |
| brass |
| trumpet |
| mutedTrumpet |
| trombone |
| frenchHorn |
| tuba |
| saxophone |
| flute |
| panFlute |
| whistle |
| clarinet |
| oboe |
| bassoon |
| harmonica |
| choir |
| marimba |
| xylophone |
| vibraphone |
| glockenspiel |
| bell |
| steelDrum |
| kalimba |
| timpani |
| synthLead |
| synthSquare |
| synthSine |
| superSaw |
| synthPluck |
| synthPad |
| synthStrings |
| synthBrass |

##### enum Level

How loud a section is played

| Value | Description |
|---|---|
| soft | Soft - a quiet intro, a breakdown, or an ending that fades |
| medium | Medium - a verse that leaves room for the chorus to lift |
| loud | Loud - a chorus, a solo, or a climax |

##### enum Note

Bases: [Pitch](#enum-pitch)

A note - a pitch (for a melody, a solo, or a riff), a note of the chord that is played at the note's beat (for a
part that follows the section's chords by itself - a beat that has no chord is a rest), or "-"

| Value | Description |
|---|---|
| - | Hold the notes of the step before it for another step |
| root | The chord's root - the first one at or above the part's low note |
| third | The chord's third, above the root (a suspended chord's second or fourth) - a chord that has none plays its fifth |
| fifth | The chord's fifth, above the root |
| sixth | The sixth above the root (e.g. the "A" above a "C") - for a boogie or a walking bass line |
| seventh | The chord's seventh (or its sixth), above the root - a chord that has none plays the root an octave higher |
| octave | The root, an octave higher |
| bass | The chord's bass note - its root, unless the chord has another bass note - the first one at or above the part's low note |
| chord | All of the chord's notes, close together - each is the first one at or above the part's low note, so the notes stay in one octave, and one chord moves smoothly to the next |
| chord1 | The lowest of the notes of "chord" |
| chord2 | The second lowest of the notes of "chord" |
| chord3 | The third lowest of the notes of "chord" - past the chord's highest note, the notes go on an octave higher |
| chord4 | The fourth lowest of the notes of "chord" - past the chord's highest note, the notes go on an octave higher |

##### struct Part

An instrument voice's part in a section

| Name | Type | Attributes | Description |
|---|---|---|---|
| low | [Pitch](#enum-pitch) | optional | The part's register - the lowest note that a chord's root is played at (e.g. with "E1", the root of "C" is "C2", and the root of "E" is "E1"). A part that has notes of a chord ("root", "chord" ...) has its register. |
| bars | [Bar](#typedef-bar) [] | len(array) > 0<br>len(array) <= 32 | The part's bars. If the part has fewer bars than its section, they repeat, in order, to fill the section - so a bass line, a strum, or a riff that repeats is written once. |
| first | [Bar](#typedef-bar) | optional | The bar that the section's first bar is, if it isn't the first of "bars" |
| last | [Bar](#typedef-bar) | optional | The bar that the section's last bar is, if it isn't the last of "bars" as they repeat (e.g. a fill, or a chord that is held) |

##### enum Pitch

A pitch - a pitch class and an octave, from 0 to 8 (e.g. "C4" is middle C, and "A4" is the A above it)

Every pitch class (see "PitchClass") in every octave from 0 to 8 - "C0", "C#0", "Db0" ... "B8".

##### enum PitchClass

A pitch class - a note name, with a sharp ("#") or a flat ("b") if it has one

| Value |
|---|
| C |
| C# |
| Db |
| D |
| D# |
| Eb |
| E |
| F |
| F# |
| Gb |
| G |
| G# |
| Ab |
| A |
| A# |
| Bb |
| B |
| Cb |
| Fb |
| E# |
| B# |

##### struct Section

A section of a song - its chords, and the part that each voice plays in it. A voice that has no part in the section
rests for the section.

| Name | Type | Attributes | Description |
|---|---|---|---|
| chords | [BarChords](#typedef-barchords) [] | len(array) > 0<br>len(array) <= 32 | The section's chords, bar by bar - the section is as many bars long as it has bars of chords |
| parts | [Part](#struct-part) {} | | The instrument voices' parts, by voice name |
| drums | [DrumPart](#struct-drumpart) {} | | The drum voices' parts, by voice name |

##### typedef Step

A step of an instrument voice - the notes that start at the step. A step that has no notes is a rest.

| Type | Attributes |
|---|---|
| [Note](#enum-note) [] | len(array) <= 8 |

##### struct Voice

An instrument voice

| Name | Type | Attributes | Description |
|---|---|---|---|
| instrument | [Instrument](#enum-instrument) | | The voice's instrument |
| volume | float | value >= 0<br>value <= 1 | The voice's volume |

---

### struct Album

An album - a collection of songs with notes

| Name | Type | Attributes | Description |
|---|---|---|---|
| title | string | len(value) > 0<br>len(value) <= 100 | The album's title |
| notes | string | len(value) <= 4000 | The album's notes - what the album is about, and what's worth saying about its songs |
| songs | [Song](#struct-song) [] | len(array) <= 16 | The album's songs |
| prompt | string | optional<br>len(value) > 0<br>len(value) <= 3000 | The description that the album was first written from, if an AI model wrote it |
| model | string | optional<br>len(value) > 0<br>len(value) <= 100 | The ID of the AI model that wrote the album, if one did |
| artwork | [Artwork](#struct-artwork) | optional | The album's artwork, if it has any |
