// The benchmarks (benchmarks/*.json): published experiments reproduced like for like, each with its paper's own setup and
// the tested constants taken from the instrument under test, every error in hearing's units (thresholds.json).
//
// runBenchmark(bench, under, setupOverrides) -> {cases, passed, failed, undecided, within, count, median, worst, builds}

import {bands, glide} from './strike.js';
import {benchmarkUnits, noteDistance, readThresholds} from './audibility.js';
import {
    circuitAnalog, circuitResponse, contactResolution, magnetForce, noteModes, plectrumPluck, renderNote, stringConstants
} from '../../lib/instruments/stringModel.js';
import {fitPlainLoss, wireRates} from './plainloss.js';
import {Instrument} from './instrument.js';
import {describe} from './describe.js';
import {fitPluck} from './plectrum.js';
import {guitarBeam} from './neck.js';
import {magnetSplit} from './magnet.js';

// An assembled guitar's test: the neck's spread, in this many steps
const SPREAD_STEPS = 13;
// ... and the nut's fit and the saddle's seating (build factors), in this many steps each
const BUILD_STEPS = 5;
const thresholds = readThresholds();

// A benchmark's experimental part - regime (c)'s is the frets', and a benchmark of another names its own
export const experimentalOf = (bench) => (bench.regime === 'c' ? 'frets' : bench.experimental ?? null);

// A benchmark's setup: its paper's instrument, with the tested constants taken from the instrument under test
function setupOf(bench, under, overrides = {}, on = []) {
    const spec = structuredClone(bench.setup);
    const tested = Object.fromEntries(Object.keys(bench.tests).map((name) => [name, under.value(name)]));
    const setup = new Instrument(spec);
    return setup.with({'overrides': Object.fromEntries(Object.entries({...tested, ...overrides}).filter(([name]) => setup.has(name))), on});
}

// A release benchmark's notes (its setup's, released by a raised cosine): the velocity at the measured position over
// a release time ("velocity"), the edges a velocity shows ("shape" - the release's first rise, 10% to 90%, and its
// first free edge, -90% to 90% of the plateau at the edge's steepest slope), the release time whose free edge is a
// given one ("matching"), and the audible difference between the notes of two release times ("units", thresholds)
function releaseNotes(bench, setup) {
    const data = bench.measured;
    const options = {
        'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'direction': 'z', 'pickupAt': data.position,
        'force': setup.value('pluckForce').mf
    };
    const velocity = (releaseTime) => (
        renderNote(setup, 0, 0, null, {...options, releaseTime, 'sampleRate': data.sampleRate, 'seconds': data.seconds}).samples
    );
    const at = (time) => Math.round(time * data.sampleRate);
    const shape = (samples) => {
        const sign = Math.sign(samples.slice(at(0.0008), at(0.002)).reduce((sum, value) => sum + value, 0));
        const signed = samples.map((value) => value * sign);
        const plateau = signed.slice(at(0.0008), at(0.002)).reduce((sum, value) => sum + value, 0) / (at(0.002) - at(0.0008));
        const cross = (level) => { let ix = 0; while (ix < signed.length && signed[ix] < level) { ix += 1; } return ix; };
        const rise = (cross(0.9 * plateau) - cross(0.1 * plateau)) / data.sampleRate;
        let slope = 0;
        for (let ix = at(0.002); ix < at(0.0033); ix++) { slope = Math.max(slope, signed[ix] - signed[ix + 1]); }
        return {rise, 'edge': 1.8 * plateau / slope / data.sampleRate};
    };
    const matching = (edge) => {
        let lo = 0, hi = 0.003;
        for (let step = 0; step < 24; step++) {
            const mid = (lo + hi) / 2;
            if (shape(velocity(mid)).edge < edge) { lo = mid; } else { hi = mid; }
        }
        return (lo + hi) / 2;
    };
    const heard = (time) => {
        const {samples, modes} = renderNote(setup, 0, 0, null, {...options, 'releaseTime': time, 'seconds': 2.6});
        return describe(samples, modes);
    };
    const units = (reference, time) => Math.max(
        ...Object.values(noteDistance(heard(reference), heard(time), thresholds)).filter((value) => value !== null)
    );
    return {velocity, shape, matching, units};
}

// A decay read from a pickup's signal (a benchmark's measured.signal): the partial's level is both directions' -
// the vertical's (z) and, through the pickup's in-plane ratio, the in-plane's (y) - each with its own support
// conductance, so its 30 dB time is the sum's. The pluck's direction, the pickup's in-plane ratio, and the in-plane
// conductance (measured.inPlane - its ratio to the vertical's at 1 / frequencyRatio of the partial's frequency) are
// the measurement's unknowns, each a [low, centre, high]: the case is undecided where the measured time is within
// the model's over their ends.
function pickupSignalCase(bench, under, setupOverrides, entry, unknownEnds = []) {
    const data = bench.measured, {'n': number} = entry;
    const sigmaOf = (conductance, direction, end = {}) => {
        const setup = setupOf(
            bench, under,
            {...setupOverrides, ...end, 'supportAdmittance': {'z': [[1, conductance, 0]], 'y': [[1, conductance, 0]]}}
        );
        return noteModes(setup, data.string, entry.fret).modes.find((mode) => mode.n === number && mode.direction === direction).sigma;
    };
    // The in-plane conductance: the ratio times the vertical's at the partial's frequency / frequencyRatio - for a
    // second partial, near its fundamental (measured at the same fret); for a first, below every fundamental measured
    const vertical = (ratio) => (
        number === 2 ? data.cases.find((other) => other.fret === entry.fret && other.n === 1).G : data.inPlane.belowFundamental[ratio]
    );
    const t30 = (angle, inPlaneRatio, conductanceRatio, below, end = {}) => {
        const sz = sigmaOf(entry.G, 'z', end), sy = sigmaOf(conductanceRatio * vertical(below), 'y', end);
        const az = Math.sin(angle * Math.PI / 180) ** 2, ay = (inPlaneRatio * Math.cos(angle * Math.PI / 180)) ** 2;
        // (the time the power sum falls 30 dB: bisection - it falls monotonically)
        let lo = 0, hi = 3.45 / Math.min(sz, sy) * 2;
        for (let step = 0; step < 60; step++) {
            const time = (lo + hi) / 2;
            if (10 * Math.log10((az * Math.exp(-2 * sz * time) + ay * Math.exp(-2 * sy * time)) / (az + ay)) > -30) {
                lo = time;
            } else { hi = time; }
        }
        return (lo + hi) / 2;
    };
    const {pluckAngle, inPlaneRatio} = data.signal, {conductanceRatio} = data.inPlane;
    // What the case tests: the joint's coupling where it's at least the string's own loss, else the setup's string loss
    const own = sigmaOf(0, 'z'), dominant = sigmaOf(entry.G, 'z') - own >= own ? 'coupling' : 'string';
    const model = t30(pluckAngle[1], inPlaneRatio[1], conductanceRatio[1], 1);
    const ends = [];
    for (const end of [{}, ...unknownEnds]) {
        for (let corner = 0; corner < 16; corner++) {
            const [ixAngle, ixRatio, ixConductance, ixBelow] = [8, 4, 2, 1].map((bit) => (corner & bit ? 2 : 0));
            ends.push(t30(pluckAngle[ixAngle], inPlaneRatio[ixRatio], conductanceRatio[ixConductance], ixBelow, end));
        }
    }
    const [low, high] = [Math.min(...ends, model), Math.max(...ends, model)];
    const ratio = entry.T30 / model;
    const unitsOver = [model, ...ends].map((value) => benchmarkUnits('decay', entry.T30 / value, thresholds));
    const unitsRange = [Math.min(...unitsOver), Math.max(...unitsOver)];
    const tests = dominant === 'coupling' ? 'the coupling dominates' : 'the setup\'s string loss dominates';
    return {'label': `fret ${entry.fret} partial ${number} (${tests}; the pickup's signal: the model's ${low.toFixed(1)} - ` +
        `${high.toFixed(1)} s over the unknowns)`, dominant,
        'measured': entry.T30, model, 'quantity': 'T30', 'units': benchmarkUnits('decay', ratio, thresholds),
        'rangeUnits': entry.range ? entry.range.map((limit) => benchmarkUnits('decay', entry.T30 / limit, thresholds)) : null,
        unitsRange, 'error': `decay rate x${ratio.toFixed(2)}`};
}

const EVALUATORS = {
    // Each case's mode: its Q (pi f / sigma) or its T30 (30 dB / its decay), against the measured
    'modes': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        // The setup's unknowns (the constants its paper doesn't state - their ends): a case whose measured value is
        // within the model's over them is one the measurement can't decide
        const unknownEnds = setupOverrides.atEnd || !bench.setup ? [] : new Instrument(
            bench.setup, {}, [], data.cases.flatMap((entry) => entry.on ?? [])
        ).uncertain()
            .flatMap((unknown) => [unknown.low, unknown.high]);
        const endModels = unknownEnds.map((end) => (
            data.signal ? null : EVALUATORS.modes(bench, under, {...setupOverrides, ...end, 'atEnd': true}).map((result) => result.model)
        ));
        return data.cases.map((entry, cx) => {
            const caseOverrides = {...setupOverrides, ...(entry.overrides ?? {})};
            delete caseOverrides.atEnd;
            if (entry.G !== undefined) { caseOverrides.supportAdmittance = {'z': [[1, entry.G, 0]], 'y': [[1, entry.G, 0]]}; }
            // A case's own state: the parts its experiment had on (a player's hand, say) that the setup has off
            const setup = setupOf(bench, under, caseOverrides, entry.on ?? []);
            const {modes} = noteModes(setup, data.string, entry.fret ?? data.fret);
            const number = entry.n ?? data.n, direction = entry.direction ?? data.direction;
            const mode = modes.find((other) => other.n === number && other.direction === direction);
            if (data.signal) { return pickupSignalCase(bench, under, setupOverrides, entry, unknownEnds); }
            // (its quality factor - the decay rate's ratio, model over measured, is the other way up)
            const model = Math.PI * mode.frequency / mode.sigma;
            const ratio = entry.Q / model;
            const models = [model, ...endModels.filter((values) => values).map((values) => values[cx])];
            const [lo, hi] = [Math.min(...models), Math.max(...models)];
            const unknown = endModels.some((values) => values);
            const unitsOver = models.map((value) => benchmarkUnits('decay', entry.Q / value, thresholds));
            const unitsRange = unknown ? [Math.min(...unitsOver), Math.max(...unitsOver)] : undefined;
            const over = unknown ? ` - the model's ${lo.toFixed(0)} - ${hi.toFixed(0)} over the setup's unknowns` : '';
            return {
                'label': `${entry.label ?? `fret ${entry.fret ?? data.fret} partial ${number} ${direction}`}${over}`, unitsRange,
                'measured': entry.Q, model, 'quantity': data.quantity, 'units': benchmarkUnits('decay', ratio, thresholds),
                'rangeUnits': entry.range.map((limit) => benchmarkUnits('decay', entry.Q / limit, thresholds)),
                'error': `decay rate x${ratio.toFixed(2)}`
            };
        });
    },
    // The neck's modes from its construction (neck.js), like for like: each mode's frequency (the conductance the
    // model's mode has at the measured frequency, relative to its peak - the dead spot it would make on the measured
    // note) and its shape (the conductance's ratio at each measured point where the measured shape is at least the
    // threshold of its largest; the shape's scale the log-mean's), each in decay thresholds as if the coupling
    // dominated the decay - over the setup's unknowns' ends (one at a time)
    'neckBeam': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const ends = setup
            .uncertain()
            .filter((unknown) => setup.index.get(unknown.constant).constant.input === 'neckBeam')
            .flatMap((unknown) => [unknown.low, unknown.high]);
        const variants = [setup, ...ends.map((end) => setup.with({'overrides': end, 'unvalidated': 'mark'}))];
        const beams = variants.map((variant) => guitarBeam((name) => variant.value(name), data.modes.length));
        const shapeRatios = (beam, ix) => {
            const mode = beam.modes[ix];
            const points = data.modes[ix].shape.filter(([, value]) => value !== null && Math.abs(value) >= data.threshold);
            const model = points.map(([place]) => mode.phi(place * beam.nut));
            // (the sign: the model's at the measured largest point)
            const [xMax] = data.modes[ix].shape.reduce((best, other) => (
                other[1] !== null && Math.abs(other[1]) > Math.abs(best[1]) ? other : best
            ));
            const sign = Math.sign(mode.phi(xMax * beam.nut)) * Math.sign(data.modes[ix].shape.find(([place]) => place === xMax)[1]);
            const same = points.map(([, value], px) => Math.sign(model[px] * sign) === Math.sign(value));
            const logs = points.map(([, value], px) => Math.log(Math.abs(model[px] / value))).filter((unused, px) => same[px]);
            const scale = Math.exp(logs.reduce((sum, value) => sum + value, 0) / Math.max(logs.length, 1));
            // (a point of the opposite sign - a node on the wrong side of it - is the shape's worst: its conductance
            // a thousandth)
            return points.map(([place, value], px) => ({
                'x': place, 'ratio': same[px] ? (model[px] / scale / value) ** 2 : 1e-3, 'y': value
            }));
        };
        const cases = [];
        data.modes.forEach((measured, ix) => {
            const centre = beams[0].modes[ix];
            // The frequency
            const deadSpot = (mode) => (
                1 / (1 + ((mode.frequency / measured.frequency - measured.frequency / mode.frequency) / (2 * mode.damping)) ** 2)
            );
            const frequencyUnits = beams.map((beam) => benchmarkUnits('decay', deadSpot(beam.modes[ix]), thresholds));
            const fs = beams.map((beam) => beam.modes[ix].frequency);
            cases.push({
                'label': `${measured.label}'s frequency: ${measured.frequency} Hz measured, the model's ` +
                `${centre.frequency.toFixed(1)} Hz (${Math.min(...fs).toFixed(0)} - ${Math.max(...fs).toFixed(0)} over the ` +
                `unknowns' ends; its damping ratio ${centre.damping.toFixed(4)})`,
                'measured': measured.frequency, 'model': centre.frequency, 'units': frequencyUnits[0], 'unitsRange': [
                    Math.min(...frequencyUnits), Math.max(...frequencyUnits)
                ],
                'error': `the frequency x${(centre.frequency / measured.frequency).toFixed(3)}`
            });
            // The shape: its worst point
            const worst = (beam) => shapeRatios(beam, ix).reduce((best, other) => (
                benchmarkUnits('decay', other.ratio, thresholds) > benchmarkUnits('decay', best.ratio, thresholds) ? other : best
            ));
            const shapeUnits = beams.map((beam) => benchmarkUnits('decay', worst(beam).ratio, thresholds));
            const point = worst(beams[0]);
            // (the read's error: the measured shape's point moved by it)
            const readUnits = [-1, 1].map((side) => benchmarkUnits(
                'decay', point.ratio * (point.y / (point.y + side * data.readError * Math.sign(point.y))) ** 2, thresholds
            ));
            cases.push({
                'label': `${measured.label}'s shape, its worst point (${(point.x * 100).toFixed(0)}% of the way to the nut: ` +
                `measured ${point.y.toFixed(2)}, the conductance x${point.ratio.toFixed(2)})`,
                'measured': point.y, 'model': point.ratio, 'units': shapeUnits[0], 'unitsRange': [
                    Math.min(...shapeUnits), Math.max(...shapeUnits)
                ],
                'rangeUnits': readUnits, 'error': `the conductance x${point.ratio.toFixed(2)}`
            });
        });
        return cases;
    },
    // The magnets' pull: Zollner's Fig. 4.49 - an Alnico-5 single coil's measured pull on the reference wire (its
    // "panel": the force, or its stiffness - Zollner's differentiation of it), at each distance; each as a string hears
    // it - the pull's error moves the setup's string's first partial's split (a pole at its position, at the distance),
    // in pitch thresholds. A distance outside the flux law's validated range is recorded, not judged.
    'magnetForce': (bench, under) => {
        const data = bench.measured;
        const setup = setupOf(bench, under);
        const [lo, hi] = data.validated;
        const quantity = data.panel === 'force' ? 'force' : 'stiffness';
        return data.points.map(([distance, measured]) => {
            const model = magnetForce(setup, data.wire, distance)[quantity];
            const at = setup.with({'overrides': {'pickupHeight': setup.value('pickupHeight').map(() => distance)}, 'unvalidated': 'mark'});
            const [split] = magnetSplit(at, data.hear, 0, [1]);
            // (the split is linear in the pull: the measured pull's split is the model's scaled)
            const units = (value) => (
                Math.abs(1200 * Math.log2((split.frequency + split.shift) / (split.frequency + split.shift * value / model))) /
                    thresholds.pitch.value
            );
            const inRange = distance >= lo - 1e-9 && distance <= hi + 1e-9;
            // (in mN, or mN/mm - N/m)
            const [unit, scale] = quantity === 'force' ? ['mN', 1e3] : ['mN/mm', 1];
            return {
                'label': `${(distance * 1e3).toFixed(1)} mm: ${(measured * scale).toFixed(1)} ${unit} measured, the model's ` +
                `${(model * scale).toFixed(1)} (the reference E2's split ${split.shift.toFixed(3)} Hz)`,
                'measured': measured, model, 'units': units(measured), 'rangeUnits': [-1, 1].map((side) => (
                    units(measured + side * data.readError)
                )),
                'error': `x${(model / measured).toFixed(3)}`, ...(inRange ? {} : {'verdict': 'out of range'})
            };
        });
    },
    // The magnets' pull's beat: a partial's split between the string's two directions (the beat Zollner read from a
    // partial's level), against the model's - its z mode's shift (magnet.js) - each as the partial's frequency's error,
    // in pitch thresholds, over the setup's unknowns' ends (one at a time), with the reading's error. A case outside the
    // flux law's validated range is recorded, not judged; one whose distance isn't stated is recorded with the distance
    // at which the model gives it.
    'magnetBeat': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const ends = setup.uncertain().flatMap((unknown) => [unknown.low, unknown.high]);
        const variants = [setup, ...ends.map((end) => setup.with({'overrides': end, 'unvalidated': 'mark'}))];
        const [lo, hi] = setup.index.get('pickupHeight').constant.validated.range;
        const beatAt = (variant, number, distance = null) => {
            const at = distance === null ? variant : variant.with({'overrides': {'pickupHeight': [distance]}, 'unvalidated': 'mark'});
            const [split] = magnetSplit(at, 0, 0, [number]);
            return {'beat': -split.shift, 'frequency': split.frequency};
        };
        const units = (frequency, model, measured) => (
            Math.abs(1200 * Math.log2((frequency + model) / (frequency + measured))) / thresholds.pitch.value
        );
        return data.cases.map((entry) => {
            if (entry.distance === null) {
                // (the distance at which the model gives the measured beat - by bisection: the beat falls with the distance)
                let near = 0.0002, far = 0.006;
                for (let step = 0; step < 50; step++) {
                    const mid = (near + far) / 2;
                    if (beatAt(setup, entry.partial, mid).beat > entry.beat) { near = mid; } else { far = mid; }
                }
                return {'label': `partial ${entry.partial}, ${entry.figure}: ${entry.beat} Hz measured, its distance not stated ` +
                    `- the model gives it at ${(near * 1e3).toFixed(2)} mm`,
                    'measured': entry.beat, 'model': null, 'units': null, 'error': '-', 'verdict': 'not judged'};
            }
            const inRange = entry.distance >= lo - 1e-9 && entry.distance <= hi + 1e-9;
            const centre = beatAt(setup, entry.partial, entry.distance);
            const label = `partial ${entry.partial} at ${(entry.distance * 1e3).toFixed(1)} mm, ${entry.figure}`;
            if (!inRange) {
                return {'label': `${label} (outside the flux law's validated ${lo * 1e3} - ` +
                    `${hi * 1e3} mm)`, 'measured': entry.beat, 'model': centre.beat,
                    'units': units(
                        centre.frequency, centre.beat, entry.beat
                    ), 'error': `x${(centre.beat / entry.beat).toFixed(2)}`, 'verdict': 'out of range'};
            }
            const over = variants.map((variant) => {
                const result = beatAt(variant, entry.partial);
                return {...result, 'units': units(result.frequency, result.beat, entry.beat)};
            });
            const beats = over.map((result) => result.beat), all = over.map((result) => result.units);
            return {
                'label': `${label}: the model's ${centre.beat.toFixed(3)} Hz (${Math.min(...beats).toFixed(3)} - ` +
                `${Math.max(...beats).toFixed(3)} over the unknowns' ends)`,
                'measured': entry.beat, 'model': centre.beat, 'units': all[0], 'unitsRange': [Math.min(...all), Math.max(...all)],
                'rangeUnits': [-1, 1].map((side) => units(
                    centre.frequency, centre.beat, entry.beat + side * entry.readError
                )), 'error': `x${(centre.beat / entry.beat).toFixed(2)}`
            };
        });
    },
    'inharmonicity': (bench, under) => {
        const setup = setupOf(bench, under);
        const str = stringConstants(setup, bench.measured.string);
        const {f0} = str;
        return [{'label': 'B', 'measured': bench.measured.B, 'model': str.B, 'units': benchmarkUnits(
            'inharmonicity', {'model': str.B, 'measured': bench.measured.B, f0}, thresholds
        ),
            'error': `B ${((str.B / bench.measured.B - 1) * 100).toFixed(1)}%`, 'rangeUnits': null}];
    },
    'circuit': (bench, under) => {
        const analog = (load) => circuitAnalog(under, load);
        return bench.measured.cases.map((entry) => {
            const circuit = analog({'R': entry.R, 'C': entry.C});
            const h0 = Math.hypot(...circuitResponse(circuit, 0));
            const level = 20 * Math.log10(Math.hypot(...circuitResponse(circuit, entry.f)) / h0);
            return {
                'label': entry.label, 'measured': entry.peak, 'model': level,
                'units': benchmarkUnits('level', level - entry.peak, thresholds),
                'error': `${(level - entry.peak).toFixed(1)} dB`, 'rangeUnits': null
            };
        });
    },
    // One guitar plucked lightly and strongly (the instrument under test, set as the paper's): each third-octave band's
    // rise, less the fundamental's, against the measured
    'dynamics': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        // The setup's unknowns: the two plucks' forces, and the rest the instrument's constants, set as the setup's
        const unknowns = Object.fromEntries(
            bench.setupUncertain.map((unknown) => [unknown.name, setupOverrides[unknown.name] ?? unknown.value])
        );
        const {light: lightForce, strong: strongForce, ...constants} = unknowns;
        const forces = {'light': lightForce, 'strong': strongForce};
        const setup = under.with({'overrides': {...bench.overrides, ...constants}});
        // Each third-octave band's level over the note, as an analyzer gives it (its energy - strike.js's bands)
        const centres = [data.fundamental.band, ...data.cases.map((entry) => entry.band)];
        const bandsOf = (force) => {
            const {samples} = renderNote(setup, data.string, data.fret, null, {force, 'seconds': data.seconds, contactResolution});
            const levels = bands(samples, 44100, 0, data.seconds, centres);
            return (band) => levels[centres.indexOf(band)];
        };
        const light = bandsOf(forces.light), strong = bandsOf(forces.strong);
        const how = `plucked with ${forces.light} N and ${forces.strong} N`;
        const rise = (band) => strong(band) - light(band);
        const fundamental = rise(data.fundamental.band), measuredFundamental = data.fundamental.strong - data.fundamental.light;
        return data.cases.map((entry) => {
            const measured = entry.strong - entry.light - measuredFundamental, model = rise(entry.band) - fundamental;
            return {'label': `${entry.band} Hz (the fundamental: measured +${measuredFundamental.toFixed(1)}, model +` +
                `${fundamental.toFixed(1)} dB; ${how})`, measured, model,
                'units': benchmarkUnits(
                    'partialLevel', model - measured, thresholds
                ), 'error': `${(model - measured).toFixed(1)} dB`, 'rangeUnits': null};
        });
    },
    // A pluck's release seen through the string, near its middle: the edges of its velocity's square wave. What the
    // release leaves on the string is its free edges' width (the first edge after the release - 90% to -90% of the
    // plateau, at the edge's steepest slope, which ringing doesn't fool); the first step's rise (10% to 90%) includes the
    // pick's slipping off, which the model's release (from rest) hasn't - it's information. The error: the audible
    // difference between the setup's note (its velocity there) at the model's release time and at the one whose free
    // edge is the measured.
    'release': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const {velocity, shape, matching, units} = releaseNotes(bench, setup);
        const releaseTime = setup.value('releaseTime');
        const model = shape(velocity(releaseTime));
        const matched = matching(data.edge);
        const ms = (seconds) => `${(seconds * 1e3).toFixed(2)} ms`;
        return [{'label': `the first free edge (the release's first rise: measured ${ms(data.rise)}, model ${ms(model.rise)} - ` +
            `with the pick's slip); the release time that matches: ${ms(matched)}`,
            'measured': data.edge * 1e3, 'model': model.edge * 1e3, 'error': `release ${ms(releaseTime)} - its edge ` +
            `${ms(model.edge)} against ${ms(data.edge)}`,
            'units': units(releaseTime, matched), 'rangeUnits': data.edgeRange.map((limit) => units(releaseTime, matching(limit)))}];
    },
    // The plectrum's pluck, like for like: the string's velocity beside its middle as the pick (the plectrum part - its
    // mechanics, set as the paper's mechanism) lets it go, read as the release benchmark reads it (its first rise, and
    // its first free edge). The error: the audible difference between the notes whose raised-cosine releases leave the
    // model's free edge and the measured one.
    'plectrum': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        // The mechanism's angle and depth: those that give the measured detachment (plectrum.js), for this setup
        const given = setupOf(bench, under, setupOverrides);
        const fit = fitPluck(given, data, {'angle': given.value('pickAngle'), 'depth': given.value('pickDepth').mf});
        const setup = given.with({'overrides': {'pickAngle': fit.angle}});
        const {modes, 's': str, 'L': length} = noteModes(setup, 0, 0);
        const pluck = plectrumPluck(setup, str, modes, length, length / 2, fit.depth, {'pickProbe': data.position});
        // Its velocity there (y - across, as Fig. 14's horizontal), on the pick and then free, at 100 kHz from the
        // force's peak (the release's start - the release benchmark's time 0)
        const yModes = modes.map((mode, mx) => [mode, mx]).filter(([mode]) => mode.direction === 'y');
        const phi = yModes.map(([mode]) => Math.sin(mode.k * data.position));
        const free = (time) => yModes.reduce((sum, [mode, mx], yx) => {
            const qq = pluck.q[mx], vv = pluck.v[mx], decay = Math.exp(-mode.sigma * time);
            const co = Math.cos(mode.omega * time), si = Math.sin(mode.omega * time);
            return sum + phi[yx] * decay * (vv * co - (mode.omega * qq + mode.sigma * (vv + mode.sigma * qq) / mode.omega) * si);
        }, 0);
        const onPick = pluck.probe.vy.length, onString = [...pluck.probe.vy, free(0)];
        const at = (time) => {
            const step = time / pluck.dt;
            if (step >= onPick) { return free(time - onPick * pluck.dt); }
            const kx = Math.max(0, Math.floor(step));
            return onString[kx] + (onString[kx + 1] - onString[kx]) * (step - kx);
        };
        const start = pluck.peak * pluck.dt;
        const samples = Float64Array.from(
            {'length': Math.round(data.seconds * data.sampleRate)}, (unused, kx) => at(start + kx / data.sampleRate)
        );
        const {shape, matching, units} = releaseNotes(bench, setup.with({'off': ['plectrum']}));
        const model = shape(samples);
        const matchedModel = matching(model.edge), matched = matching(data.edge);
        const ms = (seconds) => `${(seconds * 1e3).toFixed(2)} ms`;
        return [{'label': `the first free edge (the release's first rise: measured ${ms(data.rise)}, model ${ms(model.rise)}; ` +
            `the detachment: measured ${data.force} N at ${data.direction} degrees, model ${pluck.force.toFixed(3)} N at ` +
            `${pluck.direction.toFixed(1)} - its angle ${fit.angle.toFixed(1)}, its depth ${(fit.depth * 1e3).toFixed(3)} mm); ` +
            `the raised-cosine releases that match: the model's ${ms(matchedModel)}, the measured ${ms(matched)}`,
            'measured': data.edge * 1e3, 'model': model.edge * 1e3, 'error': `its edge ${ms(model.edge)} against ${ms(data.edge)}`,
            'units': units(matchedModel, matched), 'rangeUnits': data.edgeRange.map((limit) => units(matchedModel, matching(limit)))}];
    },
    // A string striking obstacles, like for like: each case's pluck (its held displacement), rendered and described as the
    // measurement is (strike.js) - the glide (each time's fundamental re its own late one; its error the largest, in
    // Hz re the glide's threshold, 0.1 ERB) and each band's change from the first case, less the fundamental band's
    'strike': (bench, under, setupOverrides = {}) => strikeCases(bench, setupOf(bench, under, setupOverrides)),
    // A plucked string's pitch over time: its fundamental traced (strike.js), relative to its own late one - each time's
    // difference from the measurement's, in Hz, in glide thresholds (0.1 ERB)
    'glide': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const [render] = strikeRenders({...bench, 'measured': {...data, 'cases': [{'amplitude': data.amplitude}]}}, setup);
        const bend = glide(render.samples, 44100, data.guess, data.glideTimes);
        const cents = (relative) => 1200 * Math.log2(1 + relative);
        const erb = 24.7 * (4.37 * data.analysis.reference / 1000 + 1);
        return data.glideTimes.map((time, tx) => {
            const measured = cents(data.analysis.glide[tx]), model = cents(bend.relative[tx]);
            const hz = Math.abs(bend.relative[tx] * bend.reference - data.analysis.glide[tx] * data.analysis.reference);
            return {'label': `${(time * 1e3).toFixed(0)} ms (cents re the fundamental at 0.6 - 0.9 s)`, measured, model,
                'error': `${(model - measured).toFixed(2)} cents`, 'units': hz / erb / thresholds.glide.value, 'rangeUnits': null};
        });
    },
    // The frets' friction on the in-plane motion, like for like: a string over a point obstacle that touches it at rest,
    // plucked aside and along the obstacle - its in-plane displacement's rms in windows, at the sensor: the time by
    // which it has fallen to each level of its first window's (between the windows' centres), a decay time's error
    'friction': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        const setup = setupOf(bench, under, setupOverrides);
        const str = stringConstants(setup, data.string), at = setup.value('pluckPosition');
        const force = Math.SQRT2 * data.amplitude * str.tension * str.length / (at * (str.length - at));
        const note = renderNote(setup, data.string, 0, null, {
            'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'output': 'sideways', contactResolution, force,
            'seconds': data.window * data.rms.length, 'obstacles': data.obstacles, 'contactStiffness': data.contactStiffness,
            'contactExponent': data.contactExponent
        });
        const size = Math.round(data.window * 44100);
        const model = data.rms.map((unused, wx) => Math.sqrt(
            note.samples.slice(wx * size, (wx + 1) * size).reduce((sum, value) => sum + value * value, 0) / size
        ));
        const fall = (series, level) => {
            const wx = series.findIndex((value) => value <= level * series[0]);
            return wx === -1 ? null : (wx - 0.5 + (series[wx - 1] - level * series[0]) / (series[wx - 1] - series[wx])) * data.window;
        };
        const percent = (series) => series.map((value) => (100 * value / series[0]).toFixed(0)).join(' ');
        return data.levels.map((level, lx) => {
            const measured = fall(data.rms, level), time = fall(model, level) ?? data.window * data.rms.length;
            return {'label': `the in-plane motion's fall to ${(100 * level).toFixed(0)}% (ms)` +
                `${lx ? '' : ` - its rms by a period (${(data.window * 1e3).toFixed(1)} ms), % of the first: measured ` +
                    `${percent(data.rms)}; the model ${percent(model)}`}`,
                'measured': measured * 1e3, 'model': time * 1e3, 'error': `decay time x${(time / measured).toFixed(2)}`,
                'units': benchmarkUnits('decay', measured / time, thresholds), 'rangeUnits': null};
        });
    },
    // An isolated plain wire's partials (the plain strings' loss's check - plainloss.js): each band's mean T30 - the
    // wire's air friction, its bending loss (derived, at the instrument's friction angle and steel), and its supports'
    // loss (fitted to it - the wire's own), at the tension its inharmonicity gives
    'wire': (bench, under) => {
        const value = Object.assign(
            (name) => under.value(name), {'range': (name) => under.spec.parts.plainLoss.constants[name].uncertainty.range}
        );
        const {str, compliance} = fitPlainLoss(bench, value);
        const t30 = (frequency) => {
            const {air, bending, supports} = wireRates(str, value, frequency, under.value('plainLossAngle'), compliance);
            return 3 * Math.LN10 / 2 / (air + bending + supports);
        };
        const edges = [150, 300, 600, 1200, 2400, 4800, 8000];
        const cases = [];
        edges.slice(0, -1).forEach((low, bx) => {
            const inBand = bench.measured.points.filter(([frequency]) => frequency >= low && frequency < edges[bx + 1]);
            const mean = (pick) => Math.exp(inBand.reduce((sum, pair) => sum + Math.log(pick(pair)), 0) / inBand.length);
            const measured = mean(([, time]) => time), model = mean(([frequency]) => t30(frequency));
            const ratio = measured / model;
            cases.push({'label': `${low} - ${edges[bx + 1]} Hz (${inBand.length} partials)`, measured, model,
                'units': benchmarkUnits('decay', ratio, thresholds), 'rangeUnits': null, 'error': `decay rate x${ratio.toFixed(2)}`});
        });
        return cases;
    },
    // An assembled guitar's decays (a test - the guitar under test, set as the measurement): each curve's partials' T30
    // (one vertex per partial), against the model's fretboard-normal modes' - each band's mean (geometric). The
    // measured guitar is another build: its construction's choices that differ between builds - the neck's modes
    // (their frequencies moved together through their spread), the nut's fit, and the saddle's seating (each across its
    // range, BUILD_STEPS steps evenly in log) - are where any Strat's may be, and so is what stops its fretted curves'
    // strings (a capo's pad - the stopped end's absorption, across its range). One measured guitar is one build: each
    // guitar's curves (a curve's "guitar") are judged at one build for all of its bands - the builds under which the
    // most of its bands pass. A band passes if it passes under every build that ties for the most, fails if it fails
    // under every one, and is otherwise undecided; and whether it fails under every build of the whole spread is said.
    'decays': (bench, under, setupOverrides = {}) => {
        const data = bench.measured;
        const setup = under.with({'off': bench.off, 'overrides': {...bench.overrides, ...setupOverrides}});
        const spread = setup.spec.parts.neck.constants.neckModes.uncertainty.fields.frequency;
        const scales = Array.from({'length': SPREAD_STEPS}, (unused, kx) => 1 - spread + 2 * spread * kx / (SPREAD_STEPS - 1));
        // A build factor's steps (evenly in log across its range)
        const factorSteps = (name) => {
            const [lo, hi] = setup.constants().find((constant) => constant.name === name).uncertainty.range;
            return Array.from({'length': BUILD_STEPS}, (unused, kx) => +(lo * (hi / lo) ** (kx / (BUILD_STEPS - 1))).toPrecision(6));
        };
        const builds = [];
        for (const neck of scales) {
            for (const nutFit of factorSteps('nutFit')) {
                for (const saddleSeating of factorSteps('saddleSeating')) {
                    for (const stoppedEndAbsorption of factorSteps('stoppedEndAbsorption')) {
                        builds.push({neck, nutFit, saddleSeating, stoppedEndAbsorption});
                    }
                }
            }
        }
        const variants = builds.map(({neck, nutFit, saddleSeating, stoppedEndAbsorption}) => setup.with({'overrides': {
            ...(neck === 1 ? {} : {'neckModes': setup.value('neckModes').map((mode) => ({...mode, 'frequency': mode.frequency * neck}))}),
            nutFit, saddleSeating, stoppedEndAbsorption
        }}));
        const cases = [];
        for (const curve of data.curves) {
            const t30s = (inst) => {
                const {modes} = noteModes(inst, curve.string, curve.fret ?? 0);
                return new Map(modes.filter((mode) => mode.direction === 'z').map((mode) => [mode.n, 3 * Math.LN10 / 2 / mode.sigma]));
            };
            const centre = t30s(setup), others = variants.map(t30s);
            const pairs = [];
            curve.points.forEach(([frequency, measured], px) => {
                const number = px + 1;
                if (frequency < data.bands.at(-1) && centre.has(number)) {
                    pairs.push({'n': number, frequency, measured});
                }
            });
            data.bands.slice(0, -1).forEach((low, bx) => {
                const inBand = pairs.filter((pair) => pair.frequency >= low && pair.frequency < data.bands[bx + 1]);
                if (!inBand.length) { return; }
                const mean = (pick) => Math.exp(inBand.reduce((sum, pair) => sum + Math.log(pick(pair)), 0) / inBand.length);
                const measured = mean((pair) => pair.measured), model = mean((pair) => centre.get(pair.n));
                const ratio = measured / model;
                const unitsAt = others.map((t30) => benchmarkUnits('decay', measured / mean((pair) => t30.get(pair.n)), thresholds));
                cases.push({'label': `${curve.label}: ${low} - ${data.bands[bx + 1]} Hz (partials ${inBand[0].n} - ` +
                    `${inBand.at(-1).n})`, measured, model,
                    'units': benchmarkUnits('decay', ratio, thresholds), 'rangeUnits': null, unitsAt, 'guitar': curve.guitar,
                    'error': `decay rate x${ratio.toFixed(2)}`});
            });
        }
        const span = (list) => [Math.min(...list), Math.max(...list)];
        for (const guitar of new Set(cases.map((entry) => entry.guitar))) {
            const its = cases.filter((entry) => entry.guitar === guitar);
            const passes = builds.map((build, bx) => its.filter((entry) => entry.unitsAt[bx] <= 1).length);
            const best = builds.map((build, bx) => bx).filter((bx) => passes[bx] === Math.max(...passes));
            const chosen = best.map((bx) => builds[bx]);
            const ranges = Object.fromEntries(
                ['neck', 'nutFit', 'saddleSeating', 'stoppedEndAbsorption'].map((key) => [key, span(chosen.map((build) => build[key]))])
            );
            for (const entry of its) {
                const pass = best.filter((bx) => entry.unitsAt[bx] <= 1).length;
                entry.verdict = pass === best.length ? 'pass' : pass === 0 ? 'fail' : 'undecided';
                entry.build = {'count': best.length, 'of': builds.length, ranges, 'units': span(best.map((bx) => entry.unitsAt[bx])),
                    'least': Math.min(...entry.unitsAt)};
            }
        }
        return cases;
    },
    'flux': (bench, under) => {
        const {Delta} = under.value('pickupFluxLaw');
        return bench.measured.cases.map((entry) => {
            const gap = Delta + entry.d, steps = 4096;
            let r1 = 0, i1 = 0, r2 = 0, i2 = 0;
            for (let step = 0; step < steps; step++) {
                const ph = 2 * Math.PI * step / steps, place = entry.amplitude * Math.sin(ph), speed = entry.amplitude * Math.cos(ph);
                const emf = speed * (gap / (gap - place)) ** 2;
                r1 += emf * Math.cos(ph); i1 += emf * Math.sin(ph); r2 += emf * Math.cos(2 * ph); i2 += emf * Math.sin(2 * ph);
            }
            const level = 20 * Math.log10(Math.hypot(r2, i2) / Math.hypot(r1, i1));
            return {'label': `${(entry.amplitude * 1e3).toFixed(2)} mm at ` +
                `${(entry.d * 1e3).toFixed(1)} mm`, 'measured': entry.level, 'model': level,
                'units': benchmarkUnits(
                    'partialLevel', level - entry.level, thresholds
                ), 'error': `${(level - entry.level).toFixed(1)} dB`, 'rangeUnits': null};
        });
    }
};

// A strike benchmark's renders - each case's displacement at the sensor (m), its force set so that it holds the case's
// displacement at the pluck point (the stretched string's, two corrections), and the model's options - at the contact's
// converged resolution
function strikeRenders(bench, setup, options = {}) {
    const data = bench.measured;
    const str = stringConstants(setup, data.string);
    const at = setup.value('pluckPosition'), length = str.length * 2 ** (-data.fret / 12);
    const base = {
        'noCircuit': true, 'noNonlinear': true, 'noAperture': true, 'direction': 'z', 'output': 'displacement',
        contactResolution, ...options
    };
    return data.cases.map((entry) => {
        let force = entry.amplitude * str.tension * length / (at * (length - at));
        for (let pass = 0; pass < 2; pass++) {
            const held = renderNote(setup, data.string, data.fret, null, {...base, force, 'seconds': 1 / 44100}).static.deflection;
            force *= entry.amplitude / Math.abs(held);
        }
        return renderNote(setup, data.string, data.fret, null, {...base, force, 'seconds': data.seconds});
    });
}

// The ensemble's realizations of a strike benchmark's setup: each fret's height moved by up to the jitter (seeded - the
// first is the setup's own)
function strikeEnsemble(bench, setup) {
    const data = bench.measured;
    let seed = 12345;
    const random = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
    };
    const profile = setup.value('fretProfile');
    return Array.from({'length': data.realizations}, (unused, rx) => setup.with({'overrides': {
        'fretProfile': profile.map(([xx, gap]) => [xx, gap + (rx === 0 ? 0 : (2 * random() - 1) * data.profileJitter)])
    }}));
}

function strikeCases(bench, setup) {
    const data = bench.measured;
    const sampleRate = 44100;
    const describeCase = (samples) => {
        const bend = glide(samples, sampleRate, data.guess, data.glideTimes);
        return {
            'reference': bend.reference, 'glide': bend.relative,
            'bands': bands(samples, sampleRate, data.bandSpan[0], data.bandSpan[1], data.bandCentres)
        };
    };
    // Each realization's quantities: per case after the first, its glide's first plateau, its glide's mean after it (%),
    // and its bands' changes from the first case, less the fundamental band's (dB)
    const [first, ...rest] = data.cases.map((entry) => entry.name);
    const quantities = (described) => Object.fromEntries(rest.map((name) => {
        const own = described[name], base = described[first];
        return [name, {
            'plateau': own.glide[0] * 100,
            'mean': own.glide.slice(1).reduce((sum, value) => sum + value, 0) / (own.glide.length - 1) * 100,
            'reference': own.reference,
            'bands': own.bands.map((level, bx) => level - base.bands[bx] - (own.bands[0] - base.bands[0]))
        }];
    }));
    const measured = quantities(data.analysis);
    const ensemble = strikeEnsemble(bench, setup).map((variant) => {
        const renders = strikeRenders(bench, variant);
        return quantities(Object.fromEntries(data.cases.map((entry, cx) => [entry.name, describeCase(renders[cx].samples)])));
    });
    const out = [];
    const compare = (label, name, get, units) => {
        const values = ensemble.map((realization) => get(realization[name]));
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        const low = Math.min(...values), high = Math.max(...values), value = get(measured[name]);
        out.push({'label': `${name}: ${label} (the ensemble ${low.toFixed(1)} to ${high.toFixed(1)})`, 'measured': value, 'model': mean,
            'error': `${(mean - value).toFixed(1)}`, 'units': units(mean - value), 'rangeUnits': [
                units(low - value), units(high - value)
            ]});
    };
    for (const name of rest) {
        const {reference} = measured[name];
        const glideUnits = (percent) => (
            Math.abs(percent / 100 * reference) / (24.7 * (4.37 * reference / 1000 + 1)) / thresholds.glide.value
        );
        compare(`the glide's first plateau, at ${(data.glideTimes[0] * 1e3).toFixed(0)} ms (%)`, name, (each) => each.plateau, glideUnits);
        compare(
            `the glide's mean, ${(data.glideTimes[1] * 1e3).toFixed(0)} - ` +
            `${(data.glideTimes[data.glideTimes.length - 1] * 1e3).toFixed(0)} ms (%)`,
            name, (each) => each.mean, glideUnits
        );
        data.bandCentres.forEach((centre, bx) => {
            if (bx > 0) {
                compare(`${centre} Hz's change over ${first}, less ${data.bandCentres[0]} Hz's (dB)`, name, (each) => each.bands[bx],
                    (dB) => benchmarkUnits('partialLevel', dB, thresholds));
            }
        });
    }
    return out;
}

export function runBenchmark(bench, under, setupOverrides = {}) {
    // (a loud regime's benchmark plays the instrument with its frets on)
    const all = EVALUATORS[bench.kind](bench, bench.regime === 'c' ? under.with({'on': ['frets']}) : under, setupOverrides);
    // (a case outside the model's validated range, or whose quantity isn't stated, is recorded - not judged)
    const RECORDED = ['out of range', 'not judged'];
    const cases = all.filter((entry) => !RECORDED.includes(entry.verdict));
    const within = cases.filter((entry) => entry.units <= 1).length;
    // A case the measurement can't decide: its own interval reaches beyond the threshold, and the model is inside it
    // A case's verdict. Over the paper's unstated quantities (a case's unitsRange): it passes only if it's within the
    // threshold across their whole range, fails only if it's beyond it across the whole range, and is undecided
    // otherwise - not evidence. Without them: within (or within another build's spread) passes; beyond it fails,
    // unless the measurement's own interval reaches the model (undecided).
    for (const entry of cases.filter((other) => !other.verdict)) {
        if (entry.unitsRange) {
            entry.verdict = entry.unitsRange[1] <= 1 ? 'pass' : entry.unitsRange[0] > 1 ? 'fail' : 'undecided';
        } else if (entry.units <= 1) {
            entry.verdict = 'pass';
        } else {
            entry.verdict = entry.rangeUnits && entry.rangeUnits.some((limit) => limit >= entry.units) ? 'undecided' : 'fail';
        }
    }
    const verdicts = (verdict) => cases.filter((entry) => entry.verdict === verdict).length;
    const undecided = verdicts('undecided');
    // (an assembled guitar's test: each guitar's builds)
    const builds = cases.some((entry) => entry.build)
        ? Object.fromEntries(
            [...new Set(cases.map((entry) => entry.guitar))].map((guitar) => [guitar, cases.find((other) => other.guitar === guitar).build])
        )
        : null;
    const sorted = cases.map((entry) => entry.units).sort((one, other) => one - other);
    const recorded = all.length - cases.length;
    return {'cases': all, within, undecided, 'passed': verdicts('pass'), 'failed': verdicts('fail'), builds,
        'count': cases.length, ...(recorded ? {recorded} : {}),
        'median': sorted[sorted.length >> 1], 'worst': sorted[sorted.length - 1]};
}
