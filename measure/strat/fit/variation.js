// A player's variation - no two plucks of a note are alike. Each pluck of a learned guitar (closedFit.js's preset - its "plucks", and
// its "spread") is a little harder or softer, a little nearer the bridge or the neck, at its own angle, and a little brighter or
// duller, its string is stretched a little more or less by the finger that holds it, and its partials beat a little more or less, and
// sooner or later. (fit/<name>.json's spread is from real plucks: two plucks of the modeled guitar are as far apart as two real ones.)

import {noteModes, renderNote} from '../../../lib/instruments/stringModel.js';
import {generator} from '../ensemble.js';
import {pluckOf} from './preset.js';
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

// A beat that's heard as one swings this fast (Hz), at least, and its vibrations fade this unlike each other (1/s), at most - the rest are
// how their partials fade. A partial's is one of the nearest this many to its frequency
const SWINGS = 0.15, UNLIKE = 3.9, NEAREST_BEATS = 24;

// A learned guitar's pluck's partials' beats (own.js's "beats" - only the note's): the note's own, as strong and as far around as the
// pluck's are - and a partial that no recording has the beat of has one of those that the guitar's partials near its frequency have. Which
// one is the note's, and not the pluck's: it's the same one each time that the note is played
function pluckBeats({instrument, beats, 'preset': {spread}}, ix, fret, dynamic, random) {
    const open = instrument.value('openFrequency'), isNote = (each) => each.ix === ix && each.fret === fret && each.dynamic === dynamic;
    const known = beats.flatMap((each) => each.beats.map(([number, ...beat]) => [number * open[each.ix] * 2 ** (each.fret / 12), beat]));
    const swinging = known.filter(([, [split, faster]]) => split > SWINGS && Math.abs(faster) < UNLIKE).sort(
        ([one], [other]) => one - other
    );
    const learned = new Map(beats.filter(isNote).flatMap((each) => each.beats.map(([number, ...beat]) => [number, beat])));
    const which = generator(ix * 100 + fret);
    return [{ix, fret, dynamic, 'beats': noteModes(instrument, ix, fret).modes.filter(({direction}) => direction === 'z').map((mode) => {
        const above = swinging.findIndex(([frequency]) => frequency >= mode.frequency), from = above < 0 ? swinging.length : above;
        const first = Math.max(0, Math.min(swinging.length - NEAREST_BEATS, from - NEAREST_BEATS / 2));
        const [, drawn] = swinging[first + Math.floor(which() * NEAREST_BEATS)];
        const [split, faster, re, im, ...fading] = learned.get(mode.n) ?? drawn.slice(0, 4);
        const size = 10 ** (spread.beat * normal(random) / 20), turn = spread.beatTurn * normal(random) * Math.PI / 180;
        const cos = size * Math.cos(turn), sin = size * Math.sin(turn);
        return [mode.n, split, faster, re * cos - im * sin, re * sin + im * cos, ...fading];
    })}];
}

// A note of a learned guitar (preset.js's {instrument, preset, own, beats}), as one of its plucks - which one is its seed: the same
// seed's is the same pluck
export function variedNote(guitar, ix, fret, dynamic, seed, options) {
    const {'preset': {spread, 'player': {releaseAngle}}} = guitar, random = generator(seed);
    const {force, pluckAt} = pluckOf(guitar, ix, fret, dynamic);
    const [harder, along, turned, stretched, brighter] = Array.from({'length': 5}, () => normal(random));
    const beats = guitar.beats.length === 0 ? [] : pluckBeats(guitar, ix, fret, dynamic, random);
    const instrument = withOwn({...guitar, beats}, ix, fret, dynamic);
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
