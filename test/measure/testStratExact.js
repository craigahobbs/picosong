// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

// The string model's exact cases (measure/strat/exact.js) - each part of the engine against its known answer. A change to
// the engine that's only meant to make it faster passes them all.

import {instrumentPath, readInstrument} from '../../measure/strat/instrument.js';
import {strict as assert} from 'node:assert';
import {exactCases} from '../../measure/strat/exact.js';
import {readFileSync} from 'node:fs';
import test from 'node:test';


test('exactCases', () => {
    const [limits, played] = ['limits', 'limitsPlayed'].map((name) => (
        JSON.parse(readFileSync(new URL(`../../measure/strat/${name}.json`, import.meta.url), 'utf-8'))
    ));
    const results = exactCases(readInstrument(instrumentPath('strat')), limits.limits, {'frets': true, played});
    assert.deepEqual(results.filter(({pass}) => !pass), []);
    assert.deepEqual(results.map(({name}) => Number.parseInt(name, 10)).sort((id1, id2) => id1 - id2), [
        1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18
    ]);
});
