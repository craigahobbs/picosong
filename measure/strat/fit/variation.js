// A player's variation - no two plucks of a note are alike. Each pluck of a learned guitar (closedFit.js's preset - its "plucks", and
// its "spread") is a little harder or softer, a little nearer the bridge or the neck, and at its own angle, and its string is
// stretched a little more or less by the finger that holds it. (fit/<name>.json's spread is from ../takes.js: two plucks of the
// modeled guitar are as far apart as two real ones.)

import {generator} from '../ensemble.js';
import {renderNote} from '../../../lib/instruments/stringModel.js';

// The nearest that a string is plucked to its saddle (m)
const NEAREST = 0.01;

// A note of a learned guitar (preset.js's {instrument, preset}), as one of its plucks - which one is its seed: the same seed's is the
// same pluck
export function variedNote({instrument, preset}, ix, fret, dynamic, seed, options) {
    const {plucks, spread, 'player': {releaseAngle}} = preset, {force, pluckAt} = plucks[dynamic], random = generator(seed);
    const [harder, along, turned, stretched] = Array.from({'length': 4}, () => (
        Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
    ));
    const openFrequency = instrument.value('openFrequency').map((frequency) => frequency * 2 ** (spread.cents * stretched / 1200));
    return renderNote(instrument.with({'overrides': {openFrequency}}), ix, fret, null, {
        ...options, 'force': force * Math.exp(spread.force * harder), 'pluckAt': Math.max(NEAREST, pluckAt + spread.pluckAt * along),
        'angle': releaseAngle + spread.angle * turned
    });
}
