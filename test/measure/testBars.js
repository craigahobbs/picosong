// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {barsControls, barsData, barsInstrumentControls, barsResonated} from '../../measure/bars/voiced.js';
import {strict as assert} from 'node:assert';
import {celestaModel} from '../../lib/instruments/celestaModel.js';
import {glockenspielModel} from '../../lib/instruments/glockenspielModel.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// A voiced instrument's structure or voicing (measure/bars/data/)
function barsFile(file) {
    return JSON.parse(readFileSync(new URL(`../../measure/bars/data/${file}`, import.meta.url), 'utf-8'));
}


// A resonator's structure - a celesta's middle note's, roughly
const resonator = {
    'z00': [2e-4, 2.4e-5], 'z01': [9e-5, 1.3e-5], 'z11': [5e-4, -1.5e-4], 'plugMass': 4e-5,
    'viscous': 3e-5, 'wall': 2e-6, 'tuned': 2 ** (40 / 1200), 'volume': 1e-3
};


test('barsControls', () => {
    // Each control has a range that its starting values are within, and a voicing's names are the controls'
    const names = barsControls.map((control) => control.name);
    assert.deepEqual(names, [
        'ring', 'ringOctave', 'upperDamping', 'hardness', 'balance', 'balanceOctave', 'noise', 'noiseLength',
        'resonatorStrength', 'resonatorTuning'
    ]);
    for (const control of barsControls) {
        assert.equal(control.min < control.max, true, control.name);
        assert.equal(control.step > 0, true, control.name);
        assert.equal(control.about.length > 0, true, control.name);
    }
    const structure = barsFile('glockenspiel.json');
    const voicing = barsFile('glockenspiel-voicing.json');
    assert.deepEqual(barsInstrumentControls(structure).map((control) => control.name), names.slice(0, 8));
    assert.deepEqual(barsInstrumentControls({...structure, 'resonator': true}).map((control) => control.name), names);
    assert.deepEqual(Object.keys(voicing), ['instrument', ...names.slice(0, 8)]);
    for (const control of barsInstrumentControls(structure)) {
        assert.equal(voicing[control.name] >= control.min && voicing[control.name] <= control.max, true, control.name);
    }
});


test('barsData', () => {
    // The voicing's data is the module's - the pipeline (measure/bars/voice.js) wrote it from the voicing
    const structure = barsFile('glockenspiel.json');
    const voicing = barsFile('glockenspiel-voicing.json');
    const {data, notes} = barsData(structure, voicing);
    assert.deepEqual(data, glockenspielModel.data);
    assert.equal(data.length, 3 * structure.notes.length);
    assert.deepEqual(notes.map(({note}) => note), structure.notes.map(({note}) => note));

    // The middle note rings for the voicing's ring time; a harder strike (a shorter contact) is brighter
    const middle = notes.find(({note}) => note === structure.middle);
    assert.equal(Math.abs(middle.ring - voicing.ring) < 0.1, true);
    assert.equal(middle.contact, voicing.hardness);
    const brightness = (hits, dynamic) => {
        const [, , tones] = hits.find(([note, hitDynamic]) => note === structure.middle && hitDynamic === dynamic);
        return tones[6] - tones[1];
    };
    assert.equal(brightness(barsData(structure, {...voicing, 'hardness': voicing.hardness / 2}).data, 1) > brightness(data, 1), true);
    assert.equal(brightness(data, 2) > brightness(data, 0), true);

    // The tone balance raises the upper tones, and the noise raises the bands - every hit is as loud as every other
    const balanced = barsData(structure, {...voicing, 'balance': 10}).data;
    assert.equal(Math.abs(brightness(balanced, 1) - brightness(data, 1) - 10) < 0.5, true);
    const noisy = barsData(structure, {...voicing, 'noise': 20, 'noiseLength': 50}).data;
    const bandsTop = (hits) => Math.max(...hits[0][3].filter((value, ix) => ix % 6 === 1));
    assert.equal(bandsTop(noisy) > bandsTop(data), true);
});


test('barsResonated', () => {
    // A resonator tuned near its bar - its tone fades fast at first, as the resonator drinks the bar's ring, and then
    // more slowly
    const near = barsResonated(resonator, 523.25, 1e-4, 0, 0.2);
    assert.equal(Math.abs(near.ratio - 1) < 0.01, true);
    assert.equal(near.knee > 0.05, true);
    assert.equal(near.fade < near.fade2, true);

    // A celesta's - the resonator's sound builds up after the strike (its air was still), so its tone starts at its
    // later fade's line, and its pitch is the coupled mode's that's heard most
    const structure = barsFile('celesta.json');
    const {frequency, 'resonator': noteResonator} = structure.notes.find(({note}) => note === 72);
    const built = barsResonated(noteResonator, frequency, 1e-4, 40, 1);
    assert.deepEqual([built.knee, built.fade2], [0, built.fade]);
    assert.equal(Math.abs(built.ratio - 1) < 0.01, true);

    // A stronger coupling, tuned closer, rings shorter
    assert.equal(barsResonated(noteResonator, frequency, 1e-4, 10, 2).fade < built.fade, true);
});


test('barsData, a resonated instrument', () => {
    // The celesta's voicing's data is its module's - its fundamental is one tone, coupled to its resonator
    const structure = barsFile('celesta.json');
    const voicing = barsFile('celesta-voicing.json');
    const {data} = barsData(structure, voicing);
    assert.deepEqual(data, celestaModel.data);
    assert.deepEqual(barsInstrumentControls(structure).length, 10);

    // A resonator that's stronger makes the middle note's fundamental louder against its upper tones, and shorter
    const fundamental = (hits) => {
        const [, , tones] = hits.find(([note, dynamic]) => note === structure.middle && dynamic === 1);
        return tones[1] - tones[6];
    };
    const ring = (notes) => notes.find(({note}) => note === structure.middle).ring;
    const stronger = barsData(structure, {...voicing, 'resonatorStrength': 2});
    assert.equal(fundamental(stronger.data) > fundamental(data), true);
    assert.equal(ring(stronger.notes) < ring(barsData(structure, voicing).notes), true);

    // Its weakest is still coupled
    const weakest = barsData(structure, {...voicing, 'resonatorStrength': 0.05});
    assert.equal(weakest.data.flat(2).every(Number.isFinite), true);
});
