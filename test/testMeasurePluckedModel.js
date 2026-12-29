// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {changedModules, measureFolder} from './measureUtil.js';
import {main, simplifyModel} from '../measure/pluckedModel.js';
import {readFileSync, writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {pluckedData} from '../lib/instruments/plucked.js';
import test from 'node:test';


for (const [folderName, name] of [['ebass', 'bass'], ['harp', 'harp'], ['harpsi', 'harpsichord']]) {
    test(`the data of the ${name}`, (context) => {
        const folder = measureFolder(context, [`${folderName}/model.json`, `${folderName}/knocks.json`]);
        const path = join(folder.lib, `${name}.js`);
        writeFileSync(path, readFileSync(path, 'utf-8').replace(/(?<=\/\/ <generated \w+>\n)[^]*(?=\/\/ <\/generated \w+>)/, ''));
        assert.deepEqual(changedModules(folder), [`${name}.js`]);
        main([folderName], folder);
        assert.deepEqual(changedModules(folder), []);

        // The notes that the library computes are the whole model's
        assert.match(folder.lines.at(-1), /^reference -\d+ bytes \d+ same true$/);
    });
}


test('simplifyModel', () => {
    // Two recorded notes, three semitones apart - the lower's fifth partial is far below the floor, and its first two aren't
    const model = {
        'low': 60, 'high': 63, 'floor': 45, 'reference': 0, 'knocks': [], 'shifts': [0, 0, 0, 0],
        'recorded': [[
            [60, 0.0001, [1, -10, -10.001, 0.5, -5, 2, -20, -10, 0.5, -5, 5, -90, -10, 0.5, -5]],
            [63, 0.0001, [1, -10, -10, 0.5, -5, 2, -20, -10, 0.5, -5]]
        ]]
    };
    const notesOf = () => pluckedData({...model, 'recorded': Array(3).fill(model.recorded[0])}).notes;
    const notes = notesOf();
    const lines = [];
    simplifyModel(model, (...values) => lines.push(values.join(' ')));

    // The partial that no note has is left out, the fade is rounded, and the notes are the same
    assert.deepEqual(model.recorded[0].map(([, , partials]) => partials), [
        [1, -10, -10, 0.5, -5, 2, -20, -10, 0.5, -5], [1, -10, -10, 0.5, -5, 2, -20, -10, 0.5, -5]
    ]);
    assert.deepEqual(notesOf(), notes);
    assert.deepEqual(lines, ['partials 5 left out 1', 'recorded notes 2 rounded 2']);
});
