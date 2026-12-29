// The modeled electric guitar's module - its model's data, resolved from the instrument's file (instruments/strat.json,
// its player's merged in: each constant's value, and each part's switch), spliced into
// lib/instruments/electricGuitarModel.js. The library's instrument renders its notes with the same engine as the
// workbench (lib/instruments/stringModel.js), from this data - the engine's declared input
// (lib/instruments/stringModelTypes.js), which it's validated against before it's written.
//
// usage: node module.js [instrument]   (default: strat)
import {instrumentPath, readInstrument} from './instrument.js';
import {runScript, scriptContext} from '../script.js';
import {spliceData, valueText} from '../splice.js';
import {validateStringModel} from '../../lib/instruments/stringModelTypes.js';


export function main([name = 'strat'], context) {
    const {lib, log} = scriptContext(context);
    const {values, on} = readInstrument(instrumentPath(name)).resolved();
    const data = {name, values, on};
    validateStringModel(data);
    const doc = `The modeled electric guitar's data - its model's constants and its parts' switches, resolved from the workbench's
instrument file (measure/strat/instruments/${name}.json, and its player's - each constant's source, status, and
uncertainty are there). It's the engine's declared input (lib/instruments/stringModelTypes.js).
No recording of a guitar is an input: each constant is a property of one part - measured in isolation, derived
from the part's construction, a maker's specification, typical of its kind, or our own choice.

- "name" - the instrument file's name
- "values" - each constant's value, by name (SI units - the instrument file gives each one's unit)
- "on" - each part's switch, by name`;
    log(
        'bytes',
        spliceData('electricGuitarModel', {'name': 'electricGuitarModelData', doc, 'type': 'Object', 'text': valueText(data)}, lib)
    );
}
runScript(import.meta, main);
