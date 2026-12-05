// The modeled electric guitar's module - its model's data, resolved from the instrument's file (instruments/strat.json:
// each constant's value, and each part's switch), spliced into lib/instruments/electricGuitarModel.js. The library's
// instrument renders its notes with the same engine as the workbench (lib/instruments/stringModel.js), from this data.
//
// usage: node module.mjs [instrument]

import {instrumentPath, readInstrument} from './instrument.mjs';
import {spliceData} from '../splice.mjs';

const name = process.argv[2] ?? 'strat';
const inst = readInstrument(instrumentPath(name));
const {values, on} = inst.resolved();
const text = JSON.stringify({name, values, on});
if (text.includes("'")) {
    throw new Error('a value has a quote');
}
const doc = `/**
 * The modeled electric guitar's data - its model's constants and its parts' switches, resolved from the workbench's
 * instrument file (measure/strat/instruments/${name}.json - each constant's source, status, and uncertainty are there).
 * No recording of a guitar is an input: each constant is a property of one part, measured in isolation, specified, or
 * derived from the part's construction.
 *
 * - "name" - the instrument file's name
 * - "values" - each constant's value, by name (SI units - the instrument file gives each one's unit)
 * - "on" - each part's switch, by name
 *
 * @type {Object}
 */
export const electricGuitarModelData = ${text.replace(/"/g, "'")};
`;
console.log('bytes', spliceData('electricGuitarModel', doc));
