// An instrument - one declarative file (instruments/<name>.json, or a benchmark's setup): its parts, each with an on/off
// switch, and each part's constants with their value, unit, status, uncertainty, and source.
//
// An Instrument is a file's spec with overrides (constants' values) and parts switched off - a variant. The engine reads
// every value through it (value, on), so a benchmark's instrument is its paper's own parts, and never this guitar's.

import {createHash} from 'node:crypto';
import {neckBeamModes} from './neck.mjs';
import {readFileSync} from 'node:fs';

// The derivations - a constant whose value is computed from other constants (its "derived": a derivation's name), a
// layer above the engine: each is given the instrument's value(name). A derivation's own inputs are constants marked
// with its name (their "input") - they aren't the engine's, so the engine's input (resolved) leaves them out.
export const DERIVATIONS = {
    'neckBeam': neckBeamModes
};

export function readInstrument(path) {
    return new Instrument(readSpec(path));
}
export function instrumentPath(name) {
    return new URL(`instruments/${name}.json`, import.meta.url).pathname;
}
export function playerPath(name) {
    return new URL(`instruments/players/${name}.json`, import.meta.url).pathname;
}

export const MATERIALS_PATH = new URL('materials.json', import.meta.url).pathname;
let materialsRead = null;
const materialsFile = () => {
    materialsRead ??= JSON.parse(readFileSync(MATERIALS_PATH, 'utf8')).materials;
    return materialsRead;
};

// A spec's constants that refer to a material's property ({material, property}) resolved from the materials library
// (materials.json): the property's value, unit, status, spread (the constant's uncertainty), source, and measurement,
// and the constant's own kind and validated range. An unknown material or property is an error.
export function resolveMaterials(spec, materials = materialsFile()) {
    const resolve = (name, constant) => {
        if (constant.material === undefined) { return constant; }
        const {material, property, ...own} = constant;
        const found = materials[material]?.properties[property];
        if (found === undefined) { throw new Error(`${spec.name}: ${name} - no material property ${material}.${property}`); }
        const {spread, ...rest} = found;
        return {...rest, ...(spread ? {'uncertainty': spread} : {}), 'source': `${material}'s ${property} (materials.json): ${found.source}`, ...own};
    };
    const parts = Object.fromEntries(Object.entries(spec.parts).map(([partName, part]) => [partName, {
        ...part, 'constants': Object.fromEntries(Object.entries(part.constants).map(([name, constant]) => [name, resolve(name, constant)]))
    }]));
    return {...spec, parts};
}

// An instrument file's spec, with its player's merged in - the file's "player", instruments/players/<name>.json: a
// player's parts are added to the instrument's, and its constants for a part of the instrument's (the plectrum's
// gesture) are added to that part. A constant in both is an error. Its constants' materials are resolved.
export function readSpec(path) {
    return resolveMaterials(mergePlayer(JSON.parse(readFileSync(path, 'utf8'))));
}

function mergePlayer(spec) {
    if (spec.player === undefined) { return spec; }
    const player = JSON.parse(readFileSync(playerPath(spec.player), 'utf8'));
    const parts = {...spec.parts};
    for (const [name, part] of Object.entries(player.parts)) {
        if (!(name in parts)) {
            parts[name] = part;
            continue;
        }
        const both = Object.keys(part.constants).filter((constant) => constant in parts[name].constants);
        if (both.length) { throw new Error(`${spec.name}: ${both.join(', ')} in both the instrument and its player (${spec.player})`); }
        parts[name] = {...parts[name], 'constants': {...parts[name].constants, ...part.constants}};
    }
    return {...spec, parts};
}

// A value outside its constant's validated range: refused (the default), or marked unvalidated ('mark' - an
// experiment's, which says so)
export const UNVALIDATED = ['refuse', 'mark'];

export class Instrument {
    constructor(spec, overrides = {}, off = [], on = [], unvalidated = 'refuse') {
        if (!UNVALIDATED.includes(unvalidated)) { throw new Error(`${spec.name}: unvalidated is one of ${UNVALIDATED.join(', ')}`); }
        // (a spec - a benchmark's setup - whose constants refer to materials has them resolved)
        const refers = Object.values(spec.parts).some((p) => Object.values(p.constants ?? {}).some((c) => c.material !== undefined));
        this.spec = refers ? resolveMaterials(spec) : spec;
        spec = this.spec;
        this.overrides = overrides;
        this.derived = new Map();
        this.off = new Set(off);
        this.onParts = new Set(on);
        this.unvalidated = unvalidated;
        // The values outside their validated ranges - [{name, index, value, range, basis}] (only when marked)
        this.marked = [];
        this.index = new Map();
        for (const [part, p] of Object.entries(spec.parts)) {
            for (const [name, constant] of Object.entries(p.constants ?? {})) {
                if (this.index.has(name)) { throw new Error(`${spec.name}: the constant ${name} is in two parts`); }
                this.index.set(name, {part, constant});
            }
        }
        for (const name of Object.keys(overrides)) {
            if (!this.index.has(name)) { throw new Error(`${spec.name}: no constant ${name} to override`); }
        }
        // A constant's validated range (its `validated`) - one for all of its values ("range"), or one for each of an
        // array's ("ranges", null where none): a value the model isn't validated at is refused, or marked
        for (const [name, {constant}] of this.index) {
            if (!constant.validated) { continue; }
            const value = this.value(name);
            const {range, ranges, basis} = constant.validated;
            const checks = ranges ? value.map((v, index) => [v, index, ranges[index]]) :
                [value].flat().map((v, index) => [v, Array.isArray(value) ? index : null, range]);
            for (const [v, index, [lo, hi] = []] of checks) {
                if (v === null || lo === undefined || (v >= lo && v <= hi)) { continue; }
                const where = index === null ? name : `${name}[${index}]`;
                if (this.unvalidated === 'refuse') {
                    throw new Error(`${spec.name}: ${where} ${v} is outside its validated range, ${lo} - ${hi} (${basis})`);
                }
                this.marked.push({name, index, 'value': v, 'range': [lo, hi], basis});
            }
        }
        for (const part of this.onParts) {
            if (!(part in spec.parts)) { throw new Error(`${spec.name}: no part ${part} to switch on`); }
        }
        for (const part of this.off) {
            if (!(part in spec.parts)) { throw new Error(`${spec.name}: no part ${part} to switch off`); }
            if (spec.parts[part].switchable === false) { throw new Error(`${spec.name}: the part ${part} can't be switched off`); }
        }
    }

    get name() { return this.spec.name; }

    // A variant: more overrides, more parts off, and parts that are off in the file switched on - its values outside
    // their validated ranges refused, or marked ('mark')
    with({overrides = {}, off = [], on = [], unvalidated = this.unvalidated} = {}) {
        return new Instrument(this.spec, {...this.overrides, ...overrides}, [...this.off, ...off], [...this.onParts, ...on], unvalidated);
    }

    // The marked values, said: "gauge[2] 0.000475 (validated 0.000254 - 0.000432)", ...
    markedText() {
        return this.marked.map((m) => `${m.name}${m.index === null ? '' : `[${m.index}]`} ${+m.value.toPrecision(4)} (validated ${m.range[0]} - ${m.range[1]})`).join(', ');
    }

    has(name) { return this.index.has(name); }

    value(name) {
        if (name in this.overrides) { return this.overrides[name]; }
        const entry = this.index.get(name);
        if (!entry) { throw new Error(`${this.spec.name}: no constant ${name}`); }
        const {derived} = entry.constant;
        if (derived !== undefined) {
            if (!this.derived.has(name)) { this.derived.set(name, DERIVATIONS[derived]((input) => this.value(input))); }
            return this.derived.get(name);
        }
        return entry.constant.value;
    }

    // Whether a part is in the instrument and switched on
    on(part) {
        const p = this.spec.parts[part];
        return p !== undefined && (p.on !== false || this.onParts.has(part)) && !this.off.has(part);
    }

    parts() { return Object.keys(this.spec.parts); }
    switchable() { return this.parts().filter((part) => this.spec.parts[part].switchable !== false && this.on(part)); }
    constants() {
        return [...this.index].map(([name, {part, constant}]) => ({name, part, ...constant, ...(constant.derived ? {'value': this.value(name)} : {})}));
    }

    // Each uncertain constant's ends - [{constant, label, low, high}], each end an overrides object. A constant whose
    // uncertainty is by field (an object's, or each of an array's objects') has one entry for each field.
    uncertain() {
        const out = [];
        // (a derivation's input counts only if a constant is derived by it)
        const derivations = new Set([...this.index.values()].map(({constant}) => constant.derived).filter((d) => d !== undefined));
        for (const {name, part, value, uncertainty, status, input} of this.constants()) {
            if (!uncertainty || !this.on(part) || (input !== undefined && !derivations.has(input))) { continue; }
            const u = uncertainty;
            // (a table by gauge - [[gauge, value], ...] - scales its values, not its gauges)
            const table = Array.isArray(value) && Array.isArray(value[0]) && value[0].length === 2;
            const scale = (v, f) => (v === null ? null : table && v === value ? v.map(([x, y]) => [x, y * f]) :
                Array.isArray(v) ? v.map((x) => scale(x, f)) : v * f);
            const shift = (v, d) => (v === null ? null : Array.isArray(v) ? v.map((x) => shift(x, d)) : v + d);
            const end = (k) => {
                if (u.relative !== undefined) { return scale(value, k ? 1 + u.relative : 1 - u.relative); }
                if (u.absolute !== undefined) { return shift(value, k ? u.absolute : -u.absolute); }
                if (u.range !== undefined) { return Array.isArray(value) ? value.map(() => u.range[k]) : u.range[k]; }
                if (u.ranges !== undefined) {
                    if (Array.isArray(value)) { return value.map((v, ix) => (u.ranges[ix] ? u.ranges[ix][k] : v)); }
                    return Object.fromEntries(Object.keys(value).map((key) => [key, u.ranges[key] ? u.ranges[key][k] : value[key]]));
                }
                if (u.scale !== undefined) { return {...value, 'scale': u.scale[k]}; }
                if (u.ends !== undefined) { return u.ends[k]; }
                return undefined;
            };
            if (u.fields !== undefined) {
                for (const [field, rel] of Object.entries(u.fields)) {
                    const fieldEnd = (k) => {
                        const f = k ? 1 + rel : 1 - rel;
                        const move = (o) => {
                            const copy = {...o};
                            // 'peak' scales the nut's measured peaks (the neck's modes)
                            if (field === 'peak') { copy.nut = o.nut === null ? null : o.nut.map((x) => (x === null ? null : x * f)); } else { copy[field] = o[field] * f; }
                            return copy;
                        };
                        return Array.isArray(value) ? value.map(move) : move(value);
                    };
                    out.push({'constant': name, part, status, 'label': `${name}.${field}`, 'basis': u.basis, 'low': {[name]: fieldEnd(0)}, 'high': {[name]: fieldEnd(1)}});
                }
                continue;
            }
            const low = end(0), high = end(1);
            if (low === undefined) { continue; }
            out.push({'constant': name, part, status, 'label': name, 'basis': u.basis, 'low': {[name]: low}, 'high': {[name]: high}});
        }
        return out;
    }

    // What the engine reads, resolved - for a cache's key
    resolved() {
        const values = {};
        for (const [name, {constant}] of this.index) {
            if (constant.input === undefined) { values[name] = this.value(name); }
        }
        const on = Object.fromEntries(this.parts().map((part) => [part, this.on(part)]));
        return {'name': this.spec.name, values, on};
    }
    hash() {
        return createHash('sha256').update(JSON.stringify(this.resolved())).digest('hex').slice(0, 16);
    }
}
