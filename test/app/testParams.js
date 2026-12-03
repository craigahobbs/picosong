// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {paramsHref, paramsParse, paramsTypes} from '../../static/app/params.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('paramsHref', () => {
    assert.equal('PlunkParams' in paramsTypes, true);
    assert.equal(paramsHref({}), '#');
    assert.equal(paramsHref({'view': 'album', 'album': 1}), '#album=1&view=album');
    assert.equal(paramsHref({'view': 'album', 'album': 1, 'song': 9}), '#album=1&song=9&view=album');
});


test('paramsParse', () => {
    assert.deepEqual(paramsParse(''), {});
    assert.deepEqual(paramsParse('#'), {});
    assert.deepEqual(paramsParse('#album=1&view=album'), {'view': 'album', 'album': 1});
    assert.deepEqual(paramsParse('#view=create'), {'view': 'create'});
    assert.deepEqual(paramsParse('#header=struct-song&view=docs'), {'view': 'docs', 'header': 'struct-song'});

    // Parameters that aren't the application's
    assert.deepEqual(paramsParse('#view=unknown'), {});
    assert.deepEqual(paramsParse('#view=models'), {});
    assert.deepEqual(paramsParse('#view=create&song=9&mode=duplicate'), {});
    assert.deepEqual(paramsParse('#album=-1'), {});
    assert.deepEqual(paramsParse('#other=1'), {});
});
