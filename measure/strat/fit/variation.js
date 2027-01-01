// A player's variation - no two plucks of a note are alike. Each pluck of a learned guitar (closedFit.js's preset - its "plucks", and
// its "spread") is a little harder or softer, a little nearer the bridge or the neck, at its own angle, and a little brighter or
// duller, and its string is stretched a little more or less by the finger that holds it. (fit/<name>.json's spread is from real
// plucks: two plucks of the modeled guitar are as far apart as two real ones.)

import {generator} from '../ensemble.js';
import {pluckOf} from './preset.js';
import {renderNote} from '../../../lib/instruments/stringModel.js';
import {withOwn} from './own.js';

// The nearest that a string is plucked to its saddle (m)
const NEAREST = 0.01;
// A brightness is a tilt of the learned response about this (Hz), and level beyond this many octaves from it
const MIDDLE = 1000, OCTAVES = 3;

// A player doesn't stray further than this (standard deviations): a song has hundreds of plucks, and one that's nearly along the
// fretboard's plane starts softly, and swells
const FURTHEST = 2;
const normal = (random) => {
    const value = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    return Math.max(-FURTHEST, Math.min(FURTHEST, value));
};

// A note of a learned guitar (preset.js's {instrument, preset, own}), as one of its plucks - which one is its seed: the same seed's is
// the same pluck
export function variedNote(guitar, ix, fret, dynamic, seed, options) {
    const {'preset': {spread, 'player': {releaseAngle}}} = guitar, instrument = withOwn(guitar, ix, fret, dynamic);
    const random = generator(seed), {force, pluckAt} = pluckOf(guitar, ix, fret, dynamic);
    const [harder, along, turned, stretched, brighter] = Array.from({'length': 5}, () => normal(random));
    const overrides = {
        'openFrequency': instrument.value('openFrequency').map((frequency) => frequency * 2 ** (spread.cents * stretched / 1200)),
        'responseFrequency': instrument.value('responseFrequency').map(([frequency, level]) => (
            [frequency, level + spread.bright * brighter * Math.max(-OCTAVES, Math.min(OCTAVES, Math.log2(frequency / MIDDLE)))]
        ))
    };
    return renderNote(instrument.with({overrides}), ix, fret, null, {
        ...options, 'force': force * Math.exp(spread.force * harder), 'pluckAt': Math.max(NEAREST, pluckAt + spread.pluckAt * along),
        'angle': releaseAngle + spread.angle * turned
    });
}
