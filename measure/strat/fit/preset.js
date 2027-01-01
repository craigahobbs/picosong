// A fitted preset as an instrument (instruments/presets/<name>.json - fit.js writes it): its base instrument's spec
// with the preset's values over it, and its player's typical gesture. It's labelled fitted, with its recording named
// (its "label") - the base instrument's own values, each with its source, are untouched. A learned preset (closedFit.js writes
// it) switches parts of the base instrument off, and has parts of its own; its values may be outside the ranges that the base
// instrument's are validated in ("unvalidated"), and its "plucks" are each dynamic's - their force, and where each string is plucked. What
// its laws leave of each recording's partials is in a file beside it (presets/<name>Own.json - own.js).
//
// usage: node fit/preset.js [name] -> the preset's label, and a note of it rendered (a check that it plays)

import {Instrument, instrumentPath, readSpec} from '../instrument.js';
import {existsSync, readFileSync} from 'node:fs';
import {runScript, scriptContext} from '../../script.js';
import {reached} from './closed.js';
import {renderNote} from '../../../lib/instruments/stringModel.js';

export function presetPath(name) {
    return new URL(`../instruments/presets/${name}.json`, import.meta.url).pathname;
}

export const ownPath = (path) => path.replace(/\.json$/, 'Own.json');

// -> {preset, instrument, own}: the preset's file, its instrument (the frets off - the main model; its notes aren't
// refused by the base instrument's contact limits, which aren't its own), and what's left of its recordings (own.js - none, if it has
// no file of them)
export function readPreset(name, path = presetPath(name)) {
    const preset = JSON.parse(readFileSync(path, 'utf8'));
    const spec = structuredClone(readSpec(instrumentPath(preset.base)));
    spec.name = preset.name;
    // (the strings' tuning - a constant that the base instrument doesn't state)
    spec.parts.strings.constants.openFrequency ??= {
        'value': preset.overrides.openFrequency, 'unit': 'Hz', 'status': 'chosen', 'source': preset.label
    };
    // (the parts that it adds, and the constants that it adds to a part)
    for (const [partName, part] of Object.entries(preset.parts ?? {})) {
        spec.parts[partName] = {...spec.parts[partName], ...part, 'constants': {...spec.parts[partName]?.constants, ...part.constants}};
    }
    for (const id of ['contactLimit', 'contactLimitPlayed', 'contactLimitGesture']) { delete spec.parts.frets.constants[id]; }
    const {pluckPosition, releaseTime, releaseAngle} = preset.player;
    const overrides = {...preset.overrides, pluckPosition, releaseTime, releaseAngle};
    const ownFile = ownPath(path);
    const {'recordings': own, beats} = existsSync(ownFile) ? JSON.parse(readFileSync(ownFile, 'utf8')) : {'recordings': [], 'beats': []};
    return {preset, 'instrument': new Instrument(spec, overrides, preset.off, [], preset.unvalidated), own, beats};
}

// A learned guitar's (readPreset's) pluck of a note at a dynamic -> {force, pluckAt}
export function pluckOf({instrument, 'preset': {plucks}}, ix, fret, dynamic) {
    const {force, pluckAt} = plucks[dynamic];
    return {force, 'pluckAt': reached(pluckAt[ix], instrument.value('length')[ix] / 2 ** (fret / 12))};
}

export function main([name = 'egfxset'], context) {
    const {log} = scriptContext(context);
    const {preset, instrument} = readPreset(name);
    log(preset.label);
    const note = renderNote(instrument, 2, 5, null, {'force': 1.5, 'seconds': 1});
    log(`G3 fret 5 at 1.5 N: ${note.samples.length} samples, peak ${Math.max(...note.samples.map(Math.abs)).toExponential(2)} V`);
}
runScript(import.meta, main);
