# The plan - how the modeled guitar succeeds

Written 2026-12-29, from a review of the whole effort, for whoever resumes it. Read this first; `README.md` is the
record of what was built and tested, and `fit/README.md` the record of the first fit.

**The goal is achievable.** A physical guitar makes this sound, by physics that's known, and most of it is built and
validated here. What's left is to find what the model still lacks. A gap in the published research isn't a limit: a paper
measured what its author had the time and the apparatus to measure. This project can simulate a guitar thousands of times
an hour and compare it with real ones, and that's how a gap is filled.

## What success is

The modeled guitar is done when, on real guitars' recorded notes, it's as near to them as the measured guitar that
picosong plays today - and then nearer, toward the distance between two plucks of the same real note. `takes.js` measures
it (`takes/takes.json`, 16 seconds), in thresholds of hearing, the median of 48 notes (the 90th percentile is there, too):

| | pitch | spectrum | onset | decay | late decay |
|---|---|---|---|---|---|
| two plucks of one real note (the floor) | 0.17 | 4.05 | 2.58 | 0.22 | 0.21 |
| picosong's measured guitar (the row to beat) | 1.60 | 9.07 | 4.49 | 0.58 | 0.59 |
| the modeled guitar, not fitted to this guitar | 1.29 | 15.95 | 13.01 | 2.22 | 1.86 |

The recordings are of a Gretsch (CC0). The preset that was fitted to another guitar, a Stratocaster (`fit/`), is at 7.5,
4.6, 1.6, and 1.3 from its own recording (spectrum, onset, decay, late decay). Those are a different guitar and player,
so the comparison is a guide - but it says that **a fitted model is already about as near in spectrum and onset as the
guitar that ships, and is behind it only in decay**.

## Why the work stalled

1. **The target couldn't be reached by a real guitar.** "Within one threshold" was the measure of done, and two plucks of
   one note by one player are 4 thresholds apart in spectrum and 2.6 in onset. So the pick was called the largest error
   left. Against what a real player repeats, the decay is: about 7 times the floor, where the spectrum and the onset are
   about twice.
2. **Published experiments were the ceiling.** The rules let only a paper's measurement judge a part, or set a value's
   range. Where the papers ended, the work did: ten rows of `rig/README.md` wait for someone to measure something, and the
   decay's error was left as "a loss that this recording can't place".
3. **The last days went to a regime that players seldom reach.** The player's dynamics were set at 1.5, 3.5, and 7.5 N.
   The 686 real plucks that the fit read are 1.0 N (the 10th percentile), 1.8 (the median), and 2.9 (the 90th). At the
   median, 120 of the model's 132 notes play without touching a fret; at 3.5 N, 12 do. The buzz of a 7.5 N pluck was
   studied before an ordinary note was right.
4. **An idea was slow to try.** A run of the workbench took over three minutes with everything cached, nearly all of it
   on a neck model that had failed its benchmark and isn't in the guitar.

## The lead to follow first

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

## The first steps, in order

1. **Find the missing loss.** Measure the excess by frequency, fret, string, and dynamic on both played guitars and the
   laboratory's. Then try each simple form of a loss that could make it (the strings' own, for old strings; the hands'; an
   end's; the two directions' exchange) as one free value, and keep the one that lowers the decay on both played guitars.
   Then derive it, or keep it as a measured part, said so. Success: the decay under 0.6 on both, with one form.
2. **Set the player's dynamics from real plucks** - 1.0, 1.8, and 2.9 N in place of 1.5, 3.5, and 7.5 - and compute the
   contact limits again. Most ordinary notes are then played as they're plucked, without the frets.
3. **Fit a preset to the Gretsch.** It's CC0, it has two to four takes of each note at three dynamics, and it's the guitar that
   the measured one is made from - so `takes.js` compares the two models on the same notes. Success: every column at or under
   the measured guitar's. Before that fit, mend its comb loss: `combLoss` (`fit/loss.js`) gives a note with fewer than five
   partials in range a loss of 0 - a perfect match - so on the high E string from about fret 20, most pluck positions look
   perfect. The Stratocaster's fit had it, too. And the contact's calibration (`fit/egfxset-contact.json`) is an older
   engine's: run it again if the fit's verdicts on fret contact are used.
4. **Then the pick** (the onset, and the partials' scatter), learned from the takes: what changes from pluck to pluck is
   the pick's. No one needs to publish a pick's release first.
5. **Then the frets**, for the hardest tenth of the plucks.

## How to work

- **Real sound judges.** Compare with at least two real guitars. An error that both have is the model's; an error that one
  has is that guitar's. Hold notes out, as `fit/` does, so that a fit can't fool itself.
- **Published measurements are a source of parts, values, and checks - not a permit.** A value may leave its published
  range to find out what the sound asks for. If it helps on two guitars, look for the physics that it stands for.
- **The exact cases still rule the engine.** They check that the equations are solved correctly, whatever the values are.
- **Try the cheap thing first, and stop early.** Change one thing, run `takes.js`, and write down the row. Three tries
  that don't move the row mean that the idea is wrong, not that the goal is.

| to try an idea | time |
|---|---|
| one benchmark (`node workbench.js --benchmark <name>`) | about a second, for most |
| the goal's rows (`node takes.js`) | 16 s |
| which loss takes a note's energy (`node audit.js`) | under a second |
| the whole workbench, its notes cached (`node workbench.js`) | 32 s (it was 201) |
| the whole workbench, from an empty cache | 92 s (it was 738) |
| the contact limits, when the engine or the guitar changes | 184 s (it was about 480) |

The next thing to make faster is the contact limits: any edit of the engine's file computes them again, whether or not it
changes a sound.
