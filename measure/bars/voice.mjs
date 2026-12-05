// A voiced bar instrument's data - its voicing (static/data/bars/<instrument>-voicing.json: the controls' values, each
// from its source - published measurements of the sound, or physics; see constants.mjs - the instrument's source of
// truth) and its structure (static/data/bars/<instrument>.json: the
// physics, computed once by structure.mjs), through the voicing page's own model (static/app/bars.js), written to
// lib/instruments/<instrument>Model.js. In seconds, and byte for byte the same each time - it doesn't run the solvers.
//
// usage: node voice.mjs <glockenspiel|celesta>
import {readFileSync} from 'node:fs';
import {barsData} from '../../static/app/bars.js';
import {spliceData} from '../splice.mjs';

const ABOUT = {
    'glockenspiel': `The modeled glockenspiel's data - not measured, but built and voiced: its structure is a physical model of its bars
 * (each note's steel bar, cut to its note - its bending modes' frequencies, how a mallet's strike excites them, and how
 * they radiate - see measure/bars/structure.mjs), and its damping, its strike's hardness, its tone balance, and its
 * strike's noise are its voicing's, each from a published measurement of the sound or from physics
 * (static/data/bars/glockenspiel-voicing.json - see measure/bars/constants.mjs).`,
    'celesta': `The modeled celesta's data - not measured, but built and voiced: its structure is a physical model of its bars and
 * its resonators (each note's steel bar, cut to its note - its bending modes' frequencies, how a felt hammer's strike
 * excites them, and how they radiate - and the wooden resonator under it, coupled to it through the air - see
 * measure/bars/structure.mjs), and its damping, its hammers' hardness, its tone balance, its strike's noise, and its
 * resonators' strength and tuning are its voicing's, each from a published measurement of the sound or from physics
 * (static/data/bars/celesta-voicing.json - see measure/bars/constants.mjs).`
};

const name = process.argv[2];
if (!(name in ABOUT)) {
    throw new Error('usage: node voice.mjs <glockenspiel|celesta>');
}
const read = (file) => JSON.parse(readFileSync(new URL(`../../static/data/bars/${file}`, import.meta.url), 'utf-8'));
const {data} = barsData(read(`${name}.json`), read(`${name}-voicing.json`));
const json = (x) => JSON.stringify(x).replace(/"/g, "'");
const text = `// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

/** @module lib/${name}ModelData */

/* eslint-disable max-len */


/**
 * ${ABOUT[name]}
 *
 * Its notes - for each, its note's number, its dynamic (0, soft - 1, medium - 2, hard), its tones, and its noise, as a
 * drum hit's (see lib/instruments/drums.js), but that a tone's frequency is its ratio to the note's. A note's hits are as
 * loud as each other, and every note is as loud as every other.
 *
 * @type {Array[]}
 */
export const ${name}ModelData = [
${data.map((hit) => `    ${json(hit)}`).join(',\n')}
];
`;
spliceData(`${name}Model`, text);
console.log(`${name}Model`, 'hits', data.length, 'bytes', text.length);
