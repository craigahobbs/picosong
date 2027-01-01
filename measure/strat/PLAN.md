# The plan - how the modeled instruments succeed

Written 2026-12-30, for whoever resumes the work. Read this first; `README.md` is the record of what was built and tested, and
`fit/README.md` the record of the first fit.

**The goal is achievable**: a modeled instrument that's no further from a real one than two takes of the real one are from
each other - on single notes, and then on played phrases. The physics is known, and the engine that solves it is built and
checked. What was wrong was the direction of the research.

## The direction: learn from real notes first, then explain

The guitar was built up from published measurements of its parts, and only then compared with real sound. So each value that
nobody has published stopped the work (ten rows of `rig/README.md` wait for a measurement), and the parts' errors added up.

It's turned around: **the engine's physics is the structure; what it doesn't know is learned from real recordings; and a
learned part is replaced by derived physics when the physics is nearer, on notes that were held out.** A learned part is said
to be learned. The instrument gets nearer at every step, and no step waits for a measurement that doesn't exist.

Two prototypes say that this works (2026-12-30, the Gretsch, each judged on pitches that it wasn't fitted to):

- A loss learned by frequency alone, one curve for the plain strings and one for the wound, took the decay's error from 2.22 to
  1.15 thresholds (`audibility.js`'s - the measured guitar's is 0.45).
- An ordinary note doesn't touch a fret, so its partials are known without rendering it: the pluck's comb, the pickup's comb, the
  circuit's response, and the decay. Fitted so, the partials' levels' error went from 7.6 dB to 4.1, and to 3.6 with each note's
  pluck position from another take (two real plucks: 2.0; the rendered model: 8.6). About 5,000 trials of the whole guitar took a
  second on one core - the first fit, which renders, took an hour on 16.

## The yardstick

`yardstick.js`, by two independent measures: the note as it's heard (the ear model that judges the library's measured
instruments), over the whole note and its attack, and its partials - each one's level, each strong one's fade, and how far they've
fallen together by 50 ms to 0.8 s (`fall` - the note's loudness in time). `node takes.js` measures the goal with it, on 48 notes
of the Gretsch (`takes/takes.json` - the median / the 90th percentile):

| | pitch (cents) | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|---|
| two plucks of one real note (the goal) | 0.5 / 1.7 | 1.8 / 3.7 | 1.6 / 3.9 | 1.5 / 4.1 | 1.4 / 4.6 | 0.2 / 0.8 |
| the next real note on its string, moved to its pitch | 0.6 / 3.4 | 4.2 / 6.1 | 3.7 / 5.8 | 3.5 / 5.9 | 4.9 / 8.5 | 0.7 / 2.7 |
| picosong's measured guitar | 5.4 / 8.2 | 3.0 / 4.5 | 3.3 / 5.2 | 1.6 / 3.9 | 2.4 / 5.6 | 0.7 / 1.8 |
| the measured guitar without these notes, each between the notes beside it (the row to beat) | 5.9 / 9.6 | 4.8 / 7.3 | 4.7 / 6.7 | 3.8 / 7.2 | 7.6 / 15.6 | 1.3 / 3.0 |
| **the learned guitar** (`fit/closedFit.js`), fitted to its other notes | 2.7 / 8.8 | 3.6 / 5.4 | 3.4 / 5.5 | 2.7 / 4.7 | 3.7 / 7.4 | 0.6 / 2.3 |
| ... and given the note's other takes (`fit/own.js`) | 2.5 / 8.6 | 2.7 / 4.5 | 2.5 / 4.8 | 1.6 / 4.1 | 1.4 / 4.2 | 0.3 / 1.0 |
| two plucks of the learned guitar (`fit/variation.js` - right when it's as the first row is) | 0.7 / 1.8 | 2.4 / 4.6 | 2.3 / 4.8 | 1.9 / 3.9 | 1.2 / 2.3 | 0.3 / 1.2 |
| the modeled guitar, not fitted to this guitar | 4.3 / 8.5 | 8.9 / 11.3 | 6.8 / 11.1 | 6.9 / 9.3 | 10.3 / 18.2 | 1.7 / 3.4 |

The measured guitar's row is of the very notes that it was measured from, and the learned guitar's is of notes that it never
heard. Two rows say what that's worth. **On notes that neither has heard, the learned guitar is nearer than the measured one**, by
every median, and by the fades' most of all: what physics knows carries from note to note, and measurements don't. And it's a
little nearer to a note than the same guitar's next note on the string is.

**Two tests, in place of one row** (2026-12-30). The bar was the measured guitar's own row, and part of what's in that is each
note's own beats, which no guitar that hasn't heard the note can have. So a modeled guitar has two tests:

1. *It's nearer than the measured guitar on notes that neither has heard* - by every median of the row above. The Gretsch is. (The
   Stratocaster has no measured guitar of its own to be judged against.)
2. *It varies as a real guitar does*: its partials waver as unevenly (`fit/waver.js`), and two of its plucks are as far apart as two
   real plucks are (the first row). The archtop does, and the Gretsch and the bass nearly do: their plucks' fades are two
   thirds as unlike as real ones' are. The Stratocaster's partials do, nearly, and its plucks can't be judged: its recording has one of
   each note.

And on the Stratocaster (`node fit/heldOut.js` - EGFxSet, 122 of the notes that nothing was fitted to; it has one take of each
note, so it has no row for two plucks; each guitar has one pluck for every note):

| | pitch (cents) | heard (dB) | attack (dB) | levels (dB) | decay (dB/s) | fall (dB) |
|---|---|---|---|---|---|---|
| the next real note on its string, moved to its pitch | 0.5 / 2.6 | 4.6 / 6.1 | 4.1 / 5.3 | 3.7 / 6.9 | 6.3 / 7.7 | 0.7 / 2.0 |
| **the learned guitar** (`fit/closedFit.js`) | 2.4 / 7.4 | 5.4 / 7.3 | 4.8 / 7.7 | 4.1 / 6.2 | 5.8 / 10.3 | 1.2 / 3.0 |
| the preset of the first fit (`fit/fit.js`) | 2.4 / 4.9 | 7.0 / 11.4 | 6.7 / 14.0 | 5.1 / 7.0 | 7.8 / 17.3 | 1.9 / 5.4 |
| the modeled guitar, not fitted | 1.9 / 5.1 | 8.8 / 12.9 | 9.1 / 16.2 | 5.6 / 7.5 | 12.5 / 21.7 | 2.9 / 6.3 |
| picosong's measured guitar (another guitar, the Gretsch) | 2.7 / 6.8 | 9.8 / 15.9 | 8.5 / 11.8 | 6.8 / 9.4 | 10.0 / 18.0 | 1.6 / 3.8 |

- **The unfitted model is as far from a real guitar as another real guitar is.** So much of its error is which guitar it is - its
  pickups, its circuit, its player - and not what a guitar is. Fit a guitar before blaming the physics.
- **What's learned beats what was tuned**: the first fit moved values within their published ranges, for an hour on 16 cores, and
  is 7.0 dB from the guitar as it's heard. The second learned them, in half a minute on one, and is 5.4. (With each note's own
  pluck, which a note that isn't recorded doesn't have, so is the first.)
- The first yardstick (`audibility.js`'s spectrum - the largest band's change at any moment) misled. It hardly moved when a note
  faded 9 dB/s too fast, and it counted a tail's silence as 100 dB. The measured guitar's went from 9.07 to 14.05 when its
  knocks were measured again (`931aed4`), though the guitar is as near as it was as it's heard, and its fades are nearer. It's
  still what compares two renders of the model.

## The steps, in order

1. ~~**The yardstick**~~ - done (above).
2. **A fast fitter** - built, and it meets the two tests above on the Gretsch, but for how much its loud plucks vary. What it is
   and what it found: `fit/README.md`, "The second fit". The Stratocaster took a file of its own (`fit/stratocaster.json`), and no
   new code but what reads its notes. How each partial's two vibrations beat is the note's, which no fit can give a note that
   isn't recorded (`fit/README.md`, "A note's own beats"). The first
   30 ms was next, and it isn't worth its own part ("What didn't help"). What's left: the loud notes (the furthest - 4.8 dB as
   they're heard, where the others are 3.7 to 3.9), the sound between the partials, and the frets' own pitches. The step as it was
   written: predict an ordinary note's partials in closed form - the pluck's position, the pickup, the circuit, the decay - and fit
   both guitars, judged on held-out pitches, strings, and takes, and confirmed by the full engine. The pluck's
   comb and the pickup's are alike on one pickup's notes (the prototype's two positions may be each other's), and the
   Stratocaster's five pickup settings tell them apart. A Gretsch's pickup has two coils. Done when
   the modeled guitar passes the two tests above on the Gretsch, and is as near on the Stratocaster.
3. **Explain what was learned.** Split the learned decay by the string's mass, tension, and length, and by frequency: a drag along the
   string goes as one over its mass, and an end's loss as its tension over its length. (The lead is below.) Learn the attack from
   what changes between takes of one note - no one needs to publish a pick's release first.
4. **Prove that it's general, early** - done, on an electric bass (`fit/growlybass.json`; `fit/README.md`, "A bass"). It took a
   file of its own, and no new physics. What was the guitars' in the tool was its ranges (its curves began at 75 Hz, and a note
   had 60 partials), three dynamics, and one pickup - and how a string's stretch was measured, which was wrong for some of the
   guitars' notes, too. On notes that neither has heard, the learned bass is nearer than the library's by every median but the
   pitch's and the early fall's (6.4 dB as it's heard, against 8.6; two real plucks are 4.1 apart, and two of its own 3.8).
   What it doesn't have is all of how unlike two real plucks' fades are, and the exact harmonics that its fretted notes start with,
   whose cause isn't known. (Neither the frets nor a finger's press is it - `fit/README.md`, "What didn't help".)
   *And on an acoustic guitar* (`fit/archtop.json`; `fit/README.md`, "An acoustic guitar"), which has the first new physics since:
   a body that rings by itself as a string is let go. It passes both tests by its microphone: 6.4 dB as it's heard on notes that
   it never heard, where the same guitar measured as the library's are is 10.6, and two of its plucks as far apart as two real
   ones. By its pickup it's 5.9 dB, from 10.1, and its attack is nearly as near as the measured one's (6.2 dB, and 5.9).
   *It needs work as it's played*, though (a listener's words, of a solo - `fit/README.md`, "What a listener heard"). The
   yardstick has a row for a note's loudness in time now (`fall`). What it found first was a fault of the fit's, and not of the
   physics: the body's ring and the knock were learned far too quiet (`fit/README.md`, "The knock"). With that mended, a solo is
   5.3 dB from one that's made of the real recordings, from 5.5. What's left of the early fall grows with the pluck, and isn't
   explained ("What didn't help").
   *And the library's own acoustic guitar*, a classical one with nylon strings (`fit/classical.json`; `fit/README.md`, "The
   library's classical guitar"), learned from the recordings that the library's was measured from (Iowa's), so the two are judged on
   one guitar. It took no new physics, only nylon's. On notes that neither has heard, it's 6.4 dB as it's heard, where the library's
   is 8.7, and it's nearer by every other median, too (its attack is 5.9, and 6.9). The library's guitar plays all of these notes, measured from them, at 5.4 -
   so on a note that was recorded, a measured guitar is nearer, and it needs every note recorded. Played in a song, its bad notes are
   mended, and it's hardly dull any more (`fit/README.md`, "What a listener heard, again").
   *A note's own partials are learned, too* (`fit/own.js`; `fit/README.md`, "A note's own partials"): what the laws leave of each one's
   level and fade is the note's, and not the take's. So a guitar that was given a note is 0.6 to 1.4 dB nearer another take of it as it's
   heard, its levels are as near as a real take's, and its fades nearly are. The bass is nearer than the library's, which was measured
   from those very takes, by every median but the pitch's.
   *So is a note's own start* ("A note's own start"): given a note, a guitar's attack is 0.6 to 2.5 dB nearer another take's. By the
   median, the bass's and the archtop's pickup's are about as near as another real take's is, the archtop's microphone's 0.4 dB further, and
   the Gretsch's 0.7.
   *And so are its partials' beats* ("A note's own beats"): given a note, a guitar is 0.4 to 0.7 dB nearer another take as it's heard than
   it is when they beat at random, and its partials fade as another real take's do. Two of its plucks' beats are as unlike as two real ones',
   which is much of why real plucks' fades differ. What's left is what makes a note's own sound.
   *Every recorded note's start was found late*, by 4 to 15 ms on most of the instruments, so they were learned without their plucks'
   first moments. That's mended (`fit/README.md`, "Where a note starts").
5. **Judge music, not only notes.** What a recorded note can't do is a model's advantage: a ringing string plucked again,
   slides, bends, mutes, and chords. Compare with real played phrases. The best that's free is GuitarSet
   (https://zenodo.org/records/3371780, CC BY 4.0 - Xi et al., ISMIR 2018): three hours of a steel-string guitar by six
   players, each note's string, time, and pitch written down. Its notes' times have corrections (its repository's issues 4 and
   5). EGSet12, Guitar-TECHS, and GuitarDuets are smaller. None has been used yet.
6. **Then widen**: the piano (a body's
   response), the mallets and the drums, and then the bowed and the
   blown instruments, which are the hardest to fit. The frets wait until a hard pluck needs them: at a real player's median force,
   1.8 N, 120 of the model's 132 notes don't touch one. (The player's dynamics in `instruments/players/default.json` are 1.5, 3.5,
   and 7.5 N; the 686 real plucks that the fit read are 1.0, 1.8, and 2.9 N at the 10th percentile, the median, and the 90th.)

Known faults to mend on the way: `combLoss` (`fit/loss.js`) gives a note with fewer than five partials in range a loss of 0, a
perfect match, and the contact's calibration (`fit/egfxset-contact.json`) is an older engine's.

## The lead for the missing loss

The plain strings' partials fade too slowly in the model - by much more on guitars that were being played than on guitars in
a laboratory. The recorded rate less the model's (dB/s, a band's median):

| partials | played: a Stratocaster (EGFxSet, against the preset fitted to it) | played: the Gretsch (against the unfitted model) | in a laboratory: three Stratocasters (Zollner, against the unfitted model, its hand off) |
|---|---|---|---|
| 250 - 500 Hz | 3.2 | 3.8 | 0.4, 1.0, 1.3 |
| 500 - 1000 Hz | 8.8 | 4.5 | 2.8, 1.7, 0.7 |
| 1000 - 1500 Hz | 10.3 | 15.1 | 4.1, 0.8, 0.4 |
| 1500 - 2000 Hz | 8.3 | 12.3 | 2.9, 1.8, 0.3 |
| 2000 - 3000 Hz | 8.8 | 7.2 | 3.8, 3.3, 1.2 |
| 3000 - 4000 Hz (the others: to 5000) | 8.0 | 7.4 | 4.8, 5.7, 1.4 |

- Every guitar fades faster than the model, so the model does lack something. But most of what's missing on the played
  guitars isn't missing in the laboratory. So look first at what differs there: the player's hands and body, the strings'
  age (sweat and dirt - a wound string's most of all, and the Gretsch's wound strings fade 3.8 times as fast as the
  model's), and the pluck.
- It isn't only the finger that stops the string: the Gretsch's open strings have it, too (11.5 dB/s from 0.5 to 3 kHz,
  against 9.4 at frets 1 to 4 and 6.9 at frets 5 to 9).
- Its size, on the played Stratocaster, is nearly the same from 0.5 to 6 kHz. The air's loss and the bending's both grow with
  frequency. An end that takes the same share of each reflection doesn't, and neither does a steady drag along the string.
- How sure this is: the laboratory's curves are few (2 to 31 partials a band, read from figures, their decay times found
  another way), and the Gretsch's bands have 16 to 45. It's a strong clue, not a proof. The first step is to check it.
- **It isn't the bridge's loss as the model has it** (tried on the Gretsch). Raised to 40 times its value, it takes the plain
  strings' decay from 2.20 to 1.65, about a quarter of the way to the floor, does nothing for the wound strings, and makes
  the spectrum worse. (It acts only above 1 kHz.)
- `node audit.js` shows which of the model's losses takes each note's energy: on the open plain strings the air takes 69 to
  86% of it.

## How to work

- **Real sound judges**, on at least two real guitars and by both of the yardstick's measures. An error that both guitars have is
  the model's; an error that one has is that guitar's. Hold notes out, so that a fit can't fool itself.
- **Published measurements are a source of parts, values, and checks - not a permit.** A value may leave its published
  range to find out what the sound asks for. If it helps on two guitars, look for the physics that it stands for.
- **The exact cases still rule the engine.** They check that the equations are solved correctly, whatever the values are.
- **Try the cheap thing first, and stop early.** Change one thing, run `takes.js`, and write down the row. Three tries
  that don't move the row mean that the idea is wrong, not that the goal is.
- **When main is merged**, the measured guitar may have changed: a test compares it with `takes/takes.json`'s, and fails if
  `takes.js` is to be run again.

The recordings aren't kept: `node fetch.js strat/takes`, in `measure/`, gets the Gretsch's that the goal is measured on (91 MB),
`node fetch.js strat/gretsch` the others, which it's fitted to, and the Stratocaster's are
EGFxSet's Clean.zip (431 MB - https://zenodo.org/records/7044411), unzipped into `strat/dl/egfxset/`.

| to try an idea | time |
|---|---|
| one benchmark (`node workbench.js --benchmark <name>`) | about a second, for most |
| fit a guitar in closed form (`node fit/closedFit.js`) | 36 s |
| the goal's rows (`node takes.js`) | 48 s |
| which loss takes a note's energy (`node audit.js`) | under a second |
| the whole workbench, its notes cached (`node workbench.js`) | 32 s (it was 201) |
| the whole workbench, from an empty cache | 92 s (it was 738) |
| the contact limits, when the engine or the guitar changes | 184 s (it was about 480) |

The next thing to make faster is the contact limits: any edit of the engine's file computes them again, whether or not it
changes a sound. After such an edit, run `node limits.js` before the tests: with an old record, the workbench's test fails (and
hung once, run by itself).
