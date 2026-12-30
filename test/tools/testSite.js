// Licensed under the MIT License
// https://github.com/craigahobbs/picosong/blob/main/LICENSE

import {projectText, runTool, testDirectory} from './util.js';
import {readFileSync, readdirSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {familyGuide} from '../../lib/styles.js';
import {guideText} from '../../tools/site.js';
import {join} from 'node:path';
import {songTypes} from '../../lib/model.js';
import test from 'node:test';


test('site', (context) => {
    const directory = testDirectory(context);
    assert.deepEqual(runTool('site.js', join(directory, 'site')), {'status': 0, 'stdout': '', 'stderr': ''});
    assert.deepEqual(JSON.parse(readFileSync(join(directory, 'site/model/model.json'), 'utf-8')), songTypes);

    // The styles' guides - a file for each family
    const styles = JSON.parse(projectText('styles.json'));
    const guides = join(directory, 'site/style-guides');
    assert.deepEqual(readdirSync(guides).toSorted(), styles.families.map((family) => `${family.id}.md`).toSorted());
    for (const family of styles.families) {
        assert.equal(readFileSync(join(guides, `${family.id}.md`), 'utf-8'), `${familyGuide(styles, family).join('\n')}\n`);
    }

    // The guide is the skill's sections, in the guide's order
    const guide = readFileSync(join(directory, 'site/song-markdown/README.md'), 'utf-8');
    assert.equal(guide, guideText(projectText('SKILL.md')));
    assert.deepEqual(guide.replace(/^```.*\n[^]*?^```$/gm, '').match(/^#{1,2} .*$/gm), [
        '# Song Markdown', '## The song file', '## How a song plays', '## An example song', '## An album', '## The artwork',
        '## The instruments', '## The drums', '## The models'
    ]);
    assert.ok(guide.endsWith('\n- [All of the models\' types](../model/)\n'));
});


test('site, no directory', () => {
    const {status, stdout, stderr} = runTool('site.js');
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.match(stderr, /Error: usage: node tools\/site\.js <directory>/);
});


test('guideText', () => {
    const skillText = `# The song file

The introduction

\`\`\`
# A song in a code block
\`\`\`

## How a song plays

It plays

### In detail

Its detail

## An example song

\`\`\` json
{}
\`\`\`

## An album

## The artwork
## The instruments
## The drums

The drums

# Another chapter

Not the guide's
`;

    // A section is up to the next heading of its level (but not one in a code block), and a code block with no language
    // is Markdown
    const text = guideText(skillText);
    assert.equal(text.slice(text.indexOf('## The song file'), text.indexOf('## The models')), `## The song file

The introduction

\`\`\` markdown
# A song in a code block
\`\`\`

## How a song plays

It plays

### In detail

Its detail

## An example song

\`\`\` json
{}
\`\`\`

## An album

## The artwork

## The instruments

## The drums

The drums

`);
    assert.throws(() => guideText('# The song file\n'), new Error('SKILL.md has no section "## How a song plays"'));
});
