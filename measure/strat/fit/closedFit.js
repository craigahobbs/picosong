// Fit a guitar to its recorded notes, in closed form (closed.js), and write it as a preset (../instruments/presets/<name>.json -
// preset.js reads it): the modeled guitar with this guitar's strings, and with what the engine doesn't know learned from its
// notes - its losses, and what's between its strings' motion and its recording. A learned value is said to be learned. And then what its
// laws leave of each recording's partials (own.js - presets/<name>Own.json), the goal's, too: they're to be played, and not to be judged.
// (Not of a recording that has a split, whose notes are at several pickups.)
//
// usage: node fit/closedFit.js [name]   (the guitar's file is fit/<name>.json; its recordings: node ../fetch.js strat/<name>)

import {Instrument, readSpec} from '../instrument.js';
import {beatsOfAll, leftOfAll} from './own.js';
import {describeOwn, noteStretches} from './inharmonicity.js';
import {knotsOf, noteCost, pluckedPlaces, targetOf, trainGuitar, valuesOf} from './closed.js';
import {mean, noteFrequency} from '../../dsp.js';
import {median, quantile} from './search.js';
import {ownPath, readPreset} from './preset.js';
import {runScript, scriptContext} from '../../script.js';
import {KNOCK} from './body.js';
import {noteModes} from '../../../lib/instruments/stringModel.js';
import {readGuitar} from './guitar.js';
import {recordingNote} from './recording.js';
import {writeFileSync} from 'node:fs';

// The pick lets go at once (s) - how it lets go is in the learned response
const RELEASE = 0.00005;

// The known values that the preset has elsewhere - a part's, or the player's
const PLACED = ['inPlaneDiameters', 'inPlaneNut', 'releaseAngle'];

// Each string's value - a string that has none (null: no note of it was fitted) has the mean of its neighbors'
export const betweenStrings = (values) => values.map((value, ix) => (
    value ?? mean([values.slice(0, ix).findLast((other) => other !== null), values.slice(ix).find((other) => other !== null)]
        .filter((other) => typeof other === 'number'))
));

const rounded = (value, digits = 4) => Number(value.toPrecision(digits));

export function main([name = 'gretsch'], context) {
    const {root, log} = scriptContext(context);
    const folder = `${root}/strat/`, spec = readSpec(`${folder}instruments/strat.json`);
    const read = readGuitar(folder, name, new Instrument(spec).value('openNote'));
    const {guitar, body, known, openNotes, 'notes': recordings} = read;
    const {recording, forces, spread} = guitar, {releaseAngle} = known, dynamics = Object.keys(forces);
    const others = Object.fromEntries(Object.entries(known).filter(([id]) => !PLACED.includes(id)));
    const base = new Instrument(spec, others, [], [], 'mark'), middleForce = median(Object.values(forces)), notes = [];

    // Each recorded note, as it's fitted
    const stretches = noteStretches(recordings);
    for (const [at, {path, cache, note, ix, fret, dynamic, pickups}] of recordings.entries()) {
        const samples = recordingNote(path, cache), description = describeOwn(samples, note, stretches[at]);
        const {'s': string, 'L': vibrating, modes} = noteModes(base, ix, fret), normal = modes.filter(({direction}) => direction === 'z');
        const place = {
            vibrating, pickups, 'tension': string.tension,
            'internal': string.wound ? normal.map(({losses}) => 20 / Math.LN10 * losses.internal) : []
        };
        const pluck = {'force': forces[dynamic] / middleForce, 'dynamic': dynamics.indexOf(dynamic)};
        const target = targetOf({samples, description, ix, place, body, 'knock': KNOCK, ...pluck});
        notes.push({ix, fret, 'f1': description.f1, target});
    }
    const targets = notes.map(({target}) => target), {values, places} = trainGuitar(targets);

    // The strings' tuning - its notes' medians - and each dynamic's pluck
    const tuning = betweenStrings(openNotes.map((note, ix) => (
        median(notes.filter((each) => each.ix === ix).map(({f1, fret}) => 12 * Math.log2(f1 / noteFrequency(note + fret))))
    )));
    const openFrequency = openNotes.map((note, ix) => rounded(noteFrequency(note + tuning[ix]), 6));
    const plucks = Object.fromEntries(dynamics.map((dynamic, dx) => {
        const pluckAt = pluckedPlaces(targets.filter((target) => target.dynamic === dx), values, openNotes.length);
        return [dynamic, {'force': forces[dynamic], 'pluckAt': pluckAt.map((place) => rounded(place))}];
    }));

    // What's learned, in the engine's parts. (A curve's level isn't heard - it's re its value at 1 kHz, or at a
    // guitar's longest waves.)
    const curve = (id) => valuesOf(values, id).map((value, ix) => [rounded(knotsOf(id)[ix]), value]);
    const nearestTo = (rows, place) => rows.reduce((best, row) => (Math.abs(row[0] - place) < Math.abs(best[0] - place) ? row : best));
    const re = (rows, place) => rows.map(([at, value]) => [at, rounded(value - nearestTo(rows, place)[1], 3)]);
    const [drag, internal] = valuesOf(values, 'own').map(Math.exp), strings = valuesOf(values, 'string');
    const isPlayed = (ix) => notes.some((each) => each.ix === ix);
    const [factors, slopes] = [0, 1].map((at) => (
        betweenStrings(openNotes.map((unused, ix) => (isPlayed(ix) ? strings[2 * ix + at] : null)))
    ));
    const [tilt] = valuesOf(values, 'tilt'), combs = valuesOf(values, 'comb');

    // What rings beside the string - each resonance's level re the wave that the pluck launches, F / Z (a partial is re 2 F / (pi Z)),
    // and re what the response's curves are re
    const between = 20 * Math.log10(2 / Math.PI) -
        nearestTo(curve('frequency'), 1000)[1] - nearestTo(curve('wavenumber'), 12)[1];
    const ringing = (id, groups) => {
        const levels = valuesOf(values, id);
        const resonances = groups.flatMap((group, ix) => (
            group.map(([frequency, rate]) => [frequency, rate, rounded(levels[ix] + between, 3)])
        ));
        return {[`${id}Resonances`]: [resonances, '[Hz, dB/s, dB re the pluck\'s wave]']};
    };
    const kick = {'perDoubling': rounded(valuesOf(values, 'kick')[0], 3), 'force': middleForce};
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
        'overrides': {...others, openFrequency, 'bridgeTable': bridge, 'saddleSeating': 1, 'stoppedEndAbsorption': 0},
        'off': ['neck', 'nut', 'circuit'], 'unvalidated': 'mark',
        'parts': {
            'inPlaneEnd': {
                'on': true, 'about': 'how much longer each string is in its plane',
                'constants': stated('inPlaneDiameters', 'inPlaneNut')
            },
            'ownDirections': {'on': true, 'about': 'each partial\'s two vibrations are at an angle of their own', 'constants': learned({
                'ownVibrations': [[], '[its number, Hz, 1/s, and two of a complex share] - a note\'s own (own.js)']
            })},
            'measuredLoss': {
                'on': true, 'about': 'each string\'s own loss, learned',
                'constants': learned({'isolatedQ': [isolatedQ, '[Hz, Q], by string']})
            },
            'response': {
                'on': true, 'about': 'what\'s between a string\'s motion and the recording, learned',
                'constants': learned({
                    'responseFrequency': [re(curve('frequency'), 1000), '[Hz, dB]'],
                    'responseWavenumber': [re(curve('wavenumber'), 12), '[1/m, dB]'],
                    'responseTilt': [{'perDoubling': rounded(tilt, 3), 'force': middleForce, 'frequency': 1000}, 'dB an octave, N, Hz'],
                    'responseStart': [[[1000, 0]], '[Hz, dB] - a note\'s own (own.js)'],
                    'responseComb': [dynamics.map((dynamic, dx) => [forces[dynamic], rounded(Math.exp(combs[dx]), 3)]), '[N, -]']
                })
            },
            ...(body.length === 0 ? {} : {
                'body': {
                    'on': true, 'about': 'the body\'s own ringing as a string is let go, learned',
                    'constants': learned(ringing('body', body))
                }
            }),
            'knock': {
                'on': true, 'about': 'the burst of noise that a hard pluck starts with, learned',
                'constants': learned({...ringing('knock', KNOCK), 'knockKick': [kick, 'dB, N']})
            }
        },
        'player': {
            'pluckPosition': rounded(median(Object.values(plucks).flatMap(({pluckAt}) => pluckAt))), 'releaseTime': RELEASE,
            releaseAngle
        },
        plucks, spread
    };
    const path = `${folder}instruments/presets/${name}.json`;
    writeFileSync(path, `${JSON.stringify(preset, null, 4)}\n`);
    if (!guitar.split) {
        const about = [
            `What ${name}.json's laws leave of each recording: by its partials' numbers, their levels (dB), their fades (the`,
            'logarithm of how many times as fast they are), and how loud they start (dB), and by the ear\'s bands, how loud its',
            'knock and its body ring (dB). And each note\'s partials\' beats, from all of its recordings at a dynamic: by the',
            'partial\'s number, how far its second vibration is under its first (Hz), how much faster it fades (1/s), its strength re',
            'the first\'s (a complex number), and the first\'s fade (1/s). Those of the goal\'s notes ("goal") are to be played, and',
            `not to be judged. ${label}`
        ].join(' ');
        const [rows, beats] = [leftOfAll(readPreset(name, path), read), beatsOfAll(read)].map((all) => (
            `[\n${all.map((row) => `        ${JSON.stringify(row)}`).join(',\n')}\n    ]`
        ));
        writeFileSync(ownPath(path), `{\n    "about": ${JSON.stringify(about)},\n    "recordings": ${rows},\n    "beats": ${beats}\n}\n`);
    }

    const errors = targets.map((target, ix) => noteCost(target, values, places[ix]));
    log(`${notes.length} notes - the median / the 90th percentile, each note's pluck where it fits best`);
    const typical = (all) => [median(all), quantile(all, 0.9)].map((value) => value.toFixed(2)).join(' / ');
    for (const id of ['heard', 'attack', 'levels', 'decay']) { log(`${id}: ${typical(errors.map((each) => each[id]))}`); }
}

runScript(import.meta, main);
