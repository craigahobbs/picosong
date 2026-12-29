// The voiced bar instruments' data - each one's voicing (measure/bars/data/<instrument>-voicing.json: the controls' values, each
// from its source - published measurements of the sound, or physics; see constants.js - the instrument's source of
// truth) and its structure (measure/bars/data/<instrument>.json: the
// physics, computed once by structure.js), through the voicing page's own model (measure/bars/voiced.js), written to
// lib/instruments/<instrument>Model.js. In seconds, and byte for byte the same each time - it doesn't run the solvers.
//
// usage: node voice.js
import {linesText, spliceData, valueText} from '../splice.js';
import {runScript, scriptContext} from '../script.js';
import {barsData} from './voiced.js';
import {readFileSync} from 'node:fs';

const ABOUT = {
    'glockenspiel': `The modeled glockenspiel's data - not measured, but built and voiced: its structure is a physical model of its bars
(each note's steel bar, cut to its note - its bending modes' frequencies, how a mallet's strike excites them, and how
they radiate - see measure/bars/structure.js), and its damping, its strike's hardness, its tone balance, and its
strike's noise are its voicing's, each from a published measurement of the sound or from physics
(measure/bars/data/glockenspiel-voicing.json - see measure/bars/constants.js).`,
    'celesta': `The modeled celesta's data - not measured, but built and voiced: its structure is a physical model of its bars and
its resonators (each note's steel bar, cut to its note - its bending modes' frequencies, how a felt hammer's strike
excites them, and how they radiate - and the wooden resonator under it, coupled to it through the air - see
measure/bars/structure.js), and its damping, its hammers' hardness, its tone balance, its strike's noise, and its
resonators' strength and tuning are its voicing's, each from a published measurement of the sound or from physics
(measure/bars/data/celesta-voicing.json - see measure/bars/constants.js).`
};

const NOTES = `Its notes - for each, its note's number, its dynamic (0, soft - 1, medium - 2, hard), its tones, and its noise, as a
drum hit's (see lib/instruments/drums.js), but that a tone's frequency is its ratio to the note's. A note's hits are as
loud as each other, and every note is as loud as every other.`;


export function main(args, context) {
    const {root, lib, log} = scriptContext(context);
    const read = (file) => JSON.parse(readFileSync(`${root}/bars/data/${file}`, 'utf-8'));
    for (const name of Object.keys(ABOUT)) {
        const {data} = barsData(read(`${name}.json`), read(`${name}-voicing.json`));
        const bytes = spliceData(`${name}Model`, {
            'name': `${name}ModelData`, 'doc': `${ABOUT[name]}\n\n${NOTES}`, 'type': 'Array[]', 'text': linesText(data.map(valueText))
        }, lib);
        log(`${name}Model`, 'hits', data.length, 'bytes', bytes);
    }
}
runScript(import.meta, main);
