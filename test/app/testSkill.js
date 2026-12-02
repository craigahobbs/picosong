// Licensed under the MIT License
// https://github.com/craigahobbs/plunk/blob/main/LICENSE

import {albumSkill, artworkLines, songSkill} from '../../static/app/skill.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('songSkill, albumSkill, artworkLines', () => {
    // The skills' steps - each has its title and its instructions
    assert.deepEqual(songSkill.map((step) => step.title), ['Concept', 'Instruments', 'Rough construction', 'Writing']);
    assert.deepEqual(albumSkill.map((step) => step.title), ['Album concept', 'Album construction']);
    for (const step of [...songSkill, ...albumSkill]) {
        assert.deepEqual(Object.keys(step), ['title', 'instructions'], step.title);
        assert.equal(step.instructions.every((line) => typeof line === 'string' && line.length <= 125), true, step.title);
    }

    // The artwork's instructions are a list
    assert.equal(artworkLines.every((line) => line.startsWith('- ') || line.startsWith('  ')), true);
});
