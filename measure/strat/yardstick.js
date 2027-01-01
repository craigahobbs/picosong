// The yardstick - how far a note is from a real guitar's recorded note, by two independent measures, each an average, so
// that no one band or partial decides it:
//
// - as it's heard: the ear model's distance (dB - ../pluckedScore.js's, which judges the library's measured instruments, too),
//   over the whole note ("heard") and over its first 23 ms ("attack"). A band is no quieter than 60 dB below the note's
//   loudest, and a synthesized note has its recording's background added, so silence isn't an error.
// - its partials: each one's level at 0.1 s re the others' ("levels", dB), each strong one's fade to 1 s ("decay", dB/s), and how
//   far they've fallen, together, by 50 ms to 0.8 s ("fall", dB) - the note's loudness in time
//
// and its pitch (cents). (audibility.js's noteDistance is for two renders of the model: its spectrum is the largest band's
// change at any moment, which finds a change, but doesn't say how near a recording a note is - it hardly moves when a note
// fades 9 dB/s too fast, and a tail's silence is 100 dB of it.)
//
// yardstick(recorded, played, isRecording) - each note: {samples, description} (describe.js's)

import {distance, momentsOf, profile, spectraOf} from '../ear.js';
import {mean, median} from '../dsp.js';
import {fallsOf} from './describe.js';
import {noteDistance} from '../pluckedScore.js';

export const ATTRIBUTES = ['pitch', 'heard', 'attack', 'levels', 'decay', 'fall'];

// The partials that are heard - those within 30 dB of the strongest at 0.1 s (LEVEL_TIMES' second) - and the least level
// that one has, re the strongest: a comb's node is as deep as its recording's noise lets it be. A fade is measured of those
// within 20 dB: a weaker one fades into its recording's background within the second that its fade is measured over.
const HEARD = -30, STRONG = -20, LEAST = -40, TIME = 1;

function partialErrors(recorded, played) {
    const playedOf = new Map(played.partials.map((partial) => [partial.n, partial]));
    const pairs = recorded.partials.filter(({n: number}) => playedOf.has(number)).map((partial) => [partial, playedOf.get(partial.n)]);
    const [strongest, strongestPlayed] = [0, 1].map((side) => Math.max(...pairs.map((pair) => pair[side].levels[TIME])));
    const levels = pairs.map(([one, other]) => [one.levels[TIME] - strongest, other.levels[TIME] - strongestPlayed]);
    const changes = levels.filter((both) => Math.max(...both) > HEARD).map(([one, other]) => Math.max(other, LEAST) - Math.max(one, LEAST));
    const middle = median(changes);
    return {
        'levels': mean(changes.map((change) => Math.abs(change - middle))),
        'decay': mean(pairs.filter((unused, ix) => levels[ix][0] > STRONG).map(([one, other]) => Math.abs(other.decay1 - one.decay1)))
    };
}

export function yardstick(recorded, played, isRecording = false) {
    let heard;
    if (isRecording) {
        const moments = momentsOf(recorded.samples);
        heard = distance(profile(spectraOf(played.samples, moments)), profile(spectraOf(recorded.samples, moments)));
    } else {
        heard = noteDistance(recorded.samples, played.samples, recorded.description.partials.map((partial) => partial.f));
    }
    const [course, coursePlayed] = [recorded, played].map(({samples, description}) => fallsOf(samples, description).falls.slice(1));
    return {
        'pitch': Math.abs(1200 * Math.log2(played.description.f1 / recorded.description.f1)),
        'heard': heard.total, 'attack': heard.perMoment[0], ...partialErrors(recorded.description, played.description),
        'fall': mean(course.map(({fallen}, ix) => Math.abs(coursePlayed[ix].fallen - fallen)))
    };
}
