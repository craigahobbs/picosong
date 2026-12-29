// A voiced bar instrument's structure - the physics that its voicing doesn't change, computed once by the research
// solvers (bar.js's beam and contact, bem.js's radiation, parts.js's mallets and resonator walls) and written to
// measure/bars/data/<instrument>.json, which the voicing page (measure/bars/page/voicing.js) and the instrument's pipeline
// (voice.js) read. For each note: its bar's bending modes (each one's frequency ratio, its shape at the strike, and its
// radiated power at a modal velocity of 1), its strike at pp, mf, and ff (its contact time, and its force's pulse - its
// impulse and its shape), its strike noise's radiation (each third-octave band's, per unit of the force's spectrum - the
// mallet's head moving, and the bar's recoil), and a resonated instrument's resonator (the boundary element method's
// impedances between the bar's fundamental and the resonator's air plug, the plug's masses, and its losses).
//
// It also prints the voicing's starting values - physics' (measure/bars/voiced.js names the controls): the ring, from the
// steel's loss and the radiation's (no support's loss - nothing derives it); the upper tones' damping, fitted to the
// same; the hardness, the contact's; the tone balance and the noise, 0 (as the bar radiates them); the noise's length,
// the contact's and its bands'; and the resonator's strength, 1 (its mouth at its published distance), and its tuning, a
// little sharp (a maker's practice - see constants.js). A control whose sound is published is set from its measurement
// instead (constants.js says which).
//
// The radiation's solves are kept in bem.json, as the only slow step (minutes) - the instruments' pipeline doesn't need
// them.
//
// usage: node structure.js
import {bendingModes, hertzConstant, strike, tunedLength} from './bar.js';
import {rigidMallet, shaftMallet, sphereResistance, thermoelasticLoss, wallLosses} from './parts.js';
import {runScript, scriptContext} from '../script.js';
import {bemSolver} from './bem.js';
import {noteFrequency} from '../dsp.js';
import {value} from './constants.js';
import {writeFileSync} from 'node:fs';

const ELEMENTS = 50;
const TONE_MAX = 19000;
const SHAPE_POINTS = 32;
const BAND_POINTS = 6;
const DB_PER_NEPER = 20 * Math.log10(Math.E);
const bandCenter = (band) => 25 * 2 ** (band / 3);
const panelSize = (frequency, c0) => Math.min(0.004, c0 / frequency / 6);
const p6 = (number) => Number(number.toPrecision(6));
const range = (low, high) => Array.from({'length': high - low + 1}, (unused, ix) => low + ix);

const air = value('air');
const steel = value('steel');
const thermal = value('steelThermal');


// The steel's loss factor at a frequency, in a bar this deep - the measured steel's (its beams' thermoelastic loss
// taken out), and the bar's own thermoelastic loss
function steelLoss(frequency, thickness) {
    const points = value('steelLoss');
    const at = Math.min(Math.max(Math.log(frequency), Math.log(points[0][0])), Math.log(points.at(-1)[0]));
    const ix = Math.max(1, points.findIndex(([measuredAt]) => Math.log(measuredAt) >= at));
    const [[f0, l0], [f1, l1]] = [points[ix - 1], points[ix]];
    const measured = l0 + (l1 - l0) * (at - Math.log(f0)) / (Math.log(f1) - Math.log(f0));
    return measured - thermoelasticLoss(steel, thermal, 0.006, frequency) + thermoelasticLoss(steel, thermal, thickness, frequency);
}


// The instruments - their bars, their strikes, and their resonators
const SPECS = {
    'glockenspiel': () => {
        const head = value('glockenspielMalletHead');
        const mallet = shaftMallet(
            head, value('malletShaft'), {'law': 'hertz', 'K': hertzConstant(head, steel)}, value('malletGrip'), value('hand')
        );
        return {
            'notes': range(79, 108), 'section': () => value('glockenspielBar'), 'strikeAt': value('glockenspielStrike'),
            'speeds': value('glockenspielSpeeds'), 'mallet': () => mallet, 'head': () => head, 'resonator': null
        };
    },
    'celesta': () => ({
        'notes': range(48, 108), 'section': value('celestaBar'), 'strikeAt': value('celestaStrike'), 'speeds': value('hammerSpeeds'),
        'mallet': (note) => rigidMallet(value('celestaHammer')(note), {'law': 'felt', ...value('hammerFelt')(note)}),
        'head': (note) => value('celestaHammer')(note),
        'resonator': {...value('celestaResonator'), 'box': value('celestaBox'), 'tuning': 40}
    })
};


// A resonator's terms at its bar's fundamental - its box (closed, wooden, its slot under the bar) by the boundary element
// method: the bar's and the slot's impedances (each [re, im]), the plug's own mass (its neck's and its inner end's), and
// its losses (its neck's viscous boundary layer, and its walls' - at its starting tuning)
function resonatorTerms(solver, res, bar, mode) {
    const omega = 2 * Math.PI * mode.frequency;
    const tuned = 2 ** (res.tuning / 1200);
    const mouth = res.mouth(bar);
    const area = mouth.length * mouth.width;
    const size = Math.min(panelSize(mode.frequency, air.c0), mouth.width / 4);
    const coarse = Math.min(0.01, air.c0 / mode.frequency / 6);
    const {walls} = res.box;
    const boxOf = (volume) => {
        const inner = {'length': res.box.length * bar.length, 'width': res.box.width * bar.width};
        inner.depth = volume / (inner.length * inner.width);
        return {inner, 'outer': {'length': inner.length + 2 * walls, 'width': inner.width + 2 * walls, 'depth': inner.depth + 2 * walls}};
    };
    const solve = (volume) => {
        const {outer} = boxOf(volume);
        const geometry = {'length': bar.length, 'width': bar.width, 'depth': bar.thickness, 'plane': null, mouth,
            'box': {
                'length': outer.length, 'width': outer.width, 'depth': outer.depth, 'top': -bar.thickness / 2 - res.gap,
                'panel': coarse
            }};
        return solver.impedances(geometry, mode.frequency, size, 1, [{'bar': mode.shape, 'mouth': 0}, {'bar': () => 0, 'mouth': 1}]);
    };
    const inner = solver.impedances({'length': bar.length, 'width': bar.width, 'depth': bar.thickness, 'plane': -100, mouth},
        mode.frequency, size, 1, [{'bar': () => 0, 'mouth': 1}]);
    const plugMass = air.rho0 * area * res.neck - inner[0][0][1] / omega;
    const volumeFor = (impedance) => (
        air.rho0 * air.c0 ** 2 * area * area / ((omega * tuned) ** 2 * (plugMass - impedance[1][1][1] / omega))
    );
    // the box's depth depends on its volume, which depends a little on the box's outside - solved twice
    const volume = volumeFor(solve(volumeFor(solve(air.rho0 * air.c0 ** 2 * area * area / (omega * omega * 3 * plugMass)))));
    const impedance = solve(volume);
    const wall = wallLosses(air, {'wood': res.box.wood, 'thickness': walls}, boxOf(volume).inner, area, volume, mode.frequency * tuned);
    const viscous = 2 * (mouth.length + mouth.width) * res.neck * Math.sqrt(omega * air.rho0 * air.mu / 2);
    return {
        'z00': impedance[0][0].map(p6), 'z01': impedance[0][1].map(p6), 'z11': impedance[1][1].map(p6),
            'plugMass': p6(plugMass), 'viscous': p6(viscous),
        'wall': p6(wall), 'tuned': p6(tuned), 'volume': p6(volume)
    };
}


// A note's structure, and its physics' fades (the steel's and the radiation's - for the starting voicing)
function noteStructure(solver, spec, note) {
    const frequency = noteFrequency(note);
    const bar = {...steel, ...spec.section(note), 'length': 0};
    bar.length = tunedLength(bar, frequency, ELEMENTS);
    const free = bendingModes(bar, ELEMENTS);
    const elastic = free.slice(2).filter((mode) => mode.frequency < TONE_MAX);
    const at = spec.strikeAt * bar.length;
    const geometry = {'length': bar.length, 'width': bar.width, 'depth': bar.thickness, 'plane': null, 'mouth': null};

    // the modes - each one's radiated power, and its fade (the steel's loss and the radiation's)
    const modes = elastic.map((mode) => {
        const radiation = solver.power(geometry, mode.shape, mode.frequency, panelSize(mode.frequency, air.c0));
        const loss = steelLoss(mode.frequency, bar.thickness) + radiation / (Math.PI * mode.frequency);
        return {mode, radiation, 'fade': -DB_PER_NEPER * Math.PI * mode.frequency * loss};
    });

    // the strike at each dynamic - its contact, and its force's pulse
    const mallet = spec.mallet(note);
    const lossy = free.map((mode) => ({...mode, 'loss': steelLoss(Math.max(mode.frequency, 1), bar.thickness)}));
    const strikes = spec.speeds.map((speed) => {
        const {force, dt, contact} = strike(lossy, at, mallet(speed));
        const impulse = force.reduce((sum, newtons) => sum + newtons * dt, 0);
        const shape = Array.from({'length': SHAPE_POINTS}, (unused, ix) => {
            const [from, to] = [Math.floor(ix * force.length / SHAPE_POINTS), Math.floor((ix + 1) * force.length / SHAPE_POINTS)];
            return force.slice(from, Math.max(to, from + 1)).reduce((sum, newtons) => sum + newtons, 0) * dt / impulse;
        });
        return {contact, 'pulse': {'impulse': p6(impulse), 'shape': shape.map(p6)}};
    });

    // the noise's radiation - each band's, per unit of the force's spectrum squared: the head (a sphere, moving with the
    // force over its mass) and the bar's recoil (its rigid motion - its bounce and its rock - by the boundary element
    // method at every third band from 400 Hz, between them by their logarithms, and below as a compact body's)
    const head = spec.head(note);
    const freeRigid = free.slice(0, 2);
    const translate = (place) => freeRigid.reduce(
        (sum, mode) => sum + (mode.shape(place) + mode.shape(bar.length - place)) / 2 * mode.shape(at), 0
    );
    const rock = (place) => freeRigid.reduce(
        (sum, mode) => sum + (mode.shape(place) - mode.shape(bar.length - place)) / 2 * mode.shape(at), 0
    );
    const solved = [12, 15, 18, 21, 24, 27, 29].map((band) => {
        const centre = bandCenter(band);
        return [band, ...[translate, rock].map((shape, ix) => {
            const [[zz]] = solver.impedances(geometry, centre, panelSize(centre, air.c0), ix === 0 ? 1 : -1, [{'bar': shape, 'mouth': 0}]);
            return Math.log(zz[0] / 2);
        })];
    });
    const recoilPower = (band) => {
        if (band <= 12) {
            const [[, translation, rotation]] = solved;
            const octaves = (band - 12) / 3;
            return Math.exp(translation + 4 * octaves * Math.LN2) + Math.exp(rotation + 6 * octaves * Math.LN2);
        }
        const ix = solved.findIndex(([edge]) => edge >= band);
        const [[b0, t0, r0], [b1, t1, r1]] = [solved[ix - 1], solved[ix]];
        const weight = (band - b0) / (b1 - b0);
        return Math.exp(t0 + weight * (t1 - t0)) + Math.exp(r0 + weight * (r1 - r0));
    };
    const noise = range(0, 29).map((band) => [band, ...Array.from({'length': BAND_POINTS}, (unused, ix) => {
        const bandAt = bandCenter(band) * 2 ** ((ix + 0.5) / BAND_POINTS / 3 - 1 / 6);
        const omega = 2 * Math.PI * bandAt;
        const headPart = 2 * sphereResistance(air, head.radius, bandAt) / (head.mass * omega) ** 2;
        const recoilPart = 4 * recoilPower(band) / (omega * omega);
        return p6((headPart + recoilPart) * air.rho0 * air.c0 / (4 * Math.PI));
    })]);

    const structure = {
        note, 'frequency': p6(frequency), 'length': p6(bar.length),
        'modes': modes.map(({mode, radiation}) => [p6(mode.frequency / frequency), p6(mode.shape(at)), p6(radiation)]),
        'contacts': strikes.map((struck) => p6(struck.contact)), 'pulses': strikes.map((struck) => struck.pulse), noise
    };
    if (spec.resonator) {
        structure.resonator = resonatorTerms(solver, spec.resonator, bar, elastic[0]);
    }
    return {structure, 'fades': modes.map(({mode, fade}) => [mode.frequency / frequency, fade])};
}


// The starting voicing - physics' (see this file's top)
function startingVoicing(name, spec, notes, middle) {
    const fit = (xs, ys) => {
        const mx = xs.reduce((sum, along) => sum + along) / xs.length;
        const my = ys.reduce((sum, up) => sum + up) / ys.length;
        let [sxy, sxx] = [0, 0];
        xs.forEach((along, ix) => {
            sxy += (along - mx) * (ys[ix] - my);
            sxx += (along - mx) ** 2;
        });
        return {'slope': sxy / sxx, 'at': (along) => my + sxy / sxx * (along - mx)};
    };
    // the ring - the fundamental's ring time's logarithm, fitted across the range
    const octaves = notes.map(({structure}) => (structure.note - middle) / 12);
    const ring = fit(octaves, notes.map(({fades}) => Math.log(60 / -fades[0][1])));
    // the upper tones' damping - each upper tone's fade over its fundamental's, against its ratio (logarithms, through the
    // origin) - the second to fifth modes
    let [sxy, sxx] = [0, 0];
    for (const {fades} of notes) {
        for (const [ratio, fade] of fades.slice(1, 5)) {
            sxy += Math.log(ratio) * Math.log(fade / fades[0][1]);
            sxx += Math.log(ratio) ** 2;
        }
    }
    // the noise's length - the middle note's at mf: each band lasts as long as its contact, or as its band's resonance
    // (1 / its width), whichever is longer - its energy-weighted mean (of their logarithms)
    const {structure} = notes.find((entry) => entry.structure.note === middle);
    const [, contact] = structure.contacts;
    let [weight, total] = [0, 0];
    for (const [band, ...points] of structure.noise) {
        const width = bandCenter(band) * (2 ** (1 / 6) - 2 ** (-1 / 6));
        const energy = points.reduce((sum, power) => sum + power, 0);
        const seconds = Math.max(contact, 1 / width);
        weight += energy * Math.log(60 * 2 * seconds / DB_PER_NEPER);
        total += energy;
    }
    const round = (number, step) => Math.round(number / step) * step;
    return {
        'instrument': name,
        'ring': Number(round(Math.exp(ring.at(0)), 0.1).toFixed(1)),
        'ringOctave': Number(round(Math.exp(ring.slope), 0.01).toFixed(2)),
        'upperDamping': Number(round(sxy / sxx, 0.01).toFixed(2)),
        'hardness': Number(round(contact * 1000, 0.01).toFixed(2)),
        'balance': 0,
        'balanceOctave': 0,
        'noise': 0,
        'noiseLength': Math.max(1, Math.round(1000 * Math.exp(weight / total))),
        ...(spec.resonator ? {'resonatorStrength': 1, 'resonatorTuning': spec.resonator.tuning} : {})
    };
}


export function main(args, context) {
    const {root, log} = scriptContext(context);
    const solver = bemSolver(`${root}/bars/bem.json`);
    for (const [name, specOf] of Object.entries(SPECS)) {
        const spec = specOf();
        const notes = spec.notes.map((note) => noteStructure(solver, spec, note));
        const middle = Math.round((spec.notes[0] + spec.notes.at(-1)) / 2);
        const structure = {
            'instrument': name, middle, 'resonator': spec.resonator !== null, 'toneScale': p6(2 * air.rho0 * air.c0 / (4 * Math.PI)),
            'notes': notes.map((note) => note.structure)
        };
        writeFileSync(`${root}/bars/data/${name}.json`, `${JSON.stringify(structure)}\n`);
        log(name, 'starting voicing (physics):', JSON.stringify(startingVoicing(name, spec, notes, middle)));
    }
    solver.save();
}
runScript(import.meta, main);
