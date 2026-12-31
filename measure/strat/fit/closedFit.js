// Fit a guitar to its recorded notes, in closed form (closed.js), and write it as a preset (../instruments/presets/<name>.json -
// preset.js reads it): the modeled guitar with this guitar's strings, and with what the engine doesn't know learned from its
// notes - its losses, and what's between its strings' motion and its recording. A learned value is said to be learned.
//
// usage: node fit/closedFit.js [name]   (the guitar's file is fit/<name>.json; its recordings: node ../fetch.js strat/<name>)

import {Instrument, readSpec} from '../instrument.js';
import {knotsOf, noteCost, partialsAt, powerAt, targetOf, trainGuitar, valuesOf} from './closed.js';
import {lineFit, mean, noteFrequency} from '../../dsp.js';
import {median, quantile} from './search.js';
import {runScript, scriptContext} from '../../script.js';
import {describeOwn} from './inharmonicity.js';
import {envelopeOf} from './twoVibrations.js';
import {noteModes} from '../../../lib/instruments/stringModel.js';
import {readGuitar} from './guitar.js';
import {recordingNote} from './recording.js';
import {writeFileSync} from 'node:fs';

// The pick lets go at once (s) - how it lets go is in the learned response
const RELEASE = 0.00005;

// How much a level's course (dB) ripples about a straight fade - its beats (dB rms)
export const rippleOf = (levels) => lineFit(levels.map((unused, ix) => ix), levels)[2];
// (of the partials within 18 dB of a note's strongest, over its first second)
const RIPPLE_STRONG = -18, RIPPLE_SPAN = 0.06, RIPPLE_START = 0.06, RIPPLE_HOP = 0.01, RIPPLE_COUNT = 94;

// Each string's value - a string that has none (null: no note of it was fitted) has the mean of its neighbors'
export const betweenStrings = (values) => values.map((value, ix) => (
    value ?? mean([values.slice(0, ix).findLast((other) => other !== null), values.slice(ix).find((other) => other !== null)]
        .filter((other) => typeof other === 'number'))
));

const rounded = (value, digits = 4) => Number(value.toPrecision(digits));

export function main([name = 'gretsch'], context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/strat/`, spec = readSpec(`${folder}instruments/strat.json`);
    const openNotes = new Instrument(spec).value('openNote');
    const {guitar, known, 'notes': recordings} = readGuitar(folder, name, openNotes), {recording, forces} = guitar;
    const {gauge, length, inPlaneDiameters, inPlaneNut, bridgeInPlaneRatio, ...others} = known, dynamics = Object.keys(forces);
    const base = new Instrument(spec, {gauge, length}, [], [], 'mark'), middleForce = median(Object.values(forces)), notes = [];

    // Each recorded note, as it's fitted
    for (const {path, cache, note, ix, fret, dynamic, pickups} of recordings) {
        const samples = recordingNote(path, cache), description = describeOwn(samples, note);
        const {'s': string, 'L': vibrating, modes} = noteModes(base, ix, fret), normal = modes.filter(({direction}) => direction === 'z');
        const place = {
            vibrating, pickups, 'tension': string.tension,
            'internal': string.wound ? normal.map(({losses}) => 20 / Math.LN10 * losses.internal) : [],
            'sideways': fret === 0 ? inPlaneNut[ix] : inPlaneDiameters * gauge[ix]
        };
        const pluck = {'force': forces[dynamic] / middleForce, 'dynamic': dynamics.indexOf(dynamic)};
        const target = targetOf({samples, description, ix, place, ...pluck});
        const strong = [...target.partials.keys()].filter((px) => (target.partials[px].level ?? -Infinity) > RIPPLE_STRONG);
        const ripples = strong.map((px) => {
            const envelope = envelopeOf(samples, description.partials[px].f).slice(0, RIPPLE_COUNT);
            return [px, rippleOf(envelope.map((value) => 20 * Math.log10(Math.hypot(...value))))];
        });
        notes.push({ix, fret, 'f1': description.f1, target, ripples});
    }
    const directions = {'share': guitar.inPlaneShare.value, 'ratio': bridgeInPlaneRatio}, targets = notes.map(({target}) => target);
    const {values, places} = trainGuitar(targets, directions);

    // The strings' tuning, and each dynamic's pluck - its notes' medians
    const tuning = betweenStrings(openNotes.map((note, ix) => (
        median(notes.filter((each) => each.ix === ix).map(({f1, fret}) => 12 * Math.log2(f1 / noteFrequency(note + fret))))
    )));
    const openFrequency = openNotes.map((note, ix) => rounded(noteFrequency(note + tuning[ix]), 6));
    const plucks = Object.fromEntries(dynamics.map((dynamic, dx) => {
        const pluckAt = median(places.filter((unused, ix) => targets[ix].dynamic === dx));
        return [dynamic, {'force': forces[dynamic], 'pluckAt': rounded(pluckAt)}];
    }));

    // What's learned, in the engine's parts. (A curve's level isn't heard - it's re its value at 1 kHz, or its longest waves'.)
    const curve = (id) => valuesOf(values, id).map((value, ix) => [rounded(knotsOf(id)[ix]), value]);
    const re = (rows, place) => {
        const [, zero] = rows.reduce((best, row) => (Math.abs(row[0] - place) < Math.abs(best[0] - place) ? row : best));
        return rows.map(([at, value]) => [at, rounded(value - zero, 3)]);
    };
    const [drag, internal] = valuesOf(values, 'own').map(Math.exp), strings = valuesOf(values, 'string');
    const isPlayed = (ix) => notes.some((each) => each.ix === ix);
    const [factors, slopes] = [0, 1].map((at) => (
        betweenStrings(openNotes.map((unused, ix) => (isPlayed(ix) ? strings[2 * ix + at] : null)))
    ));
    const [tilt] = valuesOf(values, 'tilt'), combs = valuesOf(values, 'comb');
    const isolatedQ = openNotes.map((unused, ix) => {
        const {'s': string, modes} = noteModes(base, ix, 0);
        return modes.filter(({direction}) => direction === 'z').map(({frequency, losses}) => {
            const own = drag * Math.sqrt(frequency / 1000) + (string.wound ? internal * 20 / Math.LN10 * losses.internal : 0);
            const rate = own * Math.exp(factors[ix] + slopes[ix] * Math.log2(frequency / 1000));
            return [rounded(frequency), rounded(20 / Math.LN10 * Math.PI * frequency / rate)];
        });
    });
    const label = `LEARNED from a recording - not the default guitar's stated values: ${recording.name} (${recording.citation}, ` +
        `${recording.license}; ${recording.url}), by fit/closedFit.js. Its strings are fit/${name}.json's; its losses (measuredLoss, ` +
        'and the bridge\'s), its response, its tuning, and its plucks were fitted to its notes, and what physics they stand for isn\'t ' +
        'said.';
    const learned = (constants) => Object.fromEntries(Object.entries(constants).map(([id, [value, unit]]) => (
        [id, {value, unit, 'status': 'learned', 'source': `fit/closedFit.js, from ${recording.name}`}]
    )));
    const stated = (...ids) => Object.fromEntries(ids.map((id) => [id, {...guitar.values[id], 'status': 'learned'}]));
    const bridge = curve('bridge').map(([frequency, value]) => [frequency, rounded(Math.exp(value) / 1000)]);
    const preset = {
        'name': `${name}-learned`, 'fitted': true, label, 'base': 'strat',
        'overrides': {gauge, length, openFrequency, 'bridgeTable': bridge, 'saddleSeating': 1, 'stoppedEndAbsorption': 0, ...others},
        'off': ['neck', 'nut', 'circuit'], 'unvalidated': 'mark',
        'parts': {
            'bridge': {'constants': stated('bridgeInPlaneRatio')},
            'inPlaneEnd': {
                'on': true, 'about': 'how much longer each string is in its plane',
                'constants': stated('inPlaneDiameters', 'inPlaneNut')
            },
            'measuredLoss': {
                'on': true, 'about': 'each string\'s own loss, learned',
                'constants': learned({'isolatedQ': [isolatedQ, '[Hz, Q], by string']})
            },
            'response': {
                'on': true, 'about': 'what\'s between a string\'s motion and the recording, learned',
                'constants': learned({
                    'responseFrequency': [re(curve('frequency'), 1000), '[Hz, dB]'],
                    'responseWavenumber': [re(curve('wavenumber'), 0), '[1/m, dB]'],
                    'responseTilt': [{'perDoubling': rounded(tilt, 3), 'force': middleForce, 'frequency': 1000}, 'dB an octave, N, Hz'],
                    'responseComb': [dynamics.map((dynamic, dx) => [forces[dynamic], rounded(Math.exp(combs[dx]), 3)]), '[N, -]']
                })
            }
        },
        'player': {
            'pluckPosition': rounded(median(Object.values(plucks).map(({pluckAt}) => pluckAt))), 'releaseTime': RELEASE,
            'releaseAngle': rounded(180 - Math.atan(base.value('pickupInPlaneRatio') / -guitar.inPlaneShare.value) * 180 / Math.PI)
        },
        plucks
    };
    writeFileSync(`${folder}instruments/presets/${name}.json`, `${JSON.stringify(preset, null, 4)}\n`);

    const errors = targets.map((target, ix) => noteCost(target, values, places[ix], directions));
    log(`${notes.length} notes - the median / the 90th percentile, each note's pluck where it fits best`);
    const typical = (all) => [median(all), quantile(all, 0.9)].map((value) => value.toFixed(2)).join(' / ');
    for (const id of ['heard', 'attack', 'levels', 'decay']) { log(`${id}: ${typical(errors.map((each) => each[id]))}`); }

    // The partials' beats, which the cost can't judge (a beat that's out of step is further than none)
    const times = Array.from({'length': RIPPLE_COUNT}, (unused, ix) => RIPPLE_START + ix * RIPPLE_HOP);
    const played = notes.flatMap(({target, ripples}, ix) => {
        const partials = partialsAt(target, values, places[ix], directions);
        return ripples.map(([px]) => rippleOf(times.map((time) => (
            10 * Math.log10(powerAt(partials[px], target.partials[px].split, directions.share, time, RIPPLE_SPAN)[0])
        ))));
    });
    const recorded = notes.flatMap(({ripples}) => ripples.map(([, ripple]) => ripple));
    log(`ripple (dB rms): recorded ${typical(recorded)}, modeled ${typical(played)}`);
}

runScript(import.meta, main);
