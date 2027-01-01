// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

/** @module lib/instruments/stringModel */

import {noteDynamic, noteSecondsMax} from './util.js';

// A string instrument's physical model - a machine of parts and joints, rendered offline. An instrument's model gives
// every value, and which parts are on (its "value", "has", and "on" - see modelValues). The workbench (measure/strat/)
// runs this same code: its benchmarks, its exact cases, and its tables are of what plays.
//
// - The string: its modes (a stiff string's, pinned at the bridge and at the nut or the fret), in its two directions -
//   z, normal to the fretboard, and y, in its plane - each mode a damped oscillator. Its tension is modulated by its
//   motion (Kirchhoff-Carrier: the tension's increase is the string's stretch, EA/2L times the integral of its slope
//   squared), which couples every mode, and the two directions.
// - Its losses: air friction, its internal loss (Valette's form: a loss angle on its bending, and a constant Q - a plain
//   steel string's angle its steel's internal friction and, given steel's thermal constants, Zener's thermoelastic
//   angle; the wound strings' their own), or a string's loss measured on rigid supports (a benchmark's) - and the
//   joints': each end's admittance (the bridge's, and the neck's at the nut or the fret, a sum of the neck's modes)
//   damps each mode (its conductance) and moves its frequency (its susceptance) - Pate, Le Carrou & Fabre 2014, eqs.
//   19-20 - and, above the neck's modes, the nut's own conductance (an open string's) and the saddle's (measured
//   tables). A fretted note's stopped end: its fret pins the string's displacement, not its slope, so the string's
//   bending stiffness carries a share of each wave past the fret, to the finger behind it (stoppedEndRate).
// - The pick: a force at the pluck point, in a direction (its angle from the fretboard plane), held until the note
//   starts and then released over the release time.
// - The frets: the string strikes them (Issanchou, Bilbao, Le Carrou, Touze & Doare, JSV 393 (2017); Issanchou's
//   thesis, ch. 3) - each fret beyond the stopped one is a point obstacle under the string (the neck's construction:
//   its frets' positions, its relief, and the string's height - fretObstacles), and its contact force a penalty, K times
//   the penetration to the power alpha, discretized so that the energy is conserved (the discrete gradient of its
//   potential - Bilbao, Torin & Chatziioannou, Acta Acustica 101 (2015)) and solved by Newton's method at each sample,
//   for the frets in contact together. A fret that the string's energy can't reach isn't solved (see renderNote).
// - The pickup: the string's displacement and velocity under its pole, seen through its aperture; its sensitivity to the
//   string (its magnetic cross-section, and its distance from the pole - pickupSensitivity); its flux law (its
//   voltage is the velocity times ((Delta + d) / (Delta + d - z))^2); a part of the in-plane velocity; and its circuit
//   (its equivalent circuit, loaded by the pot, the cable, and the input).
// - The magnets (experimental): every pickup's poles pull the string toward them (Zollner, 4.11 - the square of the
//   flux law's field, so 1 / (Delta + d - z)^4 - magnetPulls), deflecting it a little toward the body, and softening its
//   motion toward them: its two directions' frequencies split, and they beat.
// - The partials' own directions (experimental): a partial's two vibrations aren't toward the body and in the string's
//   plane, but at an angle to them that's the partial's own (modeTurn), so each one beats its own way, and by how the
//   string was plucked.
// - The body, and the knock (experimental): beside the string, a microphone hears the body ring as a string is let go - its
//   push on the bridge, gone at once - and a hard pluck starts with a burst of noise, whatever hears it (ringOf).
// The output is the input's voltage - the instrument's direct signal, dry and mono (no room, no stereo placement).


/**
 * The model's default sample rate (Hz)
 *
 * @type {number}
 */
export const modelSampleRate = 44100;

// The highest mode's frequency (Hz)
const modeFrequencyMax = 18000;

// The contact's converged resolution - a note's "contactResolution" option: the note rendered at this many times the
// sample rate, its modes carried as many times above the highest mode's frequency, and filtered down (decimate). A
// strike sends energy up the spectrum, far above hearing, where it's lost in milliseconds; modes that stop at 18 kHz
// keep it in the audible band. Issanchou's bass on its frets (measure/strat/README.md): its bands' rise, re her own
// simulation's, is the same at 8 and at 16 times the rate (2.0 and 2.2 dB in her lighter case, 2.6 and 2.7 in her
// heavier one) - at 1 it's 4.5 and 2.7, and at 4, 1.8 and 0.1: the heavier case isn't converged below 8
export const contactResolution = 8;

// The contact's Newton iteration: its most iterations, and its tolerance (m - a penetration's change)
const contactIterations = 50;
const contactTolerance = 1e-15;

// The friction's sweeps: their most, and their tolerance (a force's change, of its limit)
const frictionSweeps = 50;
const frictionTolerance = 1e-12;

// The margin on the energy's bound of the string's reach (see renderNote)
const reachMargin = 1.25;

// A pinned-free beam's first three modes' beta L
const pinnedFreeBeta = [3.92660231, 7.06858275, 10.21017612];


// A mode's tabulated shape at a point (m from the bridge) - its "table": a mass-normalized shape (1/sqrt(kg)) sampled
// every "step" from "from", linearly interpolated (and constant beyond its ends)
function tableShape(table, position) {
    const at = (position - table.from) / table.step;
    const kx = Math.min(Math.max(Math.floor(at), 0), table.values.length - 2);
    const tt = Math.min(Math.max(at - kx, 0), 1);
    return table.values[kx] + tt * (table.values[kx + 1] - table.values[kx]);
}


// A pinned-free beam's mode shape at a point
function beamShape(shape, position, length) {
    const beta = pinnedFreeBeta[shape - 1] / length;
    const ratio = Math.sin(beta * length) / Math.sinh(beta * length);
    return Math.sin(beta * position) + ratio * Math.sinh(beta * position);
}


/**
 * An instrument model's values - an object whose "value(name)" is a constant's value, "has(name)" whether it has the
 * constant, and "on(part)" whether a part is on
 *
 * @typedef {Object} ModelValues
 * @property {function} value - Get a constant's value: "value(name)"
 * @property {function} has - Whether the model has a constant: "has(name)"
 * @property {function} on - Whether a part is on: "on(part)"
 */


/**
 * Get an instrument model's values from its resolved data - its constants' values ("values") and its parts' switches
 * ("on")
 *
 * @param {Object} data - The model's resolved data
 * @param {Object} [overrides] - Constants' values that replace the data's
 * @returns {module:lib/instruments/stringModel~ModelValues}
 */
export function modelValues(data, overrides = {}) {
    return {
        'value': (name) => {
            if (name in overrides) {
                return overrides[name];
            }
            if (!(name in data.values)) {
                throw new Error(`${data.name}: no constant ${name}`);
            }
            return data.values[name];
        },
        'has': (name) => name in overrides || name in data.values,
        'on': (part) => data.on[part] === true
    };
}


/**
 * Get a value from a table by gauge - [[gauge (m), value], ...] in order of gauge: linear between its rows, its end
 * row's beyond them
 *
 * @param {number[][]} table - The table
 * @param {number} gauge - The gauge (m)
 * @returns {number}
 */
export function byGauge(table, gauge) {
    let kx = 1;
    while (kx < table.length - 1 && table[kx][0] < gauge) {
        kx += 1;
    }
    if (table.length === 1 || gauge <= table[0][0]) {
        return table[0][1];
    }
    if (gauge >= table.at(-1)[0]) {
        return table.at(-1)[1];
    }
    const [g0, v0] = table[kx - 1], [g1, v1] = table[kx];
    return v0 + (gauge - g0) / (g1 - g0) * (v1 - v0);
}


/**
 * Get a string's constants - its index (on the guitar, 0 is E4 ... 5 is E2; a benchmark's single string is 0). A
 * string is its gauge and its material: a plain string's mass is steel's density times its area, and its stiffness
 * steel's modulus at its gauge (a measured table) times its area; a wound string's mass and stretch are its maker's
 * and its measured effective values by gauge, over its outer area, and its core (its bending) is a ratio of its gauge.
 * A setup that gives a string's own measured mass or stretch ("unitWeight", "axialStiffness" - a benchmark's string)
 * has them.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @returns {Object}
 */
export function stringConstants(inst, ix) {
    const value = (name) => inst.value(name);
    const length = value('length')[ix];
    const f0 = inst.has('openFrequency') ? value('openFrequency')[ix] : 440 * 2 ** ((value('openNote')[ix] - 69) / 12);
    const outer = value('gauge')[ix];
    const area = Math.PI * outer * outer / 4;
    const wound = value('wound')[ix];
    const core = wound ? byGauge(value('woundCoreRatio'), outer) * outer : outer;
    const modulus = wound ? value('steelModulus') : byGauge(value('plainModulus'), outer);
    const density = () => (wound ? byGauge(value('woundDensity'), outer) : value('steelDensity'));
    const mu = inst.has('unitWeight') ? value('unitWeight')[ix] : area * density();
    const EA = inst.has('axialStiffness') ? value('axialStiffness')[ix] : area * (wound ? byGauge(value('woundModulus'), outer) : modulus);
    const tension = mu * (2 * length * f0) ** 2;
    const EI = modulus * Math.PI * core ** 4 / 64;
    return {
        ix, mu, length, f0, tension, outer, core, wound, 'E': modulus, EI, EA,
        'Zc': Math.sqrt(tension * mu), 'B': Math.PI ** 2 * EI / (tension * length ** 2)
    };
}


/**
 * Get the ratio of a mode's damping held by a player's hand to its damping free - the hand is a point damper (it
 * changes neither the modes' shapes nor their frequencies - Le Carrou, Pate & Chomette 2019), so the mode's peak
 * admittance falls by the same ratio. The model's "handDamping" gives each mode's measured ratios at frets (its
 * "frets", and its "ratios" by the mode's name), between them linearly, and its "scale" of their excess over 1.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {string} name - The mode's name
 * @param {number} fret - The hand's fret
 * @returns {number}
 */
export function handRatio(inst, name, fret) {
    const {frets, ratios, scale} = inst.value('handDamping');
    const table = ratios[name];
    const at = Math.min(Math.max(fret, frets[0]), frets[frets.length - 1]);
    let kx = 1;
    while (kx < frets.length - 1 && frets[kx] < at) {
        kx += 1;
    }
    const tt = (at - frets[kx - 1]) / (frets[kx] - frets[kx - 1]);
    return 1 + scale * (table[kx - 1] + tt * (table[kx] - table[kx - 1]) - 1);
}


// A structure's modes with a player's hand at a fret (or not - the hand part's switch): each mode's damping and peak
// from its free ones
function handModes(inst, modes, fret) {
    if (!inst.on('hand')) {
        return modes;
    }
    return modes.map((mode) => {
        const ratio = handRatio(inst, mode.name, fret);
        return {...mode, 'damping': mode.damping * ratio, 'peak': mode.peak / ratio};
    });
}


/**
 * Get the neck's modes for a string, its player's hand at a fret - each mode's frequency, damping, beam shape, and its
 * peak conductance at the nut, per direction (the in-plane modes at a ratio of the frequency, with a part of the
 * conductance). The measured peaks at the nut were measured with a hand near the nut (at the model's
 * "nutPeakHandFret", if it has it) - each mode's free peak is its measured peak times its hand's ratio there. A mode
 * with a "table" (a structure's computed mode - its mass-normalized shape) has its peak from its shape: its
 * conductance at resonance is its shape squared over 2 xi omega (its "peak" is the 1 / (2 xi omega)).
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} [fret = 0] - The fret where the player's hand is
 * @returns {Object[]}
 */
export function neckModes(inst, ix, fret = 0) {
    const modes = inst.value('neckModes');
    const spacing = inst.value('stringSpacingNut');
    const offsets = [0, 1, 2, 3, 4, 5].map((kx) => spacing * (2.5 - kx) / 5);
    const beamLength = inst.value('neckBeamLength');
    const nutX = inst.value('length')[ix];
    const inPlane = inst.value('neckInPlane');
    const out = [];

    // Each measured mode's peak at the nut, for each string - a bending part plus a torsion part, (a + b offset)^2,
    // through its two measured strings (or a torsion alone, (b offset)^2)
    const split = (nut) => {
        const known = nut.map((peak, kx) => [peak, kx]).filter(([peak]) => peak !== null);
        if (known.length === 1) {
            const [[peak, kx]] = known;
            const torsion = Math.sqrt(peak) / Math.abs(offsets[kx]);
            return offsets.map((offset) => (torsion * offset) ** 2);
        }
        const [[peak1, kx1], [peak2, kx2]] = known;
        const torsion = (Math.sqrt(peak1) - Math.sqrt(peak2)) / (offsets[kx1] - offsets[kx2]);
        const bending = Math.sqrt(peak1) - torsion * offsets[kx1];
        return offsets.map((offset) => (bending + torsion * offset) ** 2);
    };
    const measuredAt = inst.has('nutPeakHandFret') ? inst.value('nutPeakHandFret') : null;
    const freePeaks = (mode) => {
        const ratio = measuredAt === null ? 1 : handRatio(inst, mode.name, measuredAt);
        return split(mode.nut).map((peak) => peak * ratio);
    };
    const bending2 = modes.find((mode) => mode.shape === 2 && !mode.torsion);
    for (const mode of modes) {
        let peak;
        if (mode.table) {
            peak = 1 / (2 * mode.damping * 2 * Math.PI * mode.frequency);
        } else if (mode.nut === null) {
            // A mode whose nut peak isn't measured: the second bending mode's modal mass (a uniform beam's modes have one
            // modal mass), so its peak scales with its shape squared over its damping and frequency
            const ratio = (beamShape(mode.shape, nutX, beamLength) / beamShape(2, nutX, beamLength)) ** 2;
            peak = freePeaks(bending2)[ix] * ratio * (bending2.damping * bending2.frequency) / (mode.damping * mode.frequency);
        } else {
            peak = freePeaks(mode)[ix];
        }
        out.push({...mode, 'direction': 'z', peak, beamLength, nutX});
        out.push({
            ...mode, 'direction': 'y', 'frequency': mode.frequency * inPlane.frequencyRatio, 'peak': peak * inPlane.conductanceRatio,
            beamLength, nutX
        });
    }
    return handModes(inst, out, fret);
}


/**
 * Get the neck's admittance at a point (its distance from the bridge), in a direction, at a frequency
 *
 * @param {Object[]} modes - The neck's modes (see neckModes)
 * @param {string} direction - The direction, "z" or "y"
 * @param {number} position - The point's distance from the bridge (m)
 * @param {number} frequency - The frequency (Hz)
 * @returns {number[]} The conductance and the susceptance (s/kg)
 */
export function neckAdmittance(modes, direction, position, frequency) {
    let re = 0, im = 0;
    const omega = 2 * Math.PI * frequency;
    for (const mode of modes.filter((neckMode) => neckMode.direction === direction)) {
        // (a mode without a beam's shape is a point's - a support's; a tabulated mode's is its shape squared)
        let shape = 1;
        if (mode.table) {
            shape = tableShape(mode.table, position) ** 2;
        } else if (mode.shape !== undefined) {
            shape = (beamShape(mode.shape, position, mode.beamLength) / beamShape(mode.shape, mode.nutX, mode.beamLength)) ** 2;
        }
        const wm = 2 * Math.PI * mode.frequency;
        // peak * (2 xi wm i w) / (wm^2 - w^2 + 2 i xi wm w)
        const nRe = 0, nIm = 2 * mode.damping * wm * omega;
        const dRe = wm * wm - omega * omega, dIm = 2 * mode.damping * wm * omega;
        const den = dRe * dRe + dIm * dIm;
        re += mode.peak * shape * (nRe * dRe + nIm * dIm) / den;
        im += mode.peak * shape * (nIm * dRe - nRe * dIm) / den;
    }
    return [re, im];
}


/**
 * Get the bridge's admittance - its conductance (a measured table's, from the table's first frequency, if the model has
 * one - interpolated in log f, constant beyond its last - times the saddle's seating, a build's), and a spring's
 * susceptance
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} frequency - The frequency (Hz)
 * @returns {number[]} The conductance and the susceptance (s/kg)
 */
export function bridgeAdmittance(inst, frequency) {
    const susceptance = 2 * Math.PI * frequency / inst.value('bridgeStiffness');
    if (inst.has('bridgeTable') && frequency >= inst.value('bridgeTable')[0][0]) {
        const seating = inst.has('saddleSeating') ? inst.value('saddleSeating') : 1;
        return [seating * tableAdmittance(inst.value('bridgeTable'), frequency)[0], susceptance];
    }
    return [inst.value('bridgeConductance'), susceptance];
}


// A string's internal loss in Valette's form (an amplitude decay rate, 1/s): its bending loss (a loss angle, delta)
// and its frequency-independent loss (1 / Q) - sigma = pi f (4 pi^2 mu E I delta f^2 / T^2 + 1 / Q)
function valetteRate(str, frequency, delta, quality) {
    return Math.PI * frequency * (4 * Math.PI ** 2 * str.mu * str.EI * delta * frequency * frequency / str.tension ** 2 + 1 / quality);
}


/**
 * Get Zener's thermoelastic loss angle of a round steel wire in bending, at a frequency - its bending relaxes by heat
 * flowing across it: one relaxation (the first root of J1', tau = d^2 / (13.56 D), D the steel's thermal diffusivity),
 * of strength E alpha^2 T0 / (rho c). Its density is the string's own (its unit weight over its section).
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values (the steel's thermal constants)
 * @param {Object} str - The string's constants
 * @param {number} frequency - The frequency (Hz)
 * @returns {number}
 */
export function zenerAngle(inst, str, frequency) {
    const density = str.mu / (Math.PI * str.core * str.core / 4);
    const heat = density * inst.value('steelHeatCapacity');
    const strength = str.E * inst.value('steelExpansion') ** 2 * inst.value('temperature') / heat;
    const wt = 2 * Math.PI * frequency * str.core * str.core * heat / (13.56 * inst.value('steelConductivity'));
    return strength * wt / (1 + wt * wt);
}


// A table's admittance at a frequency - [[f, G, B], ...] in order of frequency, interpolated linearly in log f
function tableAdmittance(rows, frequency) {
    if (frequency <= rows[0][0]) {
        return [rows[0][1], rows[0][2] ?? 0];
    }
    const last = rows[rows.length - 1];
    if (frequency >= last[0]) {
        return [last[1], last[2] ?? 0];
    }
    let kx = 1;
    while (rows[kx][0] < frequency) {
        kx += 1;
    }
    const tt = Math.log(frequency / rows[kx - 1][0]) / Math.log(rows[kx][0] / rows[kx - 1][0]);
    return [
        rows[kx - 1][1] + tt * (rows[kx][1] - rows[kx - 1][1]),
        (rows[kx - 1][2] ?? 0) + tt * ((rows[kx][2] ?? 0) - (rows[kx - 1][2] ?? 0))
    ];
}


/**
 * Get the decay rate that a stopped end gives a mode, when all that passes the fret is absorbed. A fret pins the
 * string's displacement, but not its slope: the string continues past it, and its bending stiffness carries a share of
 * each wave on (a flexible string's fret passes nothing). With the string beyond the fret taking what passes and
 * returning none of it (the finger's pad, or a capo's, absorbs it), a mode's wavenumber is complex - tan(k L) =
 * k / (2 kappa - i k), kappa^2 = k^2 + T / EI (the stiff string's evanescent wave), for kappa L >> 1 - and its decay
 * rate is its group velocity times Im(k): at the pinned mode's k, Im(k L) = Im(atan(k / (2 kappa - i k))). To first
 * order it's cg k^2 / (4 kappa^2 L): the wave's passed share, |t|^2 = k^2 / (k^2 + kappa^2), cg / 2L times a second.
 * The end's stiffening of the mode (its frequency's rise, 1 / (2 kappa L)) isn't here - an open string's ends have it
 * too, and a guitar's saddles are set against it.
 *
 * @param {Object} str - The string's constants
 * @param {number} stiffness - The string's bending stiffness, EI (N m^2)
 * @param {number} vibrating - The vibrating length (m)
 * @param {number} kk - The mode's wavenumber (1/m)
 * @param {number} w0 - The mode's angular frequency (1/s)
 * @returns {number} The decay rate (1/s)
 */
export function stoppedEndRate(str, stiffness, vibrating, kk, w0) {
    if (stiffness === 0) {
        return 0;
    }
    const kappa2 = kk * kk + str.tension / stiffness, den = 4 * kappa2 + kk * kk;
    const re = 2 * kk * Math.sqrt(kappa2) / den, im = kk * kk / den;
    const group = (str.tension * kk + 2 * stiffness * kk ** 3) / (str.mu * w0);
    return group * 0.25 * Math.log((re * re + (1 + im) ** 2) / (re * re + (1 - im) ** 2)) / vibrating;
}


/**
 * Get a partial's own direction (the ownDirections part): how far its two vibrations are turned from the direction toward
 * the body, and from the string's plane. What turns them isn't known - a real guitar's partials beat each its own way, the
 * same each time that a note is plucked, and nothing that two of them share (a string, a fret, or a frequency) says how. So
 * it's any angle, seeded by the partial's string, fret, and number - unless the partial's two vibrations are given (the
 * part's "ownVibrations" - see noteModes).
 *
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {number} number - The partial's number
 * @returns {number} The angle (radians, from -pi / 2 to pi / 2)
 */
export function modeTurn(ix, fret, number) {
    let value = Math.imul(ix + 1, 0x9e3779b1) ^ Math.imul(fret + 1, 0x85ebca77) ^ Math.imul(number, 0xc2b2ae3d);
    value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
    value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
    return (((value ^ (value >>> 15)) >>> 0) / 2 ** 32 - 0.5) * Math.PI;
}


/**
 * Get how much longer a string is in its plane (y) than toward the body (z), at a fret or at the nut (the inPlaneEnd
 * part). A fret stops a string where it touches it, but in its plane it holds only the string's underside: the string
 * above rolls a little on the fret's round top, so it moves as a slightly longer string would. The two directions'
 * partials are then a few tenths of a hertz apart, and beat.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @returns {number} The length (m)
 */
export function inPlaneExtension(inst, ix, fret) {
    return fret === 0 ? inst.value('inPlaneNut')[ix] : inst.value('inPlaneDiameters') * inst.value('gauge')[ix];
}


/**
 * Get a learned response's gain for a mode - what's between the string's motion and the recording that no part of the
 * model explains yet (the response part): a curve of frequency, and a curve of the mode's wavenumber (what a pickup's or
 * a pick's width does), in decibels, a tilt by the pluck's force (dB an octave, for each doubling of it), and how little of
 * a mode is left when the string is plucked at its node (a share, by the pluck's force - a loud pluck's comb is washed out)
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {Object} mode - The mode (see noteModes)
 * @param {number} force - The pluck's force (N)
 * @param {number} shape - The mode's shape where it's plucked
 * @returns {number}
 */
export function responseGain(inst, mode, force, shape) {
    const tilt = inst.value('responseTilt');
    const level = tableAdmittance(inst.value('responseFrequency'), mode.frequency)[0] +
        tableAdmittance(inst.value('responseWavenumber'), mode.k)[0] +
        tilt.perDoubling * Math.log2(force / tilt.force) * Math.log2(mode.frequency / tilt.frequency);
    const [least] = tableAdmittance(inst.value('responseComb'), force);
    return 10 ** (level / 20) * Math.hypot(1, least / Math.max(Math.abs(shape), 1e-4));
}


// How much louder a mode starts than it goes on, in a learned response (its start - "responseStart"): all of it until the first time (s),
// and none from the second
const startHeld = 0.012, startGone = 0.045;
function startShare(time) {
    return 0.5 + 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, (time - startHeld) / (startGone - startHeld))));
}


/**
 * Add what rings beside the string to a note - each resonance at its own frequency, fading at its own rate, whatever note is
 * played. There are two such parts:
 *
 * - the body's own ringing (the body part), which a microphone hears. A string that's held at x with the force F pushes on
 *   the bridge with F (1 - x / L), and as it's let go, its push is gone at once.
 * - the knock (the knock part): the burst of noise that a hard pluck starts with - many resonances, near each other, that are
 *   gone in a tenth of a second. What makes it isn't known.
 *
 * A resonance's phase isn't known - each has one of its own (a square's multiple of the golden section, as evenly spaced
 * resonances whose phases are evenly spaced, too, are a pulse).
 *
 * @param {Array[]} resonances - Each one's frequency (Hz), its fade (dB/s), and its level (dB)
 * @param {number} push - The amplitude of a resonance whose level is 0 dB, as the string's modes' are
 * @param {Float64Array} output - The note's samples, which they're added to
 * @param {number} sampleRate - The sample rate (Hz)
 */
function ringOf(resonances, push, output, sampleRate) {
    for (const [ix, [frequency, rate, level]] of resonances.entries()) {
        const theta = 2 * Math.PI * frequency / sampleRate, phase = 2 * Math.PI * ((ix * ix * goldenShare) % 1);
        const decay = 10 ** (-rate / 20 / sampleRate), amplitude = push * 10 ** (level / 20);
        const c1 = 2 * decay * Math.cos(theta), r2 = decay * decay;
        const length = Math.min(output.length, Math.ceil(ringFaded / rate * sampleRate));
        let y1 = amplitude * Math.sin(phase - theta) / decay, y2 = amplitude * Math.sin(phase - 2 * theta) / r2;
        for (let tx = 0; tx < length; tx++) {
            const value = c1 * y1 - r2 * y2;
            output[tx] += value;
            y2 = y1;
            y1 = value;
        }
    }
}

// A resonance is gone when it has faded this much (dB) - and the golden section
const ringFaded = 100;
const goldenShare = (Math.sqrt(5) - 1) / 2;


/**
 * Get a note's modes, with every loss and shift, by mechanism. The model's parts decide what's in it (air, plainLoss,
 * woundLoss, bridge, neck, and the player's hand on it - or a support's measured admittance, support (a table, and its
 * modes, if it has them), or a string's measured loss, measuredLoss - and a fretted note's stopped end, stoppedEnd).
 * A partial whose two vibrations are given (ownVibrations) has them in place of the string's two directions': the
 * first is the one toward the body, and the second is the same but for its frequency, its fade, and its "strength" re the
 * first's (complex, as the two needn't start in step).
 *
 * The options are the exact cases': "noLoss", "noShift", "noStiffness", "lossOnly" (a loss's name), "uniformLoss"
 * (one decay rate for every mode), and "modeFrequencyMax" (the highest mode's frequency - 18 kHz).
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {Object} [options] - The options
 * @returns {Object} The string's constants ("s"), its vibrating length ("L"), and its modes ("modes")
 */
export function noteModes(inst, ix, fret, options = {}) {
    const str = stringConstants(inst, ix);
    const vibrating = str.length * 2 ** (-fret / 12);
    const modes = [];
    const neck = inst.on('neck') ? neckModes(inst, ix, fret) : null;
    const supportModes = inst.on('support') && inst.has('supportModes') ? handModes(inst, inst.value('supportModes'), fret) : null;
    const air = inst.on('air') ? {'eta': inst.value('airViscosity'), 'rho': inst.value('airDensity')} : null;
    const modeOmega = (kk) => Math.sqrt((str.tension / str.mu) * kk * kk + (options.noStiffness ? 0 : str.EI / str.mu) * kk ** 4);
    const sideways = inst.on('inPlaneEnd') ? inPlaneExtension(inst, ix, fret) : 0;
    const isGiven = inst.on('ownDirections') && inst.has('ownVibrations');
    const given = new Map(isGiven ? inst.value('ownVibrations').map((row) => [row[0], row]) : []);
    for (let nn = 1; ; nn++) {
        const kk = nn * Math.PI / vibrating;
        const w0 = modeOmega(kk);
        const frequency = w0 / (2 * Math.PI);
        if (frequency > (options.modeFrequencyMax ?? modeFrequencyMax)) {
            break;
        }
        // The stopped end's loss - a fretted note's, the same in both directions (the fret holds the string in its
        // plane, too - nothing is measured there)
        const stop = fret > 0 && inst.on('stoppedEnd') ?
            inst.value('stoppedEndAbsorption') * stoppedEndRate(str, options.noStiffness ? 0 : str.EI, vibrating, kk, w0) : 0;
        for (const direction of ['z', 'y']) {
            const losses = {'air': 0, 'internal': 0, 'bridge': 0, 'neck': 0, stop};

            // The string's length in its plane is a little longer (the inPlaneEnd part) - its modes there are a little lower
            const kd = direction === 'y' ? nn * Math.PI / (vibrating + sideways) : kk;
            const wd = direction === 'y' && sideways !== 0 ? modeOmega(kd) : w0;

            // Air friction: sigma = R / (2 mu)
            if (air) {
                const resistance = 2 * Math.PI * air.eta + 2 * Math.PI * str.outer * Math.sqrt(Math.PI * air.eta * air.rho * frequency);
                losses.air = resistance / (2 * str.mu);
            }

            // A string's measured loss on rigid supports (its air friction included) - Q at frequencies, per string
            if (inst.on('measuredLoss') && inst.value('isolatedQ')[ix] !== null) {
                const [, quality] = tableAdmittance(inst.value('isolatedQ')[ix].map(([fq, qq]) => [fq, 0, qq]), frequency);
                losses.air = 0;
                losses.internal = Math.PI * frequency / quality;
            } else if (!str.wound && inst.on('plainLoss')) {
                const angle = inst.value('plainLossAngle') + (inst.has('steelConductivity') ? zenerAngle(inst, str, frequency) : 0);
                const quality = inst.has('plainDislocationQ') ? inst.value('plainDislocationQ') : Infinity;
                losses.internal = valetteRate(str, frequency, angle, quality);
            } else if (str.wound && inst.on('woundLoss')) {
                losses.internal = valetteRate(str, frequency, inst.value('woundLossAngle')[ix], inst.value('woundQ')[ix]);
            }

            // The joints: sigma = T G / L (each end); the frequency shift df/f = Zc Im(Y) / (n pi)
            let gBridge = 0, bBridge = 0, gNeck = 0, bNeck = 0;
            if (inst.on('bridge')) {
                [gBridge, bBridge] = bridgeAdmittance(inst, frequency);
            }
            if (neck) {
                [gNeck, bNeck] = neckAdmittance(neck, direction, vibrating, frequency);
            }
            // The nut's own conductance, an open string's, above the neck's modes (its table's, from its first frequency,
            // times the nut's fit, a build's)
            if (fret === 0 && inst.on('nut') && frequency >= inst.value('nutTable')[0][0]) {
                gNeck += (inst.has('nutFit') ? inst.value('nutFit') : 1) * tableAdmittance(inst.value('nutTable'), frequency)[0];
            }
            if (inst.on('support')) {
                [gNeck, bNeck] = tableAdmittance(inst.value('supportAdmittance')[direction], frequency);
                if (supportModes) {
                    const [gModes, bModes] = neckAdmittance(supportModes, direction, vibrating, frequency);
                    gNeck += gModes;
                    bNeck += bModes;
                }
            }
            // A capo (a setup's): a mass clamped on the neck at the joint, in series with its admittance -
            // Y / (1 + i omega m Y)
            if (inst.on('capo')) {
                const wm = 2 * Math.PI * frequency * inst.value('capoMass');
                const dRe = 1 - wm * bNeck, dIm = wm * gNeck, den = dRe * dRe + dIm * dIm;
                [gNeck, bNeck] = [(gNeck * dRe + bNeck * dIm) / den, (bNeck * dRe - gNeck * dIm) / den];
            }
            losses.bridge = str.tension * gBridge / vibrating;
            losses.neck = str.tension * Math.max(gNeck, 0) / vibrating;
            const shift = options.noShift ? 0 : str.Zc * (bBridge + bNeck) / (nn * Math.PI);
            modes.push({'n': nn, direction, 'k': kd, 'omega': wd * (1 + shift), 'frequency': wd / (2 * Math.PI) * (1 + shift), losses});
        }
    }
    for (const mode of modes) {
        if (options.noLoss) {
            for (const name of Object.keys(mode.losses)) {
                mode.losses[name] = 0;
            }
        }
        if (options.lossOnly) {
            for (const name of Object.keys(mode.losses)) {
                if (name !== options.lossOnly) {
                    mode.losses[name] = 0;
                }
            }
        }
        mode.sigma = Object.values(mode.losses).reduce((sum, loss) => sum + loss, 0);
        if (given.has(mode.n)) {
            const [, split, faster, re, im] = given.get(mode.n);
            mode.strength = [1, 0];
            if (mode.direction === 'y') {
                const first = modes[modes.indexOf(mode) - 1];
                Object.assign(mode, {
                    'k': first.k, 'omega': first.omega - 2 * Math.PI * split, 'frequency': first.frequency - split,
                    'sigma': first.sigma + faster, 'strength': [re, im]
                });
            }
        }

        // A control's single decay rate (nepers per second) for every mode
        if (options.uniformLoss !== undefined) {
            mode.sigma = options.uniformLoss;
        }
    }
    return {'s': str, 'L': vibrating, modes};
}


// The pickups' positions for a string (m from the saddle) - the selected pickups' (the model's "pickupSelection" - a
// pickup's name, or two names joined by "+", in parallel; the bridge pickup, if it hasn't one)
const pickupPositionNames = {'bridge': 'pickupPosition', 'middle': 'pickupPositionMiddle', 'neck': 'pickupPositionNeck'};
function pickupPositions(inst, ix) {
    const selection = inst.has('pickupSelection') ? inst.value('pickupSelection') : 'bridge';
    return selection.split('+').map((name) => inst.value(pickupPositionNames[name])[ix]);
}


/**
 * Get the pickup's circuit's analog coefficients:
 * H(s) = Rl (sL + Rq) / [(sL(R+Rq) + R Rq)(1 + s Rl C) + Rl (sL + Rq)].
 * Pickups in parallel (alike) are one source of their mean voltage, of their impedance over their count, and of their
 * capacitance times it.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {?Object} [load] - A load's resistance ("R") and capacitance ("C"), in place of the model's
 * @param {number} [count = 1] - The pickups in parallel
 * @returns {Object} The numerator's coefficients ("b"), the denominator's ("a"), and the resonance (Hz)
 */
export function circuitAnalog(inst, load = null, count = 1) {
    const resistance = inst.value('pickupR') / count, inductance = inst.value('pickupL') / count, eddy = inst.value('pickupRq') / count;
    const rLoad = load ? load.R : 1 / (1 / inst.value('volumePot') + 1 / inst.value('inputR'));
    const capacitance = inst.value('pickupC') * count + (load ? load.C : inst.value('cable') + inst.value('inputC'));
    // numerator b1 s + b0; denominator a2 s^2 + a1 s + a0
    return {
        'b': [rLoad * eddy, rLoad * inductance],
        'a': [
            resistance * eddy + rLoad * eddy,
            inductance * (resistance + eddy) + resistance * eddy * rLoad * capacitance + rLoad * inductance,
            inductance * (resistance + eddy) * rLoad * capacitance
        ],
        'resonance': 1 / (2 * Math.PI * Math.sqrt(inductance * capacitance))
    };
}


/**
 * Get an analog circuit's complex response at a frequency
 *
 * @param {Object} analog - The circuit's analog coefficients (see circuitAnalog)
 * @param {number} frequency - The frequency (Hz)
 * @returns {number[]} The response's real and imaginary parts
 */
export function circuitResponse(analog, frequency) {
    const omega = 2 * Math.PI * frequency;
    const [b0, b1] = analog.b, [a0, a1, a2] = analog.a;
    const nRe = b0, nIm = b1 * omega, dRe = a0 - a2 * omega * omega, dIm = a1 * omega;
    const den = dRe * dRe + dIm * dIm;
    return [(nRe * dRe + nIm * dIm) / den, (nIm * dRe - nRe * dIm) / den];
}


/**
 * Get an analog circuit's digital filter - the bilinear transform, prewarped at the circuit's resonance
 *
 * @param {Object} analog - The circuit's analog coefficients (see circuitAnalog)
 * @param {number} [sampleRate] - The sample rate (Hz)
 * @returns {number[]} The biquad's coefficients, [b0, b1, b2, a1, a2]
 */
export function circuitDigital(analog, sampleRate = modelSampleRate) {
    const w0 = 2 * Math.PI * Math.min(analog.resonance, 0.45 * sampleRate);
    const warp = w0 / Math.tan(w0 / (2 * sampleRate));
    const [b0, b1] = analog.b, [a0, a1, a2] = analog.a;
    const B0 = b0 + b1 * warp, B1 = 2 * b0, B2 = b0 - b1 * warp;
    const A0 = a0 + a1 * warp + a2 * warp * warp, A1 = 2 * a0 - 2 * a2 * warp * warp, A2 = a0 - a1 * warp + a2 * warp * warp;
    return [B0 / A0, B1 / A0, B2 / A0, A1 / A0, A2 / A0];
}


/**
 * Get the frets under a string's vibrating length, as point obstacles - the neck's construction (the frets part): each
 * fret's position (the string's length times 2^(-j/12) from the saddle), and its top's height under the string at
 * rest. The fret tops lie on the neck's relief (a parabola through the first and the last frets' tops, "relief" below
 * their line at "reliefFret"); the open string passes "actionNut" above the first fret's top and "action" above the
 * "actionFret"'s; a fretted string runs from its fret's top to the saddle (where the open string's line meets it).
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @returns {Object[]} The obstacles - each fret's "fret", its position from the saddle ("x", m), and its gap under the
 *     string at rest ("gap", m - in z, toward the body)
 */
export function fretObstacles(inst, ix, fret) {
    const neck = neckGeometry(inst, ix);
    const line = restLine(neck, fret);
    const obstacles = [];
    for (let jx = fret + 1; jx <= neck.count; jx++) {
        obstacles.push({'fret': jx, 'x': neck.position(jx), 'gap': line(neck.position(jx)) - neck.top(jx)});
    }
    return obstacles;
}


// The neck's construction, for a string: its frets' count, each fret's position from the saddle, its top's height,
// and the open string's line at rest (see fretObstacles)
function neckGeometry(inst, ix) {
    const {length} = stringConstants(inst, ix);
    if (inst.has('fretProfile')) {
        // A measured profile: each fret's distance from the nut, and its top's distance under the open string at rest
        const profile = inst.value('fretProfile');
        return {length, 'count': profile.length, 'position': (jx) => length - profile[jx - 1][0],
            'top': (jx) => -profile[jx - 1][1], 'openLine': () => 0};
    }
    const count = inst.value('fretCount');
    const reliefFret = inst.value('reliefFret'), actionFret = inst.value('actionFret');
    const position = (jx) => length * 2 ** (-jx / 12);
    // A fret top's height (up, away from the body, re the line of the first and the last frets' tops)
    const first = position(1), last = position(count);
    const bow = (xx) => (xx - first) * (xx - last);
    const top = (jx) => -inst.value('relief') * bow(position(jx)) / bow(position(reliefFret));
    // The open string's line: actionNut above the first fret's top, action above the actionFret's
    const x1 = position(1), y1 = top(1) + inst.value('actionNut')[ix];
    const x2 = position(actionFret), y2 = top(actionFret) + inst.value('action')[ix];
    return {length, count, position, top, 'openLine': (xx) => y1 + (y2 - y1) * (xx - x1) / (x2 - x1)};
}


// The string's line at rest, stopped at a fret (0, open): the open string's line, or from the fret's top to the saddle
function restLine(neck, fret) {
    const saddle = neck.openLine(0);
    const xStop = fret > 0 ? neck.position(fret) : neck.length, yStop = fret > 0 ? neck.top(fret) : neck.openLine(neck.length);
    return (xx) => saddle + (yStop - saddle) * xx / xStop;
}


/**
 * Get the pickup's sensitivity to a string, and the string's distance from its pole at rest (the pickupSensitivity
 * part - Zollner, "Physics of the Electric Guitar", 3.2 and 5.4.5): its voltage goes as the string's magnetically
 * effective cross-section - a plain string's area, a wound string's core and a part of its winding's
 * ("windingEfficiency" - the winding's layers touch only at their edges) - and as the flux law's 1 / (Delta + d)^2, of
 * the string's distance from the pole, d - a fretted string is nearer it, its line from its fret's top to the saddle.
 * It's relative to the pickup's transfer's reference string and distance. With the part off, the sensitivity is 1 and
 * the distance the pickup's height.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {number} xPickup - The pickup's position from the saddle (m)
 * @param {number} [deflection] - The string's static deflection toward the pole there (m - the magnets' pull's)
 * @returns {Object} The sensitivity ("sensitivity", relative) and the distance ("distance", m)
 */
export function pickupSensitivity(inst, ix, fret, xPickup, deflection = 0) {
    const height = inst.value('pickupHeight')[ix];
    if (!inst.on('pickupSensitivity')) {
        return {'sensitivity': 1, 'distance': height};
    }
    const distance = pickupDistance(inst, ix, fret, xPickup) - deflection;
    const {Delta} = inst.value('pickupFluxLaw');
    return {'sensitivity': magneticArea(inst, ix) * ((Delta + inst.value('pickupReferenceHeight')) / (Delta + distance)) ** 2, distance};
}


// The string's distance from a pickup's pole at rest (m): the pickup's height under the open string - a fretted string
// is nearer it, its line from its fret's top to the saddle
function pickupDistance(inst, ix, fret, xPickup) {
    let distance = inst.value('pickupHeight')[ix];
    if (fret > 0 && (inst.has('fretCount') || inst.has('fretProfile'))) {
        const neck = neckGeometry(inst, ix);
        distance += restLine(neck, fret)(xPickup) - neck.openLine(xPickup);
    }
    return distance;
}


// The string's magnetically effective cross-section, relative to the reference string's: a plain string's area, a
// wound string's core and a part of its winding's ("windingEfficiency")
function magneticArea(inst, ix) {
    const str = stringConstants(inst, ix);
    const winding = str.wound ? inst.value('windingEfficiency') * (str.outer ** 2 - str.core ** 2) : 0;
    return (str.core ** 2 + winding) / inst.value('pickupReferenceGauge') ** 2;
}


// The pickups' positions' constants - each pickup's magnets pull on the string, whichever is selected
const magnetPositionNames = ['pickupPosition', 'pickupPositionMiddle', 'pickupPositionNeck'];


/**
 * Get the pickups' magnets' pull on a string (the magnet part - Zollner, "Physics of the Electric Guitar", 4.11.1): a
 * ferromagnetic string is pulled toward a pole with a force that goes as the square of the field at its surface (its
 * pressure is B^2 / 2 mu0), and the pickup's flux law's field at the string goes as 1 / (Delta + d)^2 - so its pull is
 * F = S a ((Delta + d0) / (Delta + d - z))^4: the magnet's strength S (its pull on the reference string at the
 * reference distance, d0 - "magnetStrength"), times the string's magnetic cross-section a (the pickup's sensitivity's),
 * at the string's distance d from the pole, less its motion toward it, z. Toward the pole only - along the pole's face
 * the distance is practically constant (Zollner), so the two directions split: the motion toward the pole is softened
 * (a negative stiffness, -4 F / (Delta + d)), and the motion along the fretboard isn't.
 *
 * Every pickup's magnets pull, whichever pickup is selected. The pulls' static force deflects the string toward the
 * poles (a string's static shape under point forces - its tension's), and each pull is at the deflected distance.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @returns {Object[]} Each pole's pull: its position ("x", m from the saddle), the string's distance from it at rest
 *     ("distance", m - deflected), its static deflection there ("deflection", m), its force ("force", N), its stiffness
 *     ("stiffness", N/m - negative), and its law's constants ("C" and "G": F(z) = C / (G - z)^4)
 */
export function magnetPulls(inst, ix, fret) {
    const str = stringConstants(inst, ix);
    const vibrating = str.length * 2 ** (-fret / 12);
    const {Delta} = inst.value('pickupFluxLaw');
    const strength = magnetLaw(inst, ix);
    const poles = magnetPositionNames.filter((name) => inst.has(name)).map((name) => inst.value(name)[ix])
        .filter((xx) => xx < vibrating)
        .map((xx) => ({'x': xx, 'gap': Delta + pickupDistance(inst, ix, fret, xx)}));
    // The static deflection: each pole's at the others' forces (the string's static shape under a point force, its
    // Green's function x (L - x') / (T L)), solved by iteration - it converges: the deflection is far under the gap
    const green = (aa, bb) => Math.min(aa, bb) * (vibrating - Math.max(aa, bb)) / (str.tension * vibrating);
    const deflection = poles.map(() => 0);
    for (let iteration = 0; iteration < 100; iteration++) {
        const forces = poles.map((pole, px) => strength / (pole.gap - deflection[px]) ** 4);
        let change = 0;
        for (const [px, pole] of poles.entries()) {
            const next = poles.reduce((sum, other, ox) => sum + forces[ox] * green(pole.x, other.x), 0);
            change = Math.max(change, Math.abs(next - deflection[px]));
            deflection[px] = next;
        }
        if (change < 1e-12) {
            break;
        }
    }
    return poles.map((pole, px) => {
        const gap = pole.gap - deflection[px], force = strength / gap ** 4;
        return {
            'x': pole.x, 'distance': gap - Delta, 'deflection': deflection[px], force, 'stiffness': -4 * force / gap,
            'C': strength, 'G': gap
        };
    });
}


// The magnets' pull's law's constant, C (N m^4), for a string: F = C / (Delta + d)^4
function magnetLaw(inst, ix) {
    const reference = inst.value('pickupFluxLaw').Delta + inst.value('pickupReferenceHeight');
    return inst.value('magnetStrength') * magneticArea(inst, ix) * reference ** 4;
}


/**
 * Get a pole's pull on a string at a distance from it (its law - see magnetPulls), undeflected
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} distance - The string's distance from the pole (m)
 * @returns {Object} The force ("force", N) and the stiffness ("stiffness", N/m - negative)
 */
export function magnetForce(inst, ix, distance) {
    const gap = inst.value('pickupFluxLaw').Delta + distance, force = magnetLaw(inst, ix) / gap ** 4;
    return {force, 'stiffness': -4 * force / gap};
}


/**
 * Get the string's static deflection toward the poles at a point - its shape under the magnets' pulls' static forces
 * (each a point force: its Green's function, x (L - x') / (T L))
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {Object[]} pulls - The magnets' pulls (magnetPulls)
 * @param {number} position - The point (m from the saddle)
 * @returns {number} The deflection (m, toward the poles - toward the body)
 */
export function magnetDeflection(inst, ix, fret, pulls, position) {
    const str = stringConstants(inst, ix);
    const vibrating = str.length * 2 ** (-fret / 12);
    if (position <= 0 || position >= vibrating) {
        return 0;
    }
    return pulls.reduce((sum, pull) => sum + pull.force * Math.min(position, pull.x) * (vibrating - Math.max(position, pull.x)) /
        (str.tension * vibrating), 0);
}


/**
 * Get a string's contact law with the frets - Hertz's, for two crossed cylinders (the string and the fret's crown): a
 * force K eta^1.5, K = 4/3 E* sqrt(R), R = sqrt(r_string r_crown), 1 / E* = (1 - nu_s^2) / E_s + (1 - nu_f^2) / E_f
 * (Johnson, Contact Mechanics, 1985, ch. 4) - times the model's factor (a wound string's surface isn't a cylinder's)
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @returns {Object} The law's stiffness ("stiffness", K - N/m^alpha) and exponent ("alpha")
 */
export function contactLaw(inst, ix) {
    const str = stringConstants(inst, ix);
    const compliance = (1 - inst.value('stringPoisson') ** 2) / str.E +
        (1 - inst.value('fretPoisson') ** 2) / inst.value('fretModulus');
    const effective = 1 / compliance;
    const radius = Math.sqrt(str.outer / 2 * inst.value('fretCrownRadius'));
    return {'stiffness': 4 / 3 * effective * Math.sqrt(radius) * inst.value('contactStiffnessFactor'), 'alpha': 1.5};
}


// The contact's potential at a penetration, and its first two derivatives (the second, only in contact)
const contactPsi = (stiffness, alpha, eta) => (eta > 0 ? stiffness / (alpha + 1) * eta ** (alpha + 1) : 0);
const contactDpsi = (stiffness, alpha, eta) => (eta > 0 ? stiffness * eta ** alpha : 0);
const contactDdpsi = (stiffness, alpha, eta) => stiffness * alpha * eta ** (alpha - 1);

// The contact's potential between the last two samples (the scheme's energy)
function contactPotential(contact) {
    const {stiffness, alpha, eta0, eta1} = contact;
    let total = 0;
    for (const jx of contact.reach) {
        total += (contactPsi(stiffness, alpha, eta0[jx]) + contactPsi(stiffness, alpha, eta1[jx])) / 2;
    }
    return total;
}

// The discrete gradient's force quotient, (psi(a + r) - psi(a)) / r, and its derivative in r
function contactQuotient(stiffness, alpha, aa, rr) {
    if (aa <= 0 && aa + rr <= 0) {
        return [0, 0];
    }
    if (Math.abs(rr) <= 1e-7 * Math.abs(aa)) {
        return [contactDpsi(stiffness, alpha, aa) + contactDdpsi(stiffness, alpha, aa) * rr / 2, contactDdpsi(stiffness, alpha, aa) / 2];
    }
    const psiA = contactPsi(stiffness, alpha, aa), psiB = contactPsi(stiffness, alpha, aa + rr);
    return [(psiB - psiA) / rr, (contactDpsi(stiffness, alpha, aa + rr) * rr - (psiB - psiA)) / (rr * rr)];
}

// Solve a small linear system (Gaussian elimination, partial pivoting) - the matrix is changed
function solveLinear(matrix, rhs) {
    const size = rhs.length, solution = Float64Array.from(rhs);
    for (let cx = 0; cx < size; cx++) {
        let pivot = cx;
        for (let rx = cx + 1; rx < size; rx++) {
            if (Math.abs(matrix[rx][cx]) > Math.abs(matrix[pivot][cx])) {
                pivot = rx;
            }
        }
        [matrix[cx], matrix[pivot]] = [matrix[pivot], matrix[cx]];
        [solution[cx], solution[pivot]] = [solution[pivot], solution[cx]];
        for (let rx = cx + 1; rx < size; rx++) {
            const factor = matrix[rx][cx] / matrix[cx][cx];
            for (let kx = cx; kx < size; kx++) {
                matrix[rx][kx] -= factor * matrix[cx][kx];
            }
            solution[rx] -= factor * solution[cx];
        }
    }
    for (let rx = size - 1; rx >= 0; rx--) {
        let sum = solution[rx];
        for (let kx = rx + 1; kx < size; kx++) {
            sum -= matrix[rx][kx] * solution[kx];
        }
        solution[rx] = sum / matrix[rx][rx];
    }
    return solution;
}

// The obstacles' static reactions (R <= 0, N): each obstacle's penetration d + C R (d: its free penetration, C: the
// compliance) is its reaction's, (-R / K)^(1/alpha), or it's clear of it (R = 0) - Newton's method in the penetrations
// of the obstacles that the free string penetrates. A held string's compliance is positive everywhere (a reaction lifts
// the whole string), so an obstacle that's clear of the free string is clear of the held one; one that a neighbor's
// reaction lifts clear has a vanishing penetration (Newton's steps are kept positive).
function contactStatics(mutual, free, stiffness, alpha) {
    const reactions = new Float64Array(free.length);
    const active = free.map((dd, jx) => jx).filter((jx) => free[jx] > 0);
    if (active.length) {
        // Newton's method in the active obstacles' penetrations: d + C (-K eta^alpha) - eta = 0
        const eta = active.map((jx) => Math.max(free[jx], 0) * 1e-3);
        for (let iteration = 0; iteration < contactIterations; iteration++) {
            const residual = active.map((jx, ax) =>
                free[jx] - active.reduce((sum, lx, bx) => sum + mutual[jx][lx] * stiffness * eta[bx] ** alpha, 0) - eta[ax]);
            const jacobian = active.map((jx) =>
                active.map((lx, bx) => -mutual[jx][lx] * stiffness * alpha * eta[bx] ** (alpha - 1) - (jx === lx ? 1 : 0)));
            const step = solveLinear(jacobian, residual.map((value) => -value));
            let largest = 0;
            for (let ax = 0; ax < active.length; ax++) {
                const next = Math.max(eta[ax] + step[ax], eta[ax] / 10);
                largest = Math.max(largest, Math.abs(next - eta[ax]));
                eta[ax] = next;
            }
            if (largest <= contactTolerance) {
                break;
            }
        }
        active.forEach((jx, ax) => {
            reactions[jx] = -stiffness * eta[ax] ** alpha;
        });
    }
    return reactions;
}

// A sample's friction (the fretFriction part): the frets' forces on the string's in-plane motion, added to each y
// mode's next value. Coulomb's law, on each pushing obstacle's own normal force: the force opposes the string's
// in-plane velocity there (the centered difference, as the scheme's energy has it), mu times the normal force - or, if
// less would stop the string there, the force that stops it (it sticks). The obstacles' forces move each other's
// points, so they're solved together (Gauss - Seidel sweeps of a bounded least-squares problem, which converge): at
// its solution no force does work on the string, so the friction only removes energy - what it has removed, J, is
// its "work" (half each force times its point's slip, as the scheme's energy changes).
function frictionStep(friction, forces, nextQ, q0) {
    const {mu, yModes, phi, gain, applied} = friction, ny = yModes.length;
    const slipAt = (pj) => {
        let slip = 0;
        for (let yx = 0; yx < ny; yx++) {
            slip += pj[yx] * (nextQ[yModes[yx]] - q0[yModes[yx]]);
        }
        return slip;
    };
    for (const [jx] of forces) {
        applied[jx] = 0;
    }
    for (let sweep = 0; sweep < frictionSweeps; sweep++) {
        let largest = 0;
        for (const [jx, normal] of forces) {
            const pj = phi[jx], limit = mu * Math.abs(normal);
            let compliance = 0;
            for (let yx = 0; yx < ny; yx++) {
                compliance += pj[yx] * pj[yx] * gain[yx];
            }
            const force = Math.max(-limit, Math.min(limit, applied[jx] - slipAt(pj) / compliance));
            const change = force - applied[jx];
            applied[jx] = force;
            for (let yx = 0; yx < ny; yx++) {
                nextQ[yModes[yx]] += gain[yx] * change * pj[yx];
            }
            largest = Math.max(largest, Math.abs(change) / limit);
        }
        if (forces.length === 1 || largest <= frictionTolerance) {
            break;
        }
    }
    for (const [jx] of forces) {
        friction.work += 0.5 * applied[jx] * slipAt(phi[jx]);
    }
}


// A sample's contact: the obstacles' forces (N - [obstacle, force] for those that push), given each z mode's next
// value without them (changed by nothing). Each reachable obstacle's penetration at the next sample is its free one plus
// the forces' (M F); the forces are the discrete gradient's, -(psi(eta[n+1]) - psi(eta[n-1])) / (eta[n+1] -
// eta[n-1]), solved by Newton's method in r = eta[n+1] - eta[n-1] for the obstacles that could touch (more join if the
// forces push them into contact).
function contactStep(contact, nextQ, scaled) {
    const {stiffness, alpha, phi, zModes, gap, reach, eta0, eta1} = contact;
    // The obstacles' coupling - each force's part of each penetration: the fixed one, or (with the tension's
    // modulation, whose gains change at each sample) computed as it's needed
    const columns = new Map();
    const coupling = (jx, lx) => {
        if (!scaled) {
            return contact.coupling[jx][lx];
        }
        if (!columns.has(lx)) {
            const column = new Float64Array(phi.length), pl = phi[lx];
            for (const kx of reach) {
                const pk = phi[kx];
                let sum = 0;
                for (let zx = 0; zx < zModes.length; zx++) {
                    sum += pk[zx] * pl[zx] * contact.gain[zx];
                }
                column[kx] = sum;
            }
            columns.set(lx, column);
        }
        return columns.get(lx)[jx];
    };
    const before = {};
    const free = {};
    for (const jx of reach) {
        let uu = 0;
        const pj = phi[jx];
        for (let zx = 0; zx < zModes.length; zx++) {
            uu += pj[zx] * nextQ[zModes[zx]];
        }
        free[jx] = uu - gap[jx] - eta0[jx];
        before[jx] = eta0[jx];
    }
    const active = reach.filter((jx) => eta0[jx] > 0 || eta1[jx] > 0 || free[jx] + eta0[jx] > 0);
    let forces = null;
    if (active.length) {
        for (let pass = 0; pass <= reach.length; pass++) {
            const rr = active.map((jx) => free[jx]);
            for (let iteration = 0; iteration < contactIterations; iteration++) {
                const quotients = active.map((jx, ax) => contactQuotient(stiffness, alpha, before[jx], rr[ax]));
                const residual = active.map((jx, ax) =>
                    rr[ax] - free[jx] + active.reduce((sum, lx, bx) => sum + coupling(jx, lx) * quotients[bx][0], 0));
                const jacobian = active.map((jx, ax) =>
                    active.map((lx, bx) => (ax === bx ? 1 : 0) + coupling(jx, lx) * quotients[bx][1]));
                const step = solveLinear(jacobian, residual.map((value) => -value));
                let largest = 0;
                for (let ax = 0; ax < active.length; ax++) {
                    rr[ax] += step[ax];
                    largest = Math.max(largest, Math.abs(step[ax]));
                }
                if (largest <= contactTolerance + 1e-12 * Math.max(...rr.map(Math.abs))) {
                    break;
                }
            }
            const solved = active.map((jx, ax) => [jx, -contactQuotient(stiffness, alpha, before[jx], rr[ax])[0]]);
            forces = solved.filter(([, force]) => force !== 0);
            const pushed = reach.filter((jx) => !active.includes(jx) &&
                free[jx] + eta0[jx] + solved.reduce((sum, [lx, force]) => sum + coupling(jx, lx) * force, 0) > 0);
            if (!pushed.length) {
                break;
            }
            active.push(...pushed);
        }
    }
    // The penetrations: the last two samples'
    for (const jx of reach) {
        let eta = free[jx] + eta0[jx];
        if (forces) {
            for (const [lx, force] of forces) {
                eta += coupling(jx, lx) * force;
            }
        }
        eta0[jx] = eta1[jx];
        eta1[jx] = eta;
    }
    if (forces) {
        for (const [jx] of forces) {
            contact.counts[jx] += 1;
        }
    }
    // The strikes: each fret's contact beginning, and the frets' impulse (in windows of time)
    if (contact.timeline) {
        if (forces) {
            for (const [, force] of forces) {
                contact.impulse[Math.floor(contact.tx / contact.every)] += Math.abs(force) * contact.dt;
            }
        }
        for (const jx of reach) {
            const touching = forces !== null && forces.some(([lx]) => lx === jx) ? 1 : 0;
            if (touching && !contact.touching[jx]) {
                contact.timeline[Math.floor(contact.tx / contact.every)] += 1;
            }
            contact.touching[jx] = touching;
        }
    }
    return forces && forces.length ? forces : null;
}


// The plectrum's contact: its rate (Hz - the model's sample rate times this), its pick's Ritz terms and its highest
// mode (Hz), the points of its midline, the stick's tangential stiffness (N/m - the friction's elastic slip), its
// starting gap (m), and its longest pluck (s)
const plectrumOversample = 32;
const pickTerms = 6;
const pickModeFrequencyMax = 60000;
const pickPoints = 80;
const pickStickStiffness = 1e6;
const pickGap = 2e-4;
const pluckSecondsMax = 0.2;


/**
 * Get a pick's bending modes - a cantilever tapered as its outline (a standard 351 shape: its tip's outline radius,
 * and its sides' half-angle), held by the player's grip (a rotational spring at its root), by Rayleigh-Ritz (powers of
 * the distance from the root, 1 to pickTerms), mass-normalized. Its width at a distance from its root is its outline's
 * at that distance from its tip.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {Object} [options] - The options: "pickTerms" (the Ritz terms), "pickModeFrequencyMax" (Hz)
 * @returns {Object} The pick's free length ("length"), its width at a distance from its root ("width"), and its modes
 *     ("modes" - each its "omega", and its shape's coefficients, "coef", of (s / length)^1 ...)
 */
export function pickModes(inst, options = {}) {
    const length = inst.value('pickFreeLength'), thickness = inst.value('pickThickness');
    const radius = inst.value('pickOutlineRadius'), half = inst.value('pickOutlineAngle') * Math.PI / 180;
    const round = radius * (1 - Math.sin(half));
    const width = (ss) => {
        const aa = length - ss;
        if (aa < round) {
            return 2 * Math.sqrt(Math.max(2 * radius * aa - aa * aa, 0));
        }
        return 2 * (radius * Math.cos(half) + (aa - round) * Math.tan(half));
    };
    const terms = options.pickTerms ?? pickTerms, steps = 400;
    const modulus = inst.value('pickModulus'), density = inst.value('pickDensity');
    const square = () => Array.from({'length': terms}, () => new Float64Array(terms));
    const mm = square(), kk = square();
    for (let px = 0; px < steps; px++) {
        const ss = (px + 0.5) * length / steps, xx = ss / length, bb = width(ss);
        const mass = density * bb * thickness * length / steps, bend = modulus * bb * thickness ** 3 / 12 * length / steps;
        for (let ix = 0; ix < terms; ix++) {
            for (let jx = 0; jx < terms; jx++) {
                mm[ix][jx] += mass * xx ** (ix + 1) * xx ** (jx + 1);
                kk[ix][jx] += bend * (ix * (ix + 1) * xx ** (ix - 1)) * (jx * (jx + 1) * xx ** (jx - 1)) / length ** 4;
            }
        }
    }
    kk[0][0] += inst.value('pickGrip') / length ** 2;
    // M = L L^T, A = L^-1 K L^-T, and A's eigenvectors by Jacobi's rotations
    const ll = Array.from({'length': terms}, () => new Float64Array(terms));
    for (let ix = 0; ix < terms; ix++) {
        for (let jx = 0; jx <= ix; jx++) {
            let sum = mm[ix][jx];
            for (let kx = 0; kx < jx; kx++) {
                sum -= ll[ix][kx] * ll[jx][kx];
            }
            ll[ix][jx] = ix === jx ? Math.sqrt(sum) : sum / ll[jx][jx];
        }
    }
    const inverse = Array.from({'length': terms}, () => new Float64Array(terms));
    for (let cx = 0; cx < terms; cx++) {
        for (let ix = 0; ix < terms; ix++) {
            let sum = ix === cx ? 1 : 0;
            for (let kx = 0; kx < ix; kx++) {
                sum -= ll[ix][kx] * inverse[kx][cx];
            }
            inverse[ix][cx] = sum / ll[ix][ix];
        }
    }
    const aa = Array.from({'length': terms}, (unused, ix) => Float64Array.from({'length': terms}, (unused2, jx) => {
        let sum = 0;
        for (let px = 0; px < terms; px++) {
            for (let qx = 0; qx < terms; qx++) {
                sum += inverse[ix][px] * kk[px][qx] * inverse[jx][qx];
            }
        }
        return sum;
    }));
    const vv = Array.from({'length': terms}, (unused, ix) => Float64Array.from({'length': terms}, (unused2, jx) => (ix === jx ? 1 : 0)));
    for (let sweep = 0; sweep < 50; sweep++) {
        for (let px = 0; px < terms; px++) {
            for (let qx = px + 1; qx < terms; qx++) {
                if (Math.abs(aa[px][qx]) <= 1e-12 * Math.sqrt(Math.abs(aa[px][px] * aa[qx][qx]))) {
                    continue;
                }
                const theta = (aa[qx][qx] - aa[px][px]) / (2 * aa[px][qx]);
                const tt = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
                const cc = 1 / Math.sqrt(tt * tt + 1), sn = tt * cc;
                for (const row of aa) {
                    [row[px], row[qx]] = [cc * row[px] - sn * row[qx], sn * row[px] + cc * row[qx]];
                }
                [aa[px], aa[qx]] = [
                    aa[px].map((value, kx) => cc * value - sn * aa[qx][kx]), aa[px].map((value, kx) => sn * value + cc * aa[qx][kx])
                ];
                for (const row of vv) {
                    [row[px], row[qx]] = [cc * row[px] - sn * row[qx], sn * row[px] + cc * row[qx]];
                }
            }
        }
    }
    const modes = [];
    for (let mx = 0; mx < terms; mx++) {
        const omega = Math.sqrt(Math.max(aa[mx][mx], 0));
        if (omega / (2 * Math.PI) <= (options.pickModeFrequencyMax ?? pickModeFrequencyMax)) {
            const coef = Float64Array.from({'length': terms}, (unused, ix) => inverse.reduce(
                (sum, row, kx) => sum + row[ix] * vv[kx][mx], 0
            ));
            modes.push({omega, coef});
        }
    }
    modes.sort((ma, mb) => ma.omega - mb.omega);
    return {length, width, modes};
}


/**
 * Pluck a string with a plectrum (the plectrum part): the pick - a tapered cantilever of its material, held by the
 * player's grip (pickModes), its edge's corners rounded - is moved by the player's hand across the string at a speed, at
 * an angle (its tip trailing, for a negative one), its tip a depth below the string's centre; the string, its modes in
 * both directions (and its tension modulated), slides along the pick's face and slips off its edge. Their contact: Hertz's
 * - a line contact on the face, along the pick's width; an ellipse at the edge (the string's and the edge's radii across,
 * the outline's along) - and Coulomb's friction (its static and kinetic coefficients, an elastic slip). It's computed at
 * plectrumOversample times the model's rate, in the string's cross-section at the pluck point (y across the strings, z
 * toward the body), until the string has slipped off the pick's tip: its modes' state then is the note's start. A pick
 * that pushes the string toward the body pushes it onto the frets - their contacts (Hertz's, as the note's) are in the
 * pluck, too.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {Object} str - The string's constants (stringConstants)
 * @param {Object[]} modes - The note's modes
 * @param {number} vibrating - The vibrating length (m)
 * @param {number} xPluck - The pluck point (m from the saddle)
 * @param {number} depth - The pick's depth (m - its tip's below the string's centre)
 * @param {Object} [options] - The resolution's options: "plectrumOversample", "pickTerms", "pickModeFrequencyMax",
 *     "pickPoints", "pickStickStiffness"; "pickFrets" (the frets the string strikes as the pick pushes it -
 *     plectrumFrets); and "pickProbe" (a point, m from the saddle, whose velocity is recorded at each step - "probe")
 * @returns {Object} The modes' displacements ("q") and velocities ("v") as the string leaves the pick, the pluck's force
 *     ("force", N - the static force that holds the string at its displacement then), its direction ("direction",
 *     degrees from the fretboard plane, toward the body), the contact's force at its last peak ("contactForce", N), its
 *     fall from 90% to 10% ("fall", s), the contact's duration ("seconds"), the step ("dt", s), and the force's peak (its step, "peak") -
 *     or null, if the string doesn't slip off the pick's tip
 */
export function plectrumPluck(inst, str, modes, vibrating, xPluck, depth, options = {}) {
    const dt = 1 / (modelSampleRate * (options.plectrumOversample ?? plectrumOversample));
    const pick = pickModes(inst, options);
    const pm = pick.modes, np = pm.length, count = modes.length;
    const mass = str.mu * vibrating / 2, rs = str.outer / 2;
    const thickness = inst.value('pickThickness'), rc = inst.value('pickEdgeRadius'), half = thickness / 2 - rc;
    const modulus = 1 / ((1 - inst.value('pickPoisson') ** 2) / inst.value('pickModulus') + (1 - inst.value('stringPoisson') ** 2) / str.E);
    // The edge's contact - an ellipse: across, the string's radius and the corner's (or the string's alone, on the edge's
    // flat between its corners); along, the outline's radius
    const outlineRadius = inst.value('pickOutlineRadius');
    const cornerRadius = Math.sqrt(rs * rc / (rs + rc) * outlineRadius), flatRadius = Math.sqrt(rs * outlineRadius);
    const kinetic = inst.value('pickFriction'), staticFriction = inst.value('pickStaticFriction');
    const stick = options.pickStickStiffness ?? pickStickStiffness;
    const loss = inst.value('pickLoss');
    // Each mode's exact step: [q, v] <- [[a, b], [c, d]] [q, v] (a damped oscillator at its frequency)
    const step = (omega, sigma) => {
        const decay = Math.exp(-sigma * dt), co = Math.cos(omega * dt), si = Math.sin(omega * dt);
        return [
            decay * (co + sigma / omega * si), decay * si / omega,
            -decay * (omega * omega + sigma * sigma) / omega * si, decay * (co - sigma / omega * si)
        ];
    };
    const sSteps = modes.map((mode) => step(mode.omega, mode.sigma));
    const pSteps = pm.map((mode) => step(mode.omega, loss * mode.omega / 2));
    const phi = Float64Array.from(modes, (mode) => Math.sin(mode.k * xPluck));
    const isZ = Uint8Array.from(modes, (mode) => (mode.direction === 'z' ? 1 : 0));
    const sq = new Float64Array(count), sv = new Float64Array(count), pq = new Float64Array(np), pv = new Float64Array(np);
    // The midline's points (from the root to the edge's centre, rc short of the tip), and the modes' shapes there
    const points = options.pickPoints ?? pickPoints, sEnd = pick.length - rc;
    const sPts = Float64Array.from({'length': points + 1}, (unused, px) => sEnd * (1 - (1 - px / points) ** 1.5));
    const shapeAt = (mode, ss) => mode.coef.reduce((sum, cc, kx) => sum + cc * (ss / pick.length) ** (kx + 1), 0);
    const slopeAt = (mode, ss) => mode.coef.reduce((sum, cc, kx) => sum + cc * (kx + 1) * (ss / pick.length) ** kx / pick.length, 0);
    const shapes = Array.from(sPts, (ss) => Float64Array.from(pm, (mode) => shapeAt(mode, ss)));
    const slopes = Array.from(sPts, (ss) => Float64Array.from(pm, (mode) => slopeAt(mode, ss)));
    // The pick's axis (root to tip) and its deflection's direction, and its start: its surface at the string's height a
    // gap behind the string
    const angle = inst.value('pickAngle') * Math.PI / 180;
    const ax = [Math.sin(angle), -Math.cos(angle)], nx = [Math.cos(angle), Math.sin(angle)];
    const speed = inst.value('pickSpeed');
    const root = [-pick.length * ax[0], -depth - pick.length * ax[1]];
    let behind = -Infinity;
    for (const ss of sPts) {
        const yy = root[0] + ss * ax[0], zz = root[1] + ss * ax[1], reach = thickness / 2 + rs + pickGap;
        if (Math.abs(zz) < reach) {
            behind = Math.max(behind, yy + Math.sqrt(reach * reach - zz * zz));
        }
    }
    if (behind === -Infinity) {
        return null;
    }
    root[0] -= behind;
    const pts = Array.from({'length': points + 1}, () => [0, 0]);
    const forces = [];
    // The frets: each one's shape for the z modes (the pick's z is away from the body - a fret is below the string)
    const frets = options.pickFrets ?? null;
    const zIndex = modes.map((mode, mx) => mx).filter((mx) => isZ[mx]);
    const fretPhi = frets === null ? [] : frets.x.map((xx) => Float64Array.from(zIndex, (mx) => Math.sin(modes[mx].k * xx)));
    const fretForce = new Float64Array(fretPhi.length);
    const probePhi = options.pickProbe === undefined ? null : Float64Array.from(modes, (mode) => Math.sin(mode.k * options.pickProbe));
    const probe = probePhi ? {'vy': [], 'vz': []} : null;
    let slip = 0, inContact = false, sliding = false, released = false;
    const stepsMax = Math.round(pluckSecondsMax / dt);
    for (let tx = 0; tx < stepsMax; tx++) {
        const hand = root[0] + speed * tx * dt;
        let yy = 0, zz = 0, vy = 0, vz = 0;
        for (let mx = 0; mx < count; mx++) {
            if (isZ[mx]) {
                zz += phi[mx] * sq[mx];
                vz += phi[mx] * sv[mx];
            } else {
                yy += phi[mx] * sq[mx];
                vy += phi[mx] * sv[mx];
            }
        }
        // The deformed midline (foreshortened as it bends), and its closest point to the string's centre
        let shortening = 0, slopePrev = 0;
        for (let px = 0; px <= points; px++) {
            let ww = 0, slope = 0;
            for (let mx = 0; mx < np; mx++) {
                ww += shapes[px][mx] * pq[mx];
                slope += slopes[px][mx] * pq[mx];
            }
            if (px > 0) {
                shortening += (slope * slope + slopePrev * slopePrev) / 4 * (sPts[px] - sPts[px - 1]);
            }
            slopePrev = slope;
            const along = sPts[px] - shortening;
            pts[px][0] = hand + along * ax[0] + ww * nx[0];
            pts[px][1] = root[1] + along * ax[1] + ww * nx[1];
        }
        // (the string is at the pick's edge where it's beyond the tip - at a corner, or on the flat between them; elsewhere
        // it's on a face)
        let distance = Infinity, best = 0, part = 0, cy = 0, cz = 0, edge = false, corner = false;
        for (let px = 0; px < points; px++) {
            const ey = pts[px + 1][0] - pts[px][0], ez = pts[px + 1][1] - pts[px][1], el = Math.hypot(ey, ez);
            const raw = ((yy - pts[px][0]) * ey + (zz - pts[px][1]) * ez) / (el * el), uu = Math.max(0, Math.min(1, raw));
            const qy = pts[px][0] + uu * ey, qz = pts[px][1] + uu * ez;
            const across = ((yy - qy) * -ez + (zz - qz) * ey) / el, clamped = Math.max(-half, Math.min(half, across));
            const py = qy - clamped * ez / el, pz = qz + clamped * ey / el;
            const dd = Math.hypot(yy - py, zz - pz) - rc;
            if (dd < distance) {
                [distance, best, part, cy, cz] = [dd, px, uu, py, pz];
                edge = px === points - 1 && raw > 1;
                corner = Math.abs(across) >= half;
            }
        }
        const penetration = rs - distance;
        let fy = 0, fz = 0;
        if (penetration > 0) {
            const ss = sPts[best] + (sPts[best + 1] - sPts[best]) * part;
            const normal = edge ? 4 / 3 * modulus * Math.sqrt(corner ? cornerRadius : flatRadius) * penetration ** 1.5 :
                Math.PI / 4 * modulus * pick.width(ss) * penetration;
            const gap = Math.hypot(yy - cy, zz - cz), ny = (yy - cy) / gap, nz = (zz - cz) / gap;
            let wdot = 0;
            for (let mx = 0; mx < np; mx++) {
                wdot += (shapes[best][mx] * (1 - part) + shapes[best + 1][mx] * part) * pv[mx];
            }
            const tangential = (vy - speed - wdot * nx[0]) * -nz + (vz - wdot * nx[1]) * ny;
            if (!inContact) {
                slip = 0;
                sliding = false;
            }
            slip += tangential * dt;
            let friction = -stick * slip;
            if (sliding && Math.abs(friction) <= kinetic * normal) {
                sliding = false;
            }
            if (!sliding && Math.abs(friction) > staticFriction * normal) {
                sliding = true;
            }
            if (sliding) {
                friction = Math.sign(friction) * kinetic * normal;
                slip = -friction / stick;
            }
            fy = normal * ny - friction * nz;
            fz = normal * nz + friction * ny;
            inContact = true;
            // The pick: the force's part across its axis, at the contact
            const across = -(fy * nx[0] + fz * nx[1]);
            for (let mx = 0; mx < np; mx++) {
                pv[mx] += dt * across * (shapes[best][mx] * (1 - part) + shapes[best + 1][mx] * part);
            }
        } else if (inContact) {
            inContact = false;
            // Released, if the string is past the edge
            if (best === points - 1 && part === 1) {
                released = true;
                break;
            }
        }
        forces.push([fy, fz]);
        if (probe) {
            let py = 0, pz = 0;
            for (let mx = 0; mx < count; mx++) {
                if (isZ[mx]) {
                    pz -= probePhi[mx] * sv[mx];
                } else {
                    py += probePhi[mx] * sv[mx];
                }
            }
            probe.vy.push(py);
            probe.vz.push(pz);
        }
        for (let mx = 0; mx < np; mx++) {
            const [ca, cb, cc, cd] = pSteps[mx], qq = pq[mx], vv = pv[mx];
            pq[mx] = ca * qq + cb * vv;
            pv[mx] = cc * qq + cd * vv;
        }
        for (let jx = 0; jx < fretPhi.length; jx++) {
            let below = 0;
            for (let zx = 0; zx < zIndex.length; zx++) {
                below -= fretPhi[jx][zx] * sq[zIndex[zx]];
            }
            const eta = below - frets.gap[jx];
            fretForce[jx] = eta > 0 ? frets.stiffness * eta ** frets.alpha : 0;
        }
        for (let jx = 0; jx < fretPhi.length; jx++) {
            if (fretForce[jx] > 0) {
                for (let zx = 0; zx < zIndex.length; zx++) {
                    sv[zIndex[zx]] += fretForce[jx] * fretPhi[jx][zx] / mass * dt;
                }
            }
        }
        let stretch = 0;
        for (let mx = 0; mx < count; mx++) {
            stretch += modes[mx].k * modes[mx].k * sq[mx] * sq[mx];
        }
        const tension = str.EA / 4 * stretch;
        for (let mx = 0; mx < count; mx++) {
            const kick = ((isZ[mx] ? fz : fy) * phi[mx] / mass - tension * modes[mx].k * modes[mx].k * sq[mx] / str.mu) * dt;
            const [ca, cb, cc, cd] = sSteps[mx], qq = sq[mx], vv = sv[mx] + kick;
            sq[mx] = ca * qq + cb * vv;
            sv[mx] = cc * qq + cd * vv;
        }
    }
    if (!released) {
        return null;
    }
    // The force as the string leaves: its largest in the last millisecond, and its fall
    // (the last step is the contact's - the string slips off as the step after it starts)
    const magnitudes = forces.map(([fy, fz]) => Math.hypot(fy, fz));
    const last = magnitudes.length - 1;
    let peak = last;
    for (let tx = Math.max(0, last - Math.round(0.001 / dt)); tx <= last; tx++) {
        if (magnitudes[tx] > magnitudes[peak]) {
            peak = tx;
        }
    }
    let upper = peak, lower;
    while (magnitudes[upper] > 0.9 * magnitudes[peak]) {
        upper += 1;
    }
    for (lower = upper; magnitudes[lower] > 0.1 * magnitudes[peak]; lower += 1) {
        // (to 10%)
    }
    // The pluck's force: the static force that holds the string where it leaves the pick - its displacement there over
    // its compliance there, in each direction (the string's, not the contact's: a pick that grazes the string pushes it
    // hard for a moment, and barely moves it)
    let dy = 0, dz = 0, cy = 0, cz = 0;
    for (let mx = 0; mx < count; mx++) {
        const compliance = phi[mx] * phi[mx] / (mass * modes[mx].omega * modes[mx].omega);
        if (isZ[mx]) {
            dz += phi[mx] * sq[mx];
            cz += compliance;
        } else {
            dy += phi[mx] * sq[mx];
            cy += compliance;
        }
    }
    const fy = dy / cy, fz = dz / cz;
    // The string's z is toward the body - the pick's cross-section's, away from it
    return {
        'q': sq.map((value, mx) => (isZ[mx] ? -value : value)), 'v': sv.map((value, mx) => (isZ[mx] ? -value : value)),
        'force': Math.hypot(fy, fz), 'direction': Math.atan2(-fz, fy) * 180 / Math.PI, 'contactForce': magnitudes[peak],
        'fall': (lower - upper) * dt, 'seconds': magnitudes.filter((value) => value > 0).length * dt, dt, peak, probe
    };
}


/**
 * Decimate samples by a whole factor, with no delay: a linear-phase low-pass (a Kaiser-windowed sinc, 90 dB down) -
 * flat to 0.41 of the new sample rate (18 kHz at 44.1 kHz - the highest mode's frequency), and stopped from 0.59 of it
 * (what would alias below that)
 *
 * @param {Float32Array|Float64Array} samples - The samples
 * @param {number} factor - The factor
 * @param {number} [length] - The decimated samples' count (the samples beyond the end are 0)
 * @returns {Float32Array}
 */
export function decimate(samples, factor, length = Math.floor(samples.length / factor)) {
    // The window's Bessel function (I0), by its series
    const bessel = (xx) => {
        let sum = 1, term = 1;
        for (let kx = 1; term > 1e-12 * sum; kx++) {
            term *= (xx / (2 * kx)) ** 2;
            sum += term;
        }
        return sum;
    };
    const half = 16 * factor, beta = 8.96;
    const taps = new Float64Array(2 * half + 1);
    let total = 0;
    for (let kx = -half; kx <= half; kx++) {
        const sinc = kx === 0 ? 1 : Math.sin(Math.PI * kx / factor) / (Math.PI * kx / factor);
        taps[kx + half] = sinc * bessel(beta * Math.sqrt(1 - (kx / half) ** 2)) / bessel(beta);
        total += taps[kx + half];
    }
    const out = new Float32Array(length);
    for (let nx = 0; nx < length; nx++) {
        const centre = nx * factor;
        let sum = 0;
        for (let kx = Math.max(-half, -centre); kx <= half && centre + kx < samples.length; kx++) {
            sum += taps[kx + half] * samples[centre + kx];
        }
        out[nx] = sum / total;
    }
    return out;
}


/**
 * Get the frets a plucked string strikes (as plectrumPluck's "pickFrets" option): their places, their gaps, and their
 * contact's law - the note's (fretObstacles, contactLaw) - or null, if the frets are off
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {Object} [options] - renderNote's options: "obstacles", "contactStiffness", "contactExponent"
 * @returns {?Object}
 */
export function plectrumFrets(inst, ix, fret, options = {}) {
    const obstacles = options.obstacles ?? (inst.on('frets') ? fretObstacles(inst, ix, fret) : []);
    if (!obstacles.length) {
        return null;
    }
    const law = options.contactStiffness === undefined ? contactLaw(inst, ix) : null;
    return {
        'x': obstacles.map((ob) => ob.x), 'gap': obstacles.map((ob) => ob.gap),
        'stiffness': options.contactStiffness ?? law.stiffness, 'alpha': options.contactExponent ?? law.alpha
    };
}


/**
 * Get the plectrum's depth that plucks a string with a force (the force as the string leaves the pick - see
 * plectrumPluck): bisection, from a depth at which the pick misses the string to one at which it's buried - the
 * shallowest depth found that plucks with the force or more (a pick that grazes the string plucks it with less, and
 * one that catches it, with more: the forces between them aren't plucked at any depth)
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {Object} str - The string's constants (stringConstants)
 * @param {Object[]} modes - The note's modes
 * @param {number} vibrating - The vibrating length (m)
 * @param {number} xPluck - The pluck point (m from the saddle)
 * @param {number} force - The force (N)
 * @param {Object} [options] - The resolution's options (see plectrumPluck)
 * @returns {number} The depth (m)
 */
export function plectrumDepth(inst, str, modes, vibrating, xPluck, force, options = {}) {
    let shallow = -(str.outer / 2 + inst.value('pickThickness') / 2), deep = 0.005;
    for (let iteration = 0; iteration < 24; iteration++) {
        const depth = (shallow + deep) / 2;
        const pluck = plectrumPluck(inst, str, modes, vibrating, xPluck, depth, options);
        if (pluck === null || pluck.force < force) {
            shallow = depth;
        } else {
            deep = depth;
        }
    }
    return deep;
}


/**
 * Get a note's contact limit - the largest pluck that reaches no fret (N), with the frets part off: at the player's
 * own gesture (the model's release angle and pluck position - the gesture that "contactLimitPlayed" is of,
 * "contactLimitGesture"), the gesture's own limit; at any other, the limit of the gesture's whole range
 * ("contactLimit" - the worst case, which is lower)
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {number} [angle] - The pluck's release angle (degrees), if it isn't the model's
 * @param {number} [pluckAt] - The pluck's position (m), if it isn't the model's
 * @returns {number|undefined} The limit (N) - undefined for a note that the model has none for
 */
export function contactLimitOf(inst, ix, fret, angle = inst.value('releaseAngle'), pluckAt = inst.value('pluckPosition')) {
    if (inst.has('contactLimitPlayed')) {
        const [playedAngle, playedAt] = inst.value('contactLimitGesture');
        if (angle === playedAngle && pluckAt === playedAt) {
            return inst.value('contactLimitPlayed')[ix]?.[fret];
        }
    }
    return inst.value('contactLimit')[ix]?.[fret];
}


/**
 * Render a note of an instrument model - the string, the fret, and the dynamic ("pp", "mf", or "ff" - its pluck's
 * force). The model's parts decide what's in it (tensionModulation, aperture, pickupNonlinearity, pickupInPlane,
 * magnet, circuit, and noteModes's), and the player's pickup selection which pickups. The options: "seconds",
 * "sampleRate", and the exact cases' - "noLoss", "noShift", "noTension", "noNonlinear", "noAperture", "noCircuit",
 * "pickupAt", "pluckAt", "force", "angle", "releaseTime", "direction" ("z" or "y" only), "track" (the tension, every 64
 * samples), "energyEvery" (the energy, every so many samples - and with "energyDirections", each direction's modes'
 * energy, [z, y]: "energyDirections"), "output" ("displacement" - the string's at the pickup, z, in m - or "sideways",
 * its y), "obstacles" (point obstacles in place of the frets - [{x, gap}]), "contactStiffness" and "contactExponent"
 * (the contact's law, in place of contactLaw's), "frictionCoefficient" (the obstacles' friction on the in-plane motion,
 * in place of the fretFriction part's - with "energyEvery", the energy it has removed, J: "frictionWork"),
 * "contactAlways" (solve the contact at every obstacle throughout - not only those the string can reach),
 * "untilContact" (render only until the note's first contact, or until the string can reach no obstacle - all that
 * whether it strikes one needs: "contacts"), and "contactResolution" (a note with obstacles rendered so many times
 * finer, and filtered down: see contactResolution - 1, the sample rate's own, if it isn't given),
 * "swingAt" (positions from the saddle, m - "swing": the string's largest displacement toward the frets at each, m, of
 * the whole note and the held string before it; a note with the frets off strikes a fret of a setup if and only if its
 * swing at the fret is more than the fret's gap - fretObstacles's - so one render judges any setup), and
 * "contactEvery" (the strikes - each fret's contact beginning - and the frets' impulse, N s, in windows of so many
 * samples: "contactTimeline" and "contactImpulse"), "refuse" (false - render a pluck that could reach a fret with the
 * frets part off: an experiment of the engine's, not a note that plays - see "contactLimit"), and the plectrum's:
 * "pickDepth" (m), and its resolution's (see plectrumPluck).
 *
 * With the plectrum part on (and no "releaseTime"), the note starts as the string leaves the pick (plectrumPluck): the
 * pick's depth is the dynamic's (pickDepth), or "pickDepth", or the depth that plucks with the "force" (plectrumDepth).
 * Otherwise the pick is a force, held and released over the release time.
 *
 * The contact is solved only at the obstacles that the string can reach: after the release, the string's energy E
 * (its modes', its stretch's, and the contact's) can only fall, and the string's displacement at x can't exceed
 * sqrt(2 E x (L - x) / (T L)) - a triangle's, the least potential energy of any shape with that displacement there (a
 * stiff or stretched string's potential is larger still). An obstacle whose gap is beyond that (with a margin) is
 * dropped for good. A test checks that it gives what solving throughout gives.
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} ix - The string's index
 * @param {number} fret - The fret (0, open)
 * @param {string} dynamic - The dynamic
 * @param {Object} [options] - The options
 * @returns {Object} The output ("samples" - volts), and the note's diagnostics
 */
export function renderNote(inst, ix, fret, dynamic, options = {}) {
    const opts = {
        ...options,
        'noTension': options.noTension ?? !inst.on('tensionModulation'),
        'noNonlinear': options.noNonlinear ?? !inst.on('pickupNonlinearity'),
        'noAperture': options.noAperture ?? !inst.on('aperture'),
        'noCircuit': options.noCircuit ?? !inst.on('circuit')
    };
    const seconds = opts.seconds ?? 5;
    const sampleRate = opts.sampleRate ?? modelSampleRate;
    const {'s': str, 'L': vibrating, modes} = noteModes(inst, ix, fret, opts);
    // The magnets' pull (the magnet part): each pole's, and the string's static deflection toward the poles - and the
    // frets (its gaps over them are less by it)
    const pulls = inst.on('magnet') ? magnetPulls(inst, ix, fret) : [];
    const obstacles = opts.obstacles ?? (inst.on('frets') ? fretObstacles(inst, ix, fret).map((ob) =>
        ({...ob, 'gap': ob.gap - magnetDeflection(inst, ix, fret, pulls, ob.x)})) : []);
    // The contact at a finer resolution ("contactResolution" - see contactResolution): the note rendered finer, and
    // filtered down to the sample rate - its diagnostics' windows and its tension's track keep their times
    if (obstacles.length && (opts.contactResolution ?? 1) > 1) {
        const finer = opts.contactResolution;
        const fine = renderNote(inst, ix, fret, dynamic, {
            ...options, 'contactResolution': 1, 'sampleRate': sampleRate * finer,
            'modeFrequencyMax': (opts.modeFrequencyMax ?? modeFrequencyMax) * finer,
            ...(opts.contactEvery ? {'contactEvery': opts.contactEvery * finer} : {}),
            ...(opts.energyEvery ? {'energyEvery': opts.energyEvery * finer} : {})
        });
        return {
            ...fine, 'samples': decimate(fine.samples, finer, Math.round(seconds * sampleRate)),
            'tension': fine.tension && fine.tension.filter((unused, tx) => tx % finer === 0)
        };
    }
    const dt = 1 / sampleRate;
    const xPluck = opts.pluckAt ?? inst.value('pluckPosition');
    const xPickups = opts.pickupAt === undefined ? pickupPositions(inst, ix) : [opts.pickupAt];
    const [xPickup, xPickup2 = null] = xPickups;
    const weight = 1 / xPickups.length;
    const aperturePart = opts.noAperture ? null : inst.value('pickupAperture');
    const plectrum = inst.on('plectrum') && opts.releaseTime === undefined;
    if (plectrum && inst.on('ownDirections')) {
        throw new Error('The model doesn\'t have a pick\'s motion (the plectrum part) with its partials\' own directions');
    }
    const force = plectrum ? 0 : opts.force ?? inst.value('pluckForce')[dynamic];
    const angle = (opts.angle ?? inst.value('releaseAngle')) * Math.PI / 180;
    const release = plectrum ? 0 : opts.releaseTime ?? inst.value('releaseTime');
    // A note the model can't play honestly is refused: with the frets part off, a pluck stronger than the largest that
    // reaches no fret (the frets part's "contactLimit" - each string's, at each fret: measure/strat/limits.js) - unless
    // refusing is turned off (an experiment of the engine's)
    if (!plectrum && !inst.on('frets') && opts.obstacles === undefined && opts.refuse !== false && inst.has('contactLimit')) {
        const limit = contactLimitOf(inst, ix, fret, opts.angle, opts.pluckAt) ?? 0;
        if (force > limit) {
            throw new Error(`The model doesn't play string ${ix} at fret ${fret} with ${force.toFixed(2)} N - above ` +
                `${limit.toFixed(2)} N it would reach the frets, and the frets part is off`);
        }
    }
    let pluck = null;
    if (plectrum) {
        const pickOptions = {...opts, 'pickFrets': plectrumFrets(inst, ix, fret, opts)};
        const depth = opts.pickDepth ?? (opts.force === undefined ? inst.value('pickDepth')[dynamic] :
            plectrumDepth(inst, str, modes, vibrating, xPluck, opts.force, pickOptions));
        pluck = plectrumPluck(inst, str, modes, vibrating, xPluck, depth, pickOptions);
        if (pluck === null) {
            throw new Error(`The pick doesn't pluck the string at the depth ${depth} m`);
        }
        pluck.depth = depth;
    }
    const inPlane = inst.on('pickupInPlane') ? inst.value('pickupInPlaneRatio') : 0;
    const deflectionAt = (xx) => pulls.find((pull) => pull.x === xx)?.deflection ?? 0;
    // Each pickup's sensitivity to the string, and the string's distance from its pole
    const sense = pickupSensitivity(inst, ix, fret, xPickup, deflectionAt(xPickup));
    const sense2 = xPickup2 === null ? null : pickupSensitivity(inst, ix, fret, xPickup2, deflectionAt(xPickup2));
    const Delta = opts.noNonlinear ? 1 : inst.value('pickupFluxLaw').Delta;
    const transfer = inst.value('pickupTransfer');
    const mass = str.mu * vibrating / 2;
    const count = modes.length;

    // Per mode: recursion coefficients, the force's input gain, the pickup's displacement and velocity gains
    const c1 = new Float64Array(count), r2 = new Float64Array(count), sinT = new Float64Array(count), cosT = new Float64Array(count);
    const tmod = new Float64Array(count), gU = new Float64Array(count), gV = new Float64Array(count);
    const gU2 = new Float64Array(count), gV2 = new Float64Array(count);
    const k2 = new Float64Array(count), isZ = new Uint8Array(count), partZ = new Float64Array(count), partY = new Float64Array(count);
    const gVre = new Float64Array(count), gQim = new Float64Array(count);
    const starts = inst.on('response') && inst.has('responseStart') ? Float64Array.from(modes, ({frequency}) => (
        Math.LN10 / 20 * tableAdmittance(inst.value('responseStart'), frequency)[0]
    )) : null;

    // The circuit's linear response, exactly, on each mode - its complex gain at the mode's frequency: a sinusoid's
    // velocity v becomes Re(H) v - Im(H) omega q; only the pickup's nonlinear excess goes through the digital filter
    const analog = opts.noCircuit ? null : circuitAnalog(inst, null, xPickups.length);
    const dc = analog ? Math.hypot(...circuitResponse(analog, 0)) : 1;
    const q0 = new Float64Array(count), q1 = new Float64Array(count);
    for (let mx = 0; mx < count; mx++) {
        const mode = modes[mx];
        const theta = mode.omega * dt, decay = Math.exp(-mode.sigma * dt);
        c1[mx] = 2 * decay * Math.cos(theta);
        r2[mx] = decay * decay;
        sinT[mx] = Math.sin(theta);
        cosT[mx] = Math.cos(theta);
        // The stretch's force on the mode, per unit of (P+ + P-) q (see the loop), times the force's gain
        tmod[mx] = opts.noTension ? 0 : Math.sin(theta) ** 2 / (mass * mode.omega ** 2) * str.EA * vibrating / 16 * mode.k * mode.k;
        k2[mx] = mode.k * mode.k;
        isZ[mx] = mode.direction === 'z' ? 1 : 0;
        // The mode's motion: its part toward the body, and its part in the string's plane. (Two vibrations that are given are as far
        // from the pluck as each other, and as much is heard of the first as is heard of a pluck that isn't turned)
        const turn = mode.strength ? angle / 2 : inst.on('ownDirections') ? modeTurn(ix, fret, mode.n) : 0;
        partZ[mx] = isZ[mx] ? Math.cos(turn) : Math.sin(turn);
        partY[mx] = isZ[mx] ? -Math.sin(turn) : Math.cos(turn);
        const shapeP = Math.sin(mode.k * xPluck);
        const part = partZ[mx] * Math.sin(angle) + partY[mx] * Math.cos(angle);
        const heard = mode.strength ? (Math.sin(angle) + inPlane * Math.cos(angle)) / part : partZ[mx] + inPlane * partY[mx];
        const [strengthRe, strengthIm] = mode.strength ?? [1, 0];
        if (opts.direction && opts.direction !== mode.direction) {
            continue;
        }
        // The static deflection under the force: F phi / (m omega^2) - it starts at rest, deflected (held by the force)
        const stat = force * part * shapeP / (mass * mode.omega * mode.omega);
        q0[mx] = stat;
        q1[mx] = stat;
        const aperture = opts.noAperture ? 1 : Math.exp(-((mode.k / aperturePart.k0) ** aperturePart.power));
        const shapeU = Math.sin(mode.k * xPickup) * aperture;
        gU[mx] = shapeU * partZ[mx];
        // The velocity, from the recursion's states: (q[k+1] - r^2 q[k-1]) omega / (2 r sin theta)
        const speed = shapeU * sense.sensitivity * mode.omega / (2 * decay * Math.sin(theta));
        gV[mx] = speed * partZ[mx];
        // A second pickup's, in parallel - the mean of the two
        let shapeMean = shapeU * sense.sensitivity, gVMean = speed * heard;
        if (xPickup2 !== null) {
            const shapeU2 = Math.sin(mode.k * xPickup2) * aperture;
            const speed2 = shapeU2 * sense2.sensitivity * mode.omega / (2 * decay * Math.sin(theta));
            gU2[mx] = shapeU2 * partZ[mx];
            gV2[mx] = speed2 * partZ[mx];
            shapeMean = (shapeU * sense.sensitivity + shapeU2 * sense2.sensitivity) * weight;
            gVMean = (speed * heard + speed2 * heard) * weight;
        }
        const gain = inst.on('response') ? responseGain(inst, mode, force, shapeP) : 1;
        const [hre, him] = (opts.noCircuit ? [1, 0] : circuitResponse(analog, mode.frequency).map((hx) => hx / dc)).map((hx) => gain * hx);
        gVre[mx] = gVMean * (hre * strengthRe - him * strengthIm);
        gQim[mx] = -(him * strengthRe + hre * strengthIm) * mode.omega * shapeMean * heard;
    }
    // The plectrum's pluck: the string's state as it leaves the pick, and a sample before it (its free motion's)
    if (pluck) {
        for (let mx = 0; mx < count; mx++) {
            const mode = modes[mx], qq = pluck.q[mx], sine = (pluck.v[mx] + mode.sigma * qq) / mode.omega;
            q1[mx] = qq;
            q0[mx] = Math.exp(mode.sigma * dt) * (qq * Math.cos(mode.omega * dt) - sine * Math.sin(mode.omega * dt));
        }
    }
    // The obstacles' contact (z): each z mode's shape at each obstacle, and its gain for a point force - the force F at
    // a sample adds sin^2(theta) / (m omega^2) F phi to the mode's next value, so that the scheme conserves the modes'
    // energy (as the energy below measures it) plus the contact's potential, K / (alpha + 1) [eta]^(alpha + 1)
    const law = obstacles.length && opts.contactStiffness === undefined ? contactLaw(inst, ix) : null;
    const contact = obstacles.length ? {
        'stiffness': opts.contactStiffness ?? law.stiffness,
        'alpha': opts.contactExponent ?? law.alpha,
        'zModes': [], 'beta': [], 'phi': [], 'coupling': [], 'gap': obstacles.map((ob) => ob.gap), 'x': obstacles.map((ob) => ob.x),
        'counts': new Array(obstacles.length).fill(0),
        'timeline': opts.contactEvery ? new Array(Math.ceil(Math.round(seconds * sampleRate) / opts.contactEvery)).fill(0) : null,
        'impulse': opts.contactEvery ? new Array(Math.ceil(Math.round(seconds * sampleRate) / opts.contactEvery)).fill(0) : null,
        'every': opts.contactEvery ?? 0, 'tx': 0, 'touching': new Uint8Array(obstacles.length), 'dt': 1 / sampleRate
    } : null;
    if (contact) {
        for (let mx = 0; mx < count; mx++) {
            if (partZ[mx] !== 0 && !(opts.direction && opts.direction !== 'z')) {
                contact.zModes.push(mx);
                contact.beta.push(sinT[mx] * sinT[mx] / (mass * modes[mx].omega * modes[mx].omega));
            }
        }
        contact.phi = obstacles.map((ob) => Float64Array.from(contact.zModes, (mx) => partZ[mx] * Math.sin(modes[mx].k * ob.x)));
        contact.gain = Float64Array.from(contact.beta);
        contact.coupling = contact.phi.map((pj) =>
            contact.phi.map((pl) => pj.reduce((sum, value, zx) => sum + value * pl[zx] * contact.beta[zx], 0)));
    }
    // The obstacles' friction (y - the fretFriction part, or "frictionCoefficient"): each y mode's shape at each
    // obstacle, and its gain for a point force, as the contact's
    const frictionCoefficient = opts.frictionCoefficient ?? (inst.on('fretFriction') ? inst.value('fretFrictionCoefficient') : 0);
    const frictionModes = contact && frictionCoefficient > 0 ?
        modes.map((mode, mx) => mx).filter((mx) => partY[mx] !== 0 && opts.direction !== 'z') : [];
    const friction = frictionModes.length ? {
        'mu': frictionCoefficient, 'yModes': frictionModes,
        'beta': Float64Array.from(frictionModes, (mx) => sinT[mx] * sinT[mx] / (mass * modes[mx].omega * modes[mx].omega)),
        'phi': obstacles.map((ob) => Float64Array.from(frictionModes, (mx) => partY[mx] * Math.sin(modes[mx].k * ob.x))),
        'gain': new Float64Array(frictionModes.length), 'applied': new Float64Array(obstacles.length), 'work': 0
    } : null;
    const frictionWork = friction && opts.energyEvery ? [] : null;

    // The magnets' pull on the z modes, after the release: each pole's force beyond its static force, at the string's
    // motion toward it, F(z) - F(0) - a point force, as the obstacles' (its part of each mode's next value is
    // sin^2(theta) / (m omega^2) times F phi), from the string's present displacement
    const magnetModes = pulls.length && !(opts.direction && opts.direction !== 'z') ?
        Int32Array.from(modes.map((mode, mx) => mx).filter((mx) => partZ[mx] !== 0)) : null;
    const magnet = magnetModes ? {
        'beta': Float64Array.from(magnetModes, (mx) => sinT[mx] * sinT[mx] / (mass * modes[mx].omega * modes[mx].omega)),
        'phi': pulls.map((pull) => Float64Array.from(magnetModes, (mx) => partZ[mx] * Math.sin(modes[mx].k * pull.x))),
        'pulls': Float64Array.from(pulls, () => 0)
    } : null;
    // The pulls' potential beyond their static force's, at a displacement toward each pole: -C / (3 (G - z)^3) +
    // C / (3 G^3) + F z (each pull's force is minus its gradient)
    const magnetPotential = (qa) => {
        let total = 0;
        pulls.forEach((pull, px) => {
            const zz = magnet.phi[px].reduce((sum, value, zx) => sum + value * qa[magnetModes[zx]], 0);
            total += -pull.C / (3 * (pull.G - zz) ** 3) + pull.C / (3 * pull.G ** 3) + pull.force * zz;
        });
        return total;
    };

    const length = Math.round(seconds * sampleRate);
    const voltage = new Float64Array(length), linear = new Float64Array(length);
    const displacements = opts.output === 'displacement' ? new Float64Array(length) : null;
    const sideways = opts.output === 'sideways' ? new Float64Array(length) : null;
    const gY = sideways ? Float64Array.from(modes, (mode, mx) => partY[mx] * Math.sin(mode.k * xPickup)) : null;
    // The release's samples: through its end, and one more, so that the recursion starts from two samples of the
    // string's free motion
    const releaseSamples = release > 0 ? Math.floor(release * sampleRate) + 2 : 1;
    const quarterEA = str.EA / 4;

    // The static deflection stretches the string, and the stretched string is stiffer (Zollner 1.5: "2 N forms the
    // limit of linear operation"): each mode's static deflection is F phi / (m (omega^2 + k^2 dT / mu)),
    // dT = EA / 4 sum k^2 q^2 - solved by iteration (it converges: dT grows with the deflection, and the deflection falls
    // with dT). The force holds the string there, so the tension's modulation is its change from it.
    const linearStat = Float64Array.from(q1);
    let dT0 = 0;
    if (!opts.noTension && !plectrum) {
        for (let iteration = 0; iteration < 200; iteration++) {
            let stretch = 0;
            for (let mx = 0; mx < count; mx++) {
                const w2 = modes[mx].omega ** 2;
                q1[mx] = linearStat[mx] * w2 / (w2 + k2[mx] * dT0 / str.mu);
                stretch += k2[mx] * q1[mx] * q1[mx];
            }
            const next = str.EA / 4 * stretch;
            if (Math.abs(next - dT0) < 1e-9 * (1 + next)) {
                dT0 = next;
                break;
            }
            dT0 = 0.5 * (dT0 + next);
        }
        for (let mx = 0; mx < count; mx++) {
            q0[mx] = q1[mx];
        }
    }
    // The obstacles' reactions while the pick holds the string (their penetration a penalty's, eta = (-R / K)^(1/alpha));
    // a reaction's part of each mode is the scheme's own equilibrium under it, so that the held string stays put
    const held = contact ? new Float64Array(count) : null;
    if (contact) {
        const {stiffness, alpha, phi, beta, zModes, gap} = contact;
        const compliance = zModes.map((mx, zx) => beta[zx] / (1 - c1[mx] + r2[mx]));
        const mutual = phi.map((pj) => phi.map((pl) => pj.reduce((sum, value, zx) => sum + value * pl[zx] * compliance[zx], 0)));
        const free = phi.map((pj, jx) => pj.reduce((sum, value, zx) => sum + value * q1[zModes[zx]], 0) - gap[jx]);
        // (a plucked string isn't held - it's free as it leaves the pick)
        const reactions = plectrum ? free.map(() => 0) : contactStatics(mutual, free, stiffness, alpha);
        contact.static = reactions;
        zModes.forEach((mx, zx) => {
            held[mx] = reactions.reduce((sum, reaction, jx) => sum + reaction * phi[jx][zx], 0) * compliance[zx];
            q0[mx] += held[mx];
            q1[mx] += held[mx];
        });
        // Each obstacle's penetration (eta, m - negative: a gap), at the last two samples
        contact.eta1 = free.map((dd, jx) => dd + mutual[jx].reduce((sum, value, lx) => sum + value * reactions[lx], 0));
        contact.eta0 = plectrum ? phi.map((pj, jx) => pj.reduce((sum, value, zx) => sum + value * q0[zModes[zx]], 0) - gap[jx]) :
            Float64Array.from(contact.eta1);
        contact.reach = obstacles.map((ob, jx) => jx);
    }
    let pluckDeflection = 0;
    for (let mx = 0; mx < count; mx++) {
        pluckDeflection += partZ[mx] * q1[mx] * Math.sin(modes[mx].k * xPluck);
    }
    const tensionTrack = opts.track ? [] : null;

    // The string's swing toward the frets at each of the "swingAt" positions - its largest displacement (z) there
    const swing = opts.swingAt ? {
        'zModes': modes.map((mode, mx) => mx).filter((mx) => partZ[mx] !== 0),
        'phi': null, 'most': new Float64Array(opts.swingAt.length).fill(-Infinity)
    } : null;
    const swingStep = (qq) => {
        const {zModes, phi, most} = swing;
        for (let jx = 0; jx < phi.length; jx++) {
            const pj = phi[jx];
            let uu = 0;
            for (let zx = 0; zx < zModes.length; zx++) {
                uu += pj[zx] * qq[zModes[zx]];
            }
            if (uu > most[jx]) {
                most[jx] = uu;
            }
        }
    };
    if (swing) {
        swing.phi = opts.swingAt.map((xx) => Float64Array.from(swing.zModes, (mx) => partZ[mx] * Math.sin(modes[mx].k * xx)));
        swingStep(q0);
        swingStep(q1);
    }

    // The energy, every "energyEvery" samples: each mode's (its oscillation's invariant, q1^2 + q0^2 - 2 cos(theta) q1 q0
    // = A^2 sin^2(theta), as a free oscillator's) plus the stretch's, EA L S[n] S[n-1] / 32
    const energy = opts.energyEvery ? [] : null;

    // The release, exactly: a static deflection released by a raised-cosine force, F (1 + cos(Omega t)) / 2 over
    // [0, tau], Omega = pi / tau, moves each mode as q = stat / 2 [1 + w^2 / (w^2 - Omega^2) cos(Omega t)
    // - Omega^2 / (w^2 - Omega^2) cos(w t)], and after tau it's free, from where the force left it (an undamped
    // oscillator's; its damping as a factor; its frequency the stretched string's, at the static deflection's tension -
    // the release is under a millisecond)
    const tau = release, Omega = Math.PI / tau;
    // (the pick's part of each mode - the obstacles' reactions' part is released by the contact, below)
    const stat0 = Float64Array.from(q1, (value, mx) => value - (held ? held[mx] : 0));
    const released = (mx, tx) => {
        const time = tx / sampleRate;
        let ww = Math.sqrt(modes[mx].omega ** 2 + k2[mx] * dT0 / str.mu);
        if (Math.abs(ww - Omega) < 1e-6 * Omega) {
            ww = Omega * (1 + 1e-6);
        }
        const den = ww * ww - Omega * Omega;
        let moved;
        if (time <= tau) {
            moved = 1 + ww * ww / den * Math.cos(Omega * time) - Omega * Omega / den * Math.cos(ww * time);
        } else {
            const at = 1 - ww * ww / den - Omega * Omega / den * Math.cos(ww * tau);
            const speed = Omega * Omega / den * Math.sin(ww * tau);
            moved = at * Math.cos(ww * (time - tau)) + speed * Math.sin(ww * (time - tau));
        }
        return stat0[mx] / 2 * moved * Math.exp(-modes[mx].sigma * time);
    };
    const stringEnergy = (qa, qb) => {
        let total = 0, stretchA = 0, stretchB = 0;
        for (let mx = 0; mx < count; mx++) {
            const ww = modes[mx].omega;
            const invariant = qa[mx] * qa[mx] + qb[mx] * qb[mx] - 2 * cosT[mx] * qa[mx] * qb[mx];
            total += 0.5 * mass * ww * ww * invariant / (sinT[mx] * sinT[mx]);
            stretchA += k2[mx] * qa[mx] * qa[mx];
            stretchB += k2[mx] * qb[mx] * qb[mx];
        }
        return total + (opts.noTension ? 0 : str.EA * vibrating * stretchA * stretchB / 32);
    };
    // (with "energyDirections": the modes' energies in each direction - [z, y], the z's with the magnets' potential, the
    // stretch's and the contact's apart)
    const byDirection = energy && opts.energyDirections ? [] : null;
    const directionEnergies = (qa, qb) => {
        const parts = [0, 0];
        for (let mx = 0; mx < count; mx++) {
            const ww = modes[mx].omega;
            const invariant = qa[mx] * qa[mx] + qb[mx] * qb[mx] - 2 * cosT[mx] * qa[mx] * qb[mx];
            parts[isZ[mx] ? 0 : 1] += 0.5 * mass * ww * ww * invariant / (sinT[mx] * sinT[mx]);
        }
        return magnet ? [parts[0] + magnetPotential(qa), parts[1]] : parts;
    };
    const nextQ = new Float64Array(count);
    const held1 = held ? Float64Array.from(held) : null;
    for (let tx = 0; tx < length; tx++) {
        const inRelease = tx < releaseSamples && release > 0;

        // The obstacles that the string can reach, after the release (its energy can only fall)
        if (contact && !opts.contactAlways && !inRelease && tx % 64 === 0 && contact.reach.length) {
            const reachEnergy = stringEnergy(q1, q0) + contactPotential(contact);
            contact.reach = contact.reach.filter((jx) => {
                const xx = contact.x[jx];
                return reachMargin * Math.sqrt(2 * reachEnergy * xx * (vibrating - xx) / (str.tension * vibrating)) >= contact.gap[jx];
            });
        }

        // The tension's modulation, conserving the energy: the stretch's potential is EA L S[n] S[n-1] / 32 (S = sum k^2
        // q^2, the stretch's measure - EA / 4 S is the tension's change), and its discrete gradient's force on each mode,
        // -EA L / 16 S[n] k^2 (q[n+1] + q[n-1]), is the mode's own: q[n+1] (1 + g S) = free - g S q[n-1]
        let stretch = 0;
        for (let mx = 0; mx < count; mx++) {
            stretch += k2[mx] * q1[mx] * q1[mx];
        }
        const dT = quarterEA * stretch;
        const tensionOn = !inRelease && !opts.noTension;
        if (inRelease) {
            for (let mx = 0; mx < count; mx++) {
                nextQ[mx] = released(mx, tx + 1);
            }
        } else if (tensionOn) {
            for (let mx = 0; mx < count; mx++) {
                const gs = tmod[mx] * stretch;
                nextQ[mx] = (c1[mx] * q1[mx] - (r2[mx] + gs) * q0[mx]) / (1 + gs);
            }
        } else {
            for (let mx = 0; mx < count; mx++) {
                nextQ[mx] = c1[mx] * q1[mx] - r2[mx] * q0[mx];
            }
        }
        // The magnets' pull (after the release - the release is exact, and under a millisecond)
        if (magnet && !inRelease) {
            const nz = magnetModes.length;
            for (let px = 0; px < pulls.length; px++) {
                const phi = magnet.phi[px];
                let zz = 0;
                for (let zx = 0; zx < nz; zx++) {
                    zz += phi[zx] * q1[magnetModes[zx]];
                }
                const pull = pulls[px], gap = Math.max(pull.G - zz, 0.2 * pull.G);
                magnet.pulls[px] = pull.C / (gap * gap * gap * gap) - pull.force;
            }
            for (let zx = 0; zx < nz; zx++) {
                const mx = magnetModes[zx];
                let modal = 0;
                for (let px = 0; px < pulls.length; px++) {
                    modal += magnet.pulls[px] * magnet.phi[px][zx];
                }
                nextQ[mx] += (tensionOn ? magnet.beta[zx] / (1 + tmod[mx] * stretch) : magnet.beta[zx]) * modal;
            }
        }
        let displacement = 0, vz = 0, lin = 0, displacement2 = 0, vz2 = 0;
        if (contact) {
            // While the pick releases the string, the obstacles' part of each mode is its own (the release is exact)
            if (inRelease) {
                for (const mx of contact.zModes) {
                    const nextHeld = c1[mx] * held1[mx] - r2[mx] * held[mx];
                    held[mx] = held1[mx];
                    held1[mx] = nextHeld;
                    nextQ[mx] += nextHeld;
                }
            }
            // With the tension's modulation, a force's part of a mode's next value is divided by (1 + g S), as the
            // mode's is
            if (tensionOn) {
                contact.zModes.forEach((mx, zx) => {
                    contact.gain[zx] = contact.beta[zx] / (1 + tmod[mx] * stretch);
                });
            }
            contact.tx = tx;
            const forces = contactStep(contact, nextQ, tensionOn);
            if (opts.untilContact && (contact.counts.some((touches) => touches > 0) || !contact.reach.length)) {
                break;
            }
            if (forces) {
                contact.zModes.forEach((mx, zx) => {
                    let modal = 0;
                    for (const [jx, value] of forces) {
                        modal += value * contact.phi[jx][zx];
                    }
                    nextQ[mx] += (tensionOn ? contact.gain[zx] : contact.beta[zx]) * modal;
                    if (inRelease) {
                        held1[mx] += contact.beta[zx] * modal;
                    }
                });
                // The frets' friction on the in-plane motion, after the release (the held string doesn't slide)
                if (friction && !inRelease) {
                    friction.yModes.forEach((mx, yx) => {
                        friction.gain[yx] = tensionOn ? friction.beta[yx] / (1 + tmod[mx] * stretch) : friction.beta[yx];
                    });
                    frictionStep(friction, forces, nextQ, q0);
                }
            }
        }
        // The string's in-plane displacement at the pickup ("output": "sideways")
        if (sideways) {
            let displacementY = 0;
            for (let mx = 0; mx < count; mx++) {
                displacementY += gY[mx] * q1[mx];
            }
            sideways[tx] = displacementY;
        }
        const starting = starts === null ? 0 : startShare(tx / sampleRate);
        for (let mx = 0; mx < count; mx++) {
            const next = nextQ[mx];
            const diff = next - r2[mx] * q0[mx];
            const heard = diff * gVre[mx] + gQim[mx] * q1[mx];
            lin += starting === 0 ? heard : heard * Math.exp(starting * starts[mx]);
            if (partZ[mx] !== 0) {
                vz += diff * gV[mx];
                displacement += gU[mx] * q1[mx];
                if (xPickup2 !== null) {
                    vz2 += diff * gV2[mx];
                    displacement2 += gU2[mx] * q1[mx];
                }
            }
            q0[mx] = q1[mx];
            q1[mx] = next;
        }
        if (swing) {
            swingStep(q1);
        }
        const gap = Delta + sense.distance;
        const nonlinear = opts.noNonlinear ? 1 : (gap / Math.max(gap - displacement, 0.2 * gap)) ** 2;
        linear[tx] = lin;
        voltage[tx] = vz * (nonlinear - 1);
        if (displacements) {
            displacements[tx] = displacement;
        }
        if (xPickup2 !== null) {
            const gap2 = Delta + sense2.distance;
            const nonlinear2 = opts.noNonlinear ? 1 : (gap2 / Math.max(gap2 - displacement2, 0.2 * gap2)) ** 2;
            voltage[tx] = weight * (voltage[tx] + vz2 * (nonlinear2 - 1));
        }
        if (tensionTrack && tx % 64 === 0) {
            tensionTrack.push(dT);
        }
        if (energy && tx % opts.energyEvery === 0) {
            energy.push(stringEnergy(q1, q0) +
                (contact ? contactPotential(contact) : 0) + (magnet ? magnetPotential(q1) : 0));
            if (byDirection) {
                byDirection.push(directionEnergies(q1, q0));
            }
            if (frictionWork) {
                frictionWork.push(friction.work);
            }
        }
    }

    // The circuit, on the nonlinear excess (normalized to its gain at 0 Hz, as the modes' gains are)
    let out = voltage;
    if (!opts.noCircuit) {
        const [b0, b1, b2, a1, a2] = circuitDigital(analog, sampleRate);
        out = new Float64Array(length);
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let tx = 0; tx < length; tx++) {
            const xx = voltage[tx] / dc;
            const yy = b0 * xx + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            out[tx] = yy;
            x2 = x1;
            x1 = xx;
            y2 = y1;
            y1 = yy;
        }
    }

    // What rings beside the string - the body, and the knock - as a pickup that hears the pluck's wave (F / Z) hears it
    const wave = force / str.Zc * sense.sensitivity * (Math.sin(angle) + inPlane * Math.cos(angle)), push = wave * (1 - xPluck / vibrating);
    if (inst.on('body')) {
        ringOf(inst.value('bodyResonances'), push, linear, sampleRate);
    }
    if (inst.on('knock')) {
        // (a harder pluck's knock is louder than its string is, too)
        const kick = inst.value('knockKick'), harder = kick.perDoubling * Math.log2(force / kick.force);
        ringOf(inst.value('knockResonances'), push * 10 ** (harder / 20), linear, sampleRate);
    }

    // Volts: the pickup's measured transfer at low frequencies - the level across notes is physical (the circuit's
    // response is relative to its gain at 0 Hz)
    const samples = new Float32Array(length);
    for (let tx = 0; tx < length; tx++) {
        samples[tx] = displacements ? displacements[tx] : (sideways ? sideways[tx] : transfer * (out[tx] + linear[tx]));
    }
    return {
        samples, 's': str, 'L': vibrating, modes, 'tension': tensionTrack, energy,
        ...(byDirection ? {'energyDirections': byDirection} : {}), ...(frictionWork ? {frictionWork} : {}),
        'contacts': contact ? contact.counts : null, 'contactTimeline': contact ? contact.timeline : null,
        'contactImpulse': contact ? contact.impulse : null, obstacles, 'swing': swing ? swing.most : null,
        'static': {'tension': dT0, 'deflection': pluckDeflection}, pluck, pulls
    };
}


/**
 * Create a string instrument from its model - its notes are rendered by the model (see renderNote), each on the string
 * and at the fret that play it in the first position. Its settings: its "player" - the player's controls, each a
 * constant of the model's player part that replaces the data's ("pluckPosition", "pluckForce" (pp, mf, and ff),
 * "releaseAngle", "releaseTime", "pickupSelection" - or the plectrum part's gesture: "pickDepth", "pickAngle",
 * "pickSpeed", "pickGrip", "pickFreeLength"); its "reach" - the frets above a string's open note that it plays before
 * the next string's; and its "level" - its output's volts to a sample's full scale (the mix's, not the instrument's: as
 * a guitar's output is to its amplifier's input). A note's dynamic is its pluck's force - between pp's (0), mf's (1),
 * and ff's (2), geometrically - or, with the plectrum part on, its pick's depth, linearly.
 *
 * @param {Object} settings - The instrument's settings
 * @param {Object} data - The model's resolved data - its constants' "values", and its parts' switches ("on")
 * @returns {module:lib/instruments/index~Instrument}
 */
export function stringModelInstrument(settings, data) {
    const openNotes = data.values.openNote, frets = data.values.fretCount ?? 24;
    return {
        settings,
        data,
        'held': false,
        'dynamic': noteDynamic,
        'samples': (noteNumber, dynamic, sampleRate, {seconds = null, string = null} = {}) => (
            stringModelSamples(settings, data, noteNumber, dynamic, sampleRate, seconds, string)
        ),
        'voicing': (notes, player = null) => stringModelVoicing(openNotes, notes, {frets, 'reach': settings.reach}, player)
    };
}


/**
 * Get the strings that play notes started together (a chord's, or one note) - the instrument's default fingering: each
 * note on a string of its own, a higher note on a higher string (as a chord is fingered), with the fewest frets in all
 * (the first position, where it can be - one note alone is stringModelFingering's). Notes that can't each have a
 * string of their own (E2 and G2 together - both are the low E string's) are each played on its own fingering's
 * string, which they share. A player definition's "strings" (each note's string, or null) supply or override the
 * fingering - a string that can't play its note (below its open note, or beyond its frets) is the instrument's choice.
 *
 * @param {number[]} openNotes - The strings' open notes, highest first
 * @param {number[]} notes - The notes' numbers
 * @param {Object} reachFrets - The highest fret ("frets"), and the frets that a string plays before the next string's
 *     ("reach" - see stringModelFingering)
 * @param {?Object} [player] - The player definition, if any - its "strings"
 * @returns {number[]} Each note's string's index, in the notes' order
 */
export function stringModelVoicing(openNotes, notes, {frets, reach}, player = null) {
    const plays = (ix, note) => (
        ix !== null && ix >= 0 && ix < openNotes.length && note >= openNotes[ix] && note - openNotes[ix] <= frets
    );
    const chosen = notes.map((note, nx) => (plays(player?.strings?.[nx] ?? null, note) ? player.strings[nx] : null));

    // The notes that the player didn't place, lowest first, on the strings that are left - highest string last - by
    // the fewest frets in all (each placement in turn, every string a note could have)
    const free = notes.map((note, nx) => nx).filter((nx) => chosen[nx] === null).sort((nx1, nx2) => notes[nx1] - notes[nx2]);
    const used = new Set(chosen.filter((ix) => ix !== null));
    let best = null;
    const place = (fx, below, placed, cost) => {
        if (best !== null && cost >= best.cost) {
            return;
        }
        if (fx === free.length) {
            best = {cost, 'strings': [...placed]};
            return;
        }
        // (the fewest frets first - the highest string that plays it)
        const note = notes[free[fx]];
        for (let ix = 0; ix < below; ix++) {
            if (!used.has(ix) && plays(ix, note)) {
                placed.push(ix);
                place(fx + 1, ix, placed, cost + note - openNotes[ix]);
                placed.pop();
            }
        }
    };
    place(0, openNotes.length, [], 0);
    for (const [fx, nx] of free.entries()) {
        chosen[nx] = best !== null ? best.strings[fx] : stringModelFingering(openNotes, notes[nx], reach)[0];
    }
    return chosen;
}


/**
 * Get the string and the fret that play a note in the first position - the highest string whose open note is at most
 * "reach" frets below it (the highest string, for a note above them all; the lowest, at a negative fret, for a note
 * below them all)
 *
 * @param {number[]} openNotes - The strings' open notes, highest first
 * @param {number} noteNumber - The note's number
 * @param {number} reach - The frets that a string plays before the next string's
 * @returns {number[]} The string's index and the fret
 */
export function stringModelFingering(openNotes, noteNumber, reach) {
    let ix = openNotes.findIndex((open, kx) => open <= noteNumber && (kx === 0 || noteNumber - open <= reach));
    if (ix === -1) {
        ix = openNotes.length - 1;
    }
    return [ix, noteNumber - openNotes[ix]];
}


// A dynamic's pluck force - between pp's (0), mf's (1), and ff's (2), geometrically
function dynamicForce(forces, dynamic) {
    return dynamic <= 1 ? forces.pp * (forces.mf / forces.pp) ** dynamic : forces.mf * (forces.ff / forces.mf) ** (dynamic - 1);
}


// A dynamic's pick depth (the plectrum part's) - between pp's (0), mf's (1), and ff's (2), linearly
function dynamicDepth(depths, dynamic) {
    return dynamic <= 1 ? depths.pp + (depths.mf - depths.pp) * dynamic : depths.mf + (depths.ff - depths.mf) * (dynamic - 1);
}


/**
 * Get a note's pluck at a dynamic - its force (or, with the plectrum part on, its pick's depth) - within its contact
 * limit, and its make-up gain: a force beyond the limit is played at it, and the gain is the forces' ratio
 *
 * @param {module:lib/instruments/stringModel~ModelValues} inst - The model's values
 * @param {number} dynamic - The dynamic - pp (0), mf (1), ff (2), and between
 * @param {?number} [limit] - The note's contact limit (N), if any
 * @returns {Object} The pluck's options ("pluck" - "force", or "pickDepth") and the make-up gain ("gain")
 */
export function stringModelPluck(inst, dynamic, limit = null) {
    if (inst.on('plectrum')) {
        return {'pluck': {'pickDepth': dynamicDepth(inst.value('pickDepth'), dynamic)}, 'gain': 1};
    }
    const requested = dynamicForce(inst.value('pluckForce'), dynamic);
    const force = limit === null || limit === undefined ? requested : Math.min(requested, limit);
    return {'pluck': {force}, 'gain': requested / force};
}


// Render a string instrument's note
function stringModelSamples(settings, data, noteNumber, dynamic, sampleRate, seconds, string) {
    const inst = modelValues(data, settings.player);
    // (on its voicing's string, or by its own fingering)
    const openNotes = inst.value('openNote');
    const [ix, fret] = string === null ? stringModelFingering(openNotes, noteNumber, settings.reach) :
        [string, noteNumber - openNotes[string]];
    // The main model's dynamics: plucks that reach no fret (with the frets part off, a stronger one is refused) - at
    // this player's own gesture, where that's the gesture the model's played limits are of (contactLimitOf). A note
    // whose dynamic's force is beyond its contact limit is plucked at the limit and made louder in the mix - its
    // make-up gain, the forces' ratio: below the limit the model's output is its pluck's force's (regimes (a) and (b)
    // - exact case 16), so the note is as loud as its force would make it, with the limit's tone
    const limit = !inst.on('frets') && inst.has('contactLimit') ? contactLimitOf(inst, ix, fret) : undefined;
    const {pluck, gain} = stringModelPluck(inst, dynamic, limit);
    const {samples} = renderNote(inst, ix, fret, null, {...pluck, sampleRate, 'seconds': seconds ?? noteSecondsMax});
    const scale = settings.level * gain;
    for (let tx = 0; tx < samples.length; tx++) {
        samples[tx] *= scale;
    }
    return samples;
}
