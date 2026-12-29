// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {projectText, runTool, testDirectory} from './util.js';
import {main as skillMain, skillModule} from '../../tools/skill.js';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import test from 'node:test';


test('skill', (context) => {
    // The project's module is its skill's file's - the command line, with a copy that has another text
    const directory = testDirectory(context);
    mkdirSync(join(directory, 'lib'));
    const [skillPath, modulePath] = [join(directory, 'SKILL.md'), join(directory, 'lib/skill.js')];
    writeFileSync(skillPath, projectText('SKILL.md'));
    const [before, after] = projectText('lib/skill.js').split(/(?<=\/\/ <generated skillLines>\n)[^]*(?=\/\/ <\/generated)/);
    writeFileSync(modulePath, before + after);
    assert.deepEqual(runTool('skill.js', directory), {'status': 0, 'stdout': '', 'stderr': ''});
    assert.equal(readFileSync(modulePath, 'utf-8'), projectText('lib/skill.js'));

    // It's written again when the skill changes
    writeFileSync(skillPath, `${projectText('SKILL.md')}\nAnother line\n`);
    skillMain([directory]);
    assert.ok(readFileSync(modulePath, 'utf-8').includes(',\n        \'Another line\'\n    ];\n'));
});


test('skill, its lines\' strings', () => {
    const module = 'before\n// <generated skillLines>\nold\n// </generated skillLines>\nafter\n';
    const file = '---\nname: x\n---\n\nPlain\nIt\'s\nIt\'s "quoted"\nA \\ backslash\n';
    assert.equal(skillModule(file, module), `before
// <generated skillLines>
/* simple-lint-disable max-len */
function skillLines() {
    return [
        'Plain',
        "It's",
        'It\\'s "quoted"',
        'A \\\\ backslash'
    ];
}
/* simple-lint-enable max-len */
// </generated skillLines>
after
`);
});


test('skill, errors', () => {
    const module = '// <generated skillLines>\n// </generated skillLines>\n';
    for (const file of ['Text\n', '---\nname: x\n', '---\nname: x\n---\nText\n']) {
        assert.throws(() => skillModule(file, module), new Error('SKILL.md has no front matter'));
    }
    const markers = new Error('lib/skill.js has no "// <generated skillLines>" and "// </generated skillLines>"');
    assert.throws(() => skillModule('---\n---\n\nText\n', '// <generated skillLines>\n'), markers);
    assert.throws(() => skillModule('---\n---\n\nText\n', '// </generated skillLines>\n'), markers);
});
