// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The modeled electric guitar's instrument files (measure/strat/instruments/) - how they're read, and their variants

import {Instrument, MATERIALS_PATH, instrumentPath, readInstrument, resolveMaterials} from '../../measure/strat/instrument.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {beamModes} from '../../measure/strat/beam.js';
import {join} from 'node:path';
import {measureFolder} from './util.js';
import {strikeRegime} from '../../measure/strat/ensemble.js';
import {symmetricEigen} from '../../measure/eigen.js';
import test from 'node:test';


// An instrument of two parts - one that's always on, and one that's off
const spec = {
    'name': 'test',
    'parts': {
        'string': {'switchable': false, 'constants': {
            'length': {'value': 0.648},
            'gauge': {
                'value': [0.25, 0.5], 'uncertainty': {'relative': 0.1}, 'status': 'maker',
                'validated': {'range': [0.2, 0.6], 'basis': 'wires'}
            }
        }},
        'pickup': {'on': false, 'constants': {
            'height': {'value': 3, 'uncertainty': {'absolute': 1}, 'validated': {'range': [1, 5], 'basis': 'a setup'}}
        }},
        'nut': {'constants': {}}
    }
};


test('Instrument', () => {
    const inst = new Instrument(spec);
    assert.equal(inst.name, 'test');
    assert.deepEqual(inst.parts(), ['string', 'pickup', 'nut']);
    assert.deepEqual(inst.parts().map((part) => inst.on(part)), [true, false, true]);
    assert.deepEqual([inst.on('neck'), inst.has('gauge'), inst.has('neck')], [false, true, false]);
    assert.deepEqual(inst.switchable(), ['nut']);
    assert.deepEqual(inst.resolved(), {
        'name': 'test', 'values': {'length': 0.648, 'gauge': [0.25, 0.5], 'height': 3}, 'on': {'string': true, 'pickup': false, 'nut': true}
    });
    assert.deepEqual(inst.constants().map(({name, part, value}) => [name, part, value]), [
        ['length', 'string', 0.648], ['gauge', 'string', [0.25, 0.5]], ['height', 'pickup', 3]
    ]);
    assert.throws(() => inst.value('width'), {'message': 'test: no constant width'});

    // A benchmark's part may have no constants
    const bare = new Instrument({'name': 'bare', 'parts': {'nut': {}}});
    assert.deepEqual(bare.resolved(), {'name': 'bare', 'values': {}, 'on': {'nut': true}});

    // A variant has other values, and other parts - and another hash
    const variant = inst.with({'overrides': {'length': 0.6}, 'off': ['nut'], 'on': ['pickup']});
    assert.deepEqual([variant.value('length'), variant.on('nut'), variant.on('pickup')], [0.6, false, true]);
    assert.deepEqual([inst.value('length'), inst.on('nut'), inst.on('pickup')], [0.648, true, false]);
    assert.match(inst.hash(), /^[0-9a-f]{16}$/);
    assert.equal(inst.hash(), new Instrument(spec).hash());
    assert.notEqual(inst.hash(), variant.hash());
});


test('Instrument, errors', () => {
    const inst = new Instrument(spec);
    const {string} = spec.parts;
    for (const [create, message] of [
        [() => new Instrument(spec, {}, [], [], 'ignore'), 'test: unvalidated is one of refuse, mark'],
        [() => new Instrument({...spec, 'parts': {string, 'other': string}}), 'test: the constant length is in two parts'],
        [() => inst.with({'overrides': {'width': 1}}), 'test: no constant width to override'],
        [() => inst.with({'on': ['neck']}), 'test: no part neck to switch on'],
        [() => inst.with({'off': ['neck']}), 'test: no part neck to switch off'],
        [() => inst.with({'off': ['string']}), "test: the part string can't be switched off"]
    ]) {
        assert.throws(create, {message});
    }
});


test('Instrument, validated ranges', () => {
    // A value that the model isn't validated at is refused, or marked
    const inst = new Instrument(spec);
    const overrides = {'gauge': [0.25, 0.7], 'height': 6};
    assert.throws(() => inst.with({overrides}), {'message': 'test: gauge[1] 0.7 is outside its validated range, 0.2 - 0.6 (wires)'});
    const marked = inst.with({overrides, 'unvalidated': 'mark'});
    assert.equal(marked.markedText(), 'gauge[1] 0.7 (validated 0.2 - 0.6), height 6 (validated 1 - 5)');
    assert.equal(inst.markedText(), '');

    // An array's values may each have a range of its own, or none
    const ranged = (value) => new Instrument({'name': 'ranged', 'parts': {'frets': {'constants': {
        'limit': {value, 'validated': {'ranges': [[0, 1], null, [2, 3]], 'basis': 'notes'}}
    }}}}, {}, [], [], 'mark').marked;
    assert.deepEqual(ranged([0.5, 9, 2.5]), []);
    assert.deepEqual(ranged([null, 9, 4]), [{'name': 'limit', 'index': 2, 'value': 4, 'range': [2, 3], 'basis': 'notes'}]);
});


test('Instrument, uncertain', () => {
    const ends = (value, uncertainty) => (
        new Instrument({'name': 'test', 'parts': {'part': {'constants': {'x': {value, uncertainty}}}}}).uncertain()
            .map(({label, low, high}) => [label, low.x, high.x])
    );
    assert.deepEqual(ends(2, {'relative': 0.5}), [['x', 1, 3]]);
    assert.deepEqual(ends([2, null, [4, 6]], {'relative': 0.5}), [['x', [1, null, [2, 3]], [3, null, [6, 9]]]]);
    assert.deepEqual(ends([[1, 10], [2, 20]], {'relative': 0.5}), [['x', [[1, 5], [2, 10]], [[1, 15], [2, 30]]]]);
    assert.deepEqual(ends([2, null], {'absolute': 1}), [['x', [1, null], [3, null]]]);
    assert.deepEqual(ends(2, {'range': [1, 4]}), [['x', 1, 4]]);
    assert.deepEqual(ends([2, 3], {'range': [1, 4]}), [['x', [1, 1], [4, 4]]]);
    assert.deepEqual(ends([2, 3], {'ranges': [[1, 4]]}), [['x', [1, 3], [4, 3]]]);
    assert.deepEqual(ends({'a': 2, 'b': 3}, {'ranges': {'a': [1, 4]}}), [['x', {'a': 1, 'b': 3}, {'a': 4, 'b': 3}]]);
    assert.deepEqual(ends({'a': 2, 'scale': 1}, {'scale': [0.5, 2]}), [['x', {'a': 2, 'scale': 0.5}, {'a': 2, 'scale': 2}]]);
    assert.deepEqual(ends(2, {'ends': ['soft', 'hard']}), [['x', 'soft', 'hard']]);
    assert.deepEqual(ends(2, {'basis': 'unknown'}), []);
    assert.deepEqual(ends(2), []);

    // An uncertainty by field - the neck's modes' peaks are at the nut
    assert.deepEqual(ends({'a': 2, 'b': 3}, {'fields': {'a': 0.5}}), [['x.a', {'a': 1, 'b': 3}, {'a': 3, 'b': 3}]]);
    assert.deepEqual(ends([{'nut': [2, null]}, {'nut': null}], {'fields': {'peak': 0.5}}), [
        ['x.peak', [{'nut': [1, null]}, {'nut': null}], [{'nut': [3, null]}, {'nut': null}]]
    ]);

    // A part that's off, and a derivation's input that nothing is derived from, don't count
    const [gauge, ...others] = new Instrument(spec).uncertain();
    assert.deepEqual([gauge.constant, gauge.part, gauge.status, others], ['gauge', 'string', 'maker', []]);
    const input = {'value': 1, 'uncertainty': {'relative': 0.1}, 'input': 'neckBeam'};
    const inputs = new Instrument({'name': 'test', 'parts': {'neck': {'constants': {input}}}});
    assert.deepEqual([inputs.uncertain(), inputs.resolved().values], [[], {}]);
});


test('resolveMaterials', () => {
    const materials = {'steel': {'properties': {
        'density': {'value': 7850, 'unit': 'kg/m^3', 'source': 'a handbook', 'spread': {'relative': 0.01}},
        'modulus': {'value': 2e11, 'source': 'a test'}
    }}};
    const wire = (material, property) => (
        {'name': 'wire', 'parts': {'string': {'constants': {'x': {material, property, 'kind': 'wire'}, 'y': {'value': 1}}}}}
    );
    assert.deepEqual(resolveMaterials(wire('steel', 'density'), materials).parts.string.constants, {
        'x': {
            'value': 7850, 'unit': 'kg/m^3', 'uncertainty': {'relative': 0.01}, 'kind': 'wire',
            'source': "steel's density (materials.json): a handbook"
        },
        'y': {'value': 1}
    });
    assert.equal('uncertainty' in resolveMaterials(wire('steel', 'modulus'), materials).parts.string.constants.x, false);
    for (const [material, property] of [['steel', 'color'], ['brass', 'density']]) {
        const message = `wire: x - no material property ${material}.${property}`;
        assert.throws(() => resolveMaterials(wire(material, property), materials), {message});
    }

    // An instrument whose constants refer to the library's materials has them resolved
    const [[material, {properties}]] = Object.entries(JSON.parse(readFileSync(MATERIALS_PATH, 'utf-8')).materials);
    const [[property, {value}]] = Object.entries(properties);
    assert.deepEqual(new Instrument(wire(material, property)).value('x'), value);
});


test('readInstrument', (context) => {
    // The guitar's file has its player's constants merged in, and its materials' resolved
    const strat = readInstrument(instrumentPath('strat'));
    assert.equal(strat.name, 'strat');
    const file = JSON.parse(readFileSync(instrumentPath('strat'), 'utf-8'));
    const constantCount = ({parts}) => Object.values(parts).reduce((sum, {constants}) => sum + Object.keys(constants).length, 0);
    assert.ok(constantCount(strat.spec) > constantCount(file));
    assert.ok(strat.constants().every(({value}) => value !== undefined));

    // A constant that's in the instrument and its player's is an error, and an instrument may have no player
    const {root} = measureFolder(context);
    const path = join(root, 'test.json');
    writeFileSync(path, JSON.stringify(spec));
    assert.deepEqual(readInstrument(path).spec, spec);
    const {'spec': {player, parts}} = strat;
    writeFileSync(path, JSON.stringify({'name': 'both', player, parts}));
    assert.throws(() => readInstrument(path), {'message': /^both: \w.* in both the instrument and its player/});
});


test('beamModes', () => {
    // A free uniform beam's bending modes are known - its wavenumbers times its length, and its middle's symmetry
    const [length, EI, rhoA] = [0.5, 2, 0.1];
    const bar = {'part': 'bar', 'bending': () => EI, 'rhoA': () => rhoA};
    const beam = (segments) => beamModes({'segments': segments.map((segment) => ({...bar, ...segment}))});
    const {mass, modes} = beam([{'from': 0, 'to': length}]);
    assert.ok(Math.abs(mass - rhoA * length) < 1e-12);
    assert.equal(modes.length, 6);
    [4.73004, 7.8532, 10.9956].forEach((wavenumber, ix) => {
        const known = (wavenumber / length) ** 2 * Math.sqrt(EI / rhoA) / (2 * Math.PI);
        assert.ok(Math.abs(modes[ix].frequency / known - 1) < 1e-4, `${modes[ix].frequency} ${known}`);
        assert.ok(Math.abs(modes[ix].phi(0) - (-1) ** ix * modes[ix].phi(length)) < 1e-6);
        assert.deepEqual([modes[ix].damping, modes[ix].energy], [0, {'bar': 1}]);
    });
    // Beyond its ends, it's its ends'
    assert.deepEqual([modes[0].phi(-1), modes[0].phi(1)], [modes[0].phi(0), modes[0].phi(length)]);

    // Cut in two and joined rigidly, it's the same beam - by a spring, its modes are lower
    const halves = (joint) => beam([{'from': 0, 'to': length / 2}, {'from': length / 2, 'to': length, ...joint}]).modes[0].frequency;
    assert.ok(Math.abs(halves({}) / modes[0].frequency - 1) < 1e-6);
    assert.ok(halves({'joint': {'stiffness': 10}}) < 0.9 * modes[0].frequency);

    // A beam has mass
    assert.throws(() => beam([{'from': 0, 'to': length, 'rhoA': () => 0}]), {'message': 'the mass matrix is not positive definite'});
});


test('symmetricEigen', () => {
    // A diagonal matrix's eigenvalues are its own
    assert.deepEqual(Array.from(symmetricEigen([[3, 0, 0], [0, 1, 0], [0, 0, 2]]).values).toSorted(), [1, 2, 3]);
});


test('the neck, derived from its construction', () => {
    // Fleischer's Stratocaster - its bending modes, computed from its construction, are near the ones that he measured (its
    // second is the farthest - he measured two there, at 196.5 and 251.5 Hz, which twist as they bend)
    const path = new URL('../../measure/strat/benchmarks/fleischer2001-srv-neck.json', import.meta.url);
    const {setup, measured} = JSON.parse(readFileSync(path, 'utf-8'));
    const inst = new Instrument(setup);
    const [name] = inst.constants().filter(({derived}) => derived === 'neckBeam').map((constant) => constant.name);
    const modes = inst.value(name);
    measured.modes.forEach(({label, frequency}, ix) => {
        assert.ok(Math.abs(modes[ix].frequency / frequency - 1) < 0.25, `${label} ${modes[ix].frequency} ${frequency}`);
        assert.ok(modes[ix].damping > 0 && modes[ix].damping < 0.05, label);
    });

    // It's derived once, and a stiffer neck's modes are higher
    assert.equal(inst.value(name), modes);
    const [stiffer] = inst.with({'overrides': {'neckModulus': 1.2 * inst.value('neckModulus')}, 'unvalidated': 'mark'}).value(name);
    assert.ok(stiffer.frequency > modes[0].frequency);
});


test('strikeRegime', () => {
    // A note's strikes at its attack, until half a second, and until its end
    const spans = [0, 0.05, 0.1, 0.5, 1];
    assert.equal(strikeRegime([4, 1, 0.2, 0, 0], spans), 'attack');
    assert.equal(strikeRegime([4, 1, 1, 0, 0], spans), 'late');
    assert.equal(strikeRegime([4, 1, 1, 0, 2], spans), 'throughout');
});
