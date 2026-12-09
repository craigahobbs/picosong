// A research tool - the round-3 pipeline, superseded by the voiced instruments' (structure.mjs and voice.mjs - see
// measure/README.md). Don't run it to make an instrument's data: it would overwrite the voiced instruments' modules
// (lib/instruments/glockenspielModel.js and celestaModel.js) with its own. Its round-4 additions have not been run for
// a score against a recording.
//
// The modeled instruments' data - computed from their physics, not measured (experiments beside the measured
// instruments): the glockenspiel (steel bars on felt, struck by a hard plastic mallet on a wooden shaft) and the celesta
// (steel bars on felt over wooden resonators, struck by felt hammers). Every constant is constants.mjs's - published,
// derived from physics, or estimated, and none set against a recording. Written to lib/instruments/glockenspielModel.js
// and lib/instruments/celestaModel.js, in the mallets' form (see lib/instruments/marimba.js), and their details (each
// bar's modes, the contact, each mode's losses, and the resonator) to glockenspiel.json and celesta.json.
//
// usage: node bdata.mjs [glockenspiel|celesta]   (both, by default)
import {CONSTANTS, value} from './constants.mjs';
import {hertzConstant} from './bar.mjs';
import {modelNote, rigidMallet, shaftMallet} from './instrument.mjs';
import {saveCache} from './bem.mjs';
import {spectrum} from '../dsp.mjs';
import {spliceData} from '../splice.mjs';
import {struckInstrument} from '../../lib/instruments/hits.js';
import {writeFileSync} from 'node:fs';

const SR = 44100;
const r = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const slope = (s) => Math.round(Math.min(Math.max(s, -30000), -0.5) * 10) / 10;
const range = (low, high) => Array.from({'length': high - low + 1}, (_, i) => low + i);
const KINDS = {'bar': 'b', 'bar and resonator': 'r', 'bar on its felt': 'f', 'mallet': 'm'};


// The instruments
const air = value('air');
const steel = value('steel');
const supportFelt = value('supportFelt');
const support = {
    'breadth': supportFelt.breadth,
    // the felt strip under a bar - its static stiffness (its modulus over its thickness), and its loss modulus at a
    // frequency over its static modulus (Stulov's law, linearized)
    'stiffness': (load, width) => supportFelt.modulus * width * supportFelt.breadth / supportFelt.thickness,
    'lossRatio': (frequency) => {
        const {gamma, tau} = supportFelt;
        const wt = 2 * Math.PI * frequency * tau;
        return gamma * wt / (1 + wt * wt) / (1 - gamma);
    }
};

const glockenspiel = () => {
    const bar = value('glockenspielBar');
    const head = value('glockenspielMalletHead');
    const shaft = value('malletShaft');
    const mallet = shaftMallet(air, head, shaft, {'law': 'hertz', 'K': hertzConstant(head, steel)}, value('malletGrip'), value('hand'));
    return {
        'name': 'glockenspielModel', 'seed': 10, 'notes': range(79, 108), air, 'material': steel, 'thermal': value('steelThermal'),
        'steelLoss': value('steelLoss'), 'section': () => bar, support, 'strikeAt': value('glockenspielStrike'),
        'toneMax': 19000, 'speeds': value('glockenspielSpeeds'), 'resonator': null, 'mallet': () => mallet
    };
};

const celesta = () => {
    // the hammer is caught after its first contact - the action's check catches it, as a piano's does
    const mallet = (note) => rigidMallet(value('celestaHammer')(note), {'law': 'felt', ...value('hammerFelt')(note)}, true);
    return {
        'name': 'celestaModel', 'seed': 11, 'notes': range(48, 108), air, 'material': steel, 'thermal': value('steelThermal'),
        'steelLoss': value('steelLoss'), 'section': value('celestaBar'), support, 'strikeAt': value('celestaStrike'),
        'toneMax': 19000, 'speeds': value('hammerSpeeds'), 'resonator': value('celestaResonator'), mallet
    };
};


// A hit's data - its tones and its noise bands, rounded, those far below its loudest left out (as the mallets' are)
function hitData(note, dynamic, hit, shift) {
    const top = Math.max(...hit.tones.map((t) => t.level), ...hit.noise.map((b) => b.level));
    return [
        note, dynamic,
        hit.tones.filter((t) => t.level >= top - 60).flatMap((t) => [r(t.ratio, 4), r(t.level + shift), slope(t.fade), r(t.knee, 3), slope(t.fade2)]),
        hit.noise.filter((b) => b.level >= top - 40).flatMap((b) => [b.band, r(b.level + shift), 0, slope(b.fade), 0, slope(b.fade)])
    ];
}


// The A-weighted loudness of a hit's first half second, synthesized (as the mallets' are normalized - see
// ../mallets/mlib.mjs)
function aWeighted(seed, data, note, dynamic) {
    const aWeight = (f) => { const f2 = f * f; return (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; };
    const samples = struckInstrument({seed}, data).samples(note, dynamic, SR, {'seconds': 0.5});
    let energy = 0;
    for (let start = 0; start + 2048 <= samples.length; start += 1024) {
        const mag = spectrum(samples, start, 2048);
        for (let k = 1; k < mag.length; k++) { energy += (mag[k] * aWeight(k * SR / 2048)) ** 2; }
    }
    return 10 * Math.log10(energy + 1e-20);
}


function write(spec, file, about) {
    const started = Date.now();
    const models = spec.notes.map((note) => {
        const model = modelNote(spec, note);
        saveCache();
        return model;
    });

    // Each hit as loud as each other - shifted so that its first half second is -20 dB, A-weighted
    const hits = [];
    for (const dynamic of [0, 1, 2]) {
        for (const model of models) {
            const hit = model.hits[dynamic];
            const shift = -20 - aWeighted(spec.seed, [hitData(model.note, dynamic, hit, 0)], model.note, dynamic);
            hit.shift = shift;
            hits.push(hitData(model.note, dynamic, hit, shift));
        }
    }

    const json = (x) => JSON.stringify(x).replace(/"/g, "'");
    const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/${spec.name}Data */

/* eslint-disable max-len */


/**
 * ${about}
 *
 * Its notes - for each, its note's number, its dynamic (0, soft - 1, medium - 2, hard), its tones, and its noise, as a
 * drum hit's (see lib/instruments/drums.js), but that a tone's frequency is its ratio to the note's. A note's hits are as
 * loud as each other, and every note is as loud as every other.
 *
 * @type {Array[]}
 */
export const ${spec.name}Data = [
${hits.map((hit) => `    ${json(hit)}`).join(',\n')}
];
`;
    spliceData(spec.name, text);
    const p = (x) => Number(x.toPrecision(4));
    writeFileSync(new URL(file, import.meta.url), `${JSON.stringify(models.map((model) => ({
        ...model,
        'length': r(model.length, 5), 'width': model.width, 'thickness': model.thickness,
        'nodes': model.nodes.map((x) => r(x, 4)),
        'support': model.support.map((f) => r(f, 1)),
        'bending': model.bending.map((x) => r(x, 4)),
        'lateral': model.lateral.map((x) => r(x, 4)),
        'torsional': model.torsional.map((x) => r(x, 4)),
        'longitudinal': model.longitudinal.map((x) => r(x, 4)),
        'losses': model.losses.map((loss) => Object.fromEntries(Object.entries(loss).map(([k, v]) => [k, Number(v.toPrecision(3))]))),
        'resonator': model.resonator && Object.fromEntries(Object.entries(model.resonator).map(([k, v]) => [k, Array.isArray(v) ? v.map(p) : p(v)])),
        'coupled': model.coupled && model.coupled.map((m) => ({'ratio': r(m.ratio, 4), 'fade': r(m.fade, 1), 'power': p(m.power)})),
        'mallet': model.mallet.map((f) => r(f, 0)),
        'hits': model.hits.map((hit) => ({
            'speed': hit.speed, 'contact': Number(hit.contact.toPrecision(3)), 'peak': r(hit.peak), 'bounces': hit.bounces, 'restrike': r(hit.restrike, 2),
            'rebound': r(hit.rebound, 3), 'shift': r(hit.shift, 2),
            'tones': hit.tones.map((t) => [r(t.ratio, 4), r(t.level, 2), r(t.fade, 2), r(t.knee, 3), r(t.fade2, 2), KINDS[t.kind], t.mics.map((x) => r(x, 2)), t.micFades.map((x) => r(x, 2))]),
            'noise': hit.noise.map((b) => [b.band, r(b.level, 2), r(b.fade, 1)])
        }))
    })), null, 0)}\n`);
    console.log(spec.name, 'hits', hits.length, 'bytes', text.length, 'seconds', Math.round((Date.now() - started) / 1000));
}


const which = process.argv[2];
if (!which || which === 'glockenspiel') {
    write(glockenspiel(), 'glockenspiel.json', `The modeled glockenspiel's data - computed from a physical model of its bars, not measured (an experiment, beside the
 * measured glockenspiel - see measure/bars/bdata.mjs): each note's bar is a uniform steel bar on felt, cut to its note,
 * and struck by a hard plastic mallet on a wooden shaft - its bending modes, their levels from the mallet's contact and
 * their radiation, their fades from the steel's, the felt's, and the radiation's losses, the mallet's ringing, and the
 * strike's noise. Every note is modeled.`);
}
if (!which || which === 'celesta') {
    write(celesta(), 'celesta.json', `The modeled celesta's data - computed from a physical model of its bars, not measured (an experiment, beside the
 * measured celesta - see measure/bars/bdata.mjs): each note's bar is a uniform steel bar on felt, over a wooden
 * resonator tuned to it, and struck by a felt hammer - its bending modes, their levels from the hammer's contact and
 * their radiation, their fades from the steel's, the felt's, the resonator's, and the radiation's losses, and the
 * strike's noise. Every note is modeled.`);
}
if (CONSTANTS.steelLoss.status === 'violation') {
    console.log('note: constants.mjs lists a violation - steelLoss (see its source)');
}
