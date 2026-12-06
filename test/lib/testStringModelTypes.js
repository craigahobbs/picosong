// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {stringModelTypes, validateStringModel} from '../../lib/instruments/stringModelTypes.js';
import {strict as assert} from 'node:assert';
import {electricGuitarModel} from '../../lib/instruments/electricGuitarModel.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';


// A struct's members' names
const members = (name) => new Set(stringModelTypes[name].struct.members.map((member) => member.name));


test('validateStringModel - the modeled guitar is the engine\'s declared input', () => {
    const {data} = electricGuitarModel;
    assert.deepEqual(validateStringModel(data), data);

    // Every value it has is declared, and every part
    const values = members('StringModelValues'), parts = members('StringModelParts');
    assert.deepEqual(Object.keys(data.values).filter((name) => !values.has(name)), []);
    assert.deepEqual(Object.keys(data.on).filter((name) => !parts.has(name)), []);
});


test('validateStringModel - every value the engine reads is declared', () => {
    // The engine's reads: inst.value('name'), inst.has('name'), and inst.on('part')
    const engine = readFileSync(new URL('../../lib/instruments/stringModel.js', import.meta.url), 'utf8');
    const read = (pattern) => [...new Set([...engine.matchAll(pattern)].map((match) => match[1]))];
    const valuesRead = read(/(?:value|has)\('([A-Za-z]+)'\)/g), partsRead = read(/\bon\('([A-Za-z]+)'\)/g);
    assert.equal(valuesRead.length > 50, true);
    assert.equal(partsRead.length > 10, true);
    const values = members('StringModelValues'), parts = members('StringModelParts');
    assert.deepEqual(valuesRead.filter((name) => !values.has(name)), []);
    assert.deepEqual(partsRead.filter((name) => !parts.has(name)), []);
});


test('validateStringModel - errors', () => {
    const {data} = electricGuitarModel;
    // A value of the wrong shape, a missing value, and an undeclared one
    assert.throws(() => validateStringModel({...data, 'values': {...data.values, 'plainModulus': [[0.00025, 1, 2]]}}), /plainModulus/);
    const {gauge, ...noGauge} = data.values;
    assert.equal(gauge.length, 6);
    assert.throws(() => validateStringModel({...data, 'values': noGauge}), /gauge/);
    assert.throws(() => validateStringModel({...data, 'values': {...data.values, 'stringColor': 'red'}}), /stringColor/);
    assert.throws(() => validateStringModel({...data, 'on': {...data.on, 'pickguard': true}}), /pickguard/);
});
