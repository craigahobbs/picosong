// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {
    bridgeAdmittance, byGauge, circuitAnalog, circuitDigital, circuitResponse, contactLaw, contactLimitOf, contactResolution, decimate,
    fretObstacles, handRatio, inPlaneExtension, magnetDeflection,
    magnetForce, magnetPulls, modeTurn, modelSampleRate, modelValues, neckAdmittance, neckModes, noteModes, pickModes, pickupSensitivity,
    plectrumDepth, plectrumFrets, plectrumPluck,
    renderNote, responseGain,
    stoppedEndRate, stringConstants, stringModelFingering, stringModelInstrument, stringModelPluck, stringModelVoicing,
    zenerAngle
} from '../lib/instruments/stringModel.js';
import {strict as assert} from 'node:assert';
import {electricGuitarModel} from '../lib/instruments/electricGuitarModel.js';
import test from 'node:test';


// The modeled electric guitar's data, and its values - without its contact limits, so that the engine's tests pluck at
// any force (the limits, and the refusal of a pluck beyond them, are tested on their own)
const {data} = electricGuitarModel;
const limitNames = ['contactLimit', 'contactLimitPlayed', 'contactLimitGesture'];
const unlimited = {...data, 'values': Object.fromEntries(Object.entries(data.values).filter(([name]) => !limitNames.includes(name)))};
const inst = modelValues(unlimited);

// A model with its parts switched (on, or off)
const switched = (on, overrides = {}) => modelValues({...unlimited, 'on': {...data.on, ...on}}, overrides);

// A model with its nonlinear parts off, and no in-plane modes' coupling - the fastest
const plectrumOn = (overrides = {}) => switched({'plectrum': true}, overrides);

// The linear model
const linearOff = () => switched({'tensionModulation': false, 'pickupNonlinearity': false});

// A signal's RMS
const rms = (samples) => Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);


test('modelValues', () => {
    assert.equal(inst.has('steelDensity'), true);
    assert.equal(inst.has('unitWeight'), false);
    assert.equal(inst.has('openFrequency'), false);
    assert.equal(modelValues(unlimited, {'openFrequency': [200]}).has('openFrequency'), true);
    assert.equal(inst.on('neck'), true);
    assert.equal(inst.on('support'), false);
    assert.equal(modelValues(unlimited, {'pluckPosition': 0.1}).value('pluckPosition'), 0.1);
    assert.throws(() => inst.value('nothing'), {'message': 'strat: no constant nothing'});
});


test('stringConstants', () => {
    // A string's tension is its mass and its frequency's; its inharmonicity is its stiffness's
    const e2 = stringConstants(inst, 5);
    assert.equal(e2.wound, true);
    assert.equal(Math.abs(e2.f0 - 82.41) < 0.01, true);
    assert.equal(Math.abs(e2.tension - e2.mu * (2 * e2.length * e2.f0) ** 2) < 1e-9, true);
    assert.equal(e2.core < e2.outer, true);
    const e4 = stringConstants(inst, 0);
    assert.equal(e4.wound, false);
    assert.equal(e4.core, e4.outer);

    // A benchmark's string is its frequency's
    const bench = modelValues({...unlimited, 'values': {...unlimited.values, 'openFrequency': [200, 0, 0, 0, 0, 0]}});
    assert.equal(stringConstants(bench, 0).f0, 200);

    // A string is its gauge and its material: a plain string's mass and stretch are steel's, by its area; a wound
    // string's its maker's and its measured effective values by gauge, over its outer area
    const area = (str) => Math.PI * str.outer ** 2 / 4;
    assert.equal(Math.abs(e4.mu / (data.values.steelDensity * area(e4)) - 1) < 1e-12, true);
    assert.equal(Math.abs(e4.EA / (e4.E * area(e4)) - 1) < 1e-12, true);
    assert.equal(e4.E, data.values.plainModulus[0][1]);
    assert.equal(Math.abs(e2.mu / (data.values.woundDensity[2][1] * area(e2)) - 1) < 1e-12, true);
    assert.equal(Math.abs(e2.EA / (data.values.woundModulus[2][1] * area(e2)) - 1) < 1e-12, true);
    // A heavier gauge is heavier and stiffer - its tension higher at the same pitch
    const heavier = stringConstants(modelValues(unlimited, {'gauge': data.values.gauge.map((gauge) => gauge * 1.1)}), 0);
    assert.equal(Math.abs(heavier.mu / e4.mu - 1.21) < 1e-9, true);
    assert.equal(heavier.tension > e4.tension, true);
    // A setup's own measured mass and stretch (a benchmark's string)
    const measured = stringConstants(modelValues(unlimited, {'unitWeight': [1e-3], 'axialStiffness': [2e4]}), 0);
    assert.equal(measured.mu, 1e-3);
    assert.equal(measured.EA, 2e4);
});


test('byGauge', () => {
    // Linear between its rows, its end rows' beyond them; one row is every gauge's
    const table = [[1e-4, 10], [3e-4, 30]];
    assert.equal(byGauge(table, 0.5e-4), 10);
    assert.equal(byGauge(table, 2e-4), 20);
    assert.equal(byGauge(table, 5e-4), 30);
    assert.equal(byGauge([[1e-4, 7]], 5e-4), 7);
    assert.equal(byGauge([[1e-4, 1], [2e-4, 2], [3e-4, 4]], 2.5e-4), 3);
});


test('neckModes, neckAdmittance, bridgeAdmittance', () => {
    // Each of the neck's modes, in each direction - its peak at the nut is positive
    const modes = neckModes(inst, 5);
    assert.equal(modes.length, 2 * data.values.neckModes.length);
    assert.equal(modes.every((mode) => mode.peak >= 0), true);

    // The admittance at the nut peaks at a mode's frequency, and its conductance is its peak there
    const [first] = modes;
    const [conductance, susceptance] = neckAdmittance(modes, 'z', first.nutX, first.frequency);
    assert.equal(conductance > 0, true);
    assert.equal(Number.isFinite(susceptance), true);
    assert.deepEqual(bridgeAdmittance(inst, 0), [data.values.bridgeConductance, 0]);
});


test('neckModes, neckAdmittance - a tabulated mode', () => {
    // A computed mode's mass-normalized shape: its peak is 1 / (2 xi omega), and its conductance at resonance is its
    // shape squared times that - interpolated between its samples, and constant beyond its ends
    const table = {'from': 0, 'step': 0.1, 'values': [0, 1, 3]};
    const mode = {'name': 'bending 1', 'frequency': 100, 'damping': 0.01, table};
    const tabulated = modelValues({...unlimited, 'on': {...data.on, 'hand': false}}, {'neckModes': [mode]});
    const [tab] = neckModes(tabulated, 0);
    const peak = 1 / (2 * 0.01 * 2 * Math.PI * 100);
    assert.equal(Math.abs(tab.peak - peak) < 1e-12, true);
    for (const [position, shape] of [[0.05, 0.5], [0.15, 2], [-1, 0], [9, 3]]) {
        const [conductance] = neckAdmittance([tab], 'z', position, 100);
        assert.equal(Math.abs(conductance - shape ** 2 * peak) < 1e-9, true);
    }
});


test('handRatio', () => {
    // A mode's held damping over its free, by the hand's fret - between the measured frets, and the nearest beyond them
    const {frets, ratios} = data.values.handDamping;
    const table = ratios['bending 3'];
    assert.equal(handRatio(inst, 'bending 3', frets[0]), table[0]);
    assert.equal(handRatio(inst, 'bending 3', -1), table[0]);
    assert.equal(handRatio(inst, 'bending 3', 99), table[table.length - 1]);
    assert.equal(Math.abs(handRatio(inst, 'bending 3', (frets[1] + frets[2]) / 2) - (table[1] + table[2]) / 2) < 1e-12, true);

    // Its scale scales its excess over 1
    const half = modelValues(unlimited, {'handDamping': {...data.values.handDamping, 'scale': 0.5}});
    assert.equal(Math.abs(handRatio(half, 'bending 3', 0) - (1 + 0.5 * (table[0] - 1))) < 1e-12, true);

    // The hand damps the neck's modes, and lowers their peaks; without it, the neck is free
    const held = neckModes(inst, 5, 12), free = neckModes(switched({'hand': false}), 5, 12);
    for (const [ix, mode] of held.entries()) {
        const ratio = handRatio(inst, mode.name, 12);
        assert.equal(Math.abs(mode.damping / free[ix].damping - ratio) < 1e-12, true);
        assert.equal(Math.abs(free[ix].peak / mode.peak - ratio) < 1e-9, true);
    }

    // The nut's peaks were measured held - without the measurement's hand, they're free as measured
    const values = Object.fromEntries(Object.entries(unlimited.values).filter(([name]) => name !== 'nutPeakHandFret'));
    const asMeasured = neckModes(modelValues({...unlimited, values, 'on': {...data.on, 'hand': false}}), 0);
    const bending3 = (modes) => modes.find((mode) => mode.name === 'bending 3' && mode.direction === 'z');
    const ratio = handRatio(inst, 'bending 3', data.values.nutPeakHandFret);
    assert.equal(Math.abs(bending3(neckModes(switched({'hand': false}), 0)).peak / bending3(asMeasured).peak - ratio) < 1e-9, true);
});


test('noteModes', () => {
    // Each partial in two directions, its losses summed
    const {modes, 'L': vibrating} = noteModes(inst, 0, 12);
    assert.equal(Math.abs(vibrating - data.values.length[0] / 2) < 1e-12, true);
    assert.deepEqual(modes.slice(0, 2).map((mode) => [mode.n, mode.direction]), [[1, 'z'], [1, 'y']]);
    for (const mode of modes) {
        assert.equal(Math.abs(mode.sigma - Object.values(mode.losses).reduce((sum, loss) => sum + loss, 0)) < 1e-12, true);
        assert.equal(mode.frequency <= 18000 * 1.01, true);
    }

    // The exact cases' options
    assert.equal(noteModes(inst, 5, 0, {'noLoss': true}).modes.every((mode) => mode.sigma === 0), true);
    assert.equal(noteModes(inst, 5, 0, {'uniformLoss': 2}).modes.every((mode) => mode.sigma === 2), true);
    const airOnly = noteModes(inst, 5, 0, {'lossOnly': 'air'}).modes;
    assert.equal(airOnly.every((mode) => mode.sigma === mode.losses.air), true);
    const ideal = noteModes(inst, 0, 0, {'noStiffness': true, 'noShift': true}).modes;
    assert.equal(Math.abs(ideal[2].frequency / ideal[0].frequency - 2) < 1e-9, true);

    // Parts off - no air, no internal loss, no joints
    const bare = switched({'air': false, 'plainLoss': false, 'woundLoss': false, 'bridge': false, 'neck': false, 'nut': false});
    assert.equal(noteModes(bare, 0, 0).modes.every((mode) => mode.sigma === 0), true);
    assert.equal(noteModes(bare, 5, 0).modes.every((mode) => mode.sigma === 0), true);

    // A support's measured admittance, and a string's measured loss
    // (Q 2000 below 1 kHz, 1000 above 2 kHz, and between them, between)
    const support = {'z': [[500, 1e-4, 1e-5], [1000, 2e-4]], 'y': [[400, 1e-4], [2000, 1e-4, 1e-6]]};
    const isolatedQ = [[[1000, 2000], [1500, 1500], [2000, 1000]], null, null, null, null, null];
    const measured = switched(
        {'support': true, 'measuredLoss': true, 'neck': false, 'bridge': false}, {'supportAdmittance': support, isolatedQ}
    );
    const measuredModes = noteModes(measured, 0, 0).modes;
    assert.equal(measuredModes.every((mode) => mode.losses.air === 0 && mode.losses.neck > 0), true);
    // (its loss at its unshifted frequency - the support's susceptance moves it a little)
    assert.equal(Math.abs(measuredModes[0].losses.internal / (Math.PI * measuredModes[0].frequency / 2000) - 1) < 1e-3, true);
    const between = measuredModes.find((mode) => mode.n === 4 && mode.direction === 'z');
    assert.equal(between.losses.internal > Math.PI * between.frequency / 2000, true);
    assert.equal(between.losses.internal < Math.PI * between.frequency / 1000, true);
    const above = measuredModes.at(-1);
    assert.equal(Math.abs(above.losses.internal / (Math.PI * above.frequency / 1000) - 1) < 1e-3, true);
    assert.equal(noteModes(measured, 1, 0).modes[0].losses.air > 0, true);

    // A support's modes, added to its table - a player's hand damps them
    const supportMode = {'name': 'bending 3', 'direction': 'z', 'frequency': 330, 'damping': 0.013, 'peak': 0.02};
    const withModes = (hand) => switched(
        {'support': true, 'neck': false, 'bridge': false, hand}, {'supportAdmittance': support, 'supportModes': [supportMode]}
    );
    const first = (model) => noteModes(model, 0, 0).modes[0];
    assert.equal(first(withModes(false)).losses.neck > noteModes(measured, 0, 0).modes[0].losses.neck, true);
    assert.notEqual(first(withModes(true)).losses.neck, first(withModes(false)).losses.neck);
});


test('noteModes, zenerAngle - a plain string\'s own loss', () => {
    // Off in the instrument (under hearing - rule 10): none
    assert.equal(noteModes(inst, 0, 0).modes[0].losses.internal, 0);

    // Its bending loss: the share of the energy in bending times the angle - the friction's, and Zener's
    const bending = switched({'plainLoss': true});
    const {modes, 's': str} = noteModes(bending, 0, 0);
    const tenth = (list) => list.find((each) => each.n === 10 && each.direction === 'z');
    const mode = tenth(modes);
    const share = str.EI * mode.k ** 2 / str.tension;
    const angle = data.values.plainLossAngle + zenerAngle(inst, str, mode.frequency);
    assert.equal(Math.abs(mode.losses.internal / (Math.PI * mode.frequency * share * angle) - 1) < 0.01, true);

    // Zener's angle peaks at the relaxation (about 400 Hz for the E4 string), at half its strength
    const angles = [100, 400, 1600].map((frequency) => zenerAngle(inst, str, frequency));
    assert.equal(angles[1] > angles[0] && angles[1] > angles[2], true);
    const peakAngle = Math.max(...[300, 350, 400, 450, 500].map((frequency) => zenerAngle(inst, str, frequency)));
    assert.equal(Math.abs(peakAngle / 8.9e-4 - 1) < 0.05, true);

    // Without steel's thermal constants (a benchmark's string), the angle is the friction's alone; a constant Q adds
    const values = Object.fromEntries(Object.entries(unlimited.values).filter(([name]) => name !== 'steelConductivity'));
    const plain = tenth(noteModes(modelValues({...unlimited, values, 'on': {...data.on, 'plainLoss': true}}), 0, 0).modes);
    assert.equal(plain.losses.internal < mode.losses.internal, true);
    const withQ = tenth(noteModes(switched({'plainLoss': true}, {'plainDislocationQ': 1000}), 0, 0).modes);
    assert.equal(Math.abs((withQ.losses.internal - mode.losses.internal) / (Math.PI * mode.frequency / 1000) - 1) < 1e-3, true);
});


test('bridgeAdmittance, noteModes - the saddle\'s and the nut\'s measured tables', () => {
    // The bridge: its flat conductance below its table, the table's from its first frequency; the spring's susceptance
    const table = data.values.bridgeTable;
    assert.deepEqual(bridgeAdmittance(inst, 500), [data.values.bridgeConductance, 2 * Math.PI * 500 / data.values.bridgeStiffness]);
    assert.equal(bridgeAdmittance(inst, table[0][0])[0], table[0][1]);
    assert.equal(bridgeAdmittance(inst, 20000)[0], table.at(-1)[1]);
    const values = Object.fromEntries(Object.entries(unlimited.values).filter(([name]) => name !== 'bridgeTable'));
    const untabled = modelValues({...unlimited, values});
    assert.equal(bridgeAdmittance(untabled, 5000)[0], data.values.bridgeConductance);
    // The saddle's seating scales its table's conductance, not the flat conductance below it
    const seated = modelValues(unlimited, {'saddleSeating': 0.5});
    assert.equal(bridgeAdmittance(seated, table[0][0])[0], 0.5 * table[0][1]);
    assert.equal(bridgeAdmittance(seated, 500)[0], data.values.bridgeConductance);
    // A model without the build's factors (a benchmark's) has its tables as they are
    const unbuilt = Object.fromEntries(Object.entries(unlimited.values).filter(([name]) => name !== 'saddleSeating' && name !== 'nutFit'));
    const asMeasured = modelValues({...unlimited, 'values': unbuilt});
    assert.equal(bridgeAdmittance(asMeasured, table[0][0])[0], table[0][1]);
    const tenthLoss = (model) => noteModes(model, 0, 0).modes.find((each) => each.n === 10 && each.direction === 'z').losses.neck;
    assert.equal(tenthLoss(asMeasured), tenthLoss(modelValues(unlimited, {'nutFit': 1})));

    // The nut's: an open string's, above its first frequency, in both directions; not a fretted note's, nor with it off
    const nutG = (model, fret, partial, direction) => {
        const {modes, 's': str, 'L': vibrating} = noteModes(model, 0, fret);
        const mode = modes.find((each) => each.n === partial && each.direction === direction);
        return mode.losses.neck * vibrating / str.tension;
    };
    const nutOff = switched({'nut': false});
    for (const direction of ['z', 'y']) {
        const added = nutG(inst, 0, 10, direction) - nutG(nutOff, 0, 10, direction);
        assert.equal(added > 0.5 * data.values.nutTable[5][1] && added < 2 * data.values.nutTable[6][1], true);
        assert.equal(nutG(inst, 0, 1, direction), nutG(nutOff, 0, 1, direction));
        assert.equal(nutG(inst, 5, 10, direction), nutG(nutOff, 5, 10, direction));
        // The nut's fit scales it
        const looser = nutG(modelValues(unlimited, {'nutFit': 2}), 0, 10, direction) - nutG(nutOff, 0, 10, direction);
        assert.equal(Math.abs(looser / added - 2) < 1e-9, true);
    }
});

test('circuit', () => {
    // The circuit's response at 0 Hz is its load's division; its resonance is its inductance's and capacitance's
    const analog = circuitAnalog(inst);
    const [re, im] = circuitResponse(analog, 0);
    assert.equal(re > 0.9 && re < 1, true);
    assert.equal(im, 0);
    assert.equal(analog.resonance > 2000 && analog.resonance < 6000, true);
    const loaded = circuitAnalog(inst, {'R': 1e6, 'C': 470e-12});
    assert.equal(loaded.resonance < analog.resonance, true);

    // Two pickups in parallel - half the inductance, twice the pickups' capacitance
    const pair = circuitAnalog(inst, null, 2);
    const capacitance = 2 * data.values.pickupC + data.values.cable + data.values.inputC;
    assert.equal(Math.abs(pair.resonance - 1 / (2 * Math.PI * Math.sqrt(data.values.pickupL / 2 * capacitance))) < 1e-9, true);

    // The digital filter's gain at 0 Hz is the analog's
    const [b0, b1, b2, a1, a2] = circuitDigital(analog);
    assert.equal(Math.abs((b0 + b1 + b2) / (1 + a1 + a2) - re) < 1e-9, true);
    assert.equal(circuitDigital(analog, 8000).length, 5);
});


test('renderNote', () => {
    // A note's samples - volts at the input
    const note = renderNote(inst, 5, 0, 'mf', {'seconds': 0.2});
    assert.equal(note.samples.length, Math.round(0.2 * modelSampleRate));
    assert.equal(note.samples instanceof Float32Array, true);
    assert.equal(rms(note.samples) > 1e-3 && rms(note.samples) < 1, true);
    assert.equal(note.static.tension > 0, true);
    assert.equal(note.pluck, null);
    assert.equal(note.tension, null);
    assert.equal(note.energy, null);

    // With the plectrum, the note starts as the string leaves the pick - it isn't held
    const picked = renderNote(plectrumOn(), 5, 0, 'mf', {'seconds': 0.2});
    assert.equal(picked.static.tension, 0);
    assert.equal(picked.pluck.force > 1 && picked.pluck.force < 10, true);
    assert.equal(picked.pluck.depth, data.values.pickDepth.mf);
    assert.equal(rms(picked.samples) > 1e-3 && rms(picked.samples) < 1, true);

    // Harder is louder
    const ff = renderNote(inst, 5, 0, 'ff', {'seconds': 0.2});
    assert.equal(rms(ff.samples) > rms(note.samples), true);

    // The exact cases' options - the tension and the energy tracked, and one direction
    const trackOptions = {'seconds': 0.05, 'track': true, 'energyEvery': 100, 'direction': 'z', 'sampleRate': 22050};
    const tracked = renderNote(inst, 0, 0, 'mf', trackOptions);
    assert.equal(tracked.samples.length, Math.round(0.05 * 22050));
    assert.equal(tracked.tension.length, Math.ceil(tracked.samples.length / 64));
    assert.equal(tracked.energy.length, Math.ceil(tracked.samples.length / 100));

    // With the parts off - linear, no circuit, no aperture, no in-plane pickup
    const off = switched(
        {
            'tensionModulation': false, 'pickupNonlinearity': false, 'aperture': false, 'circuit': false, 'pickupInPlane': false,
            'frets': false
        }
    );
    const linear = renderNote(off, 2, 0, 'mf', {'seconds': 0.05, 'energyEvery': 50});
    assert.equal(linear.static.tension, 0);
    assert.equal(linear.energy.length, Math.ceil(linear.samples.length / 50));

    // A release whose rate is a mode's frequency (its exact solution's singular point)
    const tuned = modelValues({
        ...unlimited, 'on': {...data.on, 'tensionModulation': false},
        'values': {...unlimited.values, 'openFrequency': [220.5, 0, 0, 0, 0, 0]}
    });
    const singularOptions = {'seconds': 0.01, 'releaseTime': 100 / modelSampleRate, 'noStiffness': true, 'noShift': true};
    const singular = renderNote(tuned, 0, 0, 'mf', singularOptions);
    assert.equal(singular.samples.every((sample) => Number.isFinite(sample)), true);

    // A release in no time
    const instant = renderNote(inst, 0, 0, 'mf', {'seconds': 0.01, 'releaseTime': 0});
    assert.equal(instant.samples.every((sample) => Number.isFinite(sample)), true);

    // The pickup's aperture (off in the guitar's data) loses the short wavelengths
    const withAperture = renderNote(switched({'aperture': true}), 0, 0, 'mf', {'seconds': 0.05});
    assert.notDeepEqual(withAperture.samples, renderNote(inst, 0, 0, 'mf', {'seconds': 0.05}).samples);

    // The pickup selection - one pickup, or two in parallel (their mean); the bridge pickup, without a selection
    const pickup = (selection) => renderNote(modelValues(unlimited, {'pickupSelection': selection}), 3, 0, 'ff', {'seconds': 0.05}).samples;
    const bridge = renderNote(inst, 3, 0, 'ff', {'seconds': 0.05}).samples;
    assert.deepEqual(pickup('bridge'), bridge);
    assert.notDeepEqual(pickup('neck'), bridge);
    assert.deepEqual(renderNote(inst, 3, 0, 'ff', {'seconds': 0.05, 'pickupAt': data.values.pickupPosition[3]}).samples, bridge);
    assert.notDeepEqual(pickup('bridge+middle'), bridge);
    const linearModel = modelValues({...unlimited, 'on': {...data.on, 'pickupNonlinearity': false}}, {'pickupSelection': 'middle+neck'});
    const linearPair = renderNote(linearModel, 3, 0, 'mf', {'seconds': 0.05});
    assert.equal(linearPair.samples.every((sample) => Number.isFinite(sample)), true);
    const values = Object.fromEntries(Object.entries(unlimited.values).filter(([name]) => name !== 'pickupSelection'));
    assert.deepEqual(renderNote(modelValues({...unlimited, values}), 3, 0, 'ff', {'seconds': 0.05}).samples, bridge);

    // Five seconds, by default
    assert.equal(renderNote(linearOff(), 0, 19, 'pp').samples.length, 5 * modelSampleRate);
});


test('pickModes', () => {
    // The pick's bending modes - the lowest a few kilohertz, held by the grip; a stiffer grip raises them
    const pick = pickModes(inst);
    assert.equal(pick.length, data.values.pickFreeLength);
    assert.equal(pick.modes.length > 0 && pick.modes.length <= 6, true);
    assert.equal(pick.modes.every((mode, mx) => mx === 0 || mode.omega >= pick.modes[mx - 1].omega), true);
    assert.equal(pick.modes.every((mode) => mode.omega / (2 * Math.PI) <= 60000), true);
    const lowest = pick.modes[0].omega / (2 * Math.PI);
    assert.equal(lowest > 100 && lowest < 20000, true);
    assert.equal(pickModes(modelValues(unlimited, {'pickGrip': 50})).modes[0].omega > pick.modes[0].omega, true);

    // Its width - its outline's: the tip's arc, then its sides
    assert.equal(pick.width(pick.length), 0);
    assert.equal(pick.width(pick.length - 0.0001) > 0, true);
    assert.equal(pick.width(0) > pick.width(pick.length / 2), true);

    // Fewer terms, and a lower frequency limit
    assert.equal(pickModes(inst, {'pickTerms': 3, 'pickModeFrequencyMax': 1e9}).modes.length, 3);
    assert.equal(pickModes(inst, {'pickModeFrequencyMax': 1}).modes.length, 0);
});


test('plectrumPluck, plectrumDepth, plectrumFrets', () => {
    const picker = plectrumOn();
    const {'s': str, 'L': vibrating, modes} = noteModes(picker, 3, 0);
    // (the plectrum's own resolution: at 8x or 16x oversampling its force isn't monotonic in its depth - ff plucked
    // softer than mf at 8x)
    const fast = {'plectrumOversample': 32};
    const xPluck = data.values.pluckPosition;

    // The string slips off the pick: its state then, the force, and the step's velocity there
    const pluck = plectrumPluck(picker, str, modes, vibrating, xPluck, data.values.pickDepth.mf, {...fast, 'pickProbe': 0.3});
    assert.equal(pluck.q.length, modes.length);
    assert.equal(pluck.v.length, modes.length);
    assert.equal(pluck.force > 1 && pluck.force < 10, true);
    assert.equal(pluck.fall >= 0 && pluck.fall < 0.001, true);
    assert.equal(pluck.seconds > 0, true);
    assert.equal(pluck.dt, 1 / (modelSampleRate * 32));
    assert.equal(pluck.probe.vy.length, pluck.probe.vz.length);
    assert.equal(pluck.probe.vy.length > pluck.peak, true);
    assert.equal(plectrumPluck(picker, str, modes, vibrating, xPluck, data.values.pickDepth.mf, fast).probe, null);

    // Deeper is harder
    const deeper = plectrumPluck(picker, str, modes, vibrating, xPluck, data.values.pickDepth.ff, fast);
    assert.equal(deeper.force > pluck.force, true);

    // A pick that misses the string, or never reaches it
    assert.equal(plectrumPluck(picker, str, modes, vibrating, xPluck, -0.005, fast), null);
    assert.equal(plectrumPluck(plectrumOn({'pickSpeed': 1e-4}), str, modes, vibrating, xPluck, 0, {'plectrumOversample': 1}), null);

    // The depth for a force - the shallowest found that plucks with it, or more, and a shallower one plucks with less;
    // a force that no depth reaches leaves the search at its deepest
    const depth = plectrumDepth(picker, str, modes, vibrating, xPluck, 5, fast);
    assert.equal(plectrumPluck(picker, str, modes, vibrating, xPluck, depth, fast).force >= 5, true);
    const shallower = plectrumPluck(picker, str, modes, vibrating, xPluck, depth - 1e-6, fast);
    assert.equal(shallower === null || shallower.force < 5, true);
    assert.equal(plectrumDepth(picker, str, modes, vibrating, xPluck, 1e6, fast), 0.005);

    // The edge's flat (between its corners): at the plectrum's own resolution the string leaves over a corner at every
    // pick angle; at 8x a step overshoots onto the flat (its force isn't trusted there) - the contact's other branch,
    // reached at several depths (which ones moves with the string)
    for (const shallowDepth of [0.0002, 0.0008, 0.0014]) {
        plectrumPluck(picker, str, modes, vibrating, xPluck, shallowDepth, {'plectrumOversample': 8});
    }

    // A note at a force - the depth that plucks with it; a note at a depth that misses the string throws
    const atForce = renderNote(picker, 3, 0, null, {...fast, 'seconds': 0.01, 'force': 5});
    assert.equal(atForce.pluck.force >= 5 && atForce.pluck.depth > 0, true);
    assert.throws(() => renderNote(picker, 3, 0, 'mf', {'seconds': 0.01, 'pickDepth': -0.005}), /The pick doesn't pluck the string/);

    // The frets the string strikes as the pick pushes it - the note's; none with the frets off, or no obstacles
    const fretted = switched({'plectrum': true, 'frets': true});
    const frets = plectrumFrets(fretted, 5, 5);
    assert.deepEqual(frets.x, fretObstacles(fretted, 5, 5).map((ob) => ob.x));
    assert.deepEqual([frets.stiffness, frets.alpha], [contactLaw(fretted, 5).stiffness, contactLaw(fretted, 5).alpha]);
    assert.deepEqual(plectrumFrets(fretted, 5, 5, {'contactStiffness': 1e9, 'contactExponent': 1}).alpha, 1);
    assert.equal(plectrumFrets(picker, 5, 5), null);
    assert.equal(plectrumFrets(fretted, 5, 5, {'obstacles': []}), null);
    // A note plucked with the frets on - the string leaves the pick free, its frets' contacts counted
    const pickedFretted = renderNote(fretted, 3, 0, 'mf', {...fast, 'seconds': 0.01});
    assert.equal(pickedFretted.contacts.length, data.values.fretCount);

    // A hard pluck on the low E pushes the string onto the frets - they hold it, as the pick lets it go
    const {'s': lowE, 'L': lowLength, 'modes': lowModes} = noteModes(picker, 5, 5);
    const hard = plectrumPluck(picker, lowE, lowModes, lowLength, 0.13, 0.003, {'pickFrets': frets});
    const through = plectrumPluck(picker, lowE, lowModes, lowLength, 0.13, 0.003);
    const below = (state) => Math.max(...frets.x.map((xx, jx) => state.q.reduce(
        (sum, qq, mx) => sum + (lowModes[mx].direction === 'z' ? Math.sin(lowModes[mx].k * xx) * qq : 0), 0
    ) - frets.gap[jx]));
    assert.equal(below(through) > 1e-4, true);
    assert.equal(below(hard) < 1e-5, true);

    // A release time overrides the plectrum
    assert.equal(renderNote(picker, 3, 0, 'mf', {'seconds': 0.01, 'releaseTime': 0.0003}).pluck, null);
});


test('fretObstacles, contactLaw', () => {
    // The frets beyond the stopped one, each under the string at rest - the open string's line over the neck's relief
    const open = fretObstacles(inst, 5, 0);
    assert.equal(open.length, data.values.fretCount);
    assert.deepEqual(open.map((ob) => ob.fret), Array.from({'length': data.values.fretCount}, (unused, jx) => jx + 1));
    assert.equal(open.every((ob) => ob.gap > 0), true);
    const {length} = stringConstants(inst, 5);
    assert.equal(Math.abs(open[11].x - length / 2) < 1e-12, true);
    // The action: actionNut over the first fret, action over the actionFret
    assert.equal(Math.abs(open[0].gap - data.values.actionNut[5]) < 1e-12, true);
    assert.equal(Math.abs(open[data.values.actionFret - 1].gap - data.values.action[5]) < 1e-12, true);

    // A stopped string runs from its fret's top to the saddle - the next fret is the nearest
    const stopped = fretObstacles(inst, 5, 5);
    assert.equal(stopped.length, data.values.fretCount - 5);
    assert.equal(stopped[0].fret, 6);
    assert.equal(stopped[0].gap < open[5].gap, true);

    // A measured profile - each fret's distance from the nut, and its gap
    const profiled = modelValues(unlimited, {'fretProfile': [[0.05, 0.0006], [0.1, 0.0009]]});
    assert.deepEqual(fretObstacles(profiled, 5, 0).map((ob) => [ob.fret, Math.round(ob.gap * 1e6)]), [[1, 600], [2, 900]]);

    // Hertz's law - stiffer for a thicker string, and times the factor
    const plain = contactLaw(inst, 0), wound = contactLaw(inst, 5);
    assert.equal(plain.alpha, 1.5);
    assert.equal(wound.stiffness > plain.stiffness, true);
    const doubled = contactLaw(modelValues(unlimited, {'contactStiffnessFactor': 2}), 0);
    assert.equal(Math.abs(doubled.stiffness / plain.stiffness - 2) < 1e-12, true);
});


test('pickupSensitivity', () => {
    // A plain string's sensitivity is its area's, re the reference string, at the reference distance
    const {pickupPosition, pickupHeight, pickupReferenceGauge, pickupReferenceHeight, pickupFluxLaw, gauge} = data.values;
    const atReference = modelValues(unlimited, {'pickupHeight': pickupHeight.map(() => pickupReferenceHeight)});
    const plain = pickupSensitivity(atReference, 0, 0, pickupPosition[0]);
    assert.equal(Math.abs(plain.sensitivity - (gauge[0] / pickupReferenceGauge) ** 2) < 1e-12, true);
    assert.equal(plain.distance, pickupReferenceHeight);

    // A wound string's: its core's area, and a part of its winding's
    const str = stringConstants(inst, 5);
    const wound = pickupSensitivity(atReference, 5, 0, pickupPosition[5]);
    const area = str.core ** 2 + data.values.windingEfficiency * (str.outer ** 2 - str.core ** 2);
    assert.equal(Math.abs(wound.sensitivity - area / pickupReferenceGauge ** 2) < 1e-12, true);

    // Farther from the pole, the flux law's 1 / (Delta + d)^2
    const fartherModel = modelValues(unlimited, {'pickupHeight': pickupHeight.map(() => pickupReferenceHeight + 0.001)});
    const farther = pickupSensitivity(fartherModel, 0, 0, pickupPosition[0]);
    const {Delta} = pickupFluxLaw;
    const law = ((Delta + pickupReferenceHeight) / (Delta + pickupReferenceHeight + 0.001)) ** 2;
    assert.equal(Math.abs(farther.sensitivity / plain.sensitivity - law) < 1e-12, true);

    // A fretted string is nearer the pole - its line from its fret's top to the saddle
    const fretted = pickupSensitivity(inst, 0, 12, pickupPosition[0]);
    const open = pickupSensitivity(inst, 0, 0, pickupPosition[0]);
    assert.equal(fretted.distance < open.distance, true);
    assert.equal(fretted.sensitivity > open.sensitivity, true);
    const profiled = modelValues(unlimited, {'fretProfile': [[0.05, 0.0006], [0.1, 0.0009]]});
    assert.equal(pickupSensitivity(profiled, 0, 1, pickupPosition[0]).distance < pickupHeight[0], true);

    // A guitar without a neck's construction (a bench's string) - the pickup's height
    const values = Object.fromEntries(Object.entries(unlimited.values).filter(([name]) => !['fretCount', 'fretProfile'].includes(name)));
    assert.equal(pickupSensitivity(modelValues({...unlimited, values}), 0, 12, pickupPosition[0]).distance, pickupHeight[0]);

    // With the part off: 1, at the pickup's height
    const partOff = pickupSensitivity(switched({'pickupSensitivity': false}), 0, 12, pickupPosition[0]);
    assert.deepEqual(partOff, {'sensitivity': 1, 'distance': pickupHeight[0]});

    // A thinner string is quieter, as the pickup sees less of it
    const thin = renderNote(switched({'pickupSensitivity': true}), 0, 0, 'mf', {'seconds': 0.05});
    const flat = renderNote(switched({'pickupSensitivity': false}), 0, 0, 'mf', {'seconds': 0.05});
    assert.equal(rms(thin.samples) < rms(flat.samples), true);
});


test('magnetPulls', () => {
    // The pull's law: the magnet's strength on the reference string at the reference distance, as 1 / (Delta + d)^4,
    // and its stiffness, -4 F / (Delta + d)
    const {pickupReferenceGauge, pickupReferenceHeight, pickupFluxLaw, magnetStrength, gauge, pickupPosition} = data.values;
    const {Delta} = pickupFluxLaw;
    const referenceWire = modelValues(unlimited, {'gauge': gauge.map(() => pickupReferenceGauge), 'wound': gauge.map(() => false)});
    const atReference = magnetForce(referenceWire, 0, pickupReferenceHeight);
    assert.equal(Math.abs(atReference.force - magnetStrength) < 1e-12, true);
    assert.equal(Math.abs(atReference.stiffness + 4 * magnetStrength / (Delta + pickupReferenceHeight)) < 1e-9, true);
    const farther = magnetForce(inst, 0, pickupReferenceHeight + 0.001), nearer = magnetForce(inst, 0, pickupReferenceHeight);
    const law = ((Delta + pickupReferenceHeight) / (Delta + pickupReferenceHeight + 0.001)) ** 4;
    assert.equal(Math.abs(farther.force / nearer.force - law) < 1e-12, true);

    // Each pickup's poles pull (three), the string deflected toward them - under a tenth of a millimetre (Zollner) -
    // most between them, and nothing at its ends
    const pulls = magnetPulls(inst, 5, 0);
    assert.equal(pulls.length, 3);
    assert.equal(pulls[0].x, pickupPosition[5]);
    for (const pull of pulls) {
        assert.equal(pull.deflection > 0 && pull.deflection < 1e-4, true);
        assert.equal(pull.stiffness < 0, true);
        assert.equal(Math.abs(pull.force - pull.C / pull.G ** 4) < 1e-15, true);
        assert.equal(pull.distance < magnetPulls(inst, 5, 0).find((other) => other.x === pull.x).distance + 1e-15, true);
    }
    assert.equal(magnetDeflection(inst, 5, 0, pulls, 0), 0);
    assert.equal(magnetDeflection(inst, 5, 0, pulls, stringConstants(inst, 5).length), 0);
    assert.equal(Math.abs(magnetDeflection(inst, 5, 0, pulls, pulls[2].x) - pulls[2].deflection) < 1e-12, true);

    // A pole beyond the vibrating string doesn't pull
    const far = modelValues(unlimited, {'pickupPositionNeck': gauge.map(() => 0.7)});
    assert.equal(magnetPulls(far, 5, 0).length, 2);
});


test('renderNote, magnet', () => {
    // The pull softens the motion toward the poles: the z modes' displacement at the pickup drifts from the free
    // string's (flatter - their difference grows), the y modes' doesn't move - and the energy, with the pull's
    // potential, holds
    const options = {'seconds': 0.3, 'force': 0.05, 'noLoss': true, 'noTension': true, 'noCircuit': true, 'noNonlinear': true,
        'noAperture': true, 'output': 'displacement', 'energyEvery': 50, 'energyDirections': true};
    const pulled = switched({'magnet': true}), free = switched({'magnet': false});
    const zPulled = renderNote(pulled, 5, 0, null, {...options, 'direction': 'z'});
    const zFree = renderNote(free, 5, 0, null, {...options, 'direction': 'z'});
    const difference = zPulled.samples.map((sample, sx) => sample - zFree.samples[sx]);
    const span = Math.round(0.05 * modelSampleRate);
    assert.equal(rms(difference.slice(-span)) > 2 * rms(difference.slice(span, 2 * span)), true);
    assert.equal(zPulled.pulls.length, 3);
    const energy = zPulled.energy.slice(2);
    assert.equal((Math.max(...energy) - Math.min(...energy)) / energy[0] < 1e-3, true);
    assert.equal(zPulled.energyDirections.length, zPulled.energy.length);
    assert.equal(zPulled.energyDirections[5][1], 0);

    // In the fretboard's plane only, the pull does nothing
    const yPulled = renderNote(pulled, 5, 0, null, {...options, 'direction': 'y'});
    const yFree = renderNote(free, 5, 0, null, {...options, 'direction': 'y'});
    assert.deepEqual(yPulled.samples, yFree.samples);
    assert.deepEqual(yFree.pulls, []);

    // Both directions, with the tension's modulation, and the frets nearer by the string's deflection
    const bothOptions = {'seconds': 0.05, 'force': 0.5, 'energyEvery': 50, 'refuse': false};
    const both = renderNote(switched({'magnet': true, 'frets': true}), 5, 5, null, bothOptions);
    assert.equal(both.energyDirections, undefined);
    assert.equal(both.samples.length, Math.round(0.05 * modelSampleRate));
});


test('renderNote, frets', () => {
    // A hard pluck strikes the frets; solving only where the string can reach gives what solving throughout gives
    const frets = switched({'frets': true});
    const struck = renderNote(frets, 5, 0, 'ff', {'seconds': 0.3});
    assert.equal(struck.contacts.reduce((sum, count) => sum + count, 0) > 0, true);
    assert.equal(struck.obstacles.length, data.values.fretCount);
    assert.deepEqual(renderNote(frets, 5, 0, 'ff', {'seconds': 0.3, 'contactAlways': true}).samples, struck.samples);

    // Only until the first contact - or, of a soft pluck, until the string can reach no fret
    const first = renderNote(frets, 5, 0, 'ff', {'seconds': 0.3, 'untilContact': true});
    assert.equal(first.contacts.some((count) => count > 0), true);
    assert.equal(first.samples.at(-1), 0);
    const soft = {'force': 0.05, 'seconds': 0.3};
    assert.deepEqual(renderNote(frets, 5, 0, null, {...soft, 'untilContact': true}).contacts, renderNote(frets, 5, 0, null, soft).contacts);
    const fretless = switched({'frets': false});
    assert.notDeepEqual(struck.samples, renderNote(fretless, 5, 0, 'ff', {'seconds': 0.3}).samples);
    assert.equal(renderNote(fretless, 5, 0, 'ff', {'seconds': 0.01}).contacts, null);

    // The strikes over time - each fret's contact begun, in windows; the same render
    const timed = renderNote(frets, 5, 0, 'ff', {'seconds': 0.3, 'contactEvery': 441});
    assert.equal(timed.contactTimeline.length, Math.ceil(0.3 * modelSampleRate / 441));
    assert.equal(timed.contactTimeline.reduce((sum, count) => sum + count, 0) > 0, true);
    assert.equal(timed.contactImpulse.length, timed.contactTimeline.length);
    assert.equal(timed.contactImpulse.every((impulse, wx) => (impulse > 0) === (timed.contactTimeline[wx] > 0) || impulse > 0), true);
    assert.equal(timed.contactImpulse.reduce((sum, impulse) => sum + impulse, 0) > 0, true);
    assert.deepEqual(timed.samples, struck.samples);
    assert.equal(struck.contactTimeline, null);
    assert.equal(struck.contactImpulse, null);
    assert.equal(renderNote(fretless, 5, 0, 'ff', {'seconds': 0.01, 'contactEvery': 441}).contactTimeline, null);

    // Energy is conserved through the contacts with the losses off, with the tension's modulation and without
    const conserved = (options) => {
        const {energy, contacts} = renderNote(frets, 3, 5, null, {
            'noLoss': true, 'noShift': true, 'noNonlinear': true, 'noAperture': true, 'noCircuit': true, 'releaseTime': 0,
            'force': 6, 'angle': -60, 'energyEvery': 1, 'seconds': 0.1, ...options
        });
        assert.equal(contacts.reduce((sum, count) => sum + count, 0) > 0, true);
        return Math.max(...energy.slice(10).map((value) => Math.abs(value / energy[10] - 1)));
    };
    assert.equal(conserved({}) < 1e-9, true);
    assert.equal(conserved({'noTension': true}) < 1e-9, true);

    // Point obstacles, their law, and the string's displacement as the output
    const {'length': openLength} = stringConstants(inst, 0);
    const point = renderNote(linearOff(), 0, 0, null, {
        'noLoss': true, 'noStiffness': true, 'noCircuit': true, 'direction': 'z', 'angle': -90, 'force': 0.3, 'releaseTime': 0,
        'pluckAt': openLength / 2, 'pickupAt': 0.01, 'seconds': 0.05, 'output': 'displacement',
        'obstacles': [{'x': openLength / 2, 'gap': 0}], 'contactStiffness': 1e13, 'contactExponent': 1.5, 'modeFrequencyMax': 9000
    });
    assert.equal(point.contacts[0] > 0, true);
    assert.equal(Math.max(...point.samples.map(Math.abs)) < 1e-3, true);

    // A string held against obstacles as it's plucked (their static reactions), and resting on one
    const held = renderNote(frets, 5, 0, null, {
        'obstacles': [{'x': 0.2, 'gap': 0.0002}, {'x': 0.25, 'gap': 0.0002}, {'x': 0.3, 'gap': 0.0005}],
        'force': 5, 'angle': 90, 'seconds': 0.05
    });
    assert.equal(held.samples.every((sample) => Number.isFinite(sample)), true);
    const resting = renderNote(switched({'frets': true, 'tensionModulation': false}), 5, 0, null, {
        'obstacles': [{'x': 0.2, 'gap': -0.0001}], 'force': 0, 'seconds': 0.01
    });
    assert.equal(resting.samples.every((sample) => Number.isFinite(sample)), true);
    assert.equal(resting.contacts[0] > 0, true);
});


test('renderNote, the contact\'s resolution', () => {
    // A note with the frets on, rendered finer and filtered down: as long, its diagnostics' windows and its tension's
    // track at the same times, its modes carried as far above the highest mode's frequency
    const frets = switched({'frets': true});
    const options = {'seconds': 0.1, 'contactEvery': 441, 'energyEvery': 441, 'track': true};
    const coarse = renderNote(frets, 5, 0, 'ff', options);
    const fine = renderNote(frets, 5, 0, 'ff', {...options, contactResolution});
    assert.equal(contactResolution, 8);
    assert.equal(fine.samples.length, coarse.samples.length);
    assert.equal(fine.contactTimeline.length, coarse.contactTimeline.length);
    assert.equal(fine.energy.length, coarse.energy.length);
    assert.equal(fine.tension.length, coarse.tension.length);
    assert.equal(fine.contacts.reduce((sum, count) => sum + count, 0) > 0, true);
    const highest = (note) => Math.max(...note.modes.map((mode) => mode.frequency));
    assert.equal(highest(coarse) <= 18000 && highest(fine) > 72000 && highest(fine) <= 144000, true);
    assert.notDeepEqual(fine.samples, coarse.samples);

    // A soft note, which strikes no fret, is the same note at either resolution (within 1% of its peak, rms)
    const soft = renderNote(frets, 5, 0, 'pp', {'seconds': 0.1});
    const softFine = renderNote(frets, 5, 0, 'pp', {'seconds': 0.1, contactResolution});
    assert.equal(softFine.contacts.reduce((sum, count) => sum + count, 0), 0);
    const peak = Math.max(...soft.samples.map(Math.abs));
    const apart = Math.sqrt(soft.samples.reduce((sum, sample, tx) => sum + (softFine.samples[tx] - sample) ** 2, 0) / soft.samples.length);
    assert.equal(apart < 0.01 * peak, true);

    // Without its diagnostics, and with a highest mode's frequency of its own
    const plain = renderNote(frets, 5, 0, 'ff', {'seconds': 0.02, 'contactResolution': 2, 'modeFrequencyMax': 9000});
    assert.equal(plain.samples.length, Math.round(0.02 * modelSampleRate));
    assert.equal(plain.tension, null);
    assert.equal(highest(plain) <= 18000, true);

    // A note without obstacles isn't rendered finer
    const fretless = switched({'frets': false});
    assert.deepEqual(
        renderNote(fretless, 5, 0, 'pp', {'seconds': 0.02, contactResolution}).samples,
        renderNote(fretless, 5, 0, 'pp', {'seconds': 0.02}).samples
    );
});


test('renderNote, the frets\' friction', () => {
    // A string over a point obstacle that touches it at rest, plucked away from it and along it: without friction the
    // in-plane motion goes on; with it, it's lost - and what the string loses is the friction's work
    const {length} = stringConstants(inst, 2);
    const obstacle = {'obstacles': [{'x': length / 2, 'gap': 0}], 'pluckAt': length / 2, 'pickupAt': 0.02, 'angle': -45, 'force': 2,
        'releaseTime': 0, 'seconds': 0.05, 'energyEvery': 1, 'energyDirections': true, 'noLoss': true};
    const free = renderNote(inst, 2, 0, null, {...obstacle, 'output': 'sideways'});
    const slid = renderNote(inst, 2, 0, null, {...obstacle, 'output': 'sideways', 'frictionCoefficient': 0.3});
    assert.equal('frictionWork' in free, false);
    assert.equal(slid.frictionWork.length, slid.energy.length);
    const share = (note) => note.energyDirections.at(-1)[1] / note.energyDirections[0][1];
    assert.equal(share(free) > 0.9, true);
    assert.equal(share(slid) < 0.2, true);
    assert.equal(rms(slid.samples.slice(-441)) < 0.5 * rms(free.samples.slice(-441)), true);
    const lost = slid.energy.at(-1) - slid.energy[2], work = slid.frictionWork.at(-1) - slid.frictionWork[2];
    assert.equal(work < 0 && Math.abs(lost - work) < 1e-9 * slid.energy[2], true);
    assert.equal(slid.frictionWork.every((value, tx) => tx === 0 || value <= slid.frictionWork[tx - 1] + 1e-12 * slid.energy[2]), true);

    // The motion toward the obstacle alone has nothing to lose to it; and without the tension's modulation
    const normal = renderNote(inst, 2, 0, null, {...obstacle, 'direction': 'z', 'angle': -90, 'frictionCoefficient': 0.3});
    assert.equal('frictionWork' in normal, false);
    const linear = renderNote(inst, 2, 0, null, {...obstacle, 'noTension': true, 'frictionCoefficient': 0.3});
    assert.equal(share(linear) < 0.2, true);

    // The fretFriction part - the frets', at its coefficient: a hard pluck's in-plane motion is less with it, at
    // several frets at once, and from the pluck's release (the held string doesn't slide)
    const frets = switched({'frets': true}), friction = switched({'frets': true, 'fretFriction': true});
    const hard = {'force': 12, 'seconds': 0.3, 'energyEvery': 441, 'energyDirections': true};
    const without = renderNote(frets, 5, 0, null, hard), withIt = renderNote(friction, 5, 0, null, hard);
    assert.equal(withIt.frictionWork.at(-1) < 0, true);
    assert.equal(share(withIt) < share(without), true);
    assert.equal(withIt.frictionWork[0], 0);
});

test('decimate', () => {
    // A tone below the new rate's pass band's edge is kept, with no delay; one that would alias is stopped
    const factor = 4, rate = modelSampleRate * factor, length = 4096;
    const tone = (frequency) => Float64Array.from({length}, (unused, tx) => Math.sin(2 * Math.PI * frequency * tx / rate));
    const kept = decimate(tone(1000), factor);
    assert.equal(kept.length, length / factor);
    assert.equal(kept instanceof Float32Array, true);
    const middle = (samples, check) => Array.from(samples.subarray(100, samples.length - 100)).every(check);
    assert.equal(middle(kept, (sample, tx) => Math.abs(sample - Math.sin(2 * Math.PI * 1000 * (tx + 100) / modelSampleRate)) < 1e-4), true);
    assert.equal(middle(decimate(tone(17000), factor), (sample, tx) => (
        Math.abs(sample - Math.sin(2 * Math.PI * 17000 * (tx + 100) / modelSampleRate)) < 1e-3
    )), true);
    assert.equal(middle(decimate(tone(30000), factor), (sample) => Math.abs(sample) < 1e-4), true);

    // A count of its own: the samples beyond the end are 0
    const longer = decimate(tone(1000), factor, length / factor + 40);
    assert.equal(longer.length, length / factor + 40);
    assert.equal(Array.from(longer.subarray(length / factor + 20)).every((sample) => sample === 0), true);
    assert.deepEqual(longer.subarray(0, length / factor - 20), kept.subarray(0, length / factor - 20));
});


test('stringModelFingering', () => {
    const openNotes = [64, 59, 55, 50, 45, 40];
    assert.deepEqual(stringModelFingering(openNotes, 40, 4), [5, 0]);
    assert.deepEqual(stringModelFingering(openNotes, 44, 4), [5, 4]);
    assert.deepEqual(stringModelFingering(openNotes, 45, 4), [4, 0]);
    assert.deepEqual(stringModelFingering(openNotes, 63, 4), [1, 4]);
    assert.deepEqual(stringModelFingering(openNotes, 86, 4), [0, 22]);
    assert.deepEqual(stringModelFingering(openNotes, 38, 4), [5, -2]);
});


test('renderNote, contact limits', () => {
    // With the frets part off, a pluck stronger than the note's limit (the largest that reaches no fret) is refused - at
    // the player's own gesture, the gesture's own limit; at another, the limit of the gesture's whole range
    const limited = modelValues(data);
    const {contactLimit, contactLimitPlayed, contactLimitGesture, fretCount, releaseAngle, pluckPosition} = data.values;
    const [, , [, , , , , limit]] = contactLimit;
    const [, , [, , , , , played]] = contactLimitPlayed;
    assert.equal(data.on.frets, false);
    assert.deepEqual(contactLimitGesture, [releaseAngle, pluckPosition]);
    for (const limits of [contactLimit, contactLimitPlayed]) {
        assert.equal(limits.length, 6);
        assert.equal(limits.every((row) => row.length === fretCount + 1 && row.every((force) => force > 0)), true);
    }
    assert.equal(contactLimitPlayed.every((row, ix) => row.every((force, fret) => force >= contactLimit[ix][fret])), true);
    assert.equal(played > limit, true);
    assert.equal(contactLimitOf(limited, 2, 5), played);
    assert.equal(contactLimitOf(limited, 2, 5, releaseAngle, pluckPosition), played);
    assert.equal(contactLimitOf(limited, 2, 5, releaseAngle + 1), limit);
    assert.equal(contactLimitOf(limited, 2, 5, releaseAngle, 0.1), limit);
    assert.equal(contactLimitOf(limited, 2, 30), undefined);
    assert.equal(contactLimitOf(limited, 2, 30, 0), undefined);
    // (a player whose gesture isn't the played limits' has the range's; a model without played limits, too)
    assert.equal(contactLimitOf(modelValues(data, {'pluckPosition': 0.1}), 2, 5), limit);
    const rangeOnly = modelValues({...data, 'values': Object.fromEntries(Object.entries(data.values).filter(([name]) =>
        name !== 'contactLimitPlayed' && name !== 'contactLimitGesture'))});
    assert.equal(contactLimitOf(rangeOnly, 2, 5), limit);
    assert.throws(
        () => renderNote(limited, 2, 5, null, {'force': played * 1.01, 'seconds': 0.01}),
        {
            'message': `The model doesn't play string 2 at fret 5 with ${(played * 1.01).toFixed(2)} N - above ${played.toFixed(2)} N ` +
                'it would reach the frets, and the frets part is off'
        }
    );
    assert.throws(
        () => renderNote(limited, 2, 5, null, {'force': limit * 1.01, 'angle': 43, 'seconds': 0.01}),
        {
            'message': `The model doesn't play string 2 at fret 5 with ${(limit * 1.01).toFixed(2)} N - above ${limit.toFixed(2)} N ` +
                'it would reach the frets, and the frets part is off'
        }
    );
    assert.throws(() => renderNote(limited, 2, 5, null, {'force': limit * 1.01, 'pluckAt': 0.12, 'seconds': 0.01}),
        {'message': new RegExp(`above ${limit.toFixed(2).replace('.', '\\.')} N`, 'u')});
    assert.throws(() => renderNote(limited, 5, 8, 'mf', {'seconds': 0.01}), /The model doesn't play string 5 at fret 8/);
    assert.throws(() => renderNote(limited, 0, 30, null, {'force': 0.1, 'seconds': 0.01}), /above 0.00 N/);

    // At the limit it plays - and, with the frets on, it reaches none of them (the played limit at the player's gesture,
    // the range's at the range's steepest angle)
    assert.equal(renderNote(limited, 2, 5, null, {'force': played, 'seconds': 0.01}).contacts, null);
    const fretted = modelValues({...data, 'on': {...data.on, 'frets': true}});
    assert.equal(renderNote(fretted, 2, 5, null, {'force': played, 'seconds': 0.5}).contacts.every((count) => count === 0), true);
    const steepest = renderNote(fretted, 2, 5, null, {'force': limit, 'angle': 43, 'seconds': 0.5});
    assert.equal(steepest.contacts.every((count) => count === 0), true);

    // Beyond it, with refusing off (an experiment of the engine's), or with the frets on
    assert.equal(renderNote(limited, 2, 5, null, {'force': played * 2, 'seconds': 0.01, 'refuse': false}).samples.length, 441);
    assert.equal(renderNote(fretted, 2, 5, null, {'force': played * 2, 'seconds': 0.01}).samples.length, 441);
});


test('renderNote, swing', () => {
    // The string's swing toward the frets at each fret's place, with the frets off: the note strikes a fret (with them
    // on) if and only if its swing there is more than the fret's gap
    const frets = switched({'frets': true}), fretless = switched({'frets': false});
    const obstacles = fretObstacles(frets, 5, 3);
    const swingAt = obstacles.map((ob) => ob.x);
    for (const [force, strikes] of [[0.8, false], [6, true]]) {
        const {swing, samples} = renderNote(fretless, 5, 3, null, {force, 'seconds': 0.3, swingAt});
        assert.equal(swing.length, obstacles.length);
        assert.equal(obstacles.some((ob, jx) => swing[jx] > ob.gap), strikes);
        const struck = renderNote(frets, 5, 3, null, {force, 'seconds': 0.3});
        assert.equal(struck.contacts.some((count) => count > 0), strikes);
        // (the swing changes nothing of the note, and a note that reaches no fret is the same with them on)
        assert.deepEqual(renderNote(fretless, 5, 3, null, {force, 'seconds': 0.3}).samples, samples);
        assert.equal(strikes || samples.every((sample, tx) => sample === struck.samples[tx]), true);
        assert.equal(struck.swing, null);
    }
    // (a held string's deflection is its swing's least: a pluck toward the frets, before it's released)
    const held = renderNote(fretless, 5, 3, null, {'force': 2, 'angle': 90, 'seconds': 0.001, 'swingAt': [0.09]});
    assert.equal(held.swing[0] >= held.static.deflection * 0.99 && held.static.deflection > 0, true);
});


test('noteModes, capo', () => {
    // A capo's mass on the neck, in series with its admittance - it moves the modes' losses near the neck's modes
    const capo = switched({'capo': true}, {'capoMass': 0.04});
    const free = noteModes(inst, 2, 0).modes, held = noteModes(capo, 2, 0).modes;
    assert.equal(held.length, free.length);
    assert.notDeepEqual(held.map((mode) => mode.losses.neck), free.map((mode) => mode.losses.neck));
    assert.equal(held.every((mode) => Number.isFinite(mode.sigma) && mode.sigma > 0), true);
});


test('noteModes, the stopped end', () => {
    // A fretted note's stopped end: the string's stiffness carries each wave past the fret, to the finger - a loss
    // that an open note doesn't have, the same in both directions
    const fretted = noteModes(inst, 2, 4).modes, open = noteModes(inst, 2, 0).modes;
    assert.equal(open.every((mode) => mode.losses.stop === 0), true);
    assert.equal(fretted.every((mode) => mode.losses.stop > 0), true);
    const normal = fretted.filter((mode) => mode.direction === 'z'), inPlane = fretted.filter((mode) => mode.direction === 'y');
    assert.equal(normal.every((mode, mx) => mode.losses.stop === inPlane[mx].losses.stop), true);

    // It grows with the frequency squared (to first order, cg k^2 / (4 kappa^2 L)), and with the string's stiffness
    const str = stringConstants(inst, 2), length = str.length * 2 ** (-4 / 12);
    const [first, , , , fifth] = normal;
    const firstOrder = Math.sqrt(str.tension / str.mu) * first.k ** 2 / (4 * (str.tension / str.EI) * length);
    assert.equal(Math.abs(first.losses.stop / firstOrder - 1) < 0.01, true);
    assert.equal(Math.abs(fifth.losses.stop / (25 * first.losses.stop) - 1) < 0.05, true);
    const w0 = Math.sqrt((str.tension * first.k ** 2 + str.EI * first.k ** 4) / str.mu);
    assert.equal(first.losses.stop, stoppedEndRate(str, str.EI, length, first.k, w0));
    assert.equal(stoppedEndRate(str, 2 * str.EI, length, first.k, w0) > 1.9 * first.losses.stop, true);

    // The finger's absorption scales it; a flexible string's fret passes nothing; and the part switches it off
    const half = noteModes(modelValues(unlimited, {'stoppedEndAbsorption': 0.5}), 2, 4).modes;
    assert.equal(Math.abs(half[0].losses.stop / fretted[0].losses.stop - 0.5) < 1e-12, true);
    assert.equal(noteModes(inst, 2, 4, {'noStiffness': true}).modes.every((mode) => mode.losses.stop === 0), true);
    assert.equal(stoppedEndRate(str, 0, length, first.k, w0), 0);
    const off = noteModes(switched({'stoppedEnd': false}), 2, 4).modes;
    assert.equal(off.every((mode) => mode.losses.stop === 0), true);
    assert.equal(off[0].sigma < fretted[0].sigma, true);

    // Its loss is one of the modes' losses (lossOnly)
    const only = noteModes(inst, 2, 4, {'lossOnly': 'stop'}).modes;
    assert.equal(only.every((mode, mx) => mode.sigma === fretted[mx].losses.stop), true);
});


test('noteModes, the in-plane end', () => {
    // A string is longer in its plane - a fretted one by its diameters, and an open one by its nut's length
    const values = {'inPlaneDiameters': 0.75, 'inPlaneNut': [0.0004, 0.0007, 0.0009, 0.001, 0.0009, 0.0012]};
    const longer = switched({'inPlaneEnd': true}, values);
    assert.equal(inPlaneExtension(longer, 2, 4), 0.75 * data.values.gauge[2]);
    assert.equal(inPlaneExtension(longer, 2, 0), 0.0009);

    // Its modes there are lower by that share of its length (a stiff string's by a little more), and the others are as they were
    const directions = (model, fret) => ['z', 'y'].map((direction) => (
        noteModes(model, 2, fret, {'noShift': true}).modes.filter((mode) => mode.direction === direction)
    ));
    for (const fret of [0, 4]) {
        const [normal, inPlane] = directions(longer, fret), [normalBefore] = directions(inst, fret);
        assert.deepEqual(normal, normalBefore);
        const share = inPlaneExtension(longer, 2, fret) / noteModes(longer, 2, fret).L;
        inPlane.slice(0, 10).forEach((mode, mx) => {
            const lower = 1 - mode.frequency / normal[mx].frequency;
            assert.equal(lower > 0.99 * share && lower < 1.1 * share, true);
            assert.equal(Math.abs(mode.k * (1 + share) / normal[mx].k - 1) < 1e-12, true);
        });
    }
});


test('modeTurn', () => {
    // Any angle, each partial's its own, and the same each time
    const turns = [0, 1, 2, 3, 4, 5].flatMap((ix) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((fret) => (
        Array.from({'length': 20}, (unused, mx) => modeTurn(ix, fret, mx + 1))
    )));
    assert.equal(modeTurn(2, 5, 3), modeTurn(2, 5, 3));
    assert.equal(new Set(turns).size, turns.length);
    assert.equal(turns.every((turn) => Math.abs(turn) <= Math.PI / 2), true);
    for (const quarter of [0, 1, 2, 3]) {
        const share = turns.filter((turn) => Math.floor((turn / Math.PI + 0.5) * 4) === quarter).length / turns.length;
        assert.equal(Math.abs(share - 0.25) < 0.05, true, `${share}`);
    }
});


test('renderNote, the partials\' own directions', () => {
    // A string whose two directions are alike moves as it would, whatever its vibrations' directions are
    const free = {'neck': false, 'nut': false, 'tensionModulation': true}, options = {'force': 1, 'seconds': 0.2, 'refuse': false};
    const played = (parts, values, more) => renderNote(switched({...free, ...parts}, values), 2, 4, null, {...options, ...more});
    const far = (one, other) => {
        const most = one.samples.reduce((all, value) => Math.max(all, Math.abs(value)), 0);
        return one.samples.reduce((all, value, tx) => Math.max(all, Math.abs(value - other.samples[tx])), 0) / most;
    };
    const frets = {'obstacles': [{'x': 0.3, 'gap': 0.0003}], 'frictionCoefficient': 0.2};
    for (const more of [{}, {'output': 'sideways'}, {'output': 'displacement'}, frets]) {
        assert.equal(far(played({}, {}, more), played({'ownDirections': true}, {}, more)) < 1e-6, true, JSON.stringify(more));
    }

    // One that's longer in its plane beats in every direction
    const longer = {'inPlaneDiameters': 1, 'inPlaneNut': [0.001, 0.001, 0.001, 0.001, 0.001, 0.001]};
    const [plain, own] = [false, true].map((ownDirections) => played({'inPlaneEnd': true, ownDirections}, longer, {}));
    assert.equal(far(plain, own) > 0.1, true);

    // A partial's two vibrations may be given: the second is so far under the first, fades so much faster, and is so strong re it (a
    // complex number) - and the partial's level swings as the two go in and out of step
    const only = {
        'tensionModulation': false, 'pickupNonlinearity': false, 'neck': false, 'nut': false, 'ownDirections': true
    };
    const {modes} = noteModes(switched(only, {'ownVibrations': [[1, 5, 1, 0.3, 0.4]]}), 2, 5);
    const [first, second, next] = modes;
    assert.deepEqual([first, second, next].map(({strength}) => strength), [[1, 0], [0.3, 0.4], undefined]);
    assert.equal(second.k, first.k);
    assert.equal(Math.abs(first.frequency - second.frequency - 5) < 1e-9, true);
    assert.equal(Math.abs(second.sigma - first.sigma - 1) < 1e-9, true);
    const levels = [[1, 5, 1, 0.3, 0.4], [1, 0, 0, 0, 0]].map((given) => {
        const {samples} = renderNote(switched(only, {'ownVibrations': [given]}), 2, 5, null, {'force': 1, 'seconds': 0.5, 'refuse': false});
        return [0.05, 0.15, 0.25, 0.35].map((time) => {
            const size = Math.round(8 * 44100 / first.frequency), from = Math.round(time * 44100 - size / 2);
            const [re, im] = [Math.cos, Math.sin].map((part) => samples.slice(from, from + size).reduce((sum, value, ix) => (
                sum + value * part(2 * Math.PI * first.frequency * ix / 44100) * (1 - Math.cos(2 * Math.PI * ix / size))
            ), 0));
            return 20 * Math.log10(Math.hypot(re, im));
        });
    });
    [0.05, 0.15, 0.25, 0.35].forEach((time, ix) => {
        const size = Math.exp(-time), turn = -2 * Math.PI * 5 * time;
        const expected = 20 * Math.log10(Math.hypot(
            1 + size * (0.3 * Math.cos(turn) - 0.4 * Math.sin(turn)), size * (0.3 * Math.sin(turn) + 0.4 * Math.cos(turn))
        ));
        const beat = levels[0][ix] - levels[1][ix];
        assert.equal(Math.abs(beat - expected) < 0.3, true, `${beat} dB at ${time} s isn't ${expected}`);
    });

    // It isn't for a pick's motion
    assert.throws(() => renderNote(switched({'plectrum': true, 'ownDirections': true}), 2, 4, 'mf', {'seconds': 0.1}), {
        'message': 'The model doesn\'t have a pick\'s motion (the plectrum part) with its partials\' own directions'
    });
});


test('renderNote, the learned response', () => {
    // A curve of the frequency and one of the wavenumber, each between its rows, in dB
    const response = {
        'responseFrequency': [[100, 0], [1000, 10], [2000, 0]], 'responseWavenumber': [[10, 0], [100, 0], [200, -20]],
        'responseTilt': {'perDoubling': 2, 'force': 1, 'frequency': 1000}, 'responseComb': [[1, 0], [3, 0.4]]
    };
    const learned = switched({'response': true}, response);
    const uncombed = switched({'response': true}, {...response, 'responseComb': [[1, 0]]});
    const decibels = (mode, force) => 20 * Math.log10(responseGain(uncombed, {'k': 10, ...mode}, force, 1));
    const near = (actual, expected) => assert.equal(Math.abs(actual - expected) < 1e-9, true, `${actual} isn't ${expected}`);
    near(decibels({'frequency': 1000}, 1), 10);
    near(decibels({'frequency': 1000, 'k': 200}, 1), -10);

    // Each doubling of the force tilts it, about a frequency
    near(decibels({'frequency': 2000}, 2) - decibels({'frequency': 2000}, 1), 2);
    near(decibels({'frequency': 500}, 1) - decibels({'frequency': 500}, 0.5), -2);

    // A mode that's plucked at its node: nothing of it is left at a soft pluck, and a share of it at a hard one
    near(0.001 * responseGain(learned, {'frequency': 100, 'k': 10}, 1, 0.001), 0.001);
    const hard = responseGain(learned, {'frequency': 1000, 'k': 10}, 3, 0.001) / 10 ** (10 / 20);
    near(0.001 * hard, Math.hypot(0.001, 0.4));

    // A note through a response that's flat is as it was - and louder by its level
    const flat = (level, more = {}) => {
        const linear = {'tensionModulation': false, 'pickupNonlinearity': false, 'response': true};
        const curves = {'responseFrequency': [[100, level]], 'responseWavenumber': [[10, 0]], 'responseComb': [[1, 0]], ...more};
        return renderNote(switched(linear, {...response, ...curves}), 2, 5, null, {'force': 1, 'seconds': 0.05}).samples;
    };
    const without = renderNote(
        switched({'tensionModulation': false, 'pickupNonlinearity': false}), 2, 5, null, {'force': 1, 'seconds': 0.05}
    ).samples;
    assert.deepEqual(flat(0), without);
    assert.equal(Math.abs(rms(flat(20)) / rms(without) - 10) < 1e-3, true);

    // Its start is louder than it goes on - a curve of the frequency, too
    const [started, same] = [20, 0].map((level) => flat(0, {'responseStart': [[100, level]]}));
    const [held, gone] = [0.012, 0.045].map((time) => Math.round(time * 44100));
    assert.equal(Math.abs(rms(started.slice(0, held)) / rms(without.slice(0, held)) - 10) < 1e-3, true);
    assert.deepEqual(started.slice(gone + 1), without.slice(gone + 1));
    assert.deepEqual(same, without);
});


test('renderNote, the body and the knock', () => {
    // What a body adds to a note: its resonances, each at its own frequency, fading at its own rate, whatever the note is
    const values = {'bodyResonances': [[200, 100, 0], [1500, 200, -6]]};
    const free = {'neck': false, 'nut': false, 'tensionModulation': false, 'pickupNonlinearity': false};
    const added = (ix, fret, options) => {
        const [plain, heard] = [false, true].map((body) => (
            renderNote(switched({...free, body}, values), ix, fret, null, {'seconds': 0.5, 'refuse': false, ...options})
        ));
        return heard.samples.map((value, tx) => value - plain.samples[tx]);
    };
    const levelOf = (samples, frequency, time) => {
        const size = 4410, start = Math.round(time * 44100), wave = 2 * Math.PI * frequency / 44100;
        const [real, imaginary] = [Math.cos, Math.sin].map((turned) => (
            samples.slice(start, start + size).reduce((sum, value, tx) => (
                sum + value * turned(wave * tx) * (1 - Math.cos(2 * Math.PI * tx / size))
            ), 0)
        ));
        return 20 * Math.log10(Math.hypot(real, imaginary));
    };
    const near = (actual, expected) => assert.equal(Math.abs(actual - expected) < 0.2, true, `${actual} isn't ${expected}`);
    const body = added(2, 5, {'force': 1});
    near(levelOf(body, 200, 0) - levelOf(body, 200, 0.1), 10);
    near(levelOf(body, 1500, 0) - levelOf(body, 1500, 0.1), 20);
    near(levelOf(added(4, 9, {'force': 1}), 200, 0) - levelOf(added(4, 9, {'force': 1}), 200, 0.1), 10);

    // It rings as hard as the string pushed on the bridge
    const {'L': vibrating} = noteModes(switched(free, values), 2, 5);
    const pushed = (options) => levelOf(added(2, 5, options), 200, 0);
    near(pushed({'force': 2}) - pushed({'force': 1}), 20 * Math.log10(2));
    near(pushed({'force': 1, 'pluckAt': vibrating / 2}) - pushed({'force': 1, 'pluckAt': vibrating / 10}), 20 * Math.log10(5 / 9));

    // The knock is the same, but that it has a kick: how much louder than that it is at a harder pluck
    const hard = {'force': 2, 'seconds': 0.5, 'refuse': false};
    const note = (parts, more) => renderNote(switched({...free, ...parts}, more), 2, 5, null, hard).samples;
    const knock = {'knockResonances': values.bodyResonances, 'knockKick': {'perDoubling': 0, 'force': 1}};
    const plain = note({}, values), even = note({'knock': true}, knock);
    const kicked = note({'knock': true}, {...knock, 'knockKick': {'perDoubling': 3, 'force': 1}});
    assert.deepEqual(even, note({'body': true}, values));
    const [evenLevel, kickedLevel] = [even, kicked].map((all) => levelOf(all.map((value, tx) => value - plain[tx]), 200, 0));
    near(kickedLevel - evenLevel, 3);

    // Resonances that are near each other, and as far apart, aren't a pulse: over the first tenth of a second, which is four of their
    // periods, no moment is much louder than the rest
    const many = Array.from({'length': 100}, (unused, ix) => [2000 + 40 * ix, 1, 0]);
    const burst = note({'knock': true}, {...knock, 'knockResonances': many}).map((value, tx) => value - plain[tx]).slice(0, 4410);
    const loudest = burst.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    assert.equal(loudest / rms(burst) < 4.5, true, `${loudest / rms(burst)}`);
});


test('stringModelVoicing', () => {
    // A chord's notes each on a string of their own, a higher note on a higher string, with the fewest frets in all
    const openNotes = data.values.openNote;
    const strung = {'frets': 21, 'reach': 4};
    assert.deepEqual(stringModelVoicing(openNotes, [48, 52, 55, 60, 64], strung), [4, 3, 2, 1, 0]);
    assert.deepEqual(stringModelVoicing(openNotes, [64, 60, 55, 52, 48], strung), [0, 1, 2, 3, 4]);
    assert.deepEqual(stringModelVoicing(openNotes, [40, 47, 52, 56, 59, 64], strung), [5, 4, 3, 2, 1, 0]);
    // (A2 and C3: the A string can't play both - the A on the low E string's fifth fret)
    assert.deepEqual(stringModelVoicing(openNotes, [45, 48], strung), [5, 4]);
    // (one note: its own fingering)
    assert.deepEqual(stringModelVoicing(openNotes, [60], strung), [1]);
    assert.deepEqual(stringModelVoicing(openNotes, [36], strung), [5]);

    // Notes that can't each have a string - each on its own fingering's string
    assert.deepEqual(stringModelVoicing(openNotes, [40, 43], strung), [5, 5]);
    assert.deepEqual(stringModelVoicing(openNotes, [40, 45, 50, 55, 59, 64, 69], strung), [5, 4, 3, 2, 1, 0, 0]);

    // A player's strings supply or override the fingering - one that can't play its note is the instrument's choice
    assert.deepEqual(stringModelVoicing(openNotes, [48, 52], strung, {'strings': [5, null]}), [5, 3]);
    assert.deepEqual(stringModelVoicing(openNotes, [48, 52], strung, {'strings': [5, 4]}), [5, 4]);
    assert.deepEqual(stringModelVoicing(openNotes, [48], strung, {'strings': [0]}), [4]);
    assert.deepEqual(stringModelVoicing(openNotes, [48], strung, {'strings': [9]}), [4]);
    assert.deepEqual(stringModelVoicing(openNotes, [90], strung, {'strings': [0]}), [0]);
    assert.deepEqual(stringModelVoicing(openNotes, [48], strung, {}), [4]);
});


test('stringModelInstrument', () => {
    // A note's samples, at its dynamic's force, scaled by the instrument's level
    const instrument = stringModelInstrument({'player': {}, 'reach': 4, 'level': 2}, data);
    assert.deepEqual(Object.keys(instrument), ['settings', 'data', 'held', 'dynamic', 'samples', 'voicing']);
    assert.equal(instrument.held, false);
    assert.equal(instrument.dynamic(0.4), 1);
    const mf = instrument.samples(52, 1, 44100, {'seconds': 0.1});
    const pp = instrument.samples(52, 0, 44100, {'seconds': 0.1});
    const ff = instrument.samples(52, 2, 44100, {'seconds': 0.1});
    assert.equal(mf.length, 4410);
    assert.equal(rms(pp) < rms(mf) && rms(mf) < rms(ff), true);
    // (a dynamic beyond the note's contact limit: plucked at the limit, and made louder by the forces' ratio - its
    // make-up gain; one within it, at its own force)
    const {pluckForce, 'contactLimitPlayed': contactLimit} = data.values;
    const limit = contactLimit[3].at(2);
    assert.equal(limit < pluckForce.mf, true);
    const atLimit = renderNote(modelValues(data), 3, 2, null, {'seconds': 0.1, 'force': limit});
    assert.equal(Math.abs(mf[100] - 2 * pluckForce.mf / limit * atLimit.samples[100]) < 1e-6, true);
    assert.equal(Math.abs(ff[100] - 2 * pluckForce.ff / limit * atLimit.samples[100]) < 1e-6, true);
    assert.deepEqual(stringModelPluck(modelValues(data), 2, limit), {'pluck': {'force': limit}, 'gain': pluckForce.ff / limit});
    assert.deepEqual(stringModelPluck(modelValues(data), 0, 2), {'pluck': {'force': pluckForce.pp}, 'gain': 1});
    assert.deepEqual(stringModelPluck(modelValues(data), 0), {'pluck': {'force': pluckForce.pp}, 'gain': 1});
    const e4pp = instrument.samples(64, 0, 44100, {'seconds': 0.1});
    const e4Direct = renderNote(modelValues(data), 0, 0, null, {'seconds': 0.1, 'force': pluckForce.pp});
    assert.equal(contactLimit[0][0] > pluckForce.pp, true);
    assert.equal(Math.abs(e4pp[100] - 2 * e4Direct.samples[100]) < 1e-6, true);

    // Without contact limits (or with the frets on), its dynamics are the player's forces
    const unlimitedInstrument = stringModelInstrument({'player': {}, 'reach': 4, 'level': 2}, unlimited);
    const unlimitedDirect = renderNote(inst, 3, 2, null, {'seconds': 0.1, 'force': pluckForce.mf});
    const unlimitedMf = unlimitedInstrument.samples(52, 1, 44100, {'seconds': 0.1});
    assert.equal(Math.abs(unlimitedMf[100] - 2 * unlimitedDirect.samples[100]) < 1e-6, true);

    // With the plectrum, a note's dynamic is its pick's depth
    const picking = stringModelInstrument({'player': {}, 'reach': 4, 'level': 2}, {...data, 'on': {...data.on, 'plectrum': true}});
    const pickedPp = picking.samples(52, 0, 44100, {'seconds': 0.1}), pickedFf = picking.samples(52, 2, 44100, {'seconds': 0.1});
    assert.equal(rms(pickedPp) < rms(picking.samples(52, 1, 44100, {'seconds': 0.1})) && rms(pickedPp) < rms(pickedFf), true);
    const pickedDirect = renderNote(plectrumOn(), 3, 2, null, {'seconds': 0.1, 'pickDepth': data.values.pickDepth.mf});
    assert.equal(Math.abs(picking.samples(52, 1, 44100, {'seconds': 0.1})[100] - 2 * pickedDirect.samples[100]) < 1e-6, true);

    // Its voicing, and a note on its voicing's string - the string's, at its fret
    assert.deepEqual(instrument.voicing([45, 48]), [5, 4]);
    assert.deepEqual(instrument.voicing([45, 48], {'strings': [4, null]}), [4, 5]);
    const onLow = instrument.samples(45, 0, 44100, {'seconds': 0.1, 'string': 5});
    const lowForce = Math.min(pluckForce.pp, contactLimit[5].at(5));
    const lowAt = renderNote(modelValues(data), 5, 5, null, {'seconds': 0.1, 'force': lowForce});
    assert.equal(Math.abs(onLow[100] - 2 * pluckForce.pp / lowForce * lowAt.samples[100]) < 1e-6, true);
    assert.notDeepEqual(onLow, instrument.samples(45, 0, 44100, {'seconds': 0.1}));
    // (a model without a neck's construction - a bench's string - has 24 frets)
    const fretless = Object.fromEntries(Object.entries(data.values).filter(([name]) => name !== 'fretCount'));
    const unfretted = stringModelInstrument({'player': {}, 'reach': 4, 'level': 2}, {...data, 'values': fretless});
    assert.deepEqual(unfretted.voicing([86]), [0]);
    assert.deepEqual(instrument.voicing([86]), [0]);
    assert.deepEqual(unfretted.voicing([88, 64]), [0, 1]);

    // The player's controls - a pluck nearer the bridge is brighter, and a note's length is the longest by default
    const nearBridge = stringModelInstrument({'player': {'pluckPosition': 0.04}, 'reach': 4, 'level': 2}, data);
    assert.notDeepEqual(nearBridge.samples(52, 1, 44100, {'seconds': 0.1}), mf);
    assert.equal(instrument.samples(76, 0.5, 8000).length, 8 * 8000);
});
