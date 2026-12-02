// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {Plunk} from '../../static/app/app.js';
import {Plunk as ShimPlunk} from '../../static/lib/app.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('lib/app.js', () => {
    // An album's website that was downloaded before the application moved imports it from where it was
    assert.equal(ShimPlunk, Plunk);
});
